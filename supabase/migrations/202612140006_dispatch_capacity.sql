create or replace function public.dispatch_nnn() returns void
language plpgsql security definer set search_path='' as $$
declare
 slots int;
 worker_url text;
 worker_secret text;
begin
 select least(
   case when cfg.enabled then greatest(0, cfg.concurrency -
      (select count(*) from public.generation_jobs where status='PROCESSING')) else 0 end,
   (select count(*) from public.generation_jobs where status='QUEUED' and available<=now())
 ) into slots from public.event_settings cfg where id=1;

 if exists(select from public.cleanup) or exists(
  select from public.generation_jobs where status='PROCESSING' and started<now()-interval '3 minutes'
 ) then slots=greatest(slots,1); end if;
 if slots=0 then return; end if;

 select decrypted_secret into worker_url from vault.decrypted_secrets where name='nnn_worker_url';
 select decrypted_secret into worker_secret from vault.decrypted_secrets where name='nnn_worker_secret';
 if worker_url is null or worker_secret is null then return; end if;
 for i in 1..slots loop
  perform net.http_post(url:=worker_url,headers:=jsonb_build_object('Authorization','Bearer '||worker_secret),body:='{}'::jsonb,timeout_milliseconds:=125000);
 end loop;
end $$;
