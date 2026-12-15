-- pg_cron runs in UTC. The guard also makes a delayed execution safe.
select cron.schedule('nnn-year-end-close', '* * * * *', $job$
do $close$
begin
 if now() < timestamptz '2026-12-19 00:00:00+09' then return; end if;
 update public.event_settings set enabled=false where id=1;
 update public.generation_jobs set status='FAILED',error='EVENT_CLOSED',snapshot=null,finished=now()
 where status in ('QUEUED','PROCESSING');
 -- Existing orphan sweep reclaims abandoned source images and unfinished portraits.
 perform cron.unschedule('nnn-year-end-close');
end $close$;
$job$);
