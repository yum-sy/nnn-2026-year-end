create table players(
 id uuid primary key, number int unique not null check(number between 1 and 15), name_key text unique not null,
 profile jsonb not null, count int not null default 0 check(count between 0 and 3),
 failures int not null default 0, card jsonb, visible boolean not null default false
);
create table generation_jobs(
 id uuid primary key, player uuid not null references players, request_key uuid not null,
 status text not null check(status in ('QUEUED','PROCESSING','FAILED','SUCCEEDED')),
 snapshot jsonb, source text not null, available timestamptz not null default now(), started timestamptz,
 attempts int not null default 0, error text, created timestamptz not null default now(), finished timestamptz,
 unique(player,request_key)
);
create unique index one_active on generation_jobs(player) where status in ('QUEUED','PROCESSING');
create table event_settings(id int primary key check(id=1), enabled boolean not null default false, concurrency int not null default 3 check(concurrency between 1 and 15), calls int not null default 0, call_limit int not null default 50, failure_limit int not null default 3);
insert into event_settings(id) values(1);
create table cleanup(bucket text,path text,primary key(bucket,path));
create table request_limits(key text primary key,window_start timestamptz not null,hits int not null);
create function allow_request(k text, ceiling int) returns boolean language sql as $$
 insert into request_limits values(k,now(),1) on conflict(key) do update set
 hits=case when request_limits.window_start < now()-interval '1 minute' then 1 else request_limits.hits+1 end,
 window_start=case when request_limits.window_start < now()-interval '1 minute' then now() else request_limits.window_start end
 returning hits<=ceiling
$$;
create function reserve(pid uuid,rkey uuid,jid uuid,src text,draft jsonb,confirmed boolean) returns generation_jobs language plpgsql as $$
declare p players; j generation_jobs; cfg event_settings;
begin
 select * into strict p from players where id=pid for update;
 if not (p.profile->>'enabled')::boolean then raise exception 'PLAYER_DISABLED'; end if;
 select * into j from generation_jobs where player=pid and request_key=rkey;
 if found then return j; end if;
 select * into cfg from event_settings where id=1;
 if not cfg.enabled then raise exception 'SERVICE_PAUSED'; end if;
 if p.count>=3 then raise exception 'GENERATION_LIMIT_REACHED'; end if;
 if exists(select from generation_jobs where player=pid and status in ('QUEUED','PROCESSING')) then raise exception 'GENERATION_IN_PROGRESS'; end if;
 if p.card is not null and not confirmed then raise exception 'REPLACEMENT_CONFIRMATION_REQUIRED'; end if;
 if draft->>'imageMode'='AI' and p.failures>=cfg.failure_limit then raise exception 'RATE_LIMITED'; end if;
 draft=draft || jsonb_build_object('generationNumber',p.count+1,'cardSerial',format('NNN26-%s-0%s',lpad(p.number::text,2,'0'),p.count+1));
 insert into generation_jobs(id,player,request_key,status,snapshot,source) values(jid,pid,rkey,'QUEUED',draft,src) returning * into j;
 return j;
end $$;
create function finish_job(jid uuid,attempt int,problem text) returns boolean language plpgsql as $$
declare j generation_jobs; p players;
begin
 select * into j from generation_jobs where id=jid for update;
 if not found or j.status<>'PROCESSING' or j.attempts<>attempt then return false; end if;
 select * into p from players where id=j.player for update;
 if problem is null and (p.profile->>'enabled')::boolean then
  if p.card is not null then insert into cleanup values('portraits',p.card->>'path') on conflict do nothing; end if;
  update players set count=count+1,card=j.snapshot-'direction' where id=p.id;
 else
  problem=coalesce(problem,'PLAYER_DISABLED');
  insert into cleanup values('portraits',j.snapshot->>'path') on conflict do nothing;
  update players set failures=failures+1 where id=p.id;
 end if;
 insert into cleanup values('originals',j.source) on conflict do nothing;
 update generation_jobs set status=case when problem is null then 'SUCCEEDED' else 'FAILED' end,error=problem,snapshot=null,finished=now() where id=jid;
 return true;
end $$;
create function claim_job() returns generation_jobs language plpgsql as $$
declare cfg event_settings; j generation_jobs;
begin
 select * into cfg from event_settings where id=1 for update;
 for j in select * from generation_jobs where status='PROCESSING' and started<now()-interval '3 minutes' loop
  perform finish_job(j.id,j.attempts,'IMAGE_GENERATION_FAILED');
 end loop;
 if not cfg.enabled or (select count(*) from generation_jobs where status='PROCESSING')>=cfg.concurrency then return null; end if;
 select * into j from generation_jobs where status='QUEUED' and available<=now() order by created limit 1 for update skip locked;
 if not found then return null; end if;
 update generation_jobs set status='PROCESSING',started=now(),attempts=attempts+1 where id=j.id returning * into j;
 if j.snapshot->>'imageMode'='AI' then
  if cfg.calls>=cfg.call_limit then perform finish_job(j.id,j.attempts,'RATE_LIMITED'); return null; end if;
  update event_settings set calls=calls+1 where id=1;
 end if;
 return j;
end $$;

do $$ declare t text; begin
 foreach t in array array['players','generation_jobs','event_settings','cleanup','request_limits'] loop
 execute format('alter table %I enable row level security',t);
 execute format('revoke all on %I from public, anon, authenticated',t);
 execute format('grant all on %I to service_role',t);
 end loop;
end $$;
revoke execute on function reserve(uuid,uuid,uuid,text,jsonb,boolean),finish_job(uuid,int,text),claim_job(),allow_request(text,int) from public,anon,authenticated;
grant execute on function reserve(uuid,uuid,uuid,text,jsonb,boolean),finish_job(uuid,int,text),claim_job(),allow_request(text,int) to service_role;
