-- The turf war, slice 4: how computer rivals get to move. Their brain runs outside (supabase/functions/turf-rivals) and has its own way in.
-- That way sees what a player in the seat would see, makes the same moves through turf.act(), and refuses every seat a person sits in.

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'turf_rival') then create role turf_rival nologin noinherit; end if;
end $$; -- it gets its password by hand at the release, never in a file
-- A run that hangs must not keep the season's lock.
alter role turf_rival set idle_in_transaction_session_timeout = '15s';
alter role turf_rival set statement_timeout = '20s';
alter role turf_rival set lock_timeout = '10s';

create schema turf_rivals;
revoke all on schema turf_rivals from public;
grant usage on schema turf_rivals to turf_rival;

-- Whose turn it is, one at a time, or null. Asking takes the turn, so two runs that overlap can't both play it. A run that dies loses that one turn.
create function turf_rivals.due() returns bigint language plpgsql volatile security definer set search_path = pg_catalog, pg_temp as $$
declare s turf.seasons; v_at timestamptz; v_player bigint;
begin
  select * into s from turf.seasons where state = 'running' for no key update;
  if s.id is null then return null; end if;
  v_at := clock_timestamp();
  s := turf.catch_up(s, v_at);
  if s.state <> 'running' then return null; end if;
  select t.player_id into v_player from turf.seats t join turf.players p on p.id = t.player_id
    where t.season_id = s.id and p.rival_key is not null and t.turn_at <= v_at order by t.turn_at, t.player_id limit 1;
  update turf.seats set turn_at = null where season_id = s.id and player_id = v_player;
  return v_player;
end $$;

create function turf.only_rival(p_player bigint) returns void language plpgsql stable set search_path = pg_catalog, pg_temp as $$
begin
  if not exists (select 1 from turf.players where id = p_player and rival_key is not null) then raise exception 'not_a_rival'; end if;
end $$;

create function turf_rivals.view(player bigint) returns jsonb language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
begin
  perform turf.only_rival(player);
  return jsonb_build_object('world', turf.see_world(), 'mine', turf.see_mine(player));
end $$;

create function turf_rivals.move(player bigint, fn text, args jsonb) returns jsonb language plpgsql volatile security definer set search_path = pg_catalog, pg_temp as $$
begin
  perform turf.only_rival(player);
  if fn is null or fn not in ('post', 'recall', 'set_plan', 'show', 'unshow', 'march', 'play_round', 'peek', 'use_item', 'buy') then raise exception 'no_such_move'; end if;
  return turf.act(player, gen_random_uuid(), fn, args);
end $$;

revoke all on all functions in schema turf, turf_rivals from public, anon, authenticated, service_role;
grant execute on function turf_rivals.due(), turf_rivals.view(bigint), turf_rivals.move(bigint, text, jsonb) to turf_rival;
