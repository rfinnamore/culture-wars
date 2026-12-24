# Pivot audit: M4 (51e83eb) → Creatures

_Historical: written before the creature release of 2026-12-24._ M4 was live and the changes below were proposals. Design target: [CREATURES.md](CREATURES.md). No resets, no migration
edits, no new tables.

## Coverage check
`git ls-files` at 51e83eb: 84 tracked files, 34 under `web/src`, 10 migrations. Declarations: 13 public
tables, `stronghold_hubs`, 31 distinct functions (16 public, 15 private), 68 seeded cards in 8 markets,
40 hubs in `20261224000300_seed_map.sql`.

## Change in the creature pass

| Target | Action | Preserve |
|---|---|---|
| `assets` | Add nullable `biome` on hubs and `genome` JSONB on collectibles. Match old collectible slugs once; replace their names and slugs, including retired rows. | `kind='card'` at the storage boundary, IDs, price clocks, owner, rarity, retirement and `market_id`. No `cards` table to rename. |
| `markets` | Rename display names to Dawn/Dusk exchanges per biome. Do not surface legacy IDs in labels or URLs. | Eight fee pools, keys, balances, payout dates and fixed share counts. There is no `sector` table. |
| `20261223000400_seed_cards.sql`, `20261224000300_seed_map.sql` | Historical inputs only. Apply a **new** backfill; never edit deployed seeds. | Map seed places the original 12 hubs and adds 28; keep geography and connections. |
| `web/src/lib/api.ts` | `Card` → `Creature`, `CardSale` → `CreatureSale`, `fetchCards` → `fetchCreatures`, `fetchCardHistory` → `fetchCreatureHistory`; decode genome, read hub biome. | Explicit column lists need updating. Keep the card filter, active-only list, owner fallback, market reads, RPC signatures and ID-based history. Normalize numeric IDs at the boundary; TypeScript currently says string. |
| `App.tsx`, `Tabs.tsx`, `NextStep.tsx` | Replace cards route, data names, overlays, guide copy and CTA; map stored `card` dismissal to the new step. | Independent refresh, guarded two-tap buys, per-account resets, polling. Check six tabs at 375 px. |
| `CardsView.tsx`, `CultureCard.tsx`, `CardDetail.tsx` | → `CreaturesView.tsx`, `CreatureTile.tsx`, `CreatureDetail.tsx`. New `CreaturePortrait.tsx` composes SVG. Filter by habitat; show the actual exchange, pool, rarity, nature, field note and provenance. | Keep pricing, confirmation and market controls. Check focus on close. Do not present pooled dividends as guaranteed income. |
| `Vault.tsx`, `RanksView.tsx`, `AdminView.tsx` | Reuse portrait tile for owned creatures; update counts, types, search, exchange fallback and retire confirmation. | Private collection, public holdings, admin gate and refund. No public profile gallery today. |
| `HubCard.tsx`, `HubPanel.tsx`, `MapView.tsx`, `ClanHome.tsx` | Show biome icon + text on map/list, detail and clan land; include it in accessible names. | Preserve clan colours, Stronghold links, layers, timers and real city names. |
| `Landing.tsx`, `Feed.tsx` | Introduce the creature loop. Replace the sale fallback “a hub” with “an asset” since sales cover both kinds. | Keep event-specific hub copy and the merged activity stream. |
| `Culture.css`, `App.css`, `Map.css`, `index.css` | Retheme tiles, compact tabs, habitat glyphs, reduced-motion rules. | Keep generic card layout classes, rarity tokens and visible focus. |
| `tests/db/harness.ts`, `map.test.ts`, `admin.test.ts`, `economy.test.ts`, `war.test.ts` | Support new row shapes in factories, add seeded cutover and shape tests; keep geography, retirement, dividend, war exclusions and concurrency checks. | Test both seeded and unseeded boot. Keep `clans.test.ts` intact. |
| `scripts/local-stack.ts`, `scripts/simulate-economy.ts` | Use the signed-in stack for before/after cases. Simulator hard-codes sample prices and assigns pools by index; use real cohort sizes before balancing new effects. | Keep `/war`, `/skip/15` and old simulation as baseline, not proof of new yields. |

## Leave alone for Alpha

| Area | Exact inventory |
|---|---|
| Player and money tables | `profiles`, `wallets`, `economy_config`, `ledger` — no genome copies, new balances or money reasons. `asset_sales` **is** provenance; no parallel `steal_history`. |
| War tables | `hub_edges`, `clans`, `clan_members`, `events`, `hub_layers`, `sieges` — unchanged. Habitat is neither clan membership nor adjacency. |
| View | `stronghold_hubs` (same definition; hubs still connect by `hub_edges`). |
| Public functions (16) | `admin_retire`, `buyout`, `claim_rent`, `create_clan`, `current_price`, `disband_clan`, `donate_clan`, `fortify`, `join_clan`, `kick_member`, `layer_cost`, `leave_clan`, `set_clan_role`, `start_siege`, `strip_layer`, `withdraw_clan`. |
| Private functions (15) | `check_books`, `check_can_join`, `handle_new_user`, `layer_cost_at`, `layers`, `lock_hub`, `lock_my_clan`, `note`, `note_strongholds`, `pay_dividends`, `pay_for_layer`, `post`, `price_at`, `rent_due`, `retire_asset`. |
| Web shell & helpers | `Clans.css`, `Ranks.css`, `War.css`, `lib/format.ts`, `lib/geo.ts`, `lib/land.ts`, `lib/supabase.ts`, `lib/war.ts`, `main.tsx`, `vite-env.d.ts`; keep `Header.tsx` branding, `ClansView.tsx` directory, `Toasts.tsx`, `WarPanel.tsx` and `scripts/make-land.py`. |
| Infrastructure | `.github/workflows/ci.yml`, `deploy-web.yml`; `package.json`, `web/package.json`, lockfiles, `skills-lock.json`; `supabase/config.jsonc`, `supabase/README.md`, `supabase/.gitignore`; `web/index.html`, `vite.config.ts`, `tsconfig*.json`, `public/favicon.svg`, `public/icons.svg`. |
| Mechanics | Buying, pools, dividends, rent, clans, Strongholds, layers, sieges, retirement keep their M4 rules. Breeding, stationing, weather, new power rules are post-alpha. |

## Known issues to carry into the plan (no reset)

- The old seed header says 69; Postgres loaded 68. `harness.ts` skips `_seed_` files by default. Use `startDb({ seeds: true })` like the map test; keep schema changes separate from seed data.
- The UI excludes retired assets; `private.pay_dividends` counts **all** shares, burns unowned portions and carries remainders. Retiring then replacing the roster would mint refunds and dilute holders. Leave the dividend schedule alone.
- The siege migration contains the effective `buyout`, not the original economy file. It refuses fortified hubs; sales close active sieges. `breached_until` blocks rebuilding. No creature shields exist.
- `fetchSales` and `fetchEvents` join current asset names. Old transactions will display the new name; `fetchCardHistory` filters by asset ID and returns the latest 30 sales, without a name or clan snapshot. Do not rewrite sale rows.
- Ranks: `RanksView.tsx` orders players by summed `current_price` ("Holdings"), clans by hub count; renaming copy must not change ranking.
## Reproduction baseline

On a fresh seeded throwaway Postgres at this revision, RLS was enabled on all 13 game tables. Two local users bought the same collectible in succession for 70 and 88 T. `asset_sales` held both prices, its pool held 4 T and `private.check_books()` returned no rows. This verifies M4, **not** a migration. Re-run that sequence across the future cutover.
