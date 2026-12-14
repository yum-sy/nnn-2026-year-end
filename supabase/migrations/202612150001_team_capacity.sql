alter table public.players drop constraint players_number_check,
 add constraint players_number_check check (number between 1 and 21);
update public.event_settings set concurrency=15 where id=1;
