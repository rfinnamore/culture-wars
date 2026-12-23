# State of the project

_2026-12-23 · M4 is the live build. The original-creature pivot is a design decision, not a deployed migration._

[Audit](PIVOT-AUDIT.md) · [Data model and conversion proposal](CREATURES.md) · [Roadmap](ROADMAP.md). No live assets, names, ownership, balances or game rules changed during planning.

## Live
- **App**: https://rfinnamore.github.io/culture-wars/ (GitHub Pages, deployed from `main` by
  `.github/workflows/deploy-web.yml`, which carries the publishable Supabase key).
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
- **Ops gotcha**: Chrome caches the old build; hard reload (cmd+shift+r) after a deploy.

## Data model (as deployed)
- `profiles(id, username, is_admin)` (readable by signed-in players, writable by nobody), `wallets(user_id, balance)` — own wallet readable only (RLS).
- `markets(id, name, pool, last_payout_on)` — card pools.
- `assets(id, kind 'hub'|'card', market_id, slug, name, rarity 'common|rare|epic|crown',
  base_price, list_price, price_set_at, last_paid, rent_per_day, rent_from, owner_id,
  retired_at)` plus computed `current_price(assets)`.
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
- Discord login. Tabs: Map (default, with a List toggle), Cards, Vault, Clans, Ranks, and Admin for admins.
- Map: 40 hubs, clan colours, Stronghold links, layer and siege rings, a panel to buy, claim, fortify and besiege.
- Clans, Strongholds and sieges played through with two accounts on the local stack at 375 px and 1440 px, and by RPC on
  the hosted DB (rolled back). **Nobody has used them signed in on the live site yet.**
- Ranks: players by Holdings, clans by hubs. A next-step guide walks a new player to a hub, a card and a clan.
- Cards: market chips with pools, 68 card tiles with rarity badges, card detail with
  provenance history, two-step buyout (same RPC), vault (owned cards + hubs).
- A card resale sends 3% to its pool and burns the rest of the fee, subject to rounding. First sale burns the full remainder (70 T → 2 pool,
  68 burn). Daily dividend job is scheduled (ran on time 2026-12-23 00:05 UTC, before any card existed, so it has not paid anyone yet).
- Admin tab (admins only): search, Retire, confirm. Live-tested 2026-12-23 on a temporary unowned
  hub, since deleted. The owner refund (price + rent) was proven on the hosted DB in a rolled-back
  transaction. No real asset has been retired.
- Refresh: each query settles alone. One failing keeps the rest updating, silently; all failing
  shows a notice that clears on recovery.
- Local test suite: 39 tests in `tests/db/` on a throwaway Postgres 17 (`npm run test:db`), including two crossfire
  deadlock tests; the war one fails if too few sieges happened to prove anything. 10/10 green.
- `scripts/local-stack.ts`: the whole app signed in on throwaway data (see OPERATIONS.md).

## Last hosted snapshot (M4; not re-queried for the pivot)
- 1 account: `finnalips` (Ryan's Discord). 108 assets (40 hubs, 68 cards), 0 retired. No clans or sieges yet.
- Last seen: owns Tokyo (list 563), Seoul (375), card Very Demure; balance 180 T.
  Cost of that: Tokyo 450, Seoul 300, Very Demure 70; starter 1000.
- `check_books()` empty on the hosted DB, 0 assets retired.
- OpenRouter: $59.14 available at the planning check ($60.97 at start); floor unchanged.

## Known gaps and bugs
- Retiring cannot be undone from the app, and no record says which admin did it. Fine with one
  admin; add an actor column before there is a second.
- If the markets query fails on the very first load, the Cards tab is empty until the next 5 s poll.
- A pool smaller than its number of cards pays nothing that day and carries over (Memes holds 2 T for now).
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

## Next
**M4.6 war prototype is playable, waiting for Ryan's verdict (2026-12-23).** `prototypes/war/index.html`: types, myths and guard fights against a bot. No live or database effect. See [ROADMAP.md](ROADMAP.md).

**M4.5b and M4.5c are built on `prototype/relay-moth`, not released (2026-12-23).** The live game still has the pop-culture cards and the old interface.
- **Database:** three migrations, `20261225000100` to `…300`, turn the 68 cards into creatures in place and give 40 hubs a habitat. Owners, prices, sales, pools, wallets and the ledger do not change. Ten straight local runs pass (48 tests), and the real Supabase CLI applied them to a throwaway database.
- **Interface:** `web/` has the approved pixel design on real data: `App.tsx` (session), `Shell.tsx` (player data and actions), `game.ts` (the contract screens use), `ui/`, `screens/`. Creature data comes from `scripts/make-creature-data.mjs`.
- **Played locally** with two accounts: buyout, being bought out, rent display, clan, siege to breach to buyout, admin search, offline and recovery, a 7-second connection, account switch during a purchase; 320, 375, 812 and 1280 px.
- **Next:** Ryan's go-ahead for [RELEASE-CREATURES.md](RELEASE-CREATURES.md). Decisions made for him: [REVIEW-LOG.md](REVIEW-LOG.md).

Earlier: **M4.5a: 16-bit direction chosen.** `prototype/relay-moth` contains a standalone [Relay Moth specimen](../../prototypes/relay-moth/index.html). Local proof only, no game deploy. 480 combinations checked for SVG bounds; browser tested at 375 px with emulated taps and 48 px thumbnail. Ryan liked the design and requested a 16-bit direction. [Pixel comparison](../../prototypes/relay-moth/pixel.html) renders a separate native 48×48 sprite with the same traits. The new version removes the six-way palette selector. Each species has a fixed palette; only mutations change it. The earlier 480 count is historical. Budget at this step’s start: $47.99. Glitch and Void now each have a fixed exclusive four-part set (50 distinct looks total including the three modular forms). Phase 2 breeding and Void identity rules are recorded as proposals in CREATURES.md and DECISIONS.md: no Alpha Void founders, non-stacking parental bonus, immutable serial/breeder record, cosmetic background, one durable announcement. Nothing is implemented, and no hosted inventory was changed. Next: M4.5b roster planning. No friends before 5b. [Next chat](NEXT-CHAT.md).
