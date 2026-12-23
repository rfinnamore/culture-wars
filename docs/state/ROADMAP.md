# Roadmap from here to milestone 5

_Last updated: 2026-12-23. Done: M0 Setup, M1 Economy core, M2 Core screens, M3 Culture cards + admin, M4 War (4a to 4e)._
_This file is the plan of record. `docs/ROADMAP.md` is a one-line pointer to this one._

**The hour estimates are far too high for agent time.** M3 finish (~3 h on paper) took about 20 minutes and all of M4
(~19 h on paper) about an hour. Friends are invited only at **5b**.
Milestone is done when its "Done when" passes, not when the code exists.

Tier tags: `core` = Opus author (this chat) + both reviews; `ui` = DeepSeek via `route.py run ui`;
`bulk` = DeepSeek via `route.py run bulk`; small fixes in chat. See OPERATIONS.md.

---

## M3 finish — Polish and admin switch  ✅ DONE 2026-12-23
Shipped: `is_admin` + `admin_retire` (migration `20261224000100_admin.sql`), Admin tab with search
and confirm, per-query refresh, "Unknown owner" fallback, 375 px pass, `scripts/local-stack.ts`.
Settled: the admin is pinned by account id **and** username, because Discord display names can be
copied. More admins: see "Admins" in OPERATIONS.md. Partial refresh failures stay silent by design.

---

## M4 — Map, clans, territory, sieges, balance  ✅ DONE 2026-12-23
All live. Rules and the defaults behind them are in `docs/DECISIONS.md`; what each migration adds is in STATE.md.
- **4a** 40 hubs, 80 edges, map as the default screen with a hub panel. **4b** clans, roles, treasury, shared feed.
- **4c** Strongholds (`stronghold_hubs` view, +10% rent). **4d** layers, sieges, breach window.
- **4e** month-long simulation (numbers kept), Ranks tab, next-step guide.
Not done live: two real accounts fighting on the hosted site. It was proven with two accounts on the local stack and by
calling the RPCs on the hosted DB in a rolled-back transaction. The 5b playtest is the first real one.

---

## M5 — Discord  (~4 h)  ← NEXT
Why: Discord is the social hub; friends need a reason to open it and a way back to the game.
- Decisions to lock before coding: where the bot runs (options: Supabase Edge Function for the
  HTTP interactions endpoint + a tiny REST-only role sync on pg_cron/pg_net; or a small Node
  worker on the VPS). Ryan creates the bot in the Discord Developer Portal and pastes the token
  into Supabase secrets / the env file — never in chat.
- `core`: `profiles.discord_id` (from auth identity) + `clans.discord_role_id` mapping; admin
  to set role ids in a config table.
- `public.events` already records clans, Strongholds and sieges; `asset_sales` has buyouts. Post from those.
- A webhook URL is a secret: anyone holding it can post. Keep it in Supabase Vault or function secrets, never in a
  table players can read.
- Alerts (one-way, simplest): Discord webhook URL (admin-set);
  edge function or DB trigger on events (buyout ≥ a threshold, stronghold, siege start/win)
  posts an embed with a deep link `…/culture-wars/?asset=<id>` (add query-param handling in
  the app so links open the right hub/card panel).
- `/f top` slash command and any clan chat: HTTP interactions endpoint verifying the Discord
  signature; reply ephemeral with the leaderboard or clan summary.
- Roles: sync `@clan-[tag]`, `@Prime Minister` (clan leader), `@King` (largest hub owner) — via
  bot REST calls on a schedule until it's stable.
- `ui`: "Link Discord" state on the profile/clan page; no new chat UI in the app.

**Done when:** a buyout posts to Ryan's Discord server with a working link back into the
game, `/f top` answers in the server, and a clan leader's role shows up. Then **5b**: invite
5 friends for 3 days and decide go/no-go.

---

## Cut until after alpha
Share trading and bonding curve, live culture-data yields, sector booms, Power and
overclaiming, encirclement, King tax, insiding, payments, push notifications.
