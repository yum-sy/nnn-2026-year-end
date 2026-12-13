create extension if not exists pg_cron;
create extension if not exists pg_net;
create function public.dispatch_nnn() returns void language plpgsql security definer set search_path='' as $$
declare url text; secret text; n int;
begin
 select decrypted_secret into url from vault.decrypted_secrets where name='nnn_worker_url';
 select decrypted_secret into secret from vault.decrypted_secrets where name='nnn_worker_secret';
 if url is null or secret is null then return; end if;
 select least((select concurrency from public.event_settings where id=1),count(*)) into n from public.generation_jobs where status='QUEUED' and available<=now();
 if exists(select from public.cleanup) or exists(select from public.generation_jobs where status='PROCESSING' and started<now()-interval '3 minutes') then n=greatest(n,1);end if;
 for i in 1..n loop
 perform net.http_post(url:=url,headers:=jsonb_build_object('Authorization','Bearer '||secret),body:='{}'::jsonb,timeout_milliseconds:=125000);
 end loop;
end $$;
revoke all on function public.dispatch_nnn() from public,anon,authenticated;
select cron.schedule('nnn-dispatch','15 seconds','select public.dispatch_nnn()');
-- Sweep stranded uploads after interrupted HTTP requests, including failed reservations.
select cron.schedule('nnn-orphans','*/10 * * * *',$q$
 insert into public.cleanup(bucket,path)
 select o.bucket_id,o.name from storage.objects o
 where o.bucket_id in ('originals','portraits') and o.created_at<now()-interval '15 minutes'
 and not exists(select from public.generation_jobs j where j.status in ('QUEUED','PROCESSING') and
 ((o.bucket_id='originals' and j.source=o.name) or (o.bucket_id='portraits' and j.snapshot->>'path'=o.name)))
 and not exists(select from public.players p where o.bucket_id='portraits' and p.card->>'path'=o.name)
 on conflict do nothing
$q$);
