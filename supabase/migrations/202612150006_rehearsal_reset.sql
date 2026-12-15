-- Keep both jobs retryable until their own transaction has succeeded.
select cron.schedule('nnn-rehearsal-reset', '* * * * *', $job$
do $reset$
begin
 if now() < timestamptz '2026-12-15 17:00:00+09' then return; end if;
 if now() >= timestamptz '2026-12-15 18:00:00+09' then
   raise exception 'Rehearsal reset missed its window';
 end if;
 lock table public.players, public.event_settings, public.generation_jobs in exclusive mode;
 update public.event_settings set enabled=false,calls=0 where id=1;
 insert into public.cleanup(bucket,path)
 select 'portraits',card->>'path' from public.players where card->>'path' is not null
 union select 'originals',source from public.generation_jobs
 union select 'portraits',snapshot->>'path' from public.generation_jobs where snapshot->>'path' is not null
 on conflict do nothing;
 delete from public.generation_jobs;
 update public.players set card=null,visible=false,count=0,failures=0;
 perform cron.unschedule('nnn-rehearsal-reset');
end $reset$;
$job$);

select cron.schedule('nnn-official-open', '* * * * *', $job$
do $open$
begin
 if now() < timestamptz '2026-12-15 18:00:00+09' then return; end if;
 if now() >= timestamptz '2026-12-19 00:00:00+09' then
   perform cron.unschedule('nnn-official-open');
   return;
 end if;
 lock table public.players, public.event_settings, public.generation_jobs in exclusive mode;
 if exists(select from cron.job where jobname='nnn-rehearsal-reset')
 or (select count(*) from public.players where (profile->>'enabled')::boolean) <> 21
 or exists(select from public.players where card is not null or count<>0 or failures<>0)
 or exists(select from public.generation_jobs)
 or not exists(select from public.event_settings where id=1 and calls=0 and not enabled) then
   raise exception 'Official opening requires a verified clean roster';
 end if;
 update public.event_settings set enabled=true where id=1;
 perform cron.unschedule('nnn-official-open');
end $open$;
$job$);
