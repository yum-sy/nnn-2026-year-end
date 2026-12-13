create table player_syncs(id uuid primary key, digest text not null, result jsonb not null);
alter table player_syncs enable row level security;
revoke all on player_syncs from public, anon, authenticated;
grant select,insert on player_syncs to service_role;

create function sync_profiles(batch jsonb) returns jsonb language plpgsql as $$
declare
 sid uuid := (batch->>'syncId')::uuid;
 fingerprint text := encode(sha256(convert_to(batch::text,'UTF8')),'hex');
 previous player_syncs; p players; row_data jsonb; canonical jsonb;
 inserted int:=0; updated int:=0; same int:=0; skipped int:=(batch->>'skippedCount')::int;
 outcome jsonb;
begin
 -- Serialise administrative batches without locking unrelated generation jobs.
 perform pg_advisory_xact_lock(2026121405);
 select * into previous from player_syncs where id=sid;
 if found then
  if previous.digest<>fingerprint then raise exception 'SYNC_ID_CONFLICT'; end if;
  return previous.result;
 end if;
 for row_data in select value from jsonb_array_elements(batch->'players') order by (value->>'playerNumber')::int loop
  select * into p from players where number=(row_data->>'playerNumber')::int for update;
  canonical := (row_data-'reviewStatus') || jsonb_build_object('id',coalesce(p.id,gen_random_uuid()));
  if p.id is null then
   insert into players(id,number,name_key,profile) values((canonical->>'id')::uuid,(canonical->>'playerNumber')::int,canonical->>'normalizedName',canonical);
   inserted:=inserted+1;
  elsif canonical<>p.profile then
   update players set profile=canonical,name_key=canonical->>'normalizedName' where id=p.id;
   updated:=updated+1;
  else same:=same+1;
  end if;
 end loop;
 outcome:=jsonb_build_object('success',true,'syncId',sid,'totalPlayers',inserted+updated+same+skipped,
 'insertedCount',inserted,'updatedCount',updated,'unchangedCount',same,'skippedCount',skipped,'errors','[]'::jsonb,'syncedAt',now());
 insert into player_syncs values(sid,fingerprint,outcome);
 return outcome;
end $$;
revoke all on function sync_profiles(jsonb) from public, anon, authenticated;
grant execute on function sync_profiles(jsonb) to service_role;
