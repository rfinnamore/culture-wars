-- The turf war, slice 1: who may play, seasons, seats, creatures, purses, starters, and the reads.
-- Contract: docs/state/SERVER.md. The old game's tables are not touched and no function uses both.
--
-- One order of work, in turf.act(): lock the season, read the clock, answer a repeat, catch up, then do the move.
-- Locks, in full: season, then player. Nothing else is locked first.

-- Every function here says search_path = pg_catalog, pg_temp. An empty path is not enough: Postgres then looks in the caller's temporary
-- schema first, and a login that can run its own SQL could put a type there and have our function run it.

create schema turf_api; -- the only turf schema browsers are given, and it holds nothing but functions
revoke all on schema turf_api from public;
grant usage on schema turf_api to authenticated;
-- Postgres lets everybody run a new function unless told otherwise. Not per schema: there it could only add to this default.
alter default privileges revoke execute on functions from public;

-- ---------------------------------------------------------------- small helpers

-- A whole number from 0 to n - 1. gen_random_uuid() draws from the server's strong random source, so past rolls say nothing about the next.
create function turf.roll(n int) returns int language sql volatile set search_path = pg_catalog, pg_temp as $$
  select (('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))::bit(48)::bigint % n)::int
$$;
create function turf.pick(list text[]) returns text language sql volatile set search_path = pg_catalog, pg_temp as $$
  select list[1 + turf.roll(cardinality(list))]
$$;

-- Three moves, never all the same. Never null.
create function turf.good_plan(p text[]) returns boolean language sql immutable set search_path = pg_catalog, pg_temp as $$
  select coalesce(cardinality(p) = 3 and array_ndims(p) = 1 and array_position(p, null) is null
    and p <@ array['strike', 'block', 'trick'] and not (p[1] = p[2] and p[2] = p[3]), false)
$$;

-- Species stats with the nature and the tier counted in. Same sums as Fight.strong() in the prototype; ties go to the earlier stat.
create function turf.stats_of(p_species text, p_nature text, p_tier text) returns int[] language sql stable set search_path = pg_catalog, pg_temp as $$
  with raw as (
    select u.i, u.v + (u.i = n.up)::int - (u.i = n.down)::int as v
    from turf.species_facts s, turf.nature_facts n, unnest(s.stats) with ordinality u(v, i)
    where s.key = p_species and n.key = p_nature
  ), ranked as (select i, v, row_number() over (order by v desc, i) as place from raw)
  select array_agg(r.v + (r.place <= t.boost)::int order by r.i)::int[] from ranked r, turf.tier_facts t where t.key = p_tier
$$;

-- ---------------------------------------------------------------- tables

create table turf.dials (
  key text primary key, value int not null, lowest int not null, highest int not null, check (value between lowest and highest)
);
-- docs/state/ECONOMY.md. A season copies these when it opens, so a change begins with the next one.
insert into turf.dials (key, value, lowest, highest) values
  ('pay', 10, 5, 15), ('start_tokens', 60, 0, 120),
  ('lure_price', 30, 10, 100), ('tonic_price', 40, 20, 120), ('wall_price', 50, 25, 150),
  ('tonics_a_day', 1, 0, 2), ('walls_a_season', 2, 0, 4),
  ('price_common', 60, 30, 120), ('price_rare', 110, 55, 220), ('price_epic', 180, 90, 360), ('price_crown', 300, 150, 600),
  ('list_low_pct', 80, 50, 100), ('list_high_pct', 125, 100, 150), ('fee_pct', 5, 2, 20),
  ('buys_a_season', 2, 0, 5), ('trades_a_season', 2, 0, 5),
  ('carry_pct', 100, 0, 100), ('wild_rare_pct', 38, 20, 50), ('night_hour', 21, 0, 23);

-- Discord's own id, so somebody can be invited before they ever sign in.
create table turf.guest_list (
  discord_id text primary key check (discord_id ~ '^[0-9]{5,25}$'), added_at timestamptz not null default clock_timestamp()
);

create table turf.players (
  id bigint generated always as identity primary key,
  user_id uuid unique references auth.users (id) on delete restrict,
  discord_id text unique, -- the guest this is, so one guest can't come back as a second player through another login
  rival_key text unique,
  name text not null check (char_length(name) between 1 and 32),
  starters_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  check (num_nonnulls(user_id, rival_key) = 1), check ((user_id is null) = (discord_id is null))
);

create table turf.purses (
  player_id bigint primary key references turf.players (id), balance bigint not null default 0 check (balance >= 0)
);

create table turf.seasons (
  id bigint generated always as identity primary key,
  state text not null default 'open' check (state in ('open', 'running', 'paused', 'done')),
  night int not null default 0 check (night between 0 and 7), -- the day being played: 1 to 7, and 0 before the start
  night_due timestamptz,
  dials jsonb not null,
  opened_at timestamptz not null default clock_timestamp(), started_at timestamptz, ended_at timestamptz,
  check (state in ('open', 'done') or (night > 0 and started_at is not null)), -- an open season can be called off
  check ((night_due is not null) = (state in ('running', 'paused')))
);
-- One world at a time. This is also why a player can't sit in two unfinished seasons.
create unique index seasons_one_unfinished on turf.seasons ((true)) where state <> 'done';

create table turf.seats (
  season_id bigint not null references turf.seasons (id),
  home text not null references turf.home_facts (key),
  player_id bigint not null references turf.players (id),
  points int not null default 0 check (points >= 0),
  turn_at timestamptz, -- a rival's next turn
  rank int check (rank between 1 and 6), lands_held int, -- how it ended
  primary key (season_id, home), unique (season_id, player_id)
);
create index seats_player_idx on turf.seats (player_id);

create table turf.lands (
  season_id bigint not null references turf.seasons (id),
  key text not null references turf.land_facts (key),
  owner_id bigint,
  wall boolean not null default false,
  walled boolean not null default false, -- had its one wall this season
  primary key (season_id, key), foreign key (season_id, owner_id) references turf.seats (season_id, player_id),
  check (walled or not wall)
);
create index lands_owner_idx on turf.lands (season_id, owner_id);

-- Who guards or visits a land is read from here, so it can't disagree with a second copy.
create table turf.creatures (
  id bigint generated always as identity primary key,
  species text not null references turf.species_facts (key),
  name text not null check (char_length(name) between 1 and 40),
  nature text not null references turf.nature_facts (key),
  parts text not null check (parts ~ '^[01]{4}$' or parts = 'glitch'),
  mutation text not null default 'none' check (mutation in ('none', 'shiny', 'albino', 'glitch')),
  tier text not null references turf.tier_facts (key),
  stats int[] not null check (cardinality(stats) = 4),
  founder int unique check (founder between 1 and 68),
  given boolean not null default false, -- a starter, a top-up or a rescue: never for sale or trade until somebody captures it
  owner_id bigint references turf.players (id),
  season_id bigint references turf.seasons (id),
  place text not null check (place in ('vault', 'guard', 'display', 'listed', 'visit', 'stock', 'gone')),
  land text,
  stood int check (stood between 0 and 7), -- the day it took this post; it scores on later nights only
  legend int not null check (legend between 1 and 7),
  best_legend int not null check (best_legend between legend and 7), -- the highest it ever stood at, whoever owned it
  rests_until timestamptz,
  price int check (price > 0),
  leaves_after int check (leaves_after between 1 and 9), -- a visitor's last night
  stocked_at timestamptz, -- since when the market has it; the oldest leaves first
  created_at timestamptz not null default clock_timestamp(),
  foreign key (season_id, land) references turf.lands (season_id, key),
  foreign key (season_id, owner_id) references turf.seats (season_id, player_id),
  check ((mutation = 'glitch') = (parts = 'glitch')),
  check ((place in ('guard', 'visit')) = (land is not null)),
  check ((place = 'guard') = (stood is not null)),
  check ((place in ('listed', 'stock')) = (price is not null)),
  check ((place = 'visit') = (leaves_after is not null)),
  check (place in ('vault', 'display', 'gone') or season_id is not null),
  check (case when owner_id is null then place in ('guard', 'visit', 'stock', 'gone') else place in ('vault', 'guard', 'display', 'listed') end)
);
create unique index creatures_one_guard on turf.creatures (season_id, land) where place = 'guard';
create unique index creatures_one_visitor on turf.creatures (season_id, land) where place = 'visit';
create index creatures_owner_idx on turf.creatures (owner_id);
create index creatures_season_idx on turf.creatures (season_id, owner_id);
create index creatures_name_idx on turf.creatures (species, name) where place <> 'gone' or founder is not null;

-- Read by the fight and by the guard's owner only. Kept apart so that no query on creatures can carry a plan along.
create table turf.plans (
  creature_id bigint primary key references turf.creatures (id),
  moves text[] not null check (turf.good_plan(moves)),
  by_owner boolean not null,
  set_at timestamptz not null
);

create table turf.ledger (
  id bigint generated always as identity primary key,
  txn_id uuid not null,
  account text not null check (account in ('purse', 'mint', 'burn')),
  player_id bigint references turf.players (id),
  season_id bigint references turf.seasons (id),
  creature_id bigint references turf.creatures (id),
  amount bigint not null check (amount <> 0),
  reason text not null check (reason in ('starter', 'top_up', 'pay', 'lure', 'tonic', 'wall', 'stock', 'sale', 'fee', 'carry', 'rival_end', 'admin')),
  created_at timestamptz not null default clock_timestamp(),
  check ((account = 'purse') = (player_id is not null))
);
create index ledger_txn_idx on turf.ledger (txn_id);
create index ledger_player_idx on turf.ledger (player_id, id desc);
create index ledger_season_idx on turf.ledger (season_id);
create index ledger_creature_idx on turf.ledger (creature_id);

create function turf.no_edits() returns trigger language plpgsql set search_path = pg_catalog, pg_temp as $$
begin raise exception 'ledger rows are never changed'; end $$;
create trigger ledger_is_final before update or delete or truncate on turf.ledger for each statement execute function turf.no_edits();

create table turf.requests (
  player_id bigint not null references turf.players (id), id uuid not null,
  fn text not null, args jsonb not null, answer jsonb not null, created_at timestamptz not null default clock_timestamp(),
  primary key (player_id, id)
);

-- What broke unexpectedly. Players only see "broken"; the details would be ours to read.
create table turf.faults (
  id bigint generated always as identity primary key, player_id bigint references turf.players (id),
  fn text not null, args jsonb, code text not null, message text not null, created_at timestamptz not null default clock_timestamp()
);
create index faults_player_idx on turf.faults (player_id);

-- ---------------------------------------------------------------- Tokens

-- The only way a balance changes. Each transaction's rows add up to zero.
create function turf.post(p_txn uuid, p_account text, p_amount bigint, p_reason text,
  p_player bigint default null, p_season bigint default null, p_creature bigint default null) returns void
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if p_amount = 0 then return; end if;
  if p_account = 'purse' then
    update turf.purses set balance = balance + p_amount where player_id = p_player;
    if not found then raise exception 'purse_missing'; end if;
  end if;
  insert into turf.ledger (txn_id, account, player_id, season_id, creature_id, amount, reason)
  values (p_txn, p_account, p_player, p_season, p_creature, p_amount, p_reason);
end $$;

create function turf.mint(p_player bigint, p_amount bigint, p_reason text, p_season bigint) returns void
language plpgsql set search_path = pg_catalog, pg_temp as $$
declare v_txn uuid := gen_random_uuid();
begin
  if p_amount < 0 then raise exception 'mint_negative'; end if;
  perform turf.post(v_txn, 'purse', p_amount, p_reason, p_player, p_season);
  perform turf.post(v_txn, 'mint', -p_amount, p_reason, null, p_season);
end $$;

-- Empty when every Token is accounted for.
create function turf.check_books() returns table (problem text, ref text, off_by numeric) language sql stable set search_path = pg_catalog, pg_temp as $$
  select 'transaction_unbalanced', txn_id::text, sum(amount) from turf.ledger group by txn_id having sum(amount) <> 0
  union all
  select 'purse_mismatch', p.player_id::text, p.balance - coalesce(sum(l.amount), 0)
  from turf.purses p left join turf.ledger l on l.player_id = p.player_id group by p.player_id, p.balance
  having p.balance <> coalesce(sum(l.amount), 0)
$$;

-- ---------------------------------------------------------------- creatures

-- The first free name of its species: Wick, then the others, then Wick II. The Founders hold the plain names once they are in.
create function turf.new_name(p_species text) returns text language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare v_names text[]; v_name text; k int := 0; v_shift int;
begin
  select names into strict v_names from turf.species_facts where key = p_species;
  v_shift := turf.roll(cardinality(v_names));
  loop
    v_name := v_names[1 + (k + v_shift) % cardinality(v_names)] || case when k < cardinality(v_names) then '' else ' ' || to_char(k / cardinality(v_names) + 1, 'FMRN') end;
    exit when not exists (select 1 from turf.creatures where species = p_species and name = v_name and (place <> 'gone' or founder is not null));
    k := k + 1;
  end loop;
  return v_name;
end $$;

-- 60%: its habit with one move changed. Otherwise any plan at all.
create function turf.habit_plan(p_nature text) returns text[] language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare v_habit text[]; v_plan text[]; i int; c_moves constant text[] := array['strike', 'block', 'trick'];
begin
  select instinct into strict v_habit from turf.nature_facts where key = p_nature;
  if turf.roll(100) < 60 then
    loop
      i := 1 + turf.roll(3); v_plan := v_habit;
      v_plan[i] := turf.pick(array_remove(c_moves, v_habit[i]));
      exit when turf.good_plan(v_plan);
    end loop;
    return v_plan;
  end if;
  loop
    v_plan := array[turf.pick(c_moves), turf.pick(c_moves), turf.pick(c_moves)];
    exit when turf.good_plan(v_plan);
  end loop;
  return v_plan;
end $$;

create function turf.set_plan_for(p_creature bigint, p_moves text[], p_at timestamptz) returns void language sql set search_path = pg_catalog, pg_temp as $$
  insert into turf.plans (creature_id, moves, by_owner, set_at)
  select c.id, coalesce(p_moves, turf.habit_plan(c.nature)), p_moves is not null, p_at from turf.creatures c where c.id = p_creature
  on conflict (creature_id) do update set moves = excluded.moves, by_owner = excluded.by_owner, set_at = excluded.set_at
$$;

create function turf.new_creature(p_species text, p_tier text, p_owner bigint, p_season bigint, p_place text,
  p_land text default null, p_given boolean default false, p_price int default null, p_leaves int default null) returns bigint
language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare v_id bigint; v_nature text;
begin
  select key into v_nature from turf.nature_facts order by key offset turf.roll((select count(*)::int from turf.nature_facts)) limit 1;
  insert into turf.creatures (species, name, nature, parts, tier, stats, given, owner_id, season_id, place, land, stood, legend, best_legend, price, leaves_after, stocked_at)
  select p_species, turf.new_name(p_species), v_nature, turf.roll(2)::text || turf.roll(2) || turf.roll(2) || turf.roll(2), p_tier,
    turf.stats_of(p_species, v_nature, p_tier), p_given, p_owner, p_season, p_place, p_land, case when p_place = 'guard' then 0 end, t.legend, t.legend, p_price, p_leaves, case when p_place = 'stock' then clock_timestamp() end
  from turf.tier_facts t where t.key = p_tier returning id into v_id;
  if p_place in ('guard', 'visit') then perform turf.set_plan_for(v_id, null, clock_timestamp()); end if;
  return v_id;
end $$;

create function turf.fits(p_species text, p_land text) returns boolean language sql stable set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from turf.species_facts s, turf.land_facts l where s.key = p_species and l.key = p_land and s.habitat = any (l.habitats))
$$;
create function turf.fitting_species(p_land text) returns text language sql volatile set search_path = pg_catalog, pg_temp as $$
  select turf.pick(array(select s.key from turf.species_facts s, turf.land_facts l where l.key = p_land and s.habitat = any (l.habitats) order by s.key))
$$;

-- A rarity drawn from weights like {"common": 75, "rare": 20, "epic": 5}.
create function turf.roll_tier(p_weights jsonb) returns text language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare v_roll int := turf.roll((select sum(value::int)::int from jsonb_each_text(p_weights))); r record;
begin
  for r in select w.key, w.value::int as n from jsonb_each_text(p_weights) w join turf.tier_facts t on t.key = w.key order by t.rank loop
    if v_roll < r.n then return r.key; end if;
    v_roll := v_roll - r.n;
  end loop;
  raise exception 'roll_tier';
end $$;
-- Visitors: the dial sets how many are Rare or better, split 26 : 9 : 3. The Gate only calls Rare or better.
create function turf.visitor_tier(p_land text, p_dials jsonb) returns text language sql volatile set search_path = pg_catalog, pg_temp as $$
  select case when p_land = 'the-gate' then turf.roll_tier('{"rare": 70, "epic": 22, "crown": 8}')
    when turf.roll(100) < (p_dials ->> 'wild_rare_pct')::int then turf.roll_tier('{"rare": 26, "epic": 9, "crown": 3}') else 'common' end
$$;
create function turf.price_of(p_tier text, p_dials jsonb) returns int language sql immutable set search_path = pg_catalog, pg_temp as $$
  select (p_dials ->> ('price_' || p_tier))::int
$$;

create function turf.add_stock(p_season bigint, p_dials jsonb) returns bigint language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare v_tier text := turf.roll_tier('{"common": 50, "rare": 30, "epic": 15, "crown": 5}');
begin
  return turf.new_creature(turf.pick(array(select key from turf.species_facts order by key)), v_tier, null, p_season, 'stock', p_price => turf.price_of(v_tier, p_dials));
end $$;

-- ---------------------------------------------------------------- answers

create function turf.no(p_why text) returns jsonb language sql immutable set search_path = pg_catalog, pg_temp as $$ select jsonb_build_object('ok', false, 'why', p_why) $$;
create function turf.yes(p_more jsonb default '{}') returns jsonb language sql immutable set search_path = pg_catalog, pg_temp as $$ select jsonb_build_object('ok', true) || p_more $$;
-- Refuses a move from anywhere inside it. turf.act() undoes the move and answers with the reason. It may only name things the player can see.
create function turf.refuse(p_why text) returns void language plpgsql set search_path = pg_catalog, pg_temp as $$
begin raise exception using errcode = 'TF001', message = p_why; end $$;

-- ---------------------------------------------------------------- who is asking

-- The Discord id comes from the sign-in record. raw_user_meta_data can be edited by the player, so it decides nothing.
create function turf.my_discord() returns text language sql stable set search_path = pg_catalog, pg_temp as $$
  select i.provider_id from auth.identities i where i.user_id = auth.uid() and i.provider = 'discord' order by i.provider_id limit 1
$$;
create function turf.invited() returns boolean language sql stable set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from turf.guest_list g where g.discord_id = turf.my_discord())
$$;
create function turf.me() returns bigint language sql stable set search_path = pg_catalog, pg_temp as $$
  select id from turf.players where user_id = auth.uid()
$$;
create function turf.clean_name(p text) returns text language sql immutable set search_path = pg_catalog, pg_temp as $$
  select coalesce(nullif(left(btrim(regexp_replace(coalesce(p, ''),
    '[\u0001-\u001F\u007F-\u00A0\u00AD\u061C\u115F\u1160\u1680\u180E\u2000-\u200F\u2028-\u202F\u2060-\u206F\u3000\u3164\uFEFF]+', ' ', 'g')), 32), ''), 'Player')
$$;

-- ---------------------------------------------------------------- seasons

-- The first nightfall at least 12 hours away, or the one after p_after.
create function turf.next_night(p_after timestamptz, p_hour int) returns timestamptz language sql stable set search_path = pg_catalog, pg_temp as $$
  select min(t) from (select ((p_after at time zone 'America/Toronto')::date + d + make_time(p_hour, 0, 0)) at time zone 'America/Toronto' as t
    from generate_series(0, 2) d) n where t > p_after
$$;

-- Brings a player into an open season with what everybody starts with: four working creatures and the starting Tokens.
-- The first time that is one Rare and three Commons, one of each species of the home. Later only what is missing is added.
create function turf.outfit(p_player bigint, p_season bigint, p_home text, p_at timestamptz) returns void
language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare v_kin text[]; v_first boolean; v_rare int := 1 + turf.roll(4); v_start int; v_missing int; i int;
begin
  select array(select key from turf.species_facts s where s.habitat = h.habitat order by s.key) into strict v_kin from turf.home_facts h where h.key = p_home;
  select (dials ->> 'start_tokens')::int into strict v_start from turf.seasons where id = p_season;
  select starters_at is null into strict v_first from turf.players where id = p_player;

  update turf.creatures c set season_id = p_season, rests_until = null, legend = t.legend
  from turf.tier_facts t where t.key = c.tier and c.owner_id = p_player;
  -- Display pieces come back to work before anything new is given, so hiding three creatures earns nothing.
  select 4 - count(*) into v_missing from turf.creatures where owner_id = p_player and place = 'vault';
  if v_missing > 0 then
    update turf.creatures set place = 'vault' where id in (select id from turf.creatures where owner_id = p_player and place = 'display' order by id limit v_missing);
    select 4 - count(*) into v_missing from turf.creatures where owner_id = p_player and place = 'vault';
  end if;
  for i in 1 .. v_missing loop
    perform turf.new_creature(v_kin[i], case when v_first and i = v_rare then 'rare' else 'common' end, p_player, p_season, 'vault', p_given => true);
  end loop;
  perform turf.mint(p_player, greatest(0, v_start - (select balance from turf.purses where player_id = p_player)), case when v_first then 'starter' else 'top_up' end, p_season);
  if v_first then update turf.players set starters_at = p_at where id = p_player; end if;
end $$;

create function turf.sit(p_player bigint, p_season bigint, p_at timestamptz) returns text language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare v_home text;
begin
  v_home := turf.pick(array(select h.key from turf.home_facts h where not exists
    (select 1 from turf.seats s where s.season_id = p_season and s.home = h.key) order by h.key));
  insert into turf.seats (season_id, home, player_id) values (p_season, v_home, p_player);
  perform turf.outfit(p_player, p_season, v_home, p_at);
  return v_home;
end $$;

create function turf.open_season() returns bigint language sql volatile set search_path = pg_catalog, pg_temp as $$
  insert into turf.seasons (dials) select jsonb_object_agg(key, value) from turf.dials returning id
$$;

-- Each rival moves once a day, at a random time between p_from and half an hour before night.
create function turf.plan_turns(p_season bigint, p_from timestamptz) returns void language sql volatile set search_path = pg_catalog, pg_temp as $$
  update turf.seats t set turn_at = p_from + greatest(s.night_due - interval '30 minutes' - p_from, interval '0') * (turf.roll(10000) / 10000.0)
  from turf.seasons s, turf.players p where s.id = p_season and t.season_id = s.id and p.id = t.player_id and p.rival_key is not null
$$;

-- Fills the free seats with computer rivals and lays out the world.
create function turf.start_season(p_season bigint) returns void language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare v turf.seasons; v_at timestamptz; v_rival text; v_player bigint; r record; v_guard bigint;
begin
  select * into v from turf.seasons where id = p_season for no key update;
  if v.state is distinct from 'open' then perform turf.refuse('not_open'); end if;
  v_at := clock_timestamp();

  foreach v_rival in array array['vesper', 'marrow', 'halloran', 'sable', 'corrigan', 'thessaly'] loop
    exit when (select count(*) from turf.seats where season_id = p_season) >= 6;
    insert into turf.players (rival_key, name) values (v_rival, initcap(v_rival)) on conflict (rival_key) do nothing;
    select id into strict v_player from turf.players where rival_key = v_rival for no key update;
    insert into turf.purses (player_id) values (v_player) on conflict do nothing;
    update turf.players set starters_at = null where id = v_player; -- a rival starts fresh every season
    perform turf.sit(v_player, p_season, v_at);
  end loop;

  update turf.seasons set state = 'running', night = 1, started_at = v_at,
    night_due = turf.next_night(v_at + interval '12 hours', (v.dials ->> 'night_hour')::int) where id = p_season;
  insert into turf.lands (season_id, key, owner_id)
  select p_season, f.key, s.player_id from turf.land_facts f
  left join (select unnest(h.first_lands) as key, s.player_id from turf.seats s join turf.home_facts h on h.key = s.home where s.season_id = p_season) s on s.key = f.key;

  -- Two guards each, the least rare first, so nobody's best is risked for them.
  for r in select key, owner_id from turf.lands where season_id = p_season and owner_id is not null order by key loop
    select c.id into strict v_guard from turf.creatures c join turf.tier_facts t on t.key = c.tier
    where c.owner_id = r.owner_id and c.place = 'vault' order by t.rank, turf.fits(c.species, r.key) desc, c.id limit 1;
    update turf.creatures set place = 'guard', land = r.key, stood = 0 where id = v_guard;
    perform turf.set_plan_for(v_guard, null, v_at);
  end loop;
  for r in select key from turf.lands where season_id = p_season and owner_id is null order by key loop
    perform turf.new_creature(turf.fitting_species(r.key),
      turf.roll_tier(case when r.key = 'the-gate' then '{"rare": 70, "epic": 22, "crown": 8}'::jsonb else '{"common": 75, "rare": 20, "epic": 5}'::jsonb end), null, p_season, 'guard', r.key);
  end loop;
  for i in 1 .. 6 loop perform turf.add_stock(p_season, v.dials); end loop;
  for r in select key from turf.lands where season_id = p_season order by gen_random_uuid() limit 5 loop
    perform turf.new_creature(turf.fitting_species(r.key), turf.visitor_tier(r.key, v.dials), null, p_season, 'visit', r.key, p_leaves => 3);
  end loop;
  perform turf.plan_turns(p_season, v_at);
end $$;

-- ---------------------------------------------------------------- moves

-- Everything that is overdue, in order, as if it had happened on time. Slices 2 and 3 fill this in.
create function turf.catch_up(p_season turf.seasons, p_at timestamptz) returns turf.seasons language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
begin return p_season; end $$;

-- The caller's own creature, or a refusal. Says "missing" for somebody else's, so asking teaches nothing.
create function turf.mine(p_me bigint, p_args jsonb) returns turf.creatures language plpgsql stable set search_path = pg_catalog, pg_temp as $$
declare c turf.creatures;
begin
  select * into c from turf.creatures where id = (p_args ->> 'creature')::bigint and owner_id = p_me;
  if c.id is null then perform turf.refuse('not_yours'); end if;
  return c;
end $$;

-- Refuses while a creature is in a fight. Slice 2 fills this in.
create function turf.at_peace(p_creature bigint) returns void language plpgsql stable set search_path = pg_catalog, pg_temp as $$ begin end $$;

create function turf.unpost(p_creature bigint, p_place text) returns void language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
begin
  update turf.creatures set place = p_place, land = null, stood = null where id = p_creature;
  delete from turf.plans where creature_id = p_creature;
end $$;

create function turf.do_post(s turf.seasons, p_me bigint, p_at timestamptz, a jsonb) returns jsonb language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare c turf.creatures := turf.mine(p_me, a); v_land text := a ->> 'land'; v_plan text[]; v_old bigint; v_stood int;
begin
  if c.place not in ('vault', 'guard') then perform turf.refuse('wrong_place'); end if;
  perform turf.at_peace(c.id);
  if not exists (select 1 from turf.lands where season_id = s.id and key = v_land and owner_id = p_me) then perform turf.refuse('not_your_land'); end if;
  if jsonb_typeof(a -> 'plan') = 'array' then v_plan := array(select jsonb_array_elements_text(a -> 'plan')); end if;
  if v_plan is not null and not turf.good_plan(v_plan) then perform turf.refuse('bad_plan'); end if;
  v_stood := case when c.place = 'guard' and c.land = v_land then c.stood else s.night end; -- a new plan on the same land keeps it standing
  select id into v_old from turf.creatures where season_id = s.id and land = v_land and place = 'guard' and id <> c.id;
  if v_old is not null then perform turf.at_peace(v_old); perform turf.unpost(v_old, 'vault'); end if;
  update turf.creatures set place = 'guard', land = v_land, stood = v_stood where id = c.id;
  perform turf.set_plan_for(c.id, v_plan, p_at);
  return turf.yes(jsonb_build_object('stood', v_stood, 'plan', (select moves from turf.plans where creature_id = c.id)));
end $$;

create function turf.do_recall(s turf.seasons, p_me bigint, p_at timestamptz, a jsonb) returns jsonb language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare c turf.creatures := turf.mine(p_me, a);
begin
  if c.place <> 'guard' then perform turf.refuse('not_guarding'); end if;
  perform turf.at_peace(c.id);
  perform turf.unpost(c.id, 'vault');
  return turf.yes();
end $$;

create function turf.do_set_plan(s turf.seasons, p_me bigint, p_at timestamptz, a jsonb) returns jsonb language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare c turf.creatures := turf.mine(p_me, a); v_plan text[];
begin
  if c.place <> 'guard' then perform turf.refuse('not_guarding'); end if;
  if jsonb_typeof(a -> 'plan') = 'array' then v_plan := array(select jsonb_array_elements_text(a -> 'plan')); end if;
  if not turf.good_plan(v_plan) then perform turf.refuse('bad_plan'); end if;
  perform turf.set_plan_for(c.id, v_plan, p_at);
  return turf.yes();
end $$;

create function turf.do_show(s turf.seasons, p_me bigint, p_at timestamptz, a jsonb) returns jsonb language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare c turf.creatures := turf.mine(p_me, a);
begin
  if c.place not in ('vault', 'guard') then perform turf.refuse('wrong_place'); end if;
  perform turf.at_peace(c.id);
  if (select count(*) from turf.creatures where owner_id = p_me and place = 'display') >= 3 then perform turf.refuse('display_full'); end if;
  perform turf.unpost(c.id, 'display');
  return turf.yes();
end $$;

create function turf.do_unshow(s turf.seasons, p_me bigint, p_at timestamptz, a jsonb) returns jsonb language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare c turf.creatures := turf.mine(p_me, a);
begin
  if c.place <> 'display' then perform turf.refuse('not_on_display'); end if;
  if (select count(*) from turf.creatures where owner_id = p_me and place in ('vault', 'guard', 'listed')) >= 6 then perform turf.refuse('vault_full'); end if;
  perform turf.unpost(c.id, 'vault');
  return turf.yes();
end $$;

create function turf.step(p_fn text, s turf.seasons, p_me bigint, p_at timestamptz, a jsonb) returns jsonb language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
begin
  return case p_fn
    when 'post' then turf.do_post(s, p_me, p_at, a)
    when 'recall' then turf.do_recall(s, p_me, p_at, a)
    when 'set_plan' then turf.do_set_plan(s, p_me, p_at, a)
    when 'show' then turf.do_show(s, p_me, p_at, a)
    when 'unshow' then turf.do_unshow(s, p_me, p_at, a)
  end;
end $$;

-- Every move goes through here. The caller says who is moving; only turf_api decides that.
create function turf.act(p_me bigint, p_request uuid, p_fn text, p_args jsonb) returns jsonb language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare s turf.seasons; v_at timestamptz; v_old turf.requests; v jsonb; v_code text; v_message text;
begin
  if p_me is null then return turf.no('not_joined'); end if;
  if p_request is null then return turf.no('bad_request'); end if;
  select x.* into s from turf.seasons x join turf.seats t on t.season_id = x.id where t.player_id = p_me and x.state <> 'done' for no key update of x;
  if s.id is null then
    -- Between seasons only the display can change, under the player's own lock. Joining takes that lock too, so look again after it.
    perform 1 from turf.players where id = p_me for no key update;
    if exists (select 1 from turf.seats t join turf.seasons x on x.id = t.season_id where t.player_id = p_me and x.state <> 'done') then return turf.no('try_again'); end if;
  end if;
  v_at := clock_timestamp(); -- after the lock: now() is from before the wait

  select * into v_old from turf.requests where player_id = p_me and id = p_request;
  if found then return case when v_old.fn = p_fn and v_old.args = p_args then v_old.answer else turf.no('request_reused') end; end if;

  if s.id is null and p_fn not in ('show', 'unshow') then return turf.no('no_season'); end if;
  if s.state = 'open' then return turf.no('not_started'); end if;
  if s.state = 'paused' then return turf.no('paused'); end if;
  if s.id is not null then
    begin s := turf.catch_up(s, v_at);
    exception when others then -- a raw message could name a hidden plan. Everything is undone; an admin can pause the season
      raise log 'turf catch_up, season %: % %', s.id, sqlstate, sqlerrm;
      raise exception 'broken';
    end;
    if s.state = 'done' then return turf.no('season_over'); end if;
  end if;

  -- Its own block, so a refusal or a fault undoes the move but never what caught up above. Otherwise a night could be rolled twice.
  begin
    v := turf.step(p_fn, s, p_me, v_at, p_args);
    if v is null then raise exception 'no answer from %', p_fn; end if;
  exception
    when sqlstate 'TF001' then v := turf.no(sqlerrm);
    when others then
      get stacked diagnostics v_code = returned_sqlstate, v_message = message_text;
      insert into turf.faults (player_id, fn, args, code, message) values (p_me, p_fn, p_args - 'plan', v_code, v_message); -- we read these, and nobody reads a plan
      return turf.no('broken'); -- not stored under the request id, so trying again can work
  end;
  insert into turf.requests (player_id, id, fn, args, answer) values (p_me, p_request, p_fn, p_args, v);
  return v;
end $$;

-- ---------------------------------------------------------------- what a browser may call

create function turf_api.join() returns jsonb language plpgsql volatile security definer set search_path = pg_catalog, pg_temp as $$
declare s turf.seasons; v_at timestamptz; v_player bigint; v_home text;
begin
  if not turf.invited() then return turf.no('not_invited'); end if;
  select * into s from turf.seasons where state <> 'done' for no key update;
  if s.id is null then return turf.no('no_season'); end if;
  v_at := clock_timestamp();
  select t.home into v_home from turf.seats t where t.season_id = s.id and t.player_id = turf.me();
  if v_home is not null then return turf.yes(jsonb_build_object('home', v_home)); end if;
  if s.state <> 'open' then return turf.no('already_started'); end if;
  if (select count(*) from turf.seats where season_id = s.id) >= 6 then return turf.no('full'); end if;

  if exists (select 1 from turf.players where discord_id = turf.my_discord() and user_id <> auth.uid()) then return turf.no('other_login'); end if;
  insert into turf.players (user_id, discord_id, name)
  select auth.uid(), i.provider_id, turf.clean_name(coalesce(i.identity_data -> 'custom_claims' ->> 'global_name', i.identity_data ->> 'full_name', i.identity_data ->> 'name'))
  from auth.identities i where i.user_id = auth.uid() and i.provider = 'discord' order by i.provider_id limit 1
  on conflict (user_id) do nothing;
  select id into strict v_player from turf.players where user_id = auth.uid() for no key update;
  insert into turf.purses (player_id) values (v_player) on conflict do nothing;
  return turf.yes(jsonb_build_object('home', turf.sit(v_player, s.id, v_at)));
end $$;

create function turf_api.post(request uuid, creature bigint, land text, plan text[] default null) returns jsonb language sql volatile security definer set search_path = pg_catalog, pg_temp as $$
  select turf.act(turf.me(), request, 'post', jsonb_build_object('creature', creature, 'land', land, 'plan', to_jsonb(plan))) $$;
create function turf_api.recall(request uuid, creature bigint) returns jsonb language sql volatile security definer set search_path = pg_catalog, pg_temp as $$
  select turf.act(turf.me(), request, 'recall', jsonb_build_object('creature', creature)) $$;
create function turf_api.set_plan(request uuid, creature bigint, plan text[]) returns jsonb language sql volatile security definer set search_path = pg_catalog, pg_temp as $$
  select turf.act(turf.me(), request, 'set_plan', jsonb_build_object('creature', creature, 'plan', to_jsonb(plan))) $$;
create function turf_api.show(request uuid, creature bigint) returns jsonb language sql volatile security definer set search_path = pg_catalog, pg_temp as $$
  select turf.act(turf.me(), request, 'show', jsonb_build_object('creature', creature)) $$;
create function turf_api.unshow(request uuid, creature bigint) returns jsonb language sql volatile security definer set search_path = pg_catalog, pg_temp as $$
  select turf.act(turf.me(), request, 'unshow', jsonb_build_object('creature', creature)) $$;

-- What anybody may know about a creature. Everything the public sees about one goes through here.
create function turf.card(c turf.creatures) returns jsonb language sql stable set search_path = pg_catalog, pg_temp as $$
  select jsonb_build_object('id', c.id, 'species', c.species, 'name', c.name, 'nature', c.nature, 'parts', c.parts, 'mutation', c.mutation, 'tier', c.tier,
    'stats', c.stats, 'founder', c.founder, 'legend', c.legend, 'best_legend', c.best_legend, 'rests_until', c.rests_until, 'stood', c.stood, 'price', c.price, 'leaves_after', c.leaves_after)
$$;

-- The public world: the season being played, or the last one.
create function turf_api.world() returns jsonb language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
declare s turf.seasons;
begin
  if not turf.invited() then return turf.no('not_invited'); end if;
  select * into s from turf.seasons order by id desc limit 1;
  if s.id is null then return turf.no('no_season'); end if;
  return turf.yes(jsonb_build_object(
    'now', clock_timestamp(),
    'season', jsonb_build_object('id', s.id, 'state', s.state, 'night', s.night, 'night_due', s.night_due, 'dials', s.dials),
    'seats', (select coalesce(jsonb_agg(jsonb_build_object('player', p.id, 'name', p.name, 'home', t.home, 'rival', p.rival_key is not null, 'points', t.points,
        'display', (select coalesce(jsonb_agg(turf.card(c) order by c.id), '[]') from turf.creatures c where c.owner_id = p.id and c.place = 'display')) order by t.home), '[]')
      from turf.seats t join turf.players p on p.id = t.player_id where t.season_id = s.id),
    'lands', (select coalesce(jsonb_agg(jsonb_build_object('key', l.key, 'owner', l.owner_id, 'wall', l.wall, 'walled', l.walled,
        'guard', (select turf.card(c) from turf.creatures c where c.season_id = s.id and c.land = l.key and c.place = 'guard'),
        'visitor', (select turf.card(c) from turf.creatures c where c.season_id = s.id and c.land = l.key and c.place = 'visit')) order by l.key), '[]')
      from turf.lands l where l.season_id = s.id),
    'market', (select coalesce(jsonb_agg(turf.card(c) || jsonb_build_object('seller', c.owner_id) order by c.id), '[]')
      from turf.creatures c where c.season_id = s.id and c.place in ('stock', 'listed'))
  ));
end $$;

-- What only the caller may know: Tokens, the Vault and their own guards' plans.
create function turf_api.mine() returns jsonb language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
declare v_me bigint := turf.me();
begin
  if v_me is null then return turf.no(case when turf.invited() then 'not_joined' else 'not_invited' end); end if;
  return turf.yes(jsonb_build_object(
    'player', v_me, 'name', (select name from turf.players where id = v_me),
    'tokens', (select balance from turf.purses where player_id = v_me),
    'home', (select t.home from turf.seats t join turf.seasons x on x.id = t.season_id where t.player_id = v_me and x.state <> 'done'),
    'creatures', (select coalesce(jsonb_agg(turf.card(c) || jsonb_build_object('place', c.place, 'land', c.land, 'given', c.given,
        'plan', (select to_jsonb(p.moves) from turf.plans p where p.creature_id = c.id)) order by c.id), '[]') from turf.creatures c where c.owner_id = v_me)
  ));
end $$;

-- ---------------------------------------------------------------- access

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'turf' loop execute format('alter table turf.%I enable row level security', t); end loop;
end $$;
revoke all on all tables in schema turf from public, anon, authenticated, service_role;
revoke all on all sequences in schema turf from public, anon, authenticated, service_role;
-- Postgres lets everybody run a new function unless told otherwise, so each turf migration ends with this. A test compares the result with the contract.
revoke all on all functions in schema turf, turf_api from public, anon, authenticated, service_role;
grant execute on function turf_api.join(), turf_api.world(), turf_api.mine(), turf_api.post(uuid, bigint, text, text[]), turf_api.recall(uuid, bigint),
  turf_api.set_plan(uuid, bigint, text[]), turf_api.show(uuid, bigint), turf_api.unshow(uuid, bigint) to authenticated;
