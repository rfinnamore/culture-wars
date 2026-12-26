-- The friends' shared world (prototypes/tower). Its own schema: nothing in the main game reads it or is read by it.
-- Not in supabase/migrations on purpose: it is a test build, and the war's own migrations there are not released yet. How to apply or remove it: docs/state/OPERATIONS.md.
-- The database keeps one list of moves for each season, in order, with the moment of each. It knows no rules: every phone replays the list and refuses the same moves.
-- Whoever has the world's code may read it and play as any of its five people. There are no passwords, by choice.
begin;
create schema wizards;
revoke all on schema wizards from public;

create table wizards.worlds (
  id int generated always as identity primary key,
  code text not null unique check (code ~ '^[a-z0-9]{16,40}$'),
  build text not null check (build ~ '^[0-9a-f]{12}$'), -- the rules on the published page; set when publishing. A page with other rules can't join or start a season
  note text check (length(note) <= 80),
  created_at timestamptz not null default now()
);
create table wizards.players (
  world_id int not null references wizards.worlds on delete cascade,
  slot smallint not null check (slot between 1 and 5),
  seat smallint not null check (seat between 1 and 6),
  name text not null check (length(name) between 2 and 16 and name !~ '[[:cntrl:]<>]'),
  joined_at timestamptz not null default now(),
  primary key (world_id, slot), unique (world_id, seat)
);
create table wizards.seasons (
  id int generated always as identity primary key,
  world_id int not null references wizards.worlds on delete cascade,
  n int not null check (n between 1 and 10000),
  seed int not null check (seed > 0),
  build text not null check (build ~ '^[0-9a-f]{12}$'),
  nights timestamptz[] not null check (cardinality(nights) = 7),
  started_at timestamptz not null default now(),
  unique (world_id, n)
);
create table wizards.moves (
  season_id int not null references wizards.seasons on delete cascade,
  seq int not null check (seq between 1 and 20000),
  at timestamptz not null,
  seat smallint not null check (seat between 1 and 6),
  name text not null check (length(name) <= 12),
  args jsonb not null check (jsonb_typeof(args) = 'array' and length(args::text) <= 400),
  tag text not null check (tag ~ '^[a-z0-9-]{4,24}$'),
  primary key (season_id, seq), unique (season_id, tag)
);
alter table wizards.worlds enable row level security;
alter table wizards.players enable row level security;
alter table wizards.seasons enable row level security;
alter table wizards.moves enable row level security;

create function wizards.world_of(p_code text) returns int language plpgsql stable set search_path = pg_catalog, pg_temp as $$
declare w int;
begin
  select id into w from wizards.worlds where code = p_code;
  if w is null then raise exception 'no such world' using errcode = 'P0002'; end if;
  return w;
end $$;

create function wizards.ms(p timestamptz) returns bigint language sql immutable set search_path = pg_catalog, pg_temp as
$$ select floor(extract(epoch from p) * 1000)::bigint $$;

/* Which day it is: 1 to 7, and 8 when the season is over. In whole milliseconds, as the phones count. */
create function wizards.day_of(p_nights timestamptz[], p_at timestamptz) returns int language sql immutable set search_path = pg_catalog, pg_temp as
$$ select 1 + count(*)::int from unnest(p_nights) n where wizards.ms(n) <= wizards.ms(p_at) $$;

/* Everything a phone needs: who is here, the latest season, and its moves after the ones the phone already has, 500 at a time. p_after below zero: no moves. */
create function wizards.view(p_world int, p_season int, p_after int, p_said text) returns jsonb language plpgsql stable set search_path = pg_catalog, pg_temp as $$
declare s wizards.seasons; moves jsonb;
begin
  select * into s from wizards.seasons where world_id = p_world order by n desc limit 1;
  select coalesce(jsonb_agg(jsonb_build_object('seq', m.seq, 'at', wizards.ms(m.at), 'seat', m.seat, 'name', m.name, 'args', m.args, 'tag', m.tag) order by m.seq), '[]') into moves
    from (select * from wizards.moves where season_id = s.id and seq > case when s.id = p_season then coalesce(p_after, 0) else 0 end and coalesce(p_after, 0) >= 0 order by seq limit 500) m;
  return jsonb_build_object('said', p_said, 'now', wizards.ms(clock_timestamp()), 'build', (select build from wizards.worlds where id = p_world),
    'players', (select coalesce(jsonb_agg(jsonb_build_object('slot', slot, 'seat', seat, 'name', name) order by slot), '[]') from wizards.players where world_id = p_world),
    'season', case when s.id is null then null else jsonb_build_object('id', s.id, 'n', s.n, 'seed', s.seed, 'build', s.build, 'nights', (select jsonb_agg(wizards.ms(x) order by x) from unnest(s.nights) x)) end,
    'moves', moves);
end $$;

/* The moment of the next move. The caller holds the season's row, so moments never go backwards. */
create function wizards.moment(p_season int) returns timestamptz language sql volatile set search_path = pg_catalog, pg_temp as
$$ select greatest(date_trunc('milliseconds', clock_timestamp()), (select at from wizards.moves where season_id = p_season order by seq desc limit 1)) $$;

/* Adds one move at that moment. Whoever checks the day must check it for the same moment: nine o'clock can fall between two looks at the clock. */
create function wizards.append(p_season int, p_at timestamptz, p_seat int, p_name text, p_args jsonb, p_tag text) returns void language sql set search_path = pg_catalog, pg_temp as
$$ insert into wizards.moves (season_id, seq, at, seat, name, args, tag)
     values (p_season, coalesce((select max(seq) from wizards.moves where season_id = p_season), 0) + 1, p_at, p_seat, p_name, p_args, p_tag) $$;

/* A new season with everybody who is here. Night falls at nine in the evening in Toronto; the first one is at least three hours away. The caller holds the world's row. */
create function wizards.start_season(p_world int, p_build text) returns int language plpgsql set search_path = pg_catalog, pg_temp as $$
declare s int; first date; p record;
begin
  first := (now() at time zone 'America/Toronto')::date;
  if (first + time '21:00') at time zone 'America/Toronto' < now() + interval '3 hours' then first := first + 1; end if;
  insert into wizards.seasons (world_id, n, seed, build, nights)
    values (p_world, coalesce((select max(n) from wizards.seasons where world_id = p_world), 0) + 1, 1 + floor(random() * 2000000000)::int, p_build,
      (select array_agg(((first + d) + time '21:00') at time zone 'America/Toronto' order by d) from generate_series(0, 6) d))
    returning id into s;
  for p in select * from wizards.players where world_id = p_world order by slot loop
    perform wizards.append(s, wizards.moment(s), p.seat, 'arrive', jsonb_build_array(jsonb_build_object('name', p.name, 'slot', p.slot)), 'arrive-' || p.slot);
  end loop;
  return s;
end $$;

revoke all on all functions in schema wizards from public;

-- What a phone may call. Everything needs the code.
create function public.wizards_look(p_code text, p_season int default null, p_after int default 0) returns jsonb language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
begin return wizards.view(wizards.world_of(p_code), p_season, p_after, 'ok'); end $$;

create function public.wizards_join(p_code text, p_slot int, p_name text, p_seat int, p_build text) returns jsonb language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare w int := wizards.world_of(p_code); s wizards.seasons; fresh boolean := false; clean text := btrim(regexp_replace(p_name, '\s+', ' ', 'g'));
begin
  perform 1 from wizards.worlds where id = w for update;
  if clean is null or length(clean) not between 2 and 16 or clean ~ '[[:cntrl:]<>]' or p_slot is null or p_slot not between 1 and 5 or p_seat is null or p_seat not between 1 and 6 or p_build is null or p_build !~ '^[0-9a-f]{12}$' then return wizards.view(w, null, -1, 'no'); end if;
  if exists (select 1 from wizards.players where world_id = w and slot = p_slot) then return wizards.view(w, null, -1, 'taken'); end if;
  if exists (select 1 from wizards.players where world_id = w and seat = p_seat) then return wizards.view(w, null, -1, 'seat'); end if;
  select * into s from wizards.seasons where world_id = w order by n desc limit 1 for update;
  fresh := s.id is null or wizards.day_of(s.nights, clock_timestamp()) > 7;
  if p_build <> (select build from wizards.worlds where id = w) or (not fresh and s.build <> p_build) then return wizards.view(w, null, -1, 'build'); end if;
  insert into wizards.players (world_id, slot, seat, name) values (w, p_slot, p_seat, clean);
  if fresh then perform wizards.start_season(w, p_build);
  else perform wizards.append(s.id, wizards.moment(s.id), p_seat, 'arrive', jsonb_build_array(jsonb_build_object('name', clean, 'slot', p_slot)), 'arrive-' || p_slot); end if;
  return wizards.view(w, null, -1, 'ok');
end $$;

create function public.wizards_move(p_code text, p_season int, p_after int, p_day int, p_build text, p_slot int, p_name text, p_args jsonb, p_tag text) returns jsonb language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare w int := wizards.world_of(p_code); s wizards.seasons; last_seq int; today int; chair int; moment timestamptz;
begin
  select * into s from wizards.seasons where id = p_season and world_id = w for update;
  if s.id is null or exists (select 1 from wizards.seasons where world_id = w and n > s.n) then return wizards.view(w, p_season, p_after, 'over'); end if;
  if s.build is distinct from p_build then return wizards.view(w, p_season, p_after, 'build'); end if;
  if exists (select 1 from wizards.moves where season_id = s.id and tag = p_tag) then return wizards.view(w, p_season, p_after, 'ok'); end if; -- sent twice, because the first answer got lost
  moment := wizards.moment(s.id); today := wizards.day_of(s.nights, moment);
  if today > 7 then return wizards.view(w, p_season, p_after, 'over'); end if;
  select seat into chair from wizards.players where world_id = w and slot = p_slot;
  if chair is null or p_tag is null or p_tag !~ '^[a-z0-9]{8,24}$' or p_args is null or jsonb_typeof(p_args) <> 'array' or length(p_args::text) > 400
    or p_name is null or p_name not in ('march', 'move', 'peek', 'finish', 'post', 'recall', 'setPlan', 'show', 'unshow', 'list', 'unlist', 'buy', 'lure', 'tonic', 'wall',
      'gather', 'explore', 'rest', 'brew', 'help', 'mix', 'name', 'sip', 'master', 'offer', 'withdraw', 'take')
    then return wizards.view(w, p_season, p_after, 'no'); end if;
  select coalesce(max(seq), 0) into last_seq from wizards.moves where season_id = s.id;
  if last_seq is distinct from p_after or today is distinct from p_day then return wizards.view(w, p_season, p_after, 'stale'); end if;
  if last_seq >= 19000 or (select count(*) from wizards.moves where season_id = s.id and seat = chair and at > now() - interval '1 day') >= 1500 then return wizards.view(w, p_season, p_after, 'full'); end if;
  perform wizards.append(s.id, moment, chair, p_name, p_args, p_tag);
  return wizards.view(w, p_season, p_after, 'ok');
end $$;

create function public.wizards_again(p_code text, p_season int, p_build text) returns jsonb language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare w int := wizards.world_of(p_code); s wizards.seasons;
begin
  perform 1 from wizards.worlds where id = w for update;
  if p_build is null or p_build !~ '^[0-9a-f]{12}$' then return wizards.view(w, null, -1, 'no'); end if;
  if p_build <> (select build from wizards.worlds where id = w) then return wizards.view(w, null, -1, 'build'); end if;
  select * into s from wizards.seasons where world_id = w order by n desc limit 1 for update;
  if s.id = p_season and wizards.day_of(s.nights, clock_timestamp()) > 7 then perform wizards.start_season(w, p_build); end if;
  return wizards.view(w, null, -1, 'ok');
end $$;

revoke all on function public.wizards_look(text, int, int), public.wizards_join(text, int, text, int, text), public.wizards_move(text, int, int, int, text, int, text, jsonb, text), public.wizards_again(text, int, text) from public, authenticated, service_role;
grant execute on function public.wizards_look(text, int, int), public.wizards_join(text, int, text, int, text), public.wizards_move(text, int, int, int, text, int, text, jsonb, text), public.wizards_again(text, int, text) to anon;
commit;
