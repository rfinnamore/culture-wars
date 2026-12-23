# State of the project

_Checked 2026-12-23, 19:53 UTC. **Live:** M4, with pop-culture cards and the old interface. **Built, not released:** the creatures and the new interface. **Prototype:** the war game. The last two are only on `prototype/relay-moth`._

[Roadmap](ROADMAP.md) · [Release steps](RELEASE-CREATURES.md) · [Creatures](CREATURES.md) · [Decisions made for Ryan](REVIEW-LOG.md). Nothing on the live project has changed since M4.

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

## What works (live M4 build)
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
- Local tests: 48 in `tests/db/` on a throwaway Postgres 17 (`npm run test:db`; 39 of them cover the live build), including
  two crossfire deadlock tests; the war one fails if too few sieges happened to prove anything. Another 6 in `tests/web/`
  (`npm run test:web`) check that rent on screen matches the database. Both run in CI.
- `scripts/local-stack.ts`: the whole app signed in on throwaway data (see OPERATIONS.md).

## Live snapshot (read-only query, 2026-12-23 19:53 UTC)
- 1 account: `finnalips` (Ryan's Discord), owning 2 hubs (Tokyo, Seoul) and 1 card (Very Demure).
- 108 assets (40 hubs, 68 cards), none retired. 3 sales ever, the last on 2026-12-23 at 00:53 UTC. No clans, no sieges.
- `check_books()` empty. 10 migrations applied, the latest `20261224000600`.
- OpenRouter: $39.60 left; floor unchanged.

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

## Built on `prototype/relay-moth`, not released
**Creatures and the new interface (M4.5b, M4.5c)**
- **Database:** migrations `20261225000100` to `…300` turn the 68 cards into creatures in place and give the 40 hubs a habitat. Owners, prices, sales, pools, wallets and the ledger do not change. Ten straight local runs passed, and the real Supabase CLI applied them to a throwaway database.
- **Interface:** `web/` has the approved pixel design on real data: `App.tsx` (session), `Shell.tsx` (player data and actions), `game.ts` (the contract screens use), `ui/`, `screens/`. Creature data comes from `scripts/make-creature-data.mjs`.
- **Played locally** with two accounts: buyout, being bought out, rent display, clan, siege to breach to buyout, admin search, offline and recovery, a 7-second connection, account switch during a purchase; 320, 375, 812 and 1280 px.
- **Not checked:** a real phone, Safari, a screen reader, Discord sign-in, anything on the live project.

**War prototype (M4.6)**
- `prototypes/war/index.html`: a seven-day war against a bot called Red. Eight types, one special rule per species, guards with secret plans. Rules, balance and test results: [BRIEF.md](../../prototypes/war/BRIEF.md).
- Throwaway code. Nothing in the real game imports it, and it has no database side. No outside review; it is covered by `test_engine.mjs` and played through once in a browser.

**Earlier prototypes**, kept for reference: `prototypes/relay-moth/` (first art proof), `roster/` (the art and founder source), `menus/` (interface design), `showdown/` (first fight, replaced by the war prototype).

## Next
1. Ryan plays one war and says keep, change or drop.
2. Ryan says "ship it" for the creature release.
3. Economy hardening before anyone is invited. See the roadmap.
