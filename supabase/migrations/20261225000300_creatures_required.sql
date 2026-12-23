-- After conversion every hub has a habitat and every creature has a genome.
-- Each predicate is false, not NULL, when the required value is missing.
do $$ begin
  if not exists (select 1 from pg_constraint
                 where conname = 'assets_hub_has_biome' and conrelid = 'public.assets'::regclass) then
    alter table public.assets add constraint assets_hub_has_biome
      check (kind <> 'hub' or biome is not null);
  end if;
  if not exists (select 1 from pg_constraint
                 where conname = 'assets_creature_has_genome' and conrelid = 'public.assets'::regclass) then
    alter table public.assets add constraint assets_creature_has_genome
      check (kind <> 'card' or genome is not null);
  end if;
end $$;
