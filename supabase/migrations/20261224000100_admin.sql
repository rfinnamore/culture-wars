-- Admin role and the retire switch: removes an asset and refunds its owner through the ledger.

-- Readable like the rest of profiles. No client role has a write grant, so only SQL can set it.
alter table public.profiles add column is_admin boolean not null default false;

-- Usernames come from Discord display names and are not unique, so promote only an unambiguous
-- match. On a fresh database there is no such player yet and this does nothing.
update public.profiles set is_admin = true
where username = 'finnalips'
  and (select count(*) from public.profiles where username = 'finnalips') = 1;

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
