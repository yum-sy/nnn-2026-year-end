create or replace function finish_job(jid uuid,attempt int,problem text) returns boolean language plpgsql as $$
declare j generation_jobs; p players;
begin
 select * into j from generation_jobs where id=jid for update;
 if not found or j.status<>'PROCESSING' or j.attempts<>attempt then return false; end if;
 select * into p from players where id=j.player for update;
 if problem is null and (p.profile->>'enabled')::boolean then
  if p.card is not null then insert into cleanup values('portraits',p.card->>'path') on conflict do nothing; end if;
  update players set visible=case when p.card is null and p.count=0 then true else p.visible end,
   count=count+1,card=j.snapshot-'direction' where id=p.id;
 else
  problem=coalesce(problem,'PLAYER_DISABLED');
  insert into cleanup values('portraits',j.snapshot->>'path') on conflict do nothing;
  update players set failures=failures+1 where id=p.id;
 end if;
 insert into cleanup values('originals',j.source) on conflict do nothing;
 update generation_jobs set status=case when problem is null then 'SUCCEEDED' else 'FAILED' end,error=problem,snapshot=null,finished=now() where id=jid;
 return true;
end $$;
