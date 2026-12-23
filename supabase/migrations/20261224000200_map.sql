-- Geography: where hubs are and which ones touch. Rows come in the seed migration that follows.

alter table public.assets
  add column country_code text check (country_code ~ '^[A-Z]{2}$'),
  add column lat numeric(8, 4) check (lat between -90 and 90),
  add column lon numeric(8, 4) check (lon between -180 and 180),
  add constraint assets_place_is_whole check (num_nonnulls(country_code, lat, lon) in (0, 3)),
  add constraint assets_cards_have_no_place check (kind = 'hub' or lat is null);

-- Undirected: each pair is stored once, smaller id first. Retired hubs keep their edges, so
-- anything walking this graph must skip hubs with retired_at set.
create table public.hub_edges (
  a_hub_id bigint not null references public.assets (id),
  b_hub_id bigint not null references public.assets (id),
  primary key (a_hub_id, b_hub_id),
  check (a_hub_id < b_hub_id)
);
create index hub_edges_b_idx on public.hub_edges (b_hub_id);

alter table public.hub_edges enable row level security;
revoke all on public.hub_edges from public, anon, authenticated;
grant select on public.hub_edges to authenticated;
create policy edges_read on public.hub_edges for select to authenticated using (true);
