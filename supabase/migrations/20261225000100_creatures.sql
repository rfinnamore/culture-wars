-- Creatures stay assets: genome and biome columns, validation, and the old-card audit row.
-- No ids, owners, prices, clocks, rarity, markets, sales, pools, wallets or ledger rows change.

alter table public.assets
  add column if not exists biome text,
  add column if not exists genome jsonb;

-- Never null, never raises on any jsonb input. Version 1 has no Void mutation.
create or replace function private.genome_ok(g jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case
    when jsonb_typeof(g) is distinct from 'object' then false
    else coalesce(
      (g ?& array['v', 'species', 'parts', 'mutation', 'nature', 'note'])
      and (g - array['v', 'species', 'parts', 'mutation', 'nature', 'note']) = '{}'::jsonb
      and jsonb_typeof(g->'v') = 'number'
      and g->'v' = '1'::jsonb
      and g->>'species' in (
        'omen', 'ophan', 'filament', 'talaria', 'lerna', 'hart', 'mandrake', 'gaja',
        'seraph', 'fafnir', 'kraken', 'ananta', 'sphinx', 'ammit', 'sirocco', 'ares'
      )
      and g->>'nature' in (
        'brash', 'blunt', 'hotheaded', 'stoic', 'stubborn', 'wary',
        'sneaky', 'nosy', 'twitchy', 'smug', 'dramatic', 'loyal'
      )
      and g->>'mutation' in ('none', 'shiny', 'albino', 'glitch')
      and jsonb_typeof(g->'parts') = 'string'
      and case
        when g->>'mutation' = 'glitch' then
          g->>'parts' = 'glitch' and g->>'species' in ('omen', 'filament')
        else
          length(g->>'parts') = 4 and g->>'parts' ~ '^[01]{4}$'
      end
      and jsonb_typeof(g->'note') = 'number'
      and g->'note' in ('0'::jsonb, '1'::jsonb),
      false
    )
  end
$$;

revoke all on function private.genome_ok(jsonb) from public, anon, authenticated;

-- Idempotent so the schema can be applied before the content switch in a test that later
-- runs the remaining migration range from the same starting point.
do $$ begin
  if not exists (select 1 from pg_constraint
                 where conname = 'assets_biome_known' and conrelid = 'public.assets'::regclass) then
    alter table public.assets add constraint assets_biome_known
      check (biome is null or biome in ('neon-grid', 'canopy', 'geothermal', 'solar-dunes'));
  end if;
  if not exists (select 1 from pg_constraint
                 where conname = 'assets_biome_hubs_only' and conrelid = 'public.assets'::regclass) then
    alter table public.assets add constraint assets_biome_hubs_only
      check (biome is null or kind = 'hub');
  end if;
  if not exists (select 1 from pg_constraint
                 where conname = 'assets_genome_creatures_only' and conrelid = 'public.assets'::regclass) then
    alter table public.assets add constraint assets_genome_creatures_only
      check (genome is null or kind = 'card');
  end if;
  if not exists (select 1 from pg_constraint
                 where conname = 'assets_genome_valid' and conrelid = 'public.assets'::regclass) then
    alter table public.assets add constraint assets_genome_valid
      check (genome is null or private.genome_ok(genome));
  end if;
end $$;

create table if not exists private.creature_conversion (
  asset_id bigint primary key references public.assets (id),
  old_slug text not null,
  old_name text not null,
  converted_at timestamptz not null default now()
);
alter table private.creature_conversion enable row level security;
revoke all on private.creature_conversion from public, anon, authenticated;

-- The existing table-level select grant on public.assets covers the new columns; no new grant.
