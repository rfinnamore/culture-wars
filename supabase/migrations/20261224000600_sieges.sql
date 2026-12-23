-- Fortification and sieges. A fortified hub cannot be bought; clans that touch it can strip it.
--
-- Everything that changes a hub's layers or sieges locks that hub's asset row first, so those tables
-- need no locks of their own. Order is unchanged: asset -> clan -> wallet.

alter table public.economy_config
  add column layer_bps int not null default 1000 check (layer_bps between 1 and 10000),
  add column max_layers int not null default 5 check (max_layers between 1 and 20),
  add column layer_hours int not null default 24 check (layer_hours between 1 and 720),
  add column siege_cost bigint not null default 50 check (siege_cost between 0 and 1000000000),
  add column siege_hours int not null default 4 check (siege_hours between 1 and 168),
  add column strip_minutes int not null default 15 check (strip_minutes between 0 and 1440),
  add column breach_minutes int not null default 60 check (breach_minutes between 0 and 1440),
  add constraint siege_leaves_time_to_strip check (strip_minutes < siege_hours * 60);

-- After a siege wins, the hub cannot be fortified until this time, whoever owns it. Without it the
-- defender would rebuild a second later and no siege could ever lead to a sale.
alter table public.assets add column breached_until timestamptz;

create table public.hub_layers (
  id bigint generated always as identity primary key,
  asset_id bigint not null references public.assets (id),
  expires_at timestamptz not null
);
create index hub_layers_asset_idx on public.hub_layers (asset_id, expires_at);

-- Open while ended_at is null and ends_at is ahead. Several clans can besiege one hub, because a
-- single slot could be held by a friendly clan as a shield. They share one pace: a strip by any of
-- them pushes back next_strip_at for all. Expired rows keep ended_at null.
create table public.sieges (
  id bigint generated always as identity primary key,
  asset_id bigint not null references public.assets (id),
  clan_id bigint not null references public.clans (id),
  started_by uuid not null references public.profiles (id),
  started_at timestamptz not null,
  ends_at timestamptz not null,
  next_strip_at timestamptz not null,
  ended_at timestamptz,
  outcome text check (outcome in ('won', 'lost', 'sold')),
  check ((ended_at is null) = (outcome is null))
);
create index sieges_asset_idx on public.sieges (asset_id) where ended_at is null;
create index sieges_clan_idx on public.sieges (clan_id);
create index sieges_started_by_idx on public.sieges (started_by);

alter table public.hub_layers enable row level security;
alter table public.sieges enable row level security;
revoke all on public.hub_layers, public.sieges from public, anon, authenticated;
grant select on public.hub_layers, public.sieges to authenticated;
create policy hub_layers_read on public.hub_layers for select to authenticated using (true);
create policy sieges_read on public.sieges for select to authenticated using (true);

alter table public.events drop constraint events_kind_check;
alter table public.events add constraint events_kind_check check (kind in ('clan_created', 'clan_disbanded',
  'clan_joined', 'clan_left', 'clan_kicked', 'clan_promoted', 'clan_donated', 'clan_withdrew',
  'stronghold_formed', 'stronghold_broken', 'hub_fortified', 'siege_started', 'siege_stripped', 'siege_won'));
alter table public.ledger drop constraint ledger_reason_check;
alter table public.ledger add constraint ledger_reason_check
  check (reason in ('starter', 'buyout', 'rent', 'dividend', 'retire',
    'clan_create', 'clan_donate', 'clan_withdraw', 'clan_disband', 'fortify', 'siege_start', 'siege_strip'));

-- ---------------------------------------------------------------- internals

create function private.layers(p_asset bigint, p_now timestamptz) returns int
language sql stable set search_path = '' as $$
  select count(*)::int from public.hub_layers where asset_id = p_asset and expires_at > p_now
$$;

-- Price of adding or stripping one layer. Rounded up: it is burned.
create function private.layer_cost_at(a public.assets, p_now timestamptz) returns bigint
language sql stable set search_path = '' as $$
  select greatest(1, ceil(private.price_at(a, p_now, c.decay_bps_per_day)::numeric * c.layer_bps / 10000))::bigint
  from public.economy_config c
$$;

-- What players see, as a computed column on assets like current_price.
create function public.layer_cost(a public.assets) returns bigint
language sql stable security definer set search_path = '' as $$ select private.layer_cost_at(a, now()) $$;

create function private.lock_hub(p_asset bigint) returns public.assets
language plpgsql set search_path = '' as $$
declare v_hub public.assets;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into v_hub from public.assets where id = p_asset for update;
  if not found or v_hub.retired_at is not null then raise exception 'asset_unavailable'; end if;
  if v_hub.kind <> 'hub' then raise exception 'not_a_hub'; end if;
  return v_hub;
end $$;

-- Burns the cost of one layer from the caller's wallet, if it is still within what they agreed to.
create function private.pay_for_layer(p_hub public.assets, p_now timestamptz, p_max_cost bigint, p_reason text) returns bigint
language plpgsql set search_path = '' as $$
declare v_user uuid := auth.uid(); v_cost bigint := private.layer_cost_at(p_hub, p_now); v_balance bigint; v_txn uuid := gen_random_uuid();
begin
  if v_cost is null then raise exception 'config_missing'; end if;
  if p_max_cost is null then raise exception 'price_required'; end if;
  if v_cost > p_max_cost then raise exception 'price_changed' using detail = v_cost::text; end if;
  select balance into v_balance from public.wallets where user_id = v_user for update;
  if not found then raise exception 'wallet_missing'; end if;
  if v_balance < v_cost then raise exception 'insufficient_tokens'; end if;
  perform private.post(v_txn, 'wallet', -v_cost, p_reason, v_user, null, p_hub.id);
  perform private.post(v_txn, 'burn', v_cost, p_reason, null, null, p_hub.id);
  return v_cost;
end $$;

-- ---------------------------------------------------------------- player actions

-- The owner or anyone in the owner's clan adds a layer.
create function public.fortify(p_asset_id bigint, p_max_cost bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid(); v_hub public.assets := private.lock_hub(p_asset_id);
  v_cfg public.economy_config; v_now timestamptz := clock_timestamp(); v_cost bigint; v_clan bigint;
begin
  select * into strict v_cfg from public.economy_config;
  select clan_id into v_clan from public.clan_members where user_id = v_user;
  if v_hub.owner_id is null or (v_hub.owner_id <> v_user and not exists
    (select 1 from public.clan_members where user_id = v_hub.owner_id and clan_id = v_clan))
  then raise exception 'not_your_hub'; end if;
  if v_hub.breached_until > v_now then raise exception 'breached'; end if;
  if private.layers(v_hub.id, v_now) >= v_cfg.max_layers then raise exception 'max_layers'; end if;
  v_cost := private.pay_for_layer(v_hub, v_now, p_max_cost, 'fortify');
  delete from public.hub_layers where asset_id = v_hub.id and expires_at <= v_now;
  insert into public.hub_layers (asset_id, expires_at) values (v_hub.id, v_now + make_interval(hours => v_cfg.layer_hours));
  perform private.note('hub_fortified', v_clan, v_user, v_hub.id, v_cost);
  return v_cost;
end $$;

-- An officer opens a siege on a fortified hub that touches their clan's land. Paid by the treasury.
create function public.start_siege(p_asset_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_hub public.assets := private.lock_hub(p_asset_id); v_me public.clan_members := private.lock_my_clan();
  v_cfg public.economy_config; v_now timestamptz := clock_timestamp(); v_txn uuid := gen_random_uuid();
begin
  select * into strict v_cfg from public.economy_config;
  if v_me.role not in ('leader', 'officer') then raise exception 'not_officer'; end if;
  if exists (select 1 from public.clan_members where user_id = v_hub.owner_id and clan_id = v_me.clan_id) then
    raise exception 'own_clan'; end if;
  if private.layers(v_hub.id, v_now) = 0 then raise exception 'not_fortified'; end if;
  if not exists (
    select 1 from public.hub_edges e
    join public.assets n on n.id = case when e.a_hub_id = v_hub.id then e.b_hub_id else e.a_hub_id end
    join public.clan_members m on m.user_id = n.owner_id
    where v_hub.id in (e.a_hub_id, e.b_hub_id) and n.retired_at is null and m.clan_id = v_me.clan_id
  ) then raise exception 'not_adjacent'; end if;
  if exists (select 1 from public.sieges where asset_id = v_hub.id and clan_id = v_me.clan_id
    and ended_at is null and ends_at > v_now) then raise exception 'already_besieging'; end if;
  if (select treasury from public.clans where id = v_me.clan_id) < v_cfg.siege_cost then raise exception 'treasury_short'; end if;
  perform private.post(v_txn, 'clan', -v_cfg.siege_cost, 'siege_start', null, null, v_hub.id, v_me.clan_id);
  perform private.post(v_txn, 'burn', v_cfg.siege_cost, 'siege_start', null, null, v_hub.id);
  insert into public.sieges (asset_id, clan_id, started_by, started_at, ends_at, next_strip_at)
  values (v_hub.id, v_me.clan_id, v_me.user_id, v_now, v_now + make_interval(hours => v_cfg.siege_hours),
    v_now + make_interval(mins => v_cfg.strip_minutes));
  perform private.note('siege_started', v_me.clan_id, v_me.user_id, v_hub.id);
end $$;

-- Any member of a besieging clan pays to remove the strongest layer. Removing the last one wins.
create function public.strip_layer(p_asset_id bigint, p_max_cost bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid(); v_hub public.assets := private.lock_hub(p_asset_id);
  v_cfg public.economy_config; v_now timestamptz := clock_timestamp(); v_siege public.sieges; v_cost bigint;
begin
  select * into strict v_cfg from public.economy_config;
  select s.* into v_siege from public.sieges s join public.clan_members m on m.clan_id = s.clan_id
  where m.user_id = v_user and s.asset_id = v_hub.id and s.ended_at is null and s.ends_at > v_now;
  if not found then raise exception 'no_siege'; end if;
  if exists (select 1 from public.clan_members where user_id = v_hub.owner_id and clan_id = v_siege.clan_id) then
    raise exception 'own_clan'; end if;
  if private.layers(v_hub.id, v_now) = 0 then raise exception 'not_fortified'; end if;
  if v_siege.next_strip_at > v_now then raise exception 'siege_wait'; end if;
  v_cost := private.pay_for_layer(v_hub, v_now, p_max_cost, 'siege_strip');
  delete from public.hub_layers where id = (select id from public.hub_layers
    where asset_id = v_hub.id order by expires_at desc, id desc limit 1);
  if private.layers(v_hub.id, v_now) = 0 then
    -- One clan lands the last blow; the others' sieges end with it.
    update public.sieges set ended_at = v_now, outcome = case when id = v_siege.id then 'won' else 'lost' end
      where asset_id = v_hub.id and ended_at is null and ends_at > v_now;
    update public.assets set breached_until = v_now + make_interval(mins => v_cfg.breach_minutes) where id = v_hub.id;
    perform private.note('siege_won', v_siege.clan_id, v_user, v_hub.id, v_cost);
  else
    update public.sieges set next_strip_at = v_now + make_interval(mins => v_cfg.strip_minutes)
      where asset_id = v_hub.id and ended_at is null and ends_at > v_now;
    perform private.note('siege_stripped', v_siege.clan_id, v_user, v_hub.id, v_cost);
  end if;
  return v_cost;
end $$;

-- Unchanged except: a fortified hub is refused, and a sale closes any siege left open.
create or replace function public.buyout(p_asset_id bigint, p_max_price bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_buyer uuid := auth.uid();
  v_asset public.assets;
  v_cfg public.economy_config;
  v_price bigint; v_fee bigint; v_pool bigint := 0; v_rent bigint; v_balance bigint;
  v_now timestamptz;
  v_txn uuid := gen_random_uuid();
  v_before bigint[];
begin
  if v_buyer is null then raise exception 'not_signed_in'; end if;
  if p_max_price is null then raise exception 'price_required'; end if;

  select * into v_asset from public.assets where id = p_asset_id for update;
  if not found or v_asset.retired_at is not null then raise exception 'asset_unavailable'; end if;
  if v_asset.owner_id = v_buyer then raise exception 'already_owner'; end if;
  v_now := clock_timestamp();
  select * into strict v_cfg from public.economy_config;

  v_price := private.price_at(v_asset, v_now, v_cfg.decay_bps_per_day);
  if private.layers(v_asset.id, v_now) > 0 then raise exception 'fortified'; end if;
  if v_price > p_max_price then raise exception 'price_changed' using detail = v_price::text; end if;

  if v_asset.market_id is not null then
    perform 1 from public.markets where id = v_asset.market_id for update;
  end if;
  perform 1 from public.wallets where user_id in (v_buyer, v_asset.owner_id)
    order by user_id for update;
  select balance into v_balance from public.wallets where user_id = v_buyer;
  if not found then raise exception 'wallet_missing'; end if;
  if v_balance < v_price then raise exception 'insufficient_tokens'; end if;

  v_fee := ceil(v_price::numeric * v_cfg.fee_bps / 10000)::bigint;
  if v_asset.market_id is not null then
    v_pool := floor(v_price::numeric * v_cfg.pool_bps / 10000)::bigint;
  end if;

  perform private.post(v_txn, 'wallet', -v_price, 'buyout', v_buyer, null, v_asset.id);
  perform private.post(v_txn, 'pool', v_pool, 'buyout', null, v_asset.market_id, v_asset.id);
  if v_asset.owner_id is null then
    perform private.post(v_txn, 'burn', v_price - v_pool, 'buyout', null, null, v_asset.id);
  else
    perform private.post(v_txn, 'wallet', v_price - v_fee, 'buyout', v_asset.owner_id, null, v_asset.id);
    perform private.post(v_txn, 'burn', v_fee - v_pool, 'buyout', null, null, v_asset.id);
    v_rent := private.rent_due(v_asset, v_now);
    perform private.post(v_txn, 'wallet', v_rent, 'rent', v_asset.owner_id, null, v_asset.id);
    perform private.post(v_txn, 'mint', -v_rent, 'rent', null, null, v_asset.id);
  end if;

  if v_asset.kind = 'hub' then select array_agg(asset_id) into v_before from public.stronghold_hubs; end if;
  update public.assets set
    owner_id = v_buyer, last_paid = v_price, price_set_at = v_now, rent_from = v_now,
    list_price = least(1000000000000,
      greatest(v_price + 1, ceil(v_price::numeric * (10000 + v_cfg.bump_bps) / 10000)::bigint))
  where id = v_asset.id;
  -- Reachable with a siege still open only if every layer crumbled by itself.
  update public.sieges set ended_at = v_now, outcome = 'sold'
    where asset_id = v_asset.id and ended_at is null and ends_at > v_now;
  insert into public.asset_sales (asset_id, buyer_id, seller_id, price)
  values (v_asset.id, v_buyer, v_asset.owner_id, v_price);
  if v_asset.kind = 'hub' then perform private.note_strongholds(v_asset.id, v_before); end if;
  return v_price;
end $$;

-- ---------------------------------------------------------------- function access

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.layer_cost(public.assets), public.fortify(bigint, bigint), public.start_siege(bigint),
  public.strip_layer(bigint, bigint) from public, anon, authenticated;
grant execute on function public.layer_cost(public.assets), public.fortify(bigint, bigint), public.start_siege(bigint),
  public.strip_layer(bigint, bigint) to authenticated;
