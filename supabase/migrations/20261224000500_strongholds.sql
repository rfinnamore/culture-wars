-- Territory: a clan holds the hubs its members own. Enough of them joined up is a Stronghold,
-- and every hub in one earns extra rent.

alter table public.economy_config
  add column stronghold_min_hubs int not null default 5 check (stronghold_min_hubs between 2 and 100),
  add column stronghold_bonus_bps int not null default 1000 check (stronghold_bonus_bps between 0 and 10000);

-- The one definition of a Stronghold, for rent and for the map. `block` is the lowest hub id in the
-- connected group. Runs with the reader's own rights: everything it reads is already public to players.
create view public.stronghold_hubs with (security_invoker = true) as
with recursive land as (
  select a.id, m.clan_id
  from public.assets a join public.clan_members m on m.user_id = a.owner_id
  where a.kind = 'hub' and a.retired_at is null
), links as (
  select e.a_hub_id as a, e.b_hub_id as b
  from public.hub_edges e join land x on x.id = e.a_hub_id join land y on y.id = e.b_hub_id
  where x.clan_id = y.clan_id
), both_ways as (
  select a, b from links union all select b, a from links
), reach as (
  select id, id as other from land
  union
  select r.id, w.b from reach r join both_ways w on w.a = r.other
), blocks as (
  select id, min(other) as block, count(*) as size from reach group by id
)
select b.id as asset_id, l.clan_id, b.block
from blocks b join land l on l.id = b.id
where b.size >= (select stronghold_min_hubs from public.economy_config);

revoke all on public.stronghold_hubs from public, anon, authenticated;
grant select on public.stronghold_hubs to authenticated;

alter table public.events drop constraint events_kind_check;
alter table public.events add constraint events_kind_check check (kind in ('clan_created', 'clan_disbanded',
  'clan_joined', 'clan_left', 'clan_kicked', 'clan_promoted', 'clan_donated', 'clan_withdrew',
  'stronghold_formed', 'stronghold_broken'));

-- Same as before plus the Stronghold bonus, judged at the moment rent is paid. Rounded down once.
create or replace function private.rent_due(a public.assets, p_now timestamptz) returns bigint
language sql stable set search_path = '' as $$
  select case when a.owner_id is null or a.rent_per_day = 0 then 0 else div(
    a.rent_per_day * least(c.rent_cap_hours * 3600.0,
      greatest(0, extract(epoch from p_now - a.rent_from)))
    * (10000 + case when exists (select 1 from public.stronghold_hubs s where s.asset_id = a.id)
        then c.stronghold_bonus_bps else 0 end),
    864000000 -- seconds in a day x 10000; div() cuts off, where / then floor() could round up first
  )::bigint end
  from public.economy_config c
$$;

-- Feed entries for a sale that made or broke a Stronghold. p_before: hubs in one before the sale.
-- Cosmetic: two sales at the same instant can miss each other's effect here, never in rent.
create function private.note_strongholds(p_asset bigint, p_before bigint[]) returns void
language plpgsql set search_path = '' as $$
declare v_clan bigint; v_block bigint;
begin
  select clan_id, block into v_clan, v_block from public.stronghold_hubs where asset_id = p_asset;
  if found and not exists (select 1 from public.stronghold_hubs where block = v_block and asset_id <> p_asset and asset_id = any (p_before)) then
    perform private.note('stronghold_formed', v_clan, null, p_asset);
  end if;
  -- The seller's clan: the sold hub was in a Stronghold and no neighbour of it still is.
  if p_asset = any (p_before) then
    select m.clan_id into v_clan from public.asset_sales s join public.clan_members m on m.user_id = s.seller_id
    where s.asset_id = p_asset order by s.id desc limit 1;
    if found and not exists (
      select 1 from public.hub_edges e
      join public.stronghold_hubs h on h.asset_id = case when e.a_hub_id = p_asset then e.b_hub_id else e.a_hub_id end
      where p_asset in (e.a_hub_id, e.b_hub_id) and h.clan_id = v_clan
    ) and not exists (select 1 from public.stronghold_hubs where asset_id = p_asset and clan_id = v_clan) then
      perform private.note('stronghold_broken', v_clan, null, p_asset);
    end if;
  end if;
end $$;

-- Unchanged except for the Stronghold feed entries at the end.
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
  insert into public.asset_sales (asset_id, buyer_id, seller_id, price)
  values (v_asset.id, v_buyer, v_asset.owner_id, v_price);
  if v_asset.kind = 'hub' then perform private.note_strongholds(v_asset.id, v_before); end if;
  return v_price;
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
