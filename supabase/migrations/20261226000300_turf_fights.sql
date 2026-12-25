-- The turf war, slice 2: marches and whole fights, resolved here one round at a time.
-- Contract: docs/state/SERVER.md. The sums are the prototype's (prototypes/war/rules.js, prototypes/turf/fight.js); a test compares them.

-- ---------------------------------------------------------------- tables

create table turf.marches (
  id bigint generated always as identity primary key,
  season_id bigint not null, night int not null check (night between 1 and 7), at timestamptz not null,
  player_id bigint not null, creature_id bigint not null references turf.creatures (id),
  land text not null, what text not null check (what in ('attack', 'hunt')),
  foe_owner bigint references turf.players (id), -- whose land it was; null for wild land
  walked boolean not null default false, -- nobody was guarding
  foreign key (season_id, land) references turf.lands (season_id, key),
  foreign key (season_id, player_id) references turf.seats (season_id, player_id),
  check (what = 'attack' or not walked)
);
create index marches_player_idx on turf.marches (player_id, at desc);
create index marches_land_idx on turf.marches (season_id, land, night);
create index marches_creature_idx on turf.marches (creature_id);
create index marches_foe_idx on turf.marches (foe_owner);

-- Both sides are copied when the fight starts, so nothing done meanwhile changes it.
create table turf.fights (
  id bigint generated always as identity primary key,
  march_id bigint not null unique references turf.marches (id),
  season_id bigint not null references turf.seasons (id), player_id bigint not null references turf.players (id),
  attacker_id bigint not null references turf.creatures (id), foe_id bigint not null references turf.creatures (id),
  attacker_species text not null, attacker_stats int[] not null, foe_species text not null, foe_stats int[] not null,
  edge int not null check (edge between 0 and 40), plan text[] not null check (turf.good_plan(plan)),
  cards jsonb not null, -- both creatures as everybody saw them at the start; looking them up later would show where they are now
  tell text check (tell in ('strike', 'block', 'trick')), peek_round int check (peek_round between 1 and 3),
  started_at timestamptz not null, deadline timestamptz not null,
  settled_at timestamptz, won boolean, lapsed boolean not null default false,
  check (attacker_id <> foe_id), check ((settled_at is null) = (won is null)), check (not lapsed or won is false)
);
create unique index fights_one_open on turf.fights (player_id) where settled_at is null;
create index fights_season_idx on turf.fights (season_id, settled_at);
create index fights_attacker_idx on turf.fights (attacker_id);
create index fights_foe_idx on turf.fights (foe_id);

-- One row per creature in an open fight, on either side of it. The key is what stops a creature being in two.
create table turf.fighters (creature_id bigint primary key references turf.creatures (id), fight_id bigint not null references turf.fights (id));
create index fighters_fight_idx on turf.fighters (fight_id);

create table turf.rounds (
  fight_id bigint not null references turf.fights (id), round int not null check (round between 1 and 3),
  attack text not null check (attack in ('strike', 'block', 'trick')), guard text not null check (guard in ('strike', 'block', 'trick')),
  primary key (fight_id, round)
);

-- Things there is a limit on: a Signal Hill look, and later the items.
create table turf.uses (
  id bigint generated always as identity primary key,
  season_id bigint not null, night int not null check (night between 1 and 7), at timestamptz not null, player_id bigint not null,
  what text not null check (what in ('peek', 'tonic', 'lure', 'wall', 'stock', 'bought', 'trade')),
  creature_id bigint references turf.creatures (id), land text,
  foreign key (season_id, player_id) references turf.seats (season_id, player_id), foreign key (season_id, land) references turf.lands (season_id, key)
);
create index uses_player_idx on turf.uses (season_id, player_id, what, night);
create index uses_creature_idx on turf.uses (creature_id);

-- What everybody may read about what happened. Creatures are copied as they were.
create table turf.feed (
  id bigint generated always as identity primary key,
  season_id bigint not null references turf.seasons (id), night int not null, at timestamptz not null,
  kind text not null check (kind in ('take', 'walk', 'hold', 'wall', 'hunt', 'flee', 'visit', 'night', 'sold', 'end')),
  player_id bigint references turf.players (id), land text, data jsonb not null default '{}'
);
create index feed_season_idx on turf.feed (season_id, id desc);
create index feed_player_idx on turf.feed (player_id);

-- ---------------------------------------------------------------- the sums

-- Points a move is worth if it wins, before the myths that depend on the fight.
create function turf.worth(p_me text, p_stats int[], p_move text, p_foe text) returns int language sql stable set search_path = pg_catalog, pg_temp as $$
  with d as (select case p_move when 'strike' then s.domains[1] when 'trick' then s.domains[2] end as mine from turf.species_facts s where s.key = p_me),
  n as (select coalesce(sum((exists (select 1 from turf.domain_facts x where x.winner = d.mine and x.loser = u.f))::int
      - (exists (select 1 from turf.domain_facts x where x.winner = u.f and x.loser = d.mine))::int), 0) as net
    from d, turf.species_facts t, unnest(t.domains) u(f) where t.key = p_foe)
  select round(2 * p_stats[case p_move when 'strike' then 1 when 'block' then 2 else 3 end] * case
    when p_move = 'block' then 1 when p_foe = 'omen' and net > 0 then 1 when p_me = 'seraph' and net > 0 then 2
    when net = -2 then 0.6 when net = -1 then 0.75 when net = 0 then 1 when net = 1 then 1.4 else 1.75 end)::int from n
$$;

-- Plays the given rounds from the start and says how it stands. Side 0 attacks, side 1 guards.
create function turf.play(p_a text, p_a_stats int[], p_g text, p_g_stats int[], p_edge int, p_attack text[], p_guard text[]) returns jsonb
language plpgsql stable set search_path = pg_catalog, pg_temp as $$
declare who text[] := array[p_a, p_g]; score int[]; won int[] := array[0, 0]; lost int[] := array[0, 0]; v int[]; m text[];
  w int; l int; last int; eyes int; pts numeric; myths text[]; rounds jsonb := '[]'; v_start int[]; i int;
begin
  score := array[p_a_stats[4] + case p_a when 'ananta' then 3 when 'talaria' then 2 else 0 end,
    p_g_stats[4] + case p_g when 'ananta' then 3 when 'talaria' then 2 else 0 end + p_edge];
  v_start := score;
  for i in 1 .. coalesce(cardinality(p_attack), 0) loop
    m := array[p_attack[i], p_guard[i]];
    v := array[turf.worth(p_a, p_a_stats, m[1], p_g), turf.worth(p_g, p_g_stats, m[2], p_a)];
    w := null; pts := 0; myths := '{}';
    if m[1] <> m[2] then
      w := case when (m[1], m[2]) in (('strike', 'trick'), ('trick', 'block'), ('block', 'strike')) then 1 else 2 end; pts := v[w];
    elsif (p_a = 'ophan') <> (p_g = 'ophan') then
      eyes := case when p_a = 'ophan' then 1 else 2 end; w := eyes; pts := greatest(3, v[eyes] - v[3 - eyes]);
    elsif v[1] <> v[2] then
      w := case when v[1] > v[2] then 1 else 2 end; pts := abs(v[1] - v[2]);
    end if;
    if w is not null then
      l := 3 - w;
      if who[w] = 'filament' and won[w] = 0 then pts := pts * 1.5; myths := myths || 'filament'::text; end if;
      if who[w] = 'lerna' and last = l then pts := pts * 1.5; myths := myths || 'lerna'::text; end if;
      if who[w] = 'fafnir' and won[w] > 0 then pts := pts + 4 * won[w]; myths := myths || 'fafnir'::text; end if;
      if who[w] = 'kraken' and i = 3 then pts := pts * 1.5; myths := myths || 'kraken'::text; end if;
      if who[w] = 'ammit' and score[w] < score[l] then pts := pts + 3; myths := myths || 'ammit'::text; end if;
      if who[w] = 'ares' and m[w] = 'strike' then pts := pts + 4; myths := myths || 'ares'::text; end if;
      if who[l] = 'gaja' and lost[l] = 0 then pts := pts * 0.67; myths := myths || 'gaja'::text; end if;
      if who[l] = 'sphinx' and m[w] = any ((case w when 1 then p_attack else p_guard end)[1 : i - 1]) then pts := pts * 0.5; myths := myths || 'sphinx'::text; end if;
      if who[l] = 'sirocco' and m[w] = 'block' then pts := pts * 0.5; myths := myths || 'sirocco'::text; end if;
      if who[l] = 'hart' and pts > 12 then pts := 12; myths := myths || 'hart'::text; end if;
      pts := round(pts); score[w] := score[w] + pts; won[w] := won[w] + 1; lost[l] := lost[l] + 1;
    end if;
    last := w;
    rounds := rounds || jsonb_build_object('moves', to_jsonb(m), 'winner', w - 1, 'points', pts::int, 'myths', to_jsonb(myths));
  end loop;
  return jsonb_build_object('start', to_jsonb(v_start), 'score', to_jsonb(score), 'rounds', rounds);
end $$;

-- Nightfalls each side has to wait for. A guard or visitor that isn't beaten doesn't tire, whoever attacked it.
create function turf.rest_nights(p_a text, p_a_tier text, p_g text, p_g_tier text, p_won boolean) returns int[] language sql stable set search_path = pg_catalog, pg_temp as $$
  select case when p_won then array[1 + a.rest + (p_g = 'mandrake')::int, 1 + g.rest] else array[2 + a.rest - (p_a = 'talaria')::int, 0] end
  from turf.tier_facts a, turf.tier_facts g where a.key = p_a_tier and g.key = p_g_tier
$$;
-- The nightfall that many nights away, and never less than 12 hours after the march.
create function turf.rest_until(s turf.seasons, p_nights int, p_march timestamptz) returns timestamptz language sql stable set search_path = pg_catalog, pg_temp as $$
  select case when p_nights > 0 then greatest(((s.night_due at time zone 'America/Toronto') + make_interval(days => p_nights - 1)) at time zone 'America/Toronto', p_march + interval '12 hours') end
$$;

-- ---------------------------------------------------------------- what can be marched on

create or replace function turf.at_peace(p_creature bigint) returns void language plpgsql stable set search_path = pg_catalog, pg_temp as $$
begin if exists (select 1 from turf.fighters where creature_id = p_creature) then perform turf.refuse('in_fight'); end if; end $$;

create function turf.reaches(p_season bigint, p_player bigint, p_land text) returns boolean language sql stable set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from turf.land_links k join turf.lands l on l.season_id = p_season and l.key = k.a and l.owner_id = p_player where k.b = p_land)
    or not exists (select 1 from turf.lands where season_id = p_season and owner_id = p_player)
$$;

-- Tries used on a land today, and whether it is closed: taken, walked into, a wall fell, or two tries used.
-- A clock that ran out uses a try only if two rounds were played.
create function turf.land_closed(p_season bigint, p_night int, p_land text) returns boolean language sql stable set search_path = pg_catalog, pg_temp as $$
  select coalesce(bool_or(m.walked or f.won), false)
    or count(*) filter (where not coalesce(f.lapsed, false) or (select count(*) from turf.rounds r where r.fight_id = f.id) >= 2) >= 2
  from turf.marches m left join turf.fights f on f.march_id = m.id
  where m.season_id = p_season and m.night = p_night and m.land = p_land and m.what = 'attack'
$$;

create function turf.edge_of(c turf.creatures, p_at timestamptz) returns int language sql stable set search_path = pg_catalog, pg_temp as $$
  select case when c.owner_id is null then 8 when c.rests_until > p_at then 6 when turf.fits(c.species, c.land) then 18 else 12 end
$$;

-- ---------------------------------------------------------------- the fight, as its attacker sees it

-- Never the plan. The tell only after round two; a Signal Hill look only for the round it was used on.
create function turf.fight_view(p_fight bigint) returns jsonb language sql stable set search_path = pg_catalog, pg_temp as $$
  select jsonb_build_object('id', f.id, 'land', m.land, 'what', m.what, 'edge', f.edge, 'deadline', f.deadline,
      'tell', f.tell, 'peek', case when f.peek_round is not null then jsonb_build_object('round', f.peek_round, 'move', f.plan[f.peek_round]) end,
      'settled', f.settled_at is not null, 'won', f.won, 'lapsed', f.lapsed)
    || f.cards || turf.play(f.attacker_species, f.attacker_stats, f.foe_species, f.foe_stats, f.edge, r.attack, r.guard)
  from turf.fights f join turf.marches m on m.id = f.march_id
  cross join lateral (select array_agg(attack order by round) as attack, array_agg(guard order by round) as guard from turf.rounds where fight_id = f.id) r
  where f.id = p_fight
$$;

create function turf.tell_all(s turf.seasons, p_at timestamptz, p_kind text, p_player bigint, p_land text, p_data jsonb) returns void language sql set search_path = pg_catalog, pg_temp as $$
  insert into turf.feed (season_id, night, at, kind, player_id, land, data) values (s.id, s.night, p_at, p_kind, p_player, p_land, p_data)
$$;

-- ---------------------------------------------------------------- endings

-- A creature with no room to go to: a Founder returns to the wild, any other to the market. Nobody is paid for it.
create function turf.let_go(s turf.seasons, p_creature bigint) returns void language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare c turf.creatures;
begin
  delete from turf.plans where creature_id = p_creature;
  select * into strict c from turf.creatures where id = p_creature;
  if c.founder is not null then
    update turf.creatures set owner_id = null, season_id = null, place = 'gone', land = null, stood = null, price = null, leaves_after = null, rests_until = null, given = false where id = p_creature;
    return;
  end if;
  update turf.creatures set place = 'gone', price = null where id in
    (select id from turf.creatures where season_id = s.id and place = 'stock' order by stocked_at, id limit greatest(0, (select count(*) from turf.creatures where season_id = s.id and place = 'stock') - 7));
  update turf.creatures set owner_id = null, place = 'stock', stocked_at = clock_timestamp(), price = turf.price_of(c.tier, s.dials), land = null, stood = null, leaves_after = null, rests_until = null, given = false where id = p_creature;
end $$;

-- A creature changes sides: to the Vault, or on display, or let go. Its legend starts over and it is nobody's gift any more.
create function turf.join_side(s turf.seasons, p_creature bigint, p_player bigint, p_rests timestamptz) returns text language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare v_place text;
begin
  delete from turf.plans where creature_id = p_creature;
  v_place := case when (select count(*) from turf.creatures where owner_id = p_player and place in ('vault', 'guard', 'listed')) < 6 then 'vault'
    when (select count(*) from turf.creatures where owner_id = p_player and place = 'display') < 3 then 'display' else 'let go' end;
  update turf.creatures c set legend = t.legend, given = false, rests_until = greatest(c.rests_until, p_rests) from turf.tier_facts t where t.key = c.tier and c.id = p_creature;
  if v_place = 'let go' then perform turf.let_go(s, p_creature);
  else update turf.creatures set owner_id = p_player, season_id = s.id, place = v_place, land = null, stood = null, price = null, leaves_after = null where id = p_creature; end if;
  return v_place;
end $$;

-- Ends a fight once: land, creature, wall, rest and feed together. p_at is when it ended, which for a lapsed clock is the deadline.
create function turf.settle(s turf.seasons, p_fight bigint, p_at timestamptz, p_lapsed boolean) returns void language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare f turf.fights; m turf.marches; a turf.creatures; g turf.creatures; r jsonb; v_won boolean; v_rest int[]; v_wall boolean := false; v_kind text; v_place text; v_data jsonb;
begin
  select * into strict f from turf.fights where id = p_fight;
  if f.settled_at is not null then return; end if;
  select * into strict m from turf.marches where id = f.march_id;
  select * into strict a from turf.creatures where id = f.attacker_id;
  select * into strict g from turf.creatures where id = f.foe_id;
  select turf.play(f.attacker_species, f.attacker_stats, f.foe_species, f.foe_stats, f.edge, array_agg(attack order by round), array_agg(guard order by round)) into r from turf.rounds where fight_id = f.id;
  v_won := not p_lapsed and (r -> 'score' ->> 0)::int > (r -> 'score' ->> 1)::int;
  v_rest := turf.rest_nights(a.species, a.tier, g.species, g.tier, v_won);
  v_data := f.cards || jsonb_build_object('from', m.foe_owner, 'edge', f.edge, 'lapsed', p_lapsed) || r;

  update turf.fights set settled_at = p_at, won = v_won, lapsed = p_lapsed where id = f.id;
  delete from turf.fighters where fight_id = f.id;
  update turf.creatures set rests_until = greatest(rests_until, turf.rest_until(s, v_rest[1], m.at)) where id = a.id;

  if v_won and m.what = 'attack' then
    update turf.lands set wall = false where season_id = s.id and key = m.land and wall;
    v_wall := found;
    if not v_wall then update turf.lands set owner_id = f.player_id where season_id = s.id and key = m.land; end if;
  end if;
  if v_won and not v_wall then
    v_place := turf.join_side(s, g.id, f.player_id, turf.rest_until(s, v_rest[2], m.at));
    v_kind := case m.what when 'attack' then 'take' else 'hunt' end;
  else
    if v_won then update turf.creatures set rests_until = greatest(rests_until, turf.rest_until(s, v_rest[2], m.at)) where id = g.id; end if;
    -- Knowing the old plan is worth nothing now, unless its owner chose a new one while the fight was on.
    if not exists (select 1 from turf.plans where creature_id = g.id and by_owner and set_at > f.started_at) then perform turf.set_plan_for(g.id, null, p_at); end if;
    v_kind := case when v_wall then 'wall' when m.what = 'attack' then 'hold' else 'flee' end;
  end if;
  perform turf.tell_all(s, p_at, v_kind, f.player_id, m.land, v_data || jsonb_build_object('went_to', case when v_place = 'let go' then 'let go' end));
end $$;

-- ---------------------------------------------------------------- moves

create function turf.do_march(s turf.seasons, p_me bigint, p_at timestamptz, a jsonb) returns jsonb language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare c turf.creatures := turf.mine(p_me, a); v_land text := a ->> 'land'; v_what text := a ->> 'what'; l turf.lands; g turf.creatures; v_march bigint; v_fight bigint; v_wait timestamptz;
begin
  if c.place not in ('vault', 'guard') then perform turf.refuse('wrong_place'); end if;
  if v_what is null or v_what not in ('attack', 'hunt') then perform turf.refuse('bad_request'); end if;
  if p_at >= s.night_due - interval '5 minutes' then perform turf.refuse('too_late'); end if;
  if exists (select 1 from turf.fights where player_id = p_me and settled_at is null) then perform turf.refuse('finish_your_fight'); end if;
  perform turf.at_peace(c.id);
  if c.rests_until > p_at then perform turf.refuse('tired'); end if;
  if exists (select 1 from turf.uses where season_id = s.id and night = s.night and creature_id = c.id and what in ('stock', 'bought', 'trade')) then perform turf.refuse('just_arrived'); end if;
  if (select count(*) from turf.marches where season_id = s.id and night = s.night and creature_id = c.id)
    > (select count(*) from turf.uses where season_id = s.id and night = s.night and creature_id = c.id and what = 'tonic') then perform turf.refuse('already_marched'); end if;
  if (select count(*) from turf.marches where season_id = s.id and night = s.night and player_id = p_me) >= 3 then perform turf.refuse('no_marches_left'); end if;
  if (select count(*) from turf.marches where player_id = p_me and at > p_at - interval '12 hours') >= 3 then perform turf.refuse('three_in_twelve_hours'); end if;

  select * into l from turf.lands where season_id = s.id and key = v_land;
  if l.key is null then perform turf.refuse('no_such_land'); end if;
  if v_what = 'attack' then
    if l.owner_id = p_me then perform turf.refuse('your_land'); end if;
    if exists (select 1 from turf.marches where season_id = s.id and night = s.night and player_id = p_me and land = v_land and what = 'attack') then perform turf.refuse('already_tried'); end if;
    if turf.land_closed(s.id, s.night, v_land) then perform turf.refuse('closed_today'); end if;
  end if;
  if l.owner_id is distinct from p_me and not turf.reaches(s.id, p_me, v_land) then perform turf.refuse('out_of_reach'); end if;
  select * into g from turf.creatures where season_id = s.id and land = v_land and place = case v_what when 'attack' then 'guard' else 'visit' end;
  if v_what = 'hunt' then
    if g.id is null then perform turf.refuse('no_visitor'); end if;
    if exists (select 1 from turf.marches where season_id = s.id and night = s.night and land = v_land and what = 'hunt') then perform turf.refuse('hunted_today'); end if;
  end if;
  if g.id is not null and exists (select 1 from turf.fighters where creature_id = g.id) then perform turf.refuse('foe_in_fight'); end if;

  insert into turf.marches (season_id, night, at, player_id, creature_id, land, what, foe_owner, walked)
  values (s.id, s.night, p_at, p_me, c.id, v_land, v_what, l.owner_id, g.id is null) returning id into v_march;
  if g.id is null then
    update turf.lands set owner_id = p_me, wall = false where season_id = s.id and key = v_land; -- a wall protects a guard, not an empty land
    perform turf.tell_all(s, p_at, 'walk', p_me, v_land, jsonb_build_object('attacker', turf.card(c), 'from', l.owner_id));
    return turf.yes(jsonb_build_object('walked', true));
  end if;
  insert into turf.fights (march_id, season_id, player_id, attacker_id, foe_id, attacker_species, attacker_stats, foe_species, foe_stats, edge, plan, cards, started_at, deadline)
  select v_march, s.id, p_me, c.id, g.id, c.species, c.stats, g.species, g.stats, turf.edge_of(g, p_at), p.moves, jsonb_build_object('attacker', turf.card(c), 'foe', turf.card(g)), p_at, p_at + interval '3 minutes 3 seconds'
  from turf.plans p where p.creature_id = g.id returning id into strict v_fight;
  insert into turf.fighters (creature_id, fight_id) values (c.id, v_fight), (g.id, v_fight);
  return turf.yes(jsonb_build_object('fight', turf.fight_view(v_fight)));
end $$;

create function turf.do_play_round(s turf.seasons, p_me bigint, p_at timestamptz, a jsonb) returns jsonb language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare f turf.fights; v_round int := (a ->> 'round')::int; v_move text := a ->> 'move'; v_done int; v_old text; v_not text[];
begin
  select * into f from turf.fights where id = (a ->> 'fight')::bigint and player_id = p_me;
  if f.id is null then perform turf.refuse('no_fight'); end if;
  select attack into v_old from turf.rounds where fight_id = f.id and round = v_round;
  if v_old = v_move then return turf.yes(jsonb_build_object('fight', turf.fight_view(f.id))); end if; -- the reply got lost and the phone asks again
  if v_old is not null then perform turf.refuse('round_played'); end if;
  if f.settled_at is not null then return turf.no('clock_ran_out') || jsonb_build_object('fight', turf.fight_view(f.id)); end if;
  select count(*) into v_done from turf.rounds where fight_id = f.id;
  if v_round is distinct from v_done + 1 then perform turf.refuse('wrong_round'); end if;
  if v_move is null or v_move not in ('strike', 'block', 'trick') then perform turf.refuse('bad_move'); end if;
  insert into turf.rounds (fight_id, round, attack, guard) values (f.id, v_round, v_move, f.plan[v_round]);
  if v_round = 2 then -- one of the two moves the guard is not about to make; rolled once and kept
    update turf.fights set tell = turf.pick(array_remove(array['strike', 'block', 'trick'], f.plan[3])) where id = f.id;
  elsif v_round = 3 then perform turf.settle(s, f.id, p_at, false); end if;
  return turf.yes(jsonb_build_object('fight', turf.fight_view(f.id)));
end $$;

create function turf.do_peek(s turf.seasons, p_me bigint, p_at timestamptz, a jsonb) returns jsonb language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare f turf.fights;
begin
  select * into f from turf.fights where id = (a ->> 'fight')::bigint and player_id = p_me and settled_at is null;
  if f.id is null then perform turf.refuse('no_fight'); end if;
  if not exists (select 1 from turf.lands where season_id = s.id and key = 'signal-hill' and owner_id = p_me) then perform turf.refuse('not_your_land'); end if;
  if exists (select 1 from turf.uses where season_id = s.id and night = s.night and player_id = p_me and what = 'peek') then perform turf.refuse('used_today'); end if;
  insert into turf.uses (season_id, night, at, player_id, what, land) values (s.id, s.night, p_at, p_me, 'peek', 'signal-hill');
  update turf.fights set peek_round = 1 + (select count(*) from turf.rounds where fight_id = f.id) where id = f.id;
  return turf.yes(jsonb_build_object('fight', turf.fight_view(f.id)));
end $$;

create or replace function turf.step(p_fn text, s turf.seasons, p_me bigint, p_at timestamptz, a jsonb) returns jsonb language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
begin
  return case p_fn
    when 'post' then turf.do_post(s, p_me, p_at, a)
    when 'recall' then turf.do_recall(s, p_me, p_at, a)
    when 'set_plan' then turf.do_set_plan(s, p_me, p_at, a)
    when 'show' then turf.do_show(s, p_me, p_at, a)
    when 'unshow' then turf.do_unshow(s, p_me, p_at, a)
    when 'march' then turf.do_march(s, p_me, p_at, a)
    when 'play_round' then turf.do_play_round(s, p_me, p_at, a)
    when 'peek' then turf.do_peek(s, p_me, p_at, a)
  end;
end $$;

-- Fights whose clock ran out, each as of its own deadline. Slice 3 adds the nights.
create or replace function turf.catch_up(p_season turf.seasons, p_at timestamptz) returns turf.seasons language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare r record;
begin
  for r in select id, deadline from turf.fights where season_id = p_season.id and settled_at is null and deadline < p_at order by deadline, id loop
    perform turf.settle(p_season, r.id, r.deadline, true);
  end loop;
  return p_season;
end $$;

create function turf_api.march(request uuid, creature bigint, land text, what text) returns jsonb language sql volatile security definer set search_path = pg_catalog, pg_temp as $$
  select turf.act(turf.me(), request, 'march', jsonb_build_object('creature', creature, 'land', land, 'what', what)) $$;
create function turf_api.play_round(request uuid, fight bigint, round int, move text) returns jsonb language sql volatile security definer set search_path = pg_catalog, pg_temp as $$
  select turf.act(turf.me(), request, 'play_round', jsonb_build_object('fight', fight, 'round', round, 'move', move)) $$;
create function turf_api.peek(request uuid, fight bigint) returns jsonb language sql volatile security definer set search_path = pg_catalog, pg_temp as $$
  select turf.act(turf.me(), request, 'peek', jsonb_build_object('fight', fight)) $$;

-- ---------------------------------------------------------------- the reads, with fights in them

create function turf.see_world() returns jsonb language plpgsql stable set search_path = pg_catalog, pg_temp as $$
declare s turf.seasons;
begin
  select * into s from turf.seasons order by id desc limit 1;
  if s.id is null then return turf.no('no_season'); end if;
  return turf.yes(jsonb_build_object(
    'now', clock_timestamp(), 'last_season', (select max(id) from turf.seasons where state = 'done'),
    'season', jsonb_build_object('id', s.id, 'state', s.state, 'night', s.night, 'night_due', s.night_due, 'dials', s.dials),
    'seats', (select coalesce(jsonb_agg(jsonb_build_object('player', p.id, 'name', p.name, 'home', t.home, 'rival', p.rival_key is not null, 'points', t.points,
        'display', (select coalesce(jsonb_agg(turf.card(c) order by c.id), '[]') from turf.creatures c where c.owner_id = p.id and c.place = 'display')) order by t.home), '[]')
      from turf.seats t join turf.players p on p.id = t.player_id where t.season_id = s.id),
    'lands', (select coalesce(jsonb_agg(jsonb_build_object('key', l.key, 'owner', l.owner_id, 'wall', l.wall, 'walled', l.walled,
        'closed', turf.land_closed(s.id, s.night, l.key),
        'lured', exists (select 1 from turf.uses u where u.season_id = s.id and u.night = s.night and u.land = l.key and u.what = 'lure'),
        'hunted', exists (select 1 from turf.marches m where m.season_id = s.id and m.night = s.night and m.land = l.key and m.what = 'hunt'),
        'guard', (select turf.card(c) from turf.creatures c where c.season_id = s.id and c.land = l.key and c.place = 'guard'),
        'visitor', (select turf.card(c) from turf.creatures c where c.season_id = s.id and c.land = l.key and c.place = 'visit')) order by l.key), '[]')
      from turf.lands l where l.season_id = s.id),
    -- Who, where and until when. The rounds are the attacker's until it is over.
    'fights', (select coalesce(jsonb_agg(jsonb_build_object('player', f.player_id, 'land', m.land, 'what', m.what, 'attacker', f.attacker_id, 'foe', f.foe_id, 'deadline', f.deadline) order by f.id), '[]')
      from turf.fights f join turf.marches m on m.id = f.march_id where f.season_id = s.id and f.settled_at is null),
    'market', (select coalesce(jsonb_agg(turf.card(c) || jsonb_build_object('seller', c.owner_id) order by c.id), '[]')
      from turf.creatures c where c.season_id = s.id and c.place in ('stock', 'listed')),
    'feed', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'night', x.night, 'at', x.at, 'kind', x.kind, 'player', x.player_id, 'land', x.land) || x.data order by x.id desc), '[]')
      from (select * from turf.feed where season_id = s.id order by id desc limit 60) x)
  ));
end $$;

-- Older news, for scrolling back. world() has the newest.
create function turf_api.feed(before bigint) returns jsonb language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select case when turf.invited() then turf.yes(jsonb_build_object('feed',
    (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'night', x.night, 'at', x.at, 'kind', x.kind, 'player', x.player_id, 'land', x.land) || x.data order by x.id desc), '[]')
      from (select f.* from turf.feed f where f.season_id = (select max(id) from turf.seasons) and f.id < feed.before order by f.id desc limit 60) x)))
    else turf.no('not_invited') end
$$;

create or replace function turf_api.world() returns jsonb language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select case when turf.invited() then turf.see_world() else turf.no('not_invited') end
$$;

create or replace function turf_api.mine() returns jsonb language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
declare v_me bigint := turf.me(); s turf.seasons;
begin
  if v_me is null then return turf.no(case when turf.invited() then 'not_joined' else 'not_invited' end); end if;
  select x.* into s from turf.seats t join turf.seasons x on x.id = t.season_id where t.player_id = v_me and x.state <> 'done';
  return turf.yes(jsonb_build_object(
    'player', v_me, 'name', (select name from turf.players where id = v_me),
    'tokens', (select balance from turf.purses where player_id = v_me),
    'home', (select home from turf.seats where season_id = s.id and player_id = v_me),
    'marches', (select coalesce(jsonb_agg(jsonb_build_object('at', at, 'creature', creature_id, 'land', land, 'what', what) order by at), '[]')
      from turf.marches where player_id = v_me and season_id = s.id and (night = s.night or at > clock_timestamp() - interval '12 hours')),
    'peeked', exists (select 1 from turf.uses where player_id = v_me and season_id = s.id and night = s.night and what = 'peek'),
    'fight', (select turf.fight_view(id) from turf.fights where player_id = v_me and settled_at is null),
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
revoke all on all functions in schema turf from public, anon, authenticated, service_role;
revoke all on function turf_api.march(uuid, bigint, text, text), turf_api.play_round(uuid, bigint, int, text), turf_api.peek(uuid, bigint), turf_api.feed(bigint) from public, anon, authenticated, service_role;
grant execute on function turf_api.march(uuid, bigint, text, text), turf_api.play_round(uuid, bigint, int, text), turf_api.peek(uuid, bigint), turf_api.feed(bigint) to authenticated;
