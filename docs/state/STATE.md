# State of the project

_Last updated: 2026-12-23, end of the chat that shipped milestone 3 (culture cards)._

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
- **Ops gotcha**: Chrome caches the old build; hard reload (cmd+shift+r) after a deploy.

## Data model (as deployed)
- `profiles(id, username)`, `wallets(user_id, balance)` — own wallet readable only (RLS).
- `markets(id, name, pool, last_payout_on)` — card pools.
- `assets(id, kind 'hub'|'card', market_id, slug, name, rarity 'common|rare|epic|crown',
  base_price, list_price, price_set_at, last_paid, rent_per_day, rent_from, owner_id,
  retired_at)` plus computed `current_price(assets)`.
- `asset_sales(asset_id, buyer_id, seller_id, price, created_at)` — doubles as provenance.
- `ledger(txn_id, account 'wallet|pool|mint|burn', user_id, market_id, asset_id, amount, reason)`.
- `economy_config`: starter 1000, fee 500 bps, pool 300 bps, bump 2500 bps, decay 500 bps/day,
  rent cap 24 h.
- RPCs: `buyout(asset_id, max_price)`, `claim_rent()`; private: `pay_dividends()`,
  `retire_asset(id)`, `check_books()`, `post()`, `rent_due()`, `price_at()`.
- Rules: see `AGENTS.md`. Every Token move is one ledger row; check_books() must be empty.

## What works (tested live on the Pages URL)
- Discord login/logout, header with balance, 3 tabs: Hubs, Cards (default), Vault.
- Hubs: buy with two-tap confirm, claim rent, earn X/day, activity feed, 5 s polling.
- Cards: market chips with pools, 68 card tiles with rarity badges, card detail with
  provenance history, two-step buyout (same RPC), vault (owned cards + hubs).
- Buying a card sends 3% of price to the market pool, burns 2% (verified: 70 T card → 2 pool,
  68 burn). Daily dividend job is scheduled (has not paid a real day yet: first run 00:05 UTC).
- Local test suite: 14 tests in `tests/db/economy.test.ts` on a throwaway Postgres 17
  (`npm run test:db`), including 50-way concurrent buyouts and the crossfire deadlock test.

## Live data snapshot (re-check against the DB; Ryan plays)
- 1 account: `finnalips` (Ryan's Discord). 80 assets (12 hubs, 68 cards), 0 retired.
- Last seen: owns Tokyo (list 563), Seoul (375), card Very Demure; balance 180 T.
  Cost of that: Tokyo 450, Seoul 300, Very Demure 70; starter 1000.
- `.routing/ledger.csv`: ui (Kimi) 2 runs $0.42, review (Terra) 2 runs $0.06.
- OpenRouter key: **$77.39 left** at the end of this chat (floor for routed runs: $2).

## Known gaps and bugs (before milestone 4)
- No admin retire UI. `private.retire_asset(id)` exists and is tested; admin role and RPC are
  milestone 3-finish work.
- Card review leftovers not fixed: a failure in one query discards the whole refresh
  (App.tsx `refresh` uses one Promise.all); an owned asset whose profile row is missing shows
  "Unowned" instead of "Unknown owner".
- No map, no clans, no Discord bot, no season reset, no admin tools, no rate limits.
- The BigInt point from review (JS number for Tokens) was declined twice: prices are capped at
  1e12 by DB check, well inside JS exact integer range (9e15). Do not re-litigate unless a cap moves.
- The `*.trycloudflare.com` redirect-URL entry in Supabase is stale.

## Accounts and secrets (locations only, never values here)
- DB password + Supabase vars: `/opt/data/profiles/app/secrets/culture-wars-dev.env` (outside the repo).
- Local dev vars: `web/.env.local` (publishable key only, git-ignored).
- GitHub CLI logged in as `rfinnamore` (container config); binary is not on PATH (see OPERATIONS.md).
- Supabase dashboard is logged in in Ryan's Chrome; Kimi/Terra scripts live in the routing skill.

## Next
See `docs/state/ROADMAP.md`. Current milestone: **M3 finish** (polish + admin retire), then
**M4** (map, clans, territory, sieges; split into 4a–4e), then **M5** (Discord). Friends are
invited at **5b**, after Discord.
