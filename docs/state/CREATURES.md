# Creature Alpha: collection and data contract

**Proposed design, not deployed.** [Audit](PIVOT-AUDIT.md) · [Release gates](ROADMAP.md). The art and exchange names below are working suggestions, not cleared brand names. Ryan chose original creatures, not these specific designs.

## One creature, one existing asset

A player spots a creature in the exchange, sees its price and past owners, buys it, then recognizes it in their Vault. Someone else can buy **that exact individual** tomorrow. Its face and story don't change hands separately. Ownership, price, sale history and dividend rights stay on the existing asset path. No image API, image blobs, collectible copies, second wallet or new currency.

### Alpha art budget

**12 species total**, three per biome, each with its own silhouette. Four swappable slots: **face** (eyes and mouth together), **crest** (horns/ears), **tail**, **markings**. One fixed signature palette per species (Relay Moth: Oxidized Mint). Resolve it by species and version; mutations alone can alter colours. Use two compatible options per slot for Base, Shiny and Albino. Glitch and Void each use a dedicated fixed four-part set, never rolled or inherited as loose parts. Resolve by version, species and mutation; require exact matching IDs at issuance. The inspector remembers the ordinary part choices only for switching back. This gives 50 distinct looks per species, not a supply target. The art budget counts parts, not issued assets. Only **68** carefully selected Gen-0 individuals go into the economy.

| Biome | Three silhouette briefs | Dawn / Dusk pool keys (internal only) | Shares |
|---|---|---|---|
| Neon Grid | Relay moth with a loop antenna · folded signal ray · spring-legged street beetle | `politicians` / `celebrities` | 10 / 8 |
| Canopy | Cup-shaped moss grazer · leaf-sail glider · hanging seed bell | `countries` / `athletes` | 10 / 8 |
| Geothermal | Kiln-backed crawler · chimney snail · ember skipping stone | `memes` / `eras` | 8 / 8 |
| Solar Dunes | Kite-eared burrower · hourglass strider · solar fan lizard | `parties` / `religions` | 8 / 8 |

Give each biome ten of the existing hubs. Keep city labels and actual routes. Show habitat with a glyph and name, not another competing map colour. Pair the pools for display, **never merge their balances**. One biome filter shows both exchanges; each individual names its exact pool, e.g. “Geothermal · Dawn”. Dawn and Dusk are labels, not payout times. All three native species can appear in either exchange. Stock by species as evenly as possible. Do not change a purchase price, base rarity or market assignment to force a visual match.

## Storage proposal: two additional columns on `public.assets`

| Field | Contract |
|---|---|
| `biome text` | Hubs only. Stable key in `neon-grid`, `canopy`, `geothermal`, `solar-dunes`. Null on collectibles. |
| `genome jsonb` | Collectibles only. Immutable, resolved, versioned appearance and temperament. Null on hubs. |

Example **value**, not a migration or a minted creature:

```json
{
  "v": 1, "species": "relay-moth", "seed": 10472,
  "parts": {"face": "smug", "crest": "loop", "tail": "fork", "markings": "bars"},
  "mutation": "none", "nature": "greedy", "note": "hoards-light"
}
```

- **Keep already-normalized data out of JSON.** `assets.id` is identity, `name` the new display name, `rarity` the existing collector tier. Market, price, owner, retirement and clan state stay outside the genome. All Alpha originals are Gen-0 by issuance; no parent graph, cooldown or station table yet. Do not infer future lineage from appearance.
- **Author once.** A small, versioned source manifest defines the 12 keys, home biome per species, compatible parts, its fixed base palette, mutation overrides and note templates. Generate the reviewed founder list offline from stable seeds, commit the exact resolved values in the new seed migration. No random rolls per request, sale, reload or client. The seed is a reproducibility aid, not identity, proof of rarity or a secret. Keep v1 assets/templates immutable; introduce v2 for incompatible changes. No procedural paid rolls.
- **Validate before writing.** Stage nullable columns first. Reject wrong-kind values; after backfill enforce exactly the appropriate value for each kind. Require a JSON object, exact keys and types, integer seed in 0…2147483647, known version, compatible IDs and explicit non-null fields. SQL `CHECK` must reject missing keys/JSON null, not pass on SQL UNKNOWN. Generate validation lists and test fixtures from the same manifest; verify native biome agrees with the assigned pool. RLS remains on, signed-in read only; no client insert/update or reroll RPC. No JSON index for this small read-all catalog.
- **Render from allowlisted parts only.** A pure component renders a native 48×48 sprite from the genome, not raw SVG/URLs. Scale in integer steps. Paint tail → body → clipped markings → crest → expressive face on a common viewBox with named attachment points. Namespace masks per rendered instance, including two copies on one page. Missing versions get a neutral silhouette and a readable name, not a new roll. No runtime network art requests. Keep editable originals and source/licence records.
- **Personality without power.** Example: “It collects the last flicker from every streetlight on its route.” Pick the note by stored template ID and immutable inputs, never the current owner or clock. Blink at rest, bounce on confirmed purchase, shake locally on buy intent; respect reduced motion. No cross-client notification of failed attempts. Shiny/Albino/Glitch/Void are optional curated treatments, not extra base palettes or yield multipliers. The inspector previews Base (`none`), Shiny, Albino, Glitch and Void. In play the mutation is fixed, not a user selection. Incidence is undecided. Check silhouette and text labels without colour. Review the visible trait combinations for accidental duplicates; different seeds alone do not make two individuals visually distinct.

## Safe content cutover (future work)

1. Inventory the actual target just before migration. Compare by legacy slug, kind and pool, not assumed contiguous IDs. Include retired rows. Stop for any missing, duplicate, extra or conflicting mappings. Save a reversible content mapping; keep deployed migrations intact. Their historical text and old market IDs remain visible to developers, not game copy. A full purge of legacy internal identifiers is a separate project.
2. Expand with a new schema migration; keep seed-only updates in a new `_seed_` migration. Adapt unseeded factories before final constraints. Lock assets by ID then markets by ID, in one transaction for the content switch. Apply original names, collision-free neutral slugs, approved genomes, habitat keys and market display names. **No retirement, inserts of new shares, ledger edits or refunds.** A bought asset converts with its owner and history. Confirm the exact old-to-new mapping with Ryan before hosted cutover.
3. Prove pre/post equality for IDs, ownership, retirement, price inputs and timestamps, sale rows, market IDs, share counts, pools and payout dates, wallets, ledger, map edges and war state. Compare price at a fixed instant, not two different points on the decay clock. Check books and exercise resale, dividend, admin refund, delayed refresh and a siege. Test old client compatibility and an unknown renderer version. Roll back labels/traits only by reviewed forward migration if needed; never rewind trades made since launch.

## What can change value?

**Alpha:** sell price escalates on purchase and decays toward base. Seller receives price less fee; the pool earns its configured cut. Pool demand already varies dividends. This is not species-specific yield. The dividend denominator includes unowned and retired assets, so only describe a possible payout. No new minting, rent bonus, protection or combat advantage from genomes.

**Phase 2 recommendation:** test habitat placement first, then one weather event. Start with a non-paying preview. Before enabling payouts, model the proposed +40% against Strongholds and set caps, funding and stacking rules. Use a unique creature and hub pairing, lock both assets in order, verify ownership and settle elapsed intervals before changes. A sale or retirement of either clears the placement atomically. A garrison must not protect its creature from buyout. Never award a whole claim window for a last-second placement.

**Defer breeding and fusion.** Burning Tokens does not cancel the dilution caused by creating another fee share. Retiring two parents and adding a child still increases today's denominator. First test a paid, cosmetic offspring in the Vault **outside dividend assets**, with immutable parent IDs and inherited compatible parts. For tradeable offspring first define fixed share slots or a separate non-dividend class. Gate on supply simulation, price/fee consent, ledgered burn, server cooldowns, ownership rechecks under ordered locks, no double use or sale race, and no duplicate issuance on retries. No genetic payout advantage.

### Proposed Phase 2 mutation odds — not live or approved rates

Interpret “rare offspring” as a mutation, not the asset rarity tier. For one completed breeding, use one server-side draw over 100,000 equally likely outcomes. No stacking: either direct parent being Glitch or Void qualifies once, regardless of pairing. No inherited odds bonus from grandparents. No effect on the curated Alpha founders.

| Parents | Base | Shiny | Albino | Glitch | Void |
|---|---:|---:|---:|---:|---:|
| Neither special | 95,000 | 4,000 | 900 | 99 | 1 |
| At least one Glitch or Void | 94,500 | 4,400 | 1,000 | 99 | 1 |

Raise mutation chance from 5% to 5.5% using only Shiny and Albino. Void stays at 1 in 100,000 even for two Voids. Special parts never pass individually: roll the form first, apply its fixed set on a special result, otherwise fill missing compatible slots from the species’ ordinary parts. Before release, exhaustively test bucket sizes for every pairing, replay-safe draws and mutation supply at projected breeding volumes. No guaranteed Void after a run of failures.
