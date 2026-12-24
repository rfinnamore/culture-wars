# Creature Alpha: collection and data contract

**Live since 2026-12-24.** The turf war ([CORE-LOOP.md](CORE-LOOP.md)) will add ordinary wild creatures, reset rarity and drop the Dawn and Dusk pools; the art, genomes and 68 Founders stay. [Release record](RELEASE-CREATURES.md) · [Audit of the old game](PIVOT-AUDIT.md). Ryan approved all 16 species, their names and the founder rule. The names have had light web searches, not a trademark check. Everything about breeding, Void and habitat bonuses is still a proposal.

## One creature, one existing asset

A player spots a creature in the exchange, sees its price and past owners, buys it, then recognizes it in their Vault. Someone else can buy **that exact individual** tomorrow. Its face and story don't change hands separately. Ownership, price, sale history and dividend rights stay on the existing asset path. No image API, image blobs, collectible copies, second wallet or new currency.

### Alpha art budget

**16 species total**, four per biome, each with its own silhouette. Four swappable slots: **face** (eyes and mouth together), **crest** (horns/ears), **tail**, **markings**. One fixed signature palette per species (Omen, formerly Relay Moth: Oxidized Mint). Resolve it by species and version; mutations alone can alter colours. Use two compatible options per slot for Base, Shiny and Albino. Glitch and Void each use a dedicated fixed four-part set, never rolled or inherited as loose parts. Resolve by version, species and mutation; require exact matching IDs at issuance. The inspector remembers the ordinary part choices only for switching back. This gives 50 distinct looks per species, not a supply target. The art budget counts parts, not issued assets. Only **68** carefully selected Gen-0 individuals go into the economy.

| Biome | Species | Dawn / Dusk pool keys (internal only) | Shares |
|---|---|---|---|
| Neon Grid | Omen (harbinger moth) · Ophan (wheel angel) · Filament (neon dragon) · Talaria (winged messenger, after Hermes) | `politicians` / `celebrities` | 10 / 8 |
| Canopy | Lerna (swamp hydra) · Hart (deathless stag) · Mandrake (root dragon) · Gaja (threshold guardian, after Ganesh) | `countries` / `athletes` | 10 / 8 |
| Geothermal | Seraph (burning angel) · Fafnir (hoard dragon) · Kraken (vent horror) · Ananta (endless guardian, after Vishnu) | `memes` / `eras` | 8 / 8 |
| Solar Dunes | Sphinx (riddle keeper) · Ammit (heart eater) · Sirocco (sandstorm wyvern) · Ares (living war armour) | `parties` / `religions` | 8 / 8 |

Art, parts, palettes, notes and voice lines: [`prototypes/roster/`](../../prototypes/roster/index.html), content in `manifest.json`. Natures and stats: [STATS.md](STATS.md). Screens: [MENUS.md](MENUS.md). Art rules for this roster:

- **Accuracy.** Seraph (Isaiah 6): six wings, two over the face, two over the feet, two flying, a live coal, no eyes on the wings. Ophan (Ezekiel 1, 10): wheel within a wheel, beryl, rims full of eyes, no head or body; it moves without turning, so never animate it turning to face someone.
- **Names.** Gaja, Ananta and Talaria are deliberately not called Ganesh, Vishnu or Hermes. Hindu groups have protested deities in games (SMITE's Kali, 2012; the “Ganesha Gold” slot, 2019), and the fashion house Hermès won a permanent injunction over digital collectibles (MetaBirkins, 2023).
- **Placement.** Keep Seraph, Ophan, Gaja and Ananta out of Solar Dunes, which inherits the old `religions` pool. The migration must never print an old-to-new pair: compute each row's place in its pool (price high to low, then slug) in SQL and join on pool and place. All 68 pairs were read privately on 2026-12-23 and about a dozen founders renamed; the list lives outside the repo.
- Species drawn from living worship (Gaja, Ananta, Seraph, Ophan) never get a Glitch or Void version, and their voice lines never taunt.
- **Colour.** No species is mainly gold, pale cream or purple; those signal Shiny, Albino and Void.

Give each biome ten of the existing hubs. Keep city labels and actual routes. Show habitat with a glyph and name, not another competing map colour. Pair the pools for display, **never merge their balances**. One biome filter shows both exchanges; each individual names its exact pool, e.g. “Geothermal · Dawn”. Dawn and Dusk are labels, not payout times. All four native species can appear in either exchange. Stock by species as evenly as possible. Do not change a purchase price, base rarity or market assignment to force a visual match.

## Storage: two columns on `public.assets`

Built in migrations `20261225000100` to `…300`, with `private.genome_ok` checking every value.

| Field | Contract |
|---|---|
| `biome text` | Hubs only. Stable key in `neon-grid`, `canopy`, `geothermal`, `solar-dunes`. Null on collectibles. |
| `genome jsonb` | Collectibles only. Immutable, resolved, versioned appearance and temperament. Null on hubs. |

Example **value**, not a migration or a minted creature:

```json
{
  "v": 1, "species": "omen", "seed": 10472,
  "parts": {"face": "smug", "crest": "loop", "tail": "fork", "markings": "bars"},
  "mutation": "none", "nature": "sneaky", "note": 0
}
```

- **Keep already-normalized data out of JSON.** `assets.id` is identity, `name` the new display name, `rarity` the existing collector tier. Market, price, owner, retirement and clan state stay outside the genome. All Alpha originals are Gen-0 by issuance; no parent graph, cooldown or station table yet. Do not infer future lineage from appearance.
- **Author once.** A small, versioned source manifest defines the 16 keys, home biome per species, compatible parts, its fixed base palette, mutation overrides and note templates. Generate the reviewed founder list offline from stable seeds, commit the exact resolved values in the new seed migration. No random rolls per request, sale, reload or client. The seed is a reproducibility aid, not identity, proof of rarity or a secret. Keep v1 assets/templates immutable; introduce v2 for incompatible changes. No procedural paid rolls.
- **Validate before writing.** Stage nullable columns first. Reject wrong-kind values; after backfill enforce exactly the appropriate value for each kind. Require a JSON object, exact keys and types, integer seed in 0…2147483647, known version, compatible IDs and explicit non-null fields. SQL `CHECK` must reject missing keys/JSON null, not pass on SQL UNKNOWN. Generate validation lists and test fixtures from the same manifest; verify native biome agrees with the assigned pool. RLS remains on, signed-in read only; no client insert/update or reroll RPC. No JSON index for this small read-all catalog.
- **Render from allowlisted parts only.** A pure component renders a native 48×48 sprite from the genome, not raw SVG/URLs. Scale in integer steps. Paint tail → body → clipped markings → crest → expressive face on a common viewBox with named attachment points. Namespace masks per rendered instance, including two copies on one page. Missing versions get a neutral silhouette and a readable name, not a new roll. No runtime network art requests. Keep editable originals and source/licence records.
- **Personality without power.** Example: “It collects the last flicker from every streetlight on its route.” Pick the note by stored template ID and immutable inputs, never the current owner or clock. Blink at rest, bounce on confirmed purchase, shake locally on buy intent; respect reduced motion. No cross-client notification of failed attempts. Shiny/Albino/Glitch/Void are optional curated treatments, not extra base palettes or yield multipliers. The inspector previews Base (`none`), Shiny, Albino, Glitch and Void. In play the mutation is fixed, not a user selection. No Void appears in curated Alpha founders. Proposed Phase 2 odds are below. Check silhouette and text labels without colour. Review the visible trait combinations for accidental duplicates; different seeds alone do not make two individuals visually distinct.

### Alpha Founder distribution

**Zero Voids in the curated Alpha roster.** No custom Void handout, no founder recipe using Void art, and no mutation bonus on first purchase. No operator Void grants before the first player-earned discovery; after that, only a separately approved, logged exception, never a seeded recipe. Do not hand out the first one. Glitch: two founders proposed, one Omen and one Filament; four Shiny and two Albino; Void enters only through later player activity. Ordinary Shiny and Albino founders follow the reviewed manifest. Do not make trading the only way to discover a Void.

### Void identity and discovery

These are **Phase 2**, with breeding, played for the first time after Alpha. They add recognition, never economic advantage.

| Piece | Proposed rule |
|---|---|
| Serial | Create an ordinary creature plus its immutable Void serial in **one** transaction. Disk-persist `numero` per ordered pair `(species, mutation)`; Void must start at **#1** and have no gaps, collisions, reuse or batch preallocation. Editing a count is not a ledger move. A failed or rolled-back breeding consumes no serial; the serial is assigned only on successful issuance. Existing appearance versions stay untouched. |
| First breeder | Store the user who owned the parent slot that paid for and executed the breeding, from the authenticated request, not a name in the payload. This is the creator credit at issuance. Later sales, buys or transfers change the current owner and never rewrite that record. Do not describe the first owner of a Void as its breeder. If another player found one through a future non-breeding route, that route needs its own named credit field. No invented lineage from the initial roster. |
| Vault background | Render a dedicated optional cosmetic, keyed by species and mutation version. It is not part of inherited parts, not tradeable inventory, not a reroll or a reward tier. It moves with the creature view, not the wallet. Still readable with textures off; honour reduced motion and supply a static fallback. |
| Serial display | Show “Void #1” visibly on the creature detail and in its Vault tile. The serial is a public fact, immutable and attached to the asset ID. It is not an input to price, dividends, breeding rolls, power or slot protection. Avoid ranking people by who pays most; serials record discovery only. |
| Discord announcement | A successful issuance queues one durable, deduplicated announcement keyed by creature ID and mutation. State the species, serial, and breeder display name/link; use the existing signed-in player links only if they are safe. An ordinary buyout or a retry MUST NOT announce it again. Do not broadcast an announcement from an uncommitted transaction. |

**Failure boundary:** if the creature commits without the announcement, record it as pending and retry. A Discord timeout or lost response can mean the message landed anyway. For ambiguous attempts, read recent channel messages and match the stored creature link and serial before retrying, or accept a labelled duplicate and correct it. Never create a second creature to prove the notice landed. A Discord outage must not fail, lock or reverse a paid breeding. If an announcement fires after a failed issuance, post a short correction, keep the record accurate and do not mint a replacement to justify the notice. The notice goes to Ryan’s configured server, not every server, with mentions disabled. Names are untrusted text. Show an unannounced serial once the system recovers; count it from the creature record, not from messages sent.

**Before turning this on, define and test:** the exact species scope and arithmetic for the bonus; eligible parent ownership at commit; affordable price consent and a max cost; who pays and who loses what; slot reuse or parent cooldown and whether parents leave ownership; concurrency against a sale/retire; semantic idempotency for one breeding intent; all-or-nothing serial, asset, ledger and outbox writes; and the visible “Void in existence” count from committed assets. Run a simulated economy at expected breeding volume before release. Void odds remain 1 in 100,000 even after 1,000 attempts: no pity timer and no “boosted odds” marketing.

## Safe content cutover

The rules the migrations were built to. The steps to run are in [RELEASE-CREATURES.md](RELEASE-CREATURES.md).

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