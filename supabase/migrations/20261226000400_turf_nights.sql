-- The turf war, slice 3: nights, visitors, points and pay, the three items, the market's own stock, the end of a season and the next one.
-- Contract: docs/state/SERVER.md. Numbers: docs/state/ECONOMY.md.

create table turf.nights (
  season_id bigint not null references turf.seasons (id), night int not null check (night between 1 and 7),
  fell_at timestamptz not null, ran_at timestamptz not null default clock_timestamp(), -- when it should have run, and when it did
  points jsonb not null, pay jsonb not null, -- by player
  primary key (season_id, night) -- the second run of a night stops here
);

-- ---------------------------------------------------------------- Tokens leaving

create function turf.burn(p_player bigint, p_amount bigint, p_reason text, p_season bigint, p_creature bigint default null) returns void
language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare v_txn uuid := gen_random_uuid();
begin
  if p_amount < 0 then raise exception 'burn_negative'; end if;
  if (select balance from turf.purses where player_id = p_player) < p_amount then perform turf.refuse('not_enough_tokens'); end if;
  perform turf.post(v_txn, 'purse', -p_amount, p_reason, p_player, p_season, p_creature);
  perform turf.post(v_txn, 'burn', p_amount, p_reason, null, p_season, p_creature);
end $$;

-- ---------------------------------------------------------------- visitors

-- One visitor for a land. One in eight is a Founder that is out in the wild, if one of the rolled rarity suits the land; the odds of each rarity stay the same.
create function turf.add_visitor(s turf.seasons, p_land text, p_leaves int, p_at timestamptz) returns bigint language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare v_tier text := turf.visitor_tier(p_land, s.dials); v_id bigint; c turf.creatures;
begin
  if turf.roll(8) = 0 then
    select x.id into v_id from turf.creatures x where x.founder is not null and x.owner_id is null and x.place = 'gone' and x.tier = v_tier and turf.fits(x.species, p_land)
    order by gen_random_uuid() limit 1;
  end if;
  if v_id is not null then
    update turf.creatures set season_id = s.id, place = 'visit', land = p_land, leaves_after = p_leaves, rests_until = null where id = v_id;
    perform turf.set_plan_for(v_id, null, p_at);
  else
    v_id := turf.new_creature(turf.fitting_species(p_land), v_tier, null, s.id, 'visit', p_land, p_leaves => p_leaves);
  end if;
  select * into c from turf.creatures where id = v_id;
  perform turf.tell_all(s, p_at, 'visit', null, p_land, jsonb_build_object('visitor', turf.card(c)));
  return v_id;
end $$;

-- Out of play. A Founder is back in the wild and can turn up again; nothing is deleted.
create function turf.vanish(p_season bigint, p_ids bigint[]) returns void language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
begin
  delete from turf.plans where creature_id = any (p_ids);
  update turf.creatures c set owner_id = null, place = 'gone', land = null, stood = null, price = null, leaves_after = null, rests_until = null, given = false,
    legend = t.legend, season_id = case when c.founder is null then c.season_id end from turf.tier_facts t where t.key = c.tier and c.id = any (p_ids);
end $$;

-- ---------------------------------------------------------------- the night

create function turf.end_season(s turf.seasons, p_at timestamptz) returns void language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare r record;
begin
  -- Points, then land, then the better last night, then by lot.
  update turf.seats t set rank = x.rank, lands_held = x.lands from (
    select y.home, y.lands, row_number() over (order by y.points desc, y.lands desc, y.last desc, gen_random_uuid()) as rank
    from (select z.home, z.points, (select count(*) from turf.lands l where l.season_id = s.id and l.owner_id = z.player_id) as lands,
      (select (n.points ->> z.player_id::text)::int from turf.nights n where n.season_id = s.id and n.night = 7) as last from turf.seats z where z.season_id = s.id) y
  ) x where t.season_id = s.id and t.home = x.home;

  -- What nobody owns, and everything the rivals had, is out of play.
  perform turf.vanish(s.id, array(select c.id from turf.creatures c left join turf.players p on p.id = c.owner_id
    where c.season_id = s.id and c.place <> 'gone' and (c.owner_id is null or p.rival_key is not null)));
  -- People keep theirs, rested, in the Vault or on display.
  delete from turf.plans where creature_id in (select id from turf.creatures where season_id = s.id and owner_id is not null);
  update turf.creatures set place = case place when 'display' then 'display' else 'vault' end, season_id = null, land = null, stood = null, price = null, rests_until = null
  where season_id = s.id and owner_id is not null;

  for r in select p.id, p.rival_key, w.balance from turf.seats t join turf.players p on p.id = t.player_id join turf.purses w on w.player_id = p.id where t.season_id = s.id order by p.id loop
    if r.rival_key is not null then perform turf.burn(r.id, r.balance, 'rival_end', s.id);
    else perform turf.burn(r.id, r.balance - r.balance * (s.dials ->> 'carry_pct')::int / 100, 'carry', s.id); end if;
  end loop;
  perform turf.tell_all(s, p_at, 'end', (select player_id from turf.seats where season_id = s.id and rank = 1), null, '{}');
  update turf.seasons set state = 'done', night_due = null, ended_at = p_at where id = s.id;
end $$;

create function turf.run_night(s turf.seasons) returns turf.seasons language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare v_at timestamptz := s.night_due; v_points jsonb; v_pay jsonb; r record; v_free int;
begin
  -- A guard that has stood since the last nightfall scores: its legend on ground that suits it, 1 anywhere else.
  with score as (
    select c.owner_id, c.id, turf.fits(c.species, c.land) as fits, c.legend from turf.creatures c
    where c.season_id = s.id and c.place = 'guard' and c.owner_id is not null and c.stood < s.night
  ) select coalesce(jsonb_object_agg(t.player_id, coalesce((select sum(case when x.fits then x.legend else 1 end) from score x where x.owner_id = t.player_id), 0)), '{}')
  into v_points from turf.seats t where t.season_id = s.id;
  select jsonb_object_agg(t.player_id, (select count(*) from turf.lands l where l.season_id = s.id and l.owner_id = t.player_id) * (s.dials ->> 'pay')::int)
  into v_pay from turf.seats t where t.season_id = s.id;
  insert into turf.nights (season_id, night, fell_at, points, pay) values (s.id, s.night, v_at, v_points, v_pay);
  perform turf.tell_all(s, v_at, 'night', null, null, jsonb_build_object('points', v_points));

  update turf.seats set points = points + (v_points ->> player_id::text)::int where season_id = s.id;
  -- An awake guard on its own ground grows by one, at most three above where its rarity starts.
  update turf.creatures c set legend = c.legend + 1, best_legend = greatest(c.best_legend, c.legend + 1) from turf.tier_facts t
  where t.key = c.tier and c.season_id = s.id and c.place = 'guard' and c.owner_id is not null and c.stood < s.night
    and turf.fits(c.species, c.land) and (c.rests_until is null or c.rests_until <= v_at) and c.legend < t.legend + 3;
  for r in select player_id from turf.seats where season_id = s.id order by player_id loop
    perform turf.mint(r.player_id, (v_pay ->> r.player_id::text)::bigint, 'pay', s.id);
  end loop;

  if s.night = 7 then
    perform turf.end_season(s, v_at);
    select * into strict s from turf.seasons where id = s.id;
    return s;
  end if;

  -- The market: the oldest leaves, then it is filled up to six.
  perform turf.vanish(s.id, array(select id from turf.creatures where season_id = s.id and place = 'stock' order by stocked_at, id limit 1));
  for i in 1 .. 6 - (select count(*)::int from turf.creatures where season_id = s.id and place = 'stock') loop perform turf.add_stock(s.id, s.dials); end loop;

  -- Visitors: those whose time is up go, lured ones come, then up to three more while there are fewer than six.
  perform turf.vanish(s.id, array(select id from turf.creatures where season_id = s.id and place = 'visit' and leaves_after <= s.night));
  -- One row per land: it may have been lured, taken and lured again in one day.
  for r in select u.land from turf.uses u where u.season_id = s.id and u.night = s.night and u.what = 'lure' and not exists
    (select 1 from turf.creatures c where c.season_id = s.id and c.land = u.land and c.place = 'visit') group by u.land order by min(u.id) loop
    perform turf.add_visitor(s, r.land, s.night + 2, v_at);
  end loop;
  v_free := least(3, 6 - (select count(*)::int from turf.creatures where season_id = s.id and place = 'visit'));
  for r in select l.key from turf.lands l where l.season_id = s.id and not exists
    (select 1 from turf.creatures c where c.season_id = s.id and c.land = l.key and c.place = 'visit') order by gen_random_uuid() limit greatest(0, v_free) loop
    perform turf.add_visitor(s, r.key, s.night + 2, v_at);
  end loop;

  -- Whoever owns nothing at all, not even on display, is joined by one Common of their home.
  for r in select t.player_id, h.habitat from turf.seats t join turf.home_facts h on h.key = t.home where t.season_id = s.id
    and not exists (select 1 from turf.creatures c where c.owner_id = t.player_id) order by t.player_id loop
    perform turf.new_creature(turf.pick(array(select key from turf.species_facts f where f.habitat = r.habitat order by key)), 'common', r.player_id, s.id, 'vault', p_given => true);
  end loop;

  update turf.seasons set night = night + 1, night_due = turf.next_night(v_at, (dials ->> 'night_hour')::int) where id = s.id returning * into strict s;
  perform turf.plan_turns(s.id, v_at);
  return s;
end $$;

-- Everything overdue, in order, each as of when it should have happened: fights whose clock ran out, then every night that is due.
create or replace function turf.catch_up(p_season turf.seasons, p_at timestamptz) returns turf.seasons language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare r record;
begin
  if p_season.state <> 'running' then return p_season; end if;
  for r in select id, deadline from turf.fights where season_id = p_season.id and settled_at is null and deadline < p_at order by deadline, id loop
    perform turf.settle(p_season, r.id, r.deadline, true);
  end loop;
  while p_season.state = 'running' and p_season.night_due <= p_at loop p_season := turf.run_night(p_season); end loop;
  return p_season;
end $$;

-- The scheduler's part, every minute. A late or missing run changes nothing, because every move catches up first.
create function turf.tick() returns void language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare s turf.seasons;
begin
  select * into s from turf.seasons where state = 'running' for no key update;
  if s.id is not null then perform turf.catch_up(s, clock_timestamp()); end if;
end $$;

-- The brake. Nothing happens while it is on, and nobody loses by it: overdue nights are not made up for, and an open fight gets a fresh clock.
create function turf.pause(p_on boolean) returns void language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare s turf.seasons; v_at timestamptz;
begin
  select * into s from turf.seasons where state in ('running', 'paused') for no key update;
  if s.id is null or (s.state = 'paused') = p_on then perform turf.refuse('nothing_to_do'); end if;
  v_at := clock_timestamp();
  if p_on then update turf.seasons set state = 'paused' where id = s.id; return; end if;
  update turf.fights set deadline = v_at + interval '3 minutes 3 seconds' where season_id = s.id and settled_at is null;
  update turf.seasons set state = 'running', night_due = case
    when night_due <= v_at or (night_due < v_at + interval '4 minutes' and exists (select 1 from turf.fights where season_id = s.id and settled_at is null))
    then turf.next_night(v_at + interval '4 minutes', (dials ->> 'night_hour')::int) else night_due end where id = s.id;
end $$;

-- ---------------------------------------------------------------- items and the market

create function turf.do_use_item(s turf.seasons, p_me bigint, p_at timestamptz, a jsonb) returns jsonb language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare v_item text := a ->> 'item'; v_land text := a ->> 'land'; c turf.creatures; l turf.lands; v_price int;
begin
  if v_item is null or v_item not in ('tonic', 'lure', 'wall') then perform turf.refuse('bad_request'); end if;
  v_price := (s.dials ->> (v_item || '_price'))::int;
  if v_price > coalesce((a ->> 'most')::bigint, -1) then perform turf.refuse('price_is_higher'); end if;
  if v_item = 'tonic' then
    c := turf.mine(p_me, a); v_land := null;
    if c.place not in ('vault', 'guard') then perform turf.refuse('wrong_place'); end if;
    perform turf.at_peace(c.id);
    if c.rests_until is null or c.rests_until <= p_at then perform turf.refuse('not_tired'); end if;
    if (select count(*) from turf.uses where season_id = s.id and player_id = p_me and night = s.night and what = 'tonic') >= (s.dials ->> 'tonics_a_day')::int then perform turf.refuse('used_today'); end if;
    update turf.creatures set rests_until = null where id = c.id;
  else
    select * into l from turf.lands where season_id = s.id and key = v_land and owner_id = p_me;
    if l.key is null then perform turf.refuse('not_your_land'); end if;
    if v_item = 'lure' then
      if s.night = 7 then perform turf.refuse('last_day'); end if; -- nobody would come
      if exists (select 1 from turf.creatures where season_id = s.id and land = v_land and place = 'visit') then perform turf.refuse('has_a_visitor'); end if;
      if exists (select 1 from turf.uses where season_id = s.id and player_id = p_me and night = s.night and what = 'lure') then perform turf.refuse('used_today'); end if;
      if exists (select 1 from turf.uses where season_id = s.id and land = v_land and night = s.night and what = 'lure') then perform turf.refuse('already_lured'); end if; -- by whoever held it before
    else
      if l.walled then perform turf.refuse('had_a_wall'); end if;
      if (select count(*) from turf.uses where season_id = s.id and player_id = p_me and what = 'wall') >= (s.dials ->> 'walls_a_season')::int then perform turf.refuse('used_this_season'); end if;
      if exists (select 1 from turf.creatures g join turf.fighters f on f.creature_id = g.id where g.season_id = s.id and g.land = v_land and g.place = 'guard') then perform turf.refuse('in_fight'); end if;
      update turf.lands set wall = true, walled = true where season_id = s.id and key = v_land;
    end if;
  end if;
  insert into turf.uses (season_id, night, at, player_id, what, creature_id, land) values (s.id, s.night, p_at, p_me, v_item, c.id, v_land);
  perform turf.burn(p_me, v_price, v_item, s.id, c.id);
  return turf.yes(jsonb_build_object('paid', v_price));
end $$;

-- The market's own creatures. Buying from other players comes with slice M5.4.
create function turf.do_buy(s turf.seasons, p_me bigint, p_at timestamptz, a jsonb) returns jsonb language plpgsql volatile set search_path = pg_catalog, pg_temp as $$
declare c turf.creatures; v_place text;
begin
  select * into c from turf.creatures where id = (a ->> 'creature')::bigint and season_id = s.id and place = 'stock';
  if c.id is null then perform turf.refuse('not_for_sale'); end if;
  if c.price > coalesce((a ->> 'most')::bigint, -1) then perform turf.refuse('price_is_higher'); end if;
  if (select balance from turf.purses where player_id = p_me) < c.price then perform turf.refuse('not_enough_tokens'); end if;
  v_place := turf.join_side(s, c.id, p_me, null);
  if v_place = 'let go' then perform turf.refuse('no_room'); end if; -- undoes the move
  insert into turf.uses (season_id, night, at, player_id, what, creature_id) values (s.id, s.night, p_at, p_me, 'stock', c.id);
  perform turf.burn(p_me, c.price, 'stock', s.id, c.id);
  return turf.yes(jsonb_build_object('paid', c.price, 'place', v_place));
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
    when 'use_item' then turf.do_use_item(s, p_me, p_at, a)
    when 'buy' then turf.do_buy(s, p_me, p_at, a)
  end;
end $$;

create function turf_api.use_item(request uuid, item text, most int, creature bigint default null, land text default null) returns jsonb language sql volatile security definer set search_path = pg_catalog, pg_temp as $$
  select turf.act(turf.me(), request, 'use_item', jsonb_build_object('item', item, 'most', most, 'creature', creature, 'land', land)) $$;
create function turf_api.buy(request uuid, creature bigint, most int) returns jsonb language sql volatile security definer set search_path = pg_catalog, pg_temp as $$
  select turf.act(turf.me(), request, 'buy', jsonb_build_object('creature', creature, 'most', most)) $$;

-- How a finished or running season went, night by night. Tokens are never in it.
create function turf_api.season_result(season bigint) returns jsonb language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
declare s turf.seasons;
begin
  if not turf.invited() then return turf.no('not_invited'); end if;
  select * into s from turf.seasons where id = season;
  if s.id is null then return turf.no('no_season'); end if;
  return turf.yes(jsonb_build_object('season', s.id, 'state', s.state, 'ended_at', s.ended_at,
    'seats', (select coalesce(jsonb_agg(jsonb_build_object('player', p.id, 'name', p.name, 'home', t.home, 'rival', p.rival_key is not null, 'points', t.points, 'rank', t.rank, 'lands', t.lands_held) order by t.rank, t.points desc, t.home), '[]')
      from turf.seats t join turf.players p on p.id = t.player_id where t.season_id = s.id),
    'nights', (select coalesce(jsonb_agg(jsonb_build_object('night', n.night, 'fell_at', n.fell_at, 'points', n.points) order by n.night), '[]') from turf.nights n where n.season_id = s.id)));
end $$;

create function turf.see_mine(v_me bigint) returns jsonb language plpgsql stable set search_path = pg_catalog, pg_temp as $$
declare s turf.seasons;
begin
  select x.* into s from turf.seats t join turf.seasons x on x.id = t.season_id where t.player_id = v_me and x.state <> 'done';
  return turf.yes(jsonb_build_object(
    'player', v_me, 'name', (select name from turf.players where id = v_me),
    'tokens', (select balance from turf.purses where player_id = v_me),
    'home', (select home from turf.seats where season_id = s.id and player_id = v_me),
    'marches', (select coalesce(jsonb_agg(jsonb_build_object('at', at, 'night', night, 'creature', creature_id, 'land', land, 'what', what) order by at), '[]')
      from turf.marches where player_id = v_me and ((season_id = s.id and night = s.night) or at > clock_timestamp() - interval '12 hours')),
    'uses', (select coalesce(jsonb_agg(jsonb_build_object('what', what, 'night', night, 'creature', creature_id, 'land', land) order by id), '[]')
      from turf.uses where player_id = v_me and season_id = s.id and (night = s.night or what = 'wall')),
    'pay', (select coalesce(jsonb_agg(jsonb_build_object('night', n.night, 'tokens', n.pay -> v_me::text) order by n.night), '[]') from turf.nights n where n.season_id = (select max(t.season_id) from turf.seats t where t.player_id = v_me)), -- the last season's too, for its final report
    'tokens_log', (select coalesce(jsonb_agg(jsonb_build_object('at', x.created_at, 'amount', x.amount, 'reason', x.reason, 'creature', x.creature_id) order by x.id desc), '[]')
      from (select * from turf.ledger where player_id = v_me order by id desc limit 40) x),
    'fight', (select turf.fight_view(id) from turf.fights where player_id = v_me and settled_at is null),
    'creatures', (select coalesce(jsonb_agg(turf.card(c) || jsonb_build_object('place', c.place, 'land', c.land, 'given', c.given,
        'plan', (select to_jsonb(p.moves) from turf.plans p where p.creature_id = c.id)) order by c.id), '[]') from turf.creatures c where c.owner_id = v_me)
  ));
end $$;

create or replace function turf_api.mine() returns jsonb language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select case when turf.me() is not null then turf.see_mine(turf.me()) when turf.invited() then turf.no('not_joined') else turf.no('not_invited') end
$$;

-- ---------------------------------------------------------------- access

alter table turf.nights enable row level security;
revoke all on turf.nights from public, anon, authenticated, service_role;
revoke all on all functions in schema turf from public, anon, authenticated, service_role;
revoke all on function turf_api.use_item(uuid, text, int, bigint, text), turf_api.buy(uuid, bigint, int), turf_api.season_result(bigint) from public, anon, authenticated, service_role;
grant execute on function turf_api.use_item(uuid, text, int, bigint, text), turf_api.buy(uuid, bigint, int), turf_api.season_result(bigint) to authenticated;
