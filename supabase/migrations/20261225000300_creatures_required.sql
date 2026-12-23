-- From here every hub has a habitat and every creature has a genome.
-- Each check is false, not NULL, when the required value is missing.
alter table public.assets
  add constraint assets_hub_has_biome check (kind <> 'hub' or biome is not null),
  add constraint assets_creature_has_genome check (kind <> 'card' or genome is not null);
