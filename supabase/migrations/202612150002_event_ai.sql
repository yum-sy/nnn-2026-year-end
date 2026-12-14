create or replace function reserve(pid uuid,rkey uuid,jid uuid,src text,draft jsonb,confirmed boolean) returns generation_jobs language plpgsql as $$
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
 draft=draft || jsonb_build_object('generationNumber',p.count+1,'cardSerial',format('NNN26-%s-0%s',lpad(p.number::text,2,'0'),p.count+1));
 insert into generation_jobs(id,player,request_key,status,snapshot,source) values(jid,pid,rkey,'QUEUED',draft,src) returning * into j;
 return j;
end $$;

-- One-time transition from the rehearsal budget. Keep cards and successful draws.
alter table public.event_settings alter column call_limit set default 100;
update public.event_settings set calls=0, call_limit=greatest(call_limit,100) where id=1;
update public.players set failures=0 where failures<>0;
