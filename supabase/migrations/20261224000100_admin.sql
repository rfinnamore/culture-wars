-- Admin role and the retire switch: removes an asset and refunds its owner through the ledger.

-- Readable like the rest of profiles. No client role has a write grant, so only SQL can set it.
alter table public.profiles add column is_admin boolean not null default false;

-- Usernames are Discord display names anyone can copy, so the account id decides, not the name.
-- On a fresh database that account does not exist and this does nothing.
update public.profiles set is_admin = true
where id = '803f6916-02f8-4ec3-98e7-0f89e3018a55' and username = 'finnalips';

create function public.admin_retire(p_asset_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'not_admin';
  end if;
  perform private.retire_asset(p_asset_id);
end $$;

revoke all on function public.admin_retire(bigint) from public, anon, authenticated;
grant execute on function public.admin_retire(bigint) to authenticated;
