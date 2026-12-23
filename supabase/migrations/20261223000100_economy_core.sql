-- Economy core: wallets, assets (hubs and cards), double-entry ledger, buyout, rent, dividends.
--
-- Every Token movement goes through private.post(), which writes the ledger row and the balance
-- together. Each transaction's ledger rows sum to zero; 'mint' and 'burn' are the outside world.
-- Lock order everywhere: assets by id -> market -> wallets by user_id.

create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------- tables

create table public.economy_config (
  id boolean primary key default true check (id),
  starter_tokens bigint not null default 1000 check (starter_tokens >= 0),
  fee_bps int not null default 500 check (fee_bps between 0 and 10000),
  pool_bps int not null default 300 check (pool_bps >= 0),
  bump_bps int not null default 2500 check (bump_bps between 0 and 100000),
  decay_bps_per_day int not null default 500 check (decay_bps_per_day between 0 and 9999),
  rent_cap_hours int not null default 24 check (rent_cap_hours between 1 and 720),
  -- At least 2% of every card sale is destroyed, so trading with an alt can never profit.
  check (pool_bps + 200 <= fee_bps)
);
insert into public.economy_config default values;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  username text not null check (char_length(username) between 1 and 32),
  created_at timestamptz not null default now()
);

create table public.wallets (
  user_id uuid primary key references public.profiles (id) on delete restrict,
  balance bigint not null default 0 check (balance >= 0)
);

create table public.markets (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  name text not null,
  pool bigint not null default 0 check (pool >= 0),
  last_payout_on date
);

create table public.assets (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('hub', 'card')),
  market_id text references public.markets (id),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  rarity text not null default 'common' check (rarity in ('common', 'rare', 'epic', 'crown')),
  base_price bigint not null check (base_price > 0),
  -- Capped at a trillion so no price, fee or bump can overflow or lose precision.
  list_price bigint not null check (list_price between 1 and 1000000000000), -- price at price_set_at, before decay
  price_set_at timestamptz not null default now(),
  last_paid bigint check (last_paid > 0),
  rent_per_day bigint not null default 0 check (rent_per_day between 0 and 1000000000),
  rent_from timestamptz,
  owner_id uuid references public.profiles (id) on delete restrict,
  retired_at timestamptz,
  check ((kind = 'card') = (market_id is not null)),
  check (kind = 'hub' or rent_per_day = 0),
  check (list_price >= base_price),
  check (owner_id is null or (last_paid is not null and rent_from is not null)),
  check (retired_at is null or owner_id is null)
);
create index assets_owner_idx on public.assets (owner_id);
create index assets_market_idx on public.assets (market_id);

create table public.asset_sales (
  id bigint generated always as identity primary key,
  asset_id bigint not null references public.assets (id),
  buyer_id uuid not null references public.profiles (id),
  seller_id uuid references public.profiles (id),
  price bigint not null check (price > 0),
  created_at timestamptz not null default clock_timestamp()
);
create index asset_sales_asset_idx on public.asset_sales (asset_id, id desc);
create index asset_sales_buyer_idx on public.asset_sales (buyer_id);
create index asset_sales_seller_idx on public.asset_sales (seller_id);

create table public.ledger (
  id bigint generated always as identity primary key,
  txn_id uuid not null,
  account text not null check (account in ('wallet', 'pool', 'mint', 'burn')),
  user_id uuid references public.profiles (id),
  market_id text references public.markets (id),
  asset_id bigint references public.assets (id),
  amount bigint not null check (amount <> 0),
  reason text not null check (reason in ('starter', 'buyout', 'rent', 'dividend', 'retire')),
  created_at timestamptz not null default clock_timestamp(),
  check ((account = 'wallet') = (user_id is not null)),
  check (account <> 'pool' or market_id is not null)
);
create index ledger_user_idx on public.ledger (user_id, id desc);
create index ledger_txn_idx on public.ledger (txn_id);
create index ledger_market_idx on public.ledger (market_id);
create index ledger_asset_idx on public.ledger (asset_id);

-- ---------------------------------------------------------------- access

alter table public.economy_config enable row level security;
alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.markets enable row level security;
alter table public.assets enable row level security;
alter table public.asset_sales enable row level security;
alter table public.ledger enable row level security;

revoke all on public.economy_config, public.profiles, public.wallets, public.markets,
  public.assets, public.asset_sales, public.ledger from public, anon, authenticated;
grant select on public.economy_config, public.profiles, public.wallets, public.markets,
  public.assets, public.asset_sales, public.ledger to authenticated;

create policy config_read on public.economy_config for select to authenticated using (true);
create policy profiles_read on public.profiles for select to authenticated using (true);
create policy markets_read on public.markets for select to authenticated using (true);
create policy assets_read on public.assets for select to authenticated using (true);
create policy sales_read on public.asset_sales for select to authenticated using (true);
create policy wallets_read_own on public.wallets for select to authenticated
  using (user_id = (select auth.uid()));
create policy ledger_read_own on public.ledger for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- internals

create function private.post(
  p_txn uuid, p_account text, p_amount bigint, p_reason text,
  p_user uuid default null, p_market text default null, p_asset bigint default null
) returns void language plpgsql set search_path = '' as $$
begin
  if p_amount = 0 then return; end if;
  if p_account = 'wallet' then
    update public.wallets set balance = balance + p_amount where user_id = p_user;
    if not found then raise exception 'wallet_missing'; end if;
  elsif p_account = 'pool' then
    update public.markets set pool = pool + p_amount where id = p_market;
    if not found then raise exception 'market_missing'; end if;
  end if;
  insert into public.ledger (txn_id, account, user_id, market_id, asset_id, amount, reason)
  values (p_txn, p_account, p_user, p_market, p_asset, p_amount, p_reason);
end $$;

-- Decays in whole-hour steps so a price on screen stays valid for a while.
create function private.price_at(a public.assets, p_now timestamptz, p_decay_bps int) returns bigint
language sql immutable set search_path = '' as $$
  select greatest(a.base_price, ceil(a.list_price * power(
    1 - p_decay_bps / 10000.0,
    greatest(0, floor(extract(epoch from p_now - a.price_set_at) / 3600)) / 24.0
  ))::bigint)
$$;

-- What players see. PostgREST serves it as a computed column on assets. Security definer only so
-- it can reach the shared formula; it reads nothing but the row it is given and the public config.
create function public.current_price(a public.assets) returns bigint
language sql stable security definer set search_path = '' as $$
  select private.price_at(a, now(), c.decay_bps_per_day) from public.economy_config c
$$;

create function private.rent_due(a public.assets, p_now timestamptz) returns bigint
language sql stable set search_path = '' as $$
  select case when a.owner_id is null then 0 else floor(
    a.rent_per_day * least(c.rent_cap_hours * 3600.0,
      greatest(0, extract(epoch from p_now - a.rent_from))) / 86400
  )::bigint end
  from public.economy_config c
$$;

-- ---------------------------------------------------------------- player actions

create function public.buyout(p_asset_id bigint, p_max_price bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_buyer uuid := auth.uid();
  v_asset public.assets;
  v_cfg public.economy_config;
  v_price bigint; v_fee bigint; v_pool bigint := 0; v_rent bigint; v_balance bigint;
  v_now timestamptz;
  v_txn uuid := gen_random_uuid();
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

  update public.assets set
    owner_id = v_buyer, last_paid = v_price, price_set_at = v_now, rent_from = v_now,
    list_price = least(1000000000000,
      greatest(v_price + 1, ceil(v_price::numeric * (10000 + v_cfg.bump_bps) / 10000)::bigint))
  where id = v_asset.id;
  insert into public.asset_sales (asset_id, buyer_id, seller_id, price)
  values (v_asset.id, v_buyer, v_asset.owner_id, v_price);
  return v_price;
end $$;

create function public.claim_rent() returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_locked public.assets[];
  v_asset public.assets;
  v_due bigint; v_total bigint := 0;
  v_now timestamptz;
  v_txn uuid := gen_random_uuid();
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  -- Work only from the rows we locked. Re-reading by owner could pick up a hub bought a moment
  -- ago, unlocked, which risks double rent and deadlocks.
  select array_agg(row(l.*)::public.assets order by l.id) into v_locked from (
    select * from public.assets where owner_id = v_user and rent_per_day > 0 order by id for update
  ) l;
  v_now := clock_timestamp();
  foreach v_asset in array coalesce(v_locked, '{}') loop
    v_due := private.rent_due(v_asset, v_now);
    if v_due > 0 then
      perform private.post(v_txn, 'wallet', v_due, 'rent', v_user, null, v_asset.id);
      perform private.post(v_txn, 'mint', -v_due, 'rent', null, null, v_asset.id);
      update public.assets set rent_from = v_now where id = v_asset.id;
      v_total := v_total + v_due;
    end if;
  end loop;
  return v_total;
end $$;

-- ---------------------------------------------------------------- system jobs (never client-callable)

-- Pays each market's pool equally per card, once per UTC day. Unowned and retired cards' part is
-- burned, so nobody's share changes mid-season. Add or remove cards only between seasons. The
-- rounding remainder stays in the pool. Returns total paid to players.
create function private.pay_dividends() returns bigint language plpgsql set search_path = '' as $$
declare
  v_today constant date := (clock_timestamp() at time zone 'utc')::date;
  v_market text; v_pool bigint; v_last date; v_cards bigint; v_unowned bigint; v_share bigint;
  v_total bigint := 0; v_txn uuid; r record;
begin
  -- One transaction covers every market, so take all locks first, in the global order.
  -- Locking market by market deadlocks against buyouts.
  perform 1 from public.assets where market_id is not null order by id for update;
  perform 1 from public.markets order by id for update;
  perform 1 from public.wallets where user_id in
    (select owner_id from public.assets where market_id is not null) order by user_id for update;

  for v_market in select id from public.markets order by id loop
    select pool, last_payout_on into v_pool, v_last from public.markets where id = v_market;
    continue when v_last >= v_today;
    update public.markets set last_payout_on = v_today where id = v_market;

    select count(*), count(*) filter (where owner_id is null) into v_cards, v_unowned
    from public.assets where market_id = v_market;
    continue when v_cards = 0 or v_pool < v_cards;
    v_share := v_pool / v_cards;
    v_txn := gen_random_uuid();

    perform private.post(v_txn, 'pool', -(v_share * v_cards), 'dividend', null, v_market);
    perform private.post(v_txn, 'burn', v_share * v_unowned, 'dividend', null, v_market);
    for r in select owner_id, count(*) n from public.assets
      where market_id = v_market and owner_id is not null group by owner_id order by owner_id
    loop
      perform private.post(v_txn, 'wallet', v_share * r.n, 'dividend', r.owner_id, v_market);
      v_total := v_total + v_share * r.n;
    end loop;
  end loop;
  return v_total;
end $$;

-- Admin kill switch: removes an asset and refunds what the owner last paid, plus rent owed.
create function private.retire_asset(p_asset_id bigint) returns void
language plpgsql set search_path = '' as $$
declare
  v_asset public.assets; v_refund bigint; v_rent bigint; v_txn uuid := gen_random_uuid();
begin
  select * into v_asset from public.assets where id = p_asset_id for update;
  if not found or v_asset.retired_at is not null then raise exception 'asset_unavailable'; end if;
  if v_asset.owner_id is not null then
    v_refund := v_asset.last_paid;
    v_rent := private.rent_due(v_asset, clock_timestamp());
    perform private.post(v_txn, 'wallet', v_refund, 'retire', v_asset.owner_id, null, v_asset.id);
    perform private.post(v_txn, 'mint', -v_refund, 'retire', null, null, v_asset.id);
    perform private.post(v_txn, 'wallet', v_rent, 'rent', v_asset.owner_id, null, v_asset.id);
    perform private.post(v_txn, 'mint', -v_rent, 'rent', null, null, v_asset.id);
  end if;
  update public.assets set owner_id = null, retired_at = now() where id = v_asset.id;
end $$;

-- Returns one row per accounting problem; empty means the books balance.
create function private.check_books() returns table (problem text, ref text, off_by numeric)
language sql stable set search_path = '' as $$
  select 'txn_not_zero', txn_id::text, sum(amount) from public.ledger group by txn_id having sum(amount) <> 0
  union all
  select 'wallet_mismatch', w.user_id::text, w.balance - coalesce(sum(l.amount), 0)
  from public.wallets w left join public.ledger l on l.user_id = w.user_id
  group by w.user_id having w.balance <> coalesce(sum(l.amount), 0)
  union all
  select 'pool_mismatch', m.id, m.pool - coalesce(sum(l.amount), 0)
  from public.markets m left join public.ledger l on l.market_id = m.id and l.account = 'pool'
  group by m.id having m.pool <> coalesce(sum(l.amount), 0)
$$;

-- Starter Tokens go to Discord accounts only, so throwaway email signups are worth nothing.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_starter bigint; v_txn uuid := gen_random_uuid();
begin
  insert into public.profiles (id, username) values (new.id, coalesce(
    nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name',
                               new.raw_user_meta_data ->> 'name', '')), 32), ''), 'player'));
  insert into public.wallets (user_id) values (new.id);
  if new.raw_app_meta_data ->> 'provider' = 'discord' then
    select starter_tokens into strict v_starter from public.economy_config;
    perform private.post(v_txn, 'wallet', v_starter, 'starter', new.id);
    perform private.post(v_txn, 'mint', -v_starter, 'starter');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------- function access

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.buyout(bigint, bigint), public.claim_rent(),
  public.current_price(public.assets) from public, anon, authenticated;
grant execute on function public.buyout(bigint, bigint), public.claim_rent(),
  public.current_price(public.assets) to authenticated;
