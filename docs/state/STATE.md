# State of the project

_Checked 2026-12-25. **Live:** 68 creatures, habitats and the pixel interface (released 2026-12-24). **Turf war prototype:** kept by Ryan, playable at https://rfinnamore.github.io/culture-wars/turf/. **Now:** M5, the Alpha. **M5.3 is done on `prototype/relay-moth`: the whole turf war runs on a real server, with accounts, rivals and seven nights.** It has only run on this machine; none of it is deployed. Next: M5.4, the exchange, trades and the admin console._

[Roadmap](ROADMAP.md) · [The Alpha](ALPHA.md) · [Visual style](VISUAL-STYLE.md) · [Creatures](CREATURES.md) · [Release record](RELEASE-CREATURES.md) · [Decisions made for Ryan](REVIEW-LOG.md)

## Live
- **App**: https://rfinnamore.github.io/culture-wars/ (GitHub Pages, deployed from `main` by
  `.github/workflows/deploy-web.yml`, which carries the publishable Supabase key).
- **Turf war prototype**: https://rfinnamore.github.io/culture-wars/turf/, one offline page. `deploy-web.yml` rebuilds it from `main` beside the game. It has no accounts and touches no data.
- **Repo**: https://github.com/rfinnamore/culture-wars (public). `main` is deploy.
- **Supabase project**: `lqpjrxpuacuifoyrcyxj`, https://lqpjrxpuacuifoyrcyxj.supabase.co
- **Auth**: Discord only (email provider off). Supabase Site URL is
  `https://rfinnamore.github.io/culture-wars/` and that value is on the redirect allowlist; the
  old `*.trycloudflare.com` entry is still in the allowlist and can be removed. Supabase's
  Discord provider uses the "Culture Wars" Discord app (Client ID 1585086622754676938); the
  client secret lives in Supabase only, never in the repo.
- **Database**: Postgres 17 via the pooler; migrations in `supabase/migrations/`:
  - `20261223000100_economy_core.sql` — all tables, ledger, RPCs (`buyout`, `claim_rent`),
    `private.*` internals, trigger for new users (Discord signups get 1000 Tokens).
  - `20261223000200_dividend_schedule.sql` — pg_cron `pay-dividends` at 00:05 UTC.
  - `20261223000300_seed_hubs.sql` — 12 hubs (New York 500 … Lagos 100), rent 10% of base/day.
  - `20261223000400_seed_cards.sql` — 8 markets, 68 cards.
  - `20261224000100_admin.sql` — `profiles.is_admin`, `admin_retire`; `finnalips` is the admin.
  - `20261224000200_map.sql`, `…300_seed_map.sql` — country and coordinates on hubs, `hub_edges`, 28 more hubs.
  - `20261224000400_clans.sql` — `clans`, `clan_members`, `events`, treasury as a ledger account.
  - `20261224000500_strongholds.sql` — `stronghold_hubs` view, rent bonus inside `private.rent_due`.
  - `20261224000600_sieges.sql` — `hub_layers`, `sieges`, `assets.breached_until`, `buyout` refuses fortified hubs.
  - `20261225000100_creatures.sql`, `…200_seed_creatures.sql`, `…300_creatures_required.sql` — `genome` on creatures, `biome` on
    hubs, validation, the in-place conversion, and `private.creature_conversion` (old names, never exposed to players).
- **Ops gotcha**: Chrome caches the old build; hard reload (cmd+shift+r) after a deploy.

## Data model (as deployed)
- `profiles(id, username, is_admin)` (readable by signed-in players, writable by nobody), `wallets(user_id, balance)` — own wallet readable only (RLS).
- `markets(id, name, pool, last_payout_on)` — card pools.
- `assets(id, kind 'hub'|'card', market_id, slug, name, rarity 'common|rare|epic|crown',
  base_price, list_price, price_set_at, last_paid, rent_per_day, rent_from, owner_id,
  retired_at, biome (hubs), genome (creatures))` plus computed `current_price(assets)`. `kind` is still 'card' for creatures.
- `asset_sales(asset_id, buyer_id, seller_id, price, created_at)` — doubles as provenance.
- `ledger(txn_id, account 'wallet|pool|clan|mint|burn', user_id, market_id, asset_id, clan_id, amount, reason)`.
- `clans(id, tag, name, treasury, disbanded_at)`, `clan_members(user_id, clan_id, role)`, `events` (feed, not money),
  `hub_edges(a_hub_id, b_hub_id)`, `hub_layers(asset_id, expires_at)`, `sieges(asset_id, clan_id, ends_at,
  next_strip_at, ended_at, outcome)`. A siege that ran out keeps `ended_at` null; open means `ends_at` is ahead too.
- `economy_config`: starter 1000, fee 500 bps, pool 300 bps, bump 2500 bps, decay 500 bps/day,
  rent cap 24 h; plus every clan, Stronghold, layer and siege number (see DECISIONS.md).
- Clan and war RPCs: `create_clan`, `join_clan`, `leave_clan`, `set_clan_role`, `kick_member`, `donate_clan`,
  `withdraw_clan`, `disband_clan`, `fortify`, `start_siege`, `strip_layer`.
- RPCs: `buyout(asset_id, max_price)`, `claim_rent()`, `admin_retire(asset_id)` (`not_admin`
  unless the caller is admin); private: `pay_dividends()`,
  `retire_asset(id)`, `check_books()`, `post()`, `rent_due()`, `price_at()`.
- Rules: see `AGENTS.md`. Every Token movement produces balanced ledger entries; check_books() must be empty.

## What works
- **Interface** (`web/`): `App.tsx` (session), `Shell.tsx` (player data and actions), `game.ts` (the contract screens use), `ui/`,
  `screens/`. Five tabs: Map, Exchange, Vault, Clan, Ranks. Activity and Settings sit in the header; Admin (admins only) is in Settings.
  Every screen is described in [MENUS.md](MENUS.md). Creature data comes from `scripts/make-creature-data.mjs`.
- **Map:** 40 hubs, clan colours, Strongholds, layers and sieges; buy, collect, fortify and besiege from the hub sheet.
- **Creatures:** 68 individuals of 16 species, 8 exchanges, two-tap buyout, sale history. Stats show but have no effect.
- **Clans, Strongholds and sieges** were played through with two accounts on the local stack and by RPC on the hosted database (rolled back).
  **Nobody has used them signed in on the live site yet.**
- A resale sends 3% to its pool and burns the rest of the fee, subject to rounding. A first sale burns the full remainder. Dividends run daily at 00:05 UTC.
- Refresh: each query settles alone. One failing keeps the rest updating; all failing shows a notice that clears on recovery.
- Local tests: 48 in `tests/db/` (`npm run test:db`), including two crossfire deadlock tests; the war one fails if too few sieges
  happened to prove anything. Another 6 in `tests/web/` (`npm run test:web`) check that rent on screen matches the database. Both run in CI.
- `scripts/local-stack.ts`: the whole app signed in on throwaway data (see OPERATIONS.md).

Ryan has seen the live site signed in and likes it. **Not checked since the release:** a real phone, Safari, a screen reader. The signed-out page was checked live, and buying,
reselling and collecting rent were run on the live database as made-up players and cancelled.

## Live snapshot (read-only query, 2026-12-24 02:49 UTC, just after the release)
- 1 account: `finnalips` (Ryan's Discord), owning 2 hubs (Tokyo, Seoul) and 1 creature.
- 108 assets (40 hubs, 68 creatures), none retired. 60 ordinary, 4 Shiny, 2 Albino, 2 Glitch; ten hubs per habitat. 3 sales ever. No clans, no sieges.
- `check_books()` empty. 13 migrations applied, the latest `20261225000300`.
- **OpenRouter is nearly empty (2026-12-25):** $4.61 of prepaid credit, shared with Ryan's other agents. Ryan: use only the Claude subscription. `route.py budget` had been showing the monthly cap instead of the credit; it now shows the smaller of the two.
- Earlier reading, of the cap: $31.93 left on 2026-12-24 after M5.1 (about $33 after planning M5 ($100 a month, resets monthly); floor unchanged. About $5 of that day went on the planning chat itself, which was running through OpenRouter instead of the subscription).

## Known gaps and bugs
- Retiring cannot be undone from the app, and no record says which admin did it. Fine with one
  admin; add an actor column before there is a second.
- If the markets query fails on the very first load, the Exchange is empty until the next 5 s poll.
- A pool smaller than its number of cards pays nothing that day and carries over.
- `start_siege` charges the configured price without a "most I agreed to pay" check. Only we can change that price.
- A siege continues if the attackers lose the hub that touched it. By design; watch it in the playtest.
- No Discord bot, no season reset, no rate limits, no way to undo a disband.
- The BigInt point from review (JS number for Tokens) was declined twice: prices are capped at
  1e12 by DB check, well inside JS exact integer range (9e15). Do not re-litigate unless a cap moves.
- The `*.trycloudflare.com` redirect-URL entry in Supabase is stale.

## Accounts and secrets (locations only, never values here)
- DB password + Supabase vars: `/opt/data/profiles/app/secrets/culture-wars-dev.env` (outside the repo).
- Local dev vars: `web/.env.local` (publishable key only, git-ignored).
- GitHub CLI logged in as `rfinnamore` (container config); binary is not on PATH (see OPERATIONS.md).
- Supabase dashboard is logged in in Ryan's Chrome; routing scripts live in the routing skill.

## Prototypes (standalone pages; the game imports none of them)
- **`prototypes/turf/`** (M4.6): **the base for the Alpha.** Rules, engine, rivals, strategy test and the whole interface in `ui/`. Known fault: Tokens pile up. M5.1 rebuilt the fight window and the exchange.
- **`web/src/fx/`** (M5.1): pixelfx copied in plus our `fx` module. The web app doesn't import it yet.
- **`prototypes/look/`** (M4.6): the approved cards, crests, windows and buttons, painted by `paint.py`.
- **`prototypes/war/`** (M4.6): a seven-day war against a bot called Red, with eight types, one special rule per species and guards with
  secret plans. Ryan played it on 2026-12-23: "a little arbitrary at the moment but its a good start". It is replaced by the turf war.
  Rules and test results: [BRIEF.md](../../prototypes/war/BRIEF.md). No database side, no outside review.
- **`prototypes/world/`** (M4.6): the original world map as pixel art, 24 territories in 7 regions, on a page with made-up owners. Ryan called it beautiful; it was then enlarged, with uneven regions and two islands, as he asked. The turf war is played on it.
- Kept for reference: `relay-moth/` (first art proof), `roster/` (the art and founder source), `menus/` (interface design), `showdown/` (first fight).

## Next
M5.3 in [ROADMAP.md](ROADMAP.md), in a new chat: see [NEXT-CHAT.md](NEXT-CHAT.md). It starts with seats, purses and starters.
