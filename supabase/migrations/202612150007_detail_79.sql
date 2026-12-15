create or replace function sync_profiles(batch jsonb) returns jsonb language plpgsql as $$
declare
 sid uuid := (batch->>'syncId')::uuid;
 fingerprint text := encode(sha256(convert_to(batch::text,'UTF8')),'hex');
 previous player_syncs; p players; row_data jsonb; canonical jsonb;
 inserted int:=0; updated int:=0; same int:=0; skipped int:=(batch->>'skippedCount')::int;
 outcome jsonb; grade_bases jsonb;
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
  -- A display-only 79 keeps this athlete's last ordinary baseline for the group grade.
  if canonical->>'scoreScale'='EVENT_80' then
   select jsonb_object_agg(stat.key, greatest(80,coalesce(
     (p.profile->'gradeBases79'->>stat.key)::int,
     (p.profile->'baseStats'->grp.key->>stat.key)::int,80)))
   into grade_bases
   from jsonb_each(canonical->'baseStats') grp
   cross join lateral jsonb_each_text(grp.value) stat
   where stat.value='79' and p.name_key=canonical->>'normalizedName';
   if grade_bases is not null then
    canonical:=canonical||jsonb_build_object('gradeBases79',grade_bases);
   end if;
  end if;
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
