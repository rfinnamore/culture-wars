-- Clans: player-founded groups with a shared treasury.
--
-- Lock order everywhere: assets by id -> market -> clans by id -> profiles by id
-- -> wallets by user_id.
-- Every change to a clan's members or treasury locks that clan's row first, so a role checked
-- after taking the lock stays true until commit.
-- Clan locks are FOR NO KEY UPDATE: ledger and event rows pointing at a clan take a key-share lock
-- on it late, after wallets, and a full FOR UPDATE would deadlock against that.

create table public.clans (
  id bigint generated always as identity primary key,
  tag text not null check (tag ~ '^[A-Z0-9]{2,4}$'),
  name text not null check (char_length(name) between 2 and 32 and name = btrim(name)),
  treasury bigint not null default 0 check (treasury >= 0),
  created_at timestamptz not null default now(),
  -- Kept after disbanding because the ledger points here.
  disbanded_at timestamptz,
  check (disbanded_at is null or treasury = 0)
);
create unique index clans_tag_idx on public.clans (tag) where disbanded_at is null;
create unique index clans_name_idx on public.clans (lower(name)) where disbanded_at is null;

create table public.clan_members (
  user_id uuid primary key references public.profiles (id) on delete restrict, -- one clan each
  clan_id bigint not null references public.clans (id),
  role text not null default 'member' check (role in ('leader', 'officer', 'member')),
  joined_at timestamptz not null default now()
);
create index clan_members_clan_idx on public.clan_members (clan_id);
create unique index clan_members_leader_idx on public.clan_members (clan_id) where role = 'leader';

-- When this player last left a clan, for any reason. Drives the wait before the next one.
alter table public.profiles add column left_clan_at timestamptz;

-- Public history for the activity feed. Not money: the ledger is the record of Tokens.
create table public.events (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('clan_created', 'clan_disbanded', 'clan_joined', 'clan_left',
    'clan_kicked', 'clan_promoted', 'clan_donated', 'clan_withdrew')),
  clan_id bigint references public.clans (id),
  user_id uuid references public.profiles (id),
  asset_id bigint references public.assets (id),
  amount bigint,
  created_at timestamptz not null default clock_timestamp()
);
create index events_clan_idx on public.events (clan_id, id desc);

alter table public.economy_config
  add column clan_cost bigint not null default 100 check (clan_cost between 0 and 1000000000),
  add column clan_max_members int not null default 20 check (clan_max_members between 2 and 200),
  add column clan_wait_hours int not null default 24 check (clan_wait_hours between 0 and 720);

alter table public.ledger add column clan_id bigint references public.clans (id);
create index ledger_clan_idx on public.ledger (clan_id);
alter table public.ledger drop constraint ledger_account_check;
alter table public.ledger add constraint ledger_account_check
  check (account in ('wallet', 'pool', 'clan', 'mint', 'burn'));
alter table public.ledger drop constraint ledger_reason_check;
alter table public.ledger add constraint ledger_reason_check
  check (reason in ('starter', 'buyout', 'rent', 'dividend', 'retire',
    'clan_create', 'clan_donate', 'clan_withdraw', 'clan_disband'));
alter table public.ledger add constraint ledger_clan_check check ((account = 'clan') = (clan_id is not null));

-- ---------------------------------------------------------------- access

alter table public.clans enable row level security;
alter table public.clan_members enable row level security;
alter table public.events enable row level security;
revoke all on public.clans, public.clan_members, public.events from public, anon, authenticated;
grant select on public.clans, public.clan_members, public.events to authenticated;
create policy clans_read on public.clans for select to authenticated using (true);
create policy clan_members_read on public.clan_members for select to authenticated using (true);
create policy events_read on public.events for select to authenticated using (true);

-- ---------------------------------------------------------------- internals

-- Same function plus a clan account. Dropped first: an added parameter would make an overload.
drop function private.post(uuid, text, bigint, text, uuid, text, bigint);
create function private.post(
  p_txn uuid, p_account text, p_amount bigint, p_reason text,
  p_user uuid default null, p_market text default null, p_asset bigint default null,
  p_clan bigint default null
) returns void language plpgsql set search_path = '' as $$
begin
  if p_amount = 0 then return; end if;
  if p_account = 'wallet' then
    update public.wallets set balance = balance + p_amount where user_id = p_user;
    if not found then raise exception 'wallet_missing'; end if;
  elsif p_account = 'pool' then
    update public.markets set pool = pool + p_amount where id = p_market;
    if not found then raise exception 'market_missing'; end if;
  elsif p_account = 'clan' then
    update public.clans set treasury = treasury + p_amount where id = p_clan and disbanded_at is null;
    if not found then raise exception 'clan_missing'; end if;
  end if;
  insert into public.ledger (txn_id, account, user_id, market_id, asset_id, clan_id, amount, reason)
  values (p_txn, p_account, p_user, p_market, p_asset, p_clan, p_amount, p_reason);
end $$;

create or replace function private.check_books() returns table (problem text, ref text, off_by numeric)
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
  union all
  select 'clan_mismatch', c.id::text, c.treasury - coalesce(sum(l.amount), 0)
  from public.clans c left join public.ledger l on l.clan_id = c.id
  group by c.id having c.treasury <> coalesce(sum(l.amount), 0)
$$;

create function private.note(p_kind text, p_clan bigint default null, p_user uuid default null,
  p_asset bigint default null, p_amount bigint default null) returns void
language sql set search_path = '' as $$
  insert into public.events (kind, clan_id, user_id, asset_id, amount)
  values (p_kind, p_clan, p_user, p_asset, p_amount)
$$;

-- Locks the caller's clan and returns their membership as it stands under that lock.
create function private.lock_my_clan() returns public.clan_members
language plpgsql set search_path = '' as $$
declare v_clan bigint; v_me public.clan_members;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select clan_id into v_clan from public.clan_members where user_id = auth.uid();
  if not found then raise exception 'not_in_clan'; end if;
  perform 1 from public.clans where id = v_clan for no key update;
  -- Kicked, or moved clan, while we waited for the lock.
  select * into v_me from public.clan_members where user_id = auth.uid() and clan_id = v_clan;
  if not found then raise exception 'not_in_clan'; end if;
  return v_me;
end $$;

-- Locks the player's profile so two requests cannot both pass the wait.
create function private.check_can_join(p_user uuid) returns void
language plpgsql set search_path = '' as $$
declare v_left timestamptz; v_wait int;
begin
  select clan_wait_hours into strict v_wait from public.economy_config;
  if p_user is null then raise exception 'not_signed_in'; end if;
  select left_clan_at into v_left from public.profiles where id = p_user for no key update;
  if not found then raise exception 'not_signed_in'; end if;
  if exists (select 1 from public.clan_members where user_id = p_user) then raise exception 'already_in_clan'; end if;
  if v_left + make_interval(hours => v_wait) > clock_timestamp() then
    raise exception 'clan_wait';
  end if;
end $$;

-- ---------------------------------------------------------------- player actions

create function public.create_clan(p_tag text, p_name text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_cost bigint; v_balance bigint; v_clan bigint; v_txn uuid := gen_random_uuid();
begin
  perform private.check_can_join(v_user);
  if p_tag is null or upper(p_tag) !~ '^[A-Z0-9]{2,4}$' then raise exception 'bad_clan_tag'; end if;
  -- No control, invisible or direction-changing characters, which could imitate another clan.
  if p_name is null or char_length(btrim(p_name)) not between 2 and 32
    or p_name ~ '[\u0001-\u001F\u007F-\u00A0\u00AD\u061C\u115F\u1160\u1680\u180E\u2000-\u200F\u2028-\u202F\u2060-\u206F\u3000\u3164\uFEFF]' then raise exception 'bad_clan_name'; end if;
  begin
    insert into public.clans (tag, name) values (upper(p_tag), btrim(p_name)) returning id into v_clan;
  exception when unique_violation then raise exception 'clan_taken';
  end;
  insert into public.clan_members (user_id, clan_id, role) values (v_user, v_clan, 'leader');

  select clan_cost into strict v_cost from public.economy_config;
  select balance into v_balance from public.wallets where user_id = v_user for update;
  if not found then raise exception 'wallet_missing'; end if;
  if v_balance < v_cost then raise exception 'insufficient_tokens'; end if;
  perform private.post(v_txn, 'wallet', -v_cost, 'clan_create', v_user);
  perform private.post(v_txn, 'burn', v_cost, 'clan_create');
  perform private.note('clan_created', v_clan, v_user);
  return v_clan;
end $$;

create function public.join_clan(p_clan_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_max int;
begin
  select clan_max_members into strict v_max from public.economy_config;
  perform 1 from public.clans where id = p_clan_id and disbanded_at is null for no key update;
  if not found then raise exception 'clan_missing'; end if;
  perform private.check_can_join(v_user);
  if (select count(*) from public.clan_members where clan_id = p_clan_id) >= v_max then raise exception 'clan_full'; end if;
  insert into public.clan_members (user_id, clan_id) values (v_user, p_clan_id);
  perform private.note('clan_joined', p_clan_id, v_user);
end $$;

create function public.leave_clan() returns void
language plpgsql security definer set search_path = '' as $$
declare v_me public.clan_members := private.lock_my_clan();
begin
  if v_me.role = 'leader' then raise exception 'leader_cannot_leave'; end if;
  delete from public.clan_members where user_id = v_me.user_id;
  update public.profiles set left_clan_at = clock_timestamp() where id = v_me.user_id;
  perform private.note('clan_left', v_me.clan_id, v_me.user_id);
end $$;

-- Leader only. Naming a new leader makes the old one an officer.
create function public.set_clan_role(p_user_id uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me public.clan_members := private.lock_my_clan(); v_old text;
begin
  if v_me.role <> 'leader' then raise exception 'not_leader'; end if;
  if p_role is null or p_role not in ('leader', 'officer', 'member') then raise exception 'bad_role'; end if;
  select role into v_old from public.clan_members where user_id = p_user_id and clan_id = v_me.clan_id;
  if not found or p_user_id = v_me.user_id then raise exception 'not_a_member'; end if;
  if v_old = p_role then return; end if;
  if p_role = 'leader' then
    update public.clan_members set role = 'officer' where user_id = v_me.user_id;
  end if;
  update public.clan_members set role = p_role where user_id = p_user_id;
  if p_role <> 'member' then perform private.note('clan_promoted', v_me.clan_id, p_user_id); end if;
end $$;

-- The leader can kick anyone else; officers can kick plain members.
create function public.kick_member(p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me public.clan_members := private.lock_my_clan(); v_role text;
begin
  select role into v_role from public.clan_members where user_id = p_user_id and clan_id = v_me.clan_id;
  if not found or p_user_id = v_me.user_id then raise exception 'not_a_member'; end if;
  if not (v_me.role = 'leader' or (v_me.role = 'officer' and v_role = 'member')) then raise exception 'not_officer'; end if;
  delete from public.clan_members where user_id = p_user_id;
  update public.profiles set left_clan_at = clock_timestamp() where id = p_user_id;
  perform private.note('clan_kicked', v_me.clan_id, p_user_id);
end $$;

create function public.donate_clan(p_amount bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me public.clan_members := private.lock_my_clan(); v_balance bigint; v_txn uuid := gen_random_uuid();
begin
  if p_amount is null or p_amount <= 0 then raise exception 'bad_amount'; end if;
  select balance into v_balance from public.wallets where user_id = v_me.user_id for update;
  if v_balance is null or v_balance < p_amount then raise exception 'insufficient_tokens'; end if;
  perform private.post(v_txn, 'wallet', -p_amount, 'clan_donate', v_me.user_id);
  perform private.post(v_txn, 'clan', p_amount, 'clan_donate', p_clan => v_me.clan_id);
  perform private.note('clan_donated', v_me.clan_id, v_me.user_id, null, p_amount);
end $$;

create function public.withdraw_clan(p_amount bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me public.clan_members := private.lock_my_clan(); v_treasury bigint; v_txn uuid := gen_random_uuid();
begin
  if v_me.role not in ('leader', 'officer') then raise exception 'not_officer'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'bad_amount'; end if;
  select treasury into v_treasury from public.clans where id = v_me.clan_id;
  if v_treasury < p_amount then raise exception 'treasury_short'; end if;
  perform private.post(v_txn, 'clan', -p_amount, 'clan_withdraw', p_clan => v_me.clan_id);
  perform private.post(v_txn, 'wallet', p_amount, 'clan_withdraw', v_me.user_id);
  perform private.note('clan_withdrew', v_me.clan_id, v_me.user_id, null, p_amount);
end $$;

-- Leader only. What is left in the treasury goes to the leader.
create function public.disband_clan() returns void
language plpgsql security definer set search_path = '' as $$
declare v_me public.clan_members := private.lock_my_clan(); v_treasury bigint; v_txn uuid := gen_random_uuid();
begin
  if v_me.role <> 'leader' then raise exception 'not_leader'; end if;
  -- Same order as everywhere else touching several profiles: by id.
  perform 1 from public.profiles where id in (select user_id from public.clan_members where clan_id = v_me.clan_id)
    order by id for no key update;
  select treasury into v_treasury from public.clans where id = v_me.clan_id;
  perform private.post(v_txn, 'clan', -v_treasury, 'clan_disband', p_clan => v_me.clan_id);
  perform private.post(v_txn, 'wallet', v_treasury, 'clan_disband', v_me.user_id);
  update public.profiles set left_clan_at = clock_timestamp()
    where id in (select user_id from public.clan_members where clan_id = v_me.clan_id);
  delete from public.clan_members where clan_id = v_me.clan_id;
  update public.clans set disbanded_at = clock_timestamp() where id = v_me.clan_id;
  perform private.note('clan_disbanded', v_me.clan_id, v_me.user_id);
end $$;

-- ---------------------------------------------------------------- function access

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.create_clan(text, text), public.join_clan(bigint), public.leave_clan(),
  public.set_clan_role(uuid, text), public.kick_member(uuid), public.donate_clan(bigint),
  public.withdraw_clan(bigint), public.disband_clan() from public, anon, authenticated;
grant execute on function public.create_clan(text, text), public.join_clan(bigint), public.leave_clan(),
  public.set_clan_role(uuid, text), public.kick_member(uuid), public.donate_clan(bigint),
  public.withdraw_clan(bigint), public.disband_clan() to authenticated;
