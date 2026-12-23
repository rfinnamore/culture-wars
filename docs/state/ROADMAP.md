# Roadmap from here to milestone 5

_Last updated: 2026-12-23. Done: M0 Setup, M1 Economy core, M2 Core screens, M3 Culture cards._
_This file is the plan of record. `docs/ROADMAP.md` is a one-line pointer to this one._

Sizing rule: each milestone is about **3–4 hours of agent work** (roughly twice what we got done
in the m2/m3 chats). **M4 is the big one**: it is split into five milestones (4a–4e) because the
game is not playable without a map, clans and conflict. Friends are invited only at **5b**.
Milestone is done when its "Done when" passes, not when the code exists.

Tier tags: `core` = Opus author (this chat) + both reviews; `ui` = Kimi via `route.py run ui`;
`bulk` = DeepSeek via `route.py run bulk`; small fixes in chat. See OPERATIONS.md.

---

## M3 finish — Polish and admin switch  (~3 h)  ← NEXT
Why: close the cards milestone properly and give us the admin retire tool Ryan asked for.

1. `core` — admin retire.
   - Migration `20261224…_admin.sql`: add `profiles.is_admin boolean not null default false`
     (not client-writable; RLS grants select, no write grants exist). Add
     `public.admin_retire(p_asset_id bigint)` security definer: raises `not_admin` unless
     `auth.uid()` is admin; calls `private.retire_asset`; returns nothing. Revoke from
     `public`/`anon`, grant to `authenticated`. Same for `private`-style grants as current RPCs.
   - Tests (`tests/db/economy.test.ts` or new `admin.test.ts` in the harness): non-admin gets
     `not_admin`; admin refunds last_paid + owed rent and sets retired_at; ledgers balance;
     retired asset cannot be bought (`asset_unavailable`); repeat retire fails.
   - Seed the first admin with a SQL `update profiles set is_admin = true where username = 'finnalips'`
     in the same migration (idempotent, only that username).
2. `core` (small) — partial refresh. `App.refresh` currently one `Promise.all`; a single failed
   query (e.g. markets) discards everything. Settle each domain separately (Promise.allSettled)
   and update what succeeded; keep the "could not reach" toast only when everything failed.
3. `ui` (small) — owner fallback: `card.owner_id && !card.owner` → "Unknown owner" (card tile,
   detail, hub card too). Mobile pass at 375 px (cards, card detail, vault, hubs); fix overflow.
4. `ui` (small) — admin view: if the signed-in profile has `is_admin`, a small admin section
   (tab or gear) listing assets with a "Retire" button + confirm → `rpc('admin_retire')`,
   toast, refresh. Never show to non-admins.
5. Docs: tick M3 in this file, update STATE.md, rewrite NEXT-CHAT.md for M4a.

**Done when:** `npm run test:db` ×10 green plus the new admin tests; on the hosted URL an admin
can retire a card (owner refunded, ledger balanced — verify with SQL) and a normal account
can't. 375 px screenshots of every view look right.
Open: whether retaining admin is by username seed or a separate `admins` table — default above.

---

## M4a — The world map and 40 hubs  (~4 h)
Why: hubs are a flat list; the game is about land. The map becomes the default screen.

1. `bulk` + `core review` — geography migration (`202612…_map.sql`):
   - `alter table assets add column country_code text, lat numeric(8,4), lon numeric(8,4)`
     for hubs only (check: cards have null). Extend to **40 hubs** (28 new: the 12 existing plus
     other majors: LA, Chicago, Toronto, Vancouver, Mexico City, São Paulo, Buenos Aires, London,
     Paris, Berlin, Madrid, Rome, Moscow, Istanbul, Cairo, Lagos, Johannesburg, Dubai, Mumbai,
     Delhi, Singapore, Bangkok, Jakarta, Seoul, Tokyo, Beijing, Shanghai, Sydney, Melbourne,
     Auckland…). Assign base_price 100–500 and rent 10%/day; keep existing 12 ids and slugs.
   - `hub_edges(a_hub_id bigint, b_hub_id bigint, primary key, check a<b, FKs to assets)`:
     an undirected graph. Seed ~80 edges: every hub links to its 2–4 nearest neighbours plus
     land borders (Toronto–New York, Paris–London, Berlin–Paris, etc.). `bulk` seed with a test:
     every hub has ≥2 edges and the graph is connected.
   - RLS select for authenticated only; no client writes.
2. `ui` — Map view:
   - Stylized dark world basemap. Use a bundled low-res public-domain land outline (Natural
     Earth 110m countries GeoJSON converted to a single SVG path in `web/src/assets/`,
     ~50–150 KB, no network tile requests). Equirectangular projection `lat/lon → x/y`, viewBox
     fitted to the window, no pan/zoom required (a simple zoom button is a stretch).
   - Hub markers sized by price tier and coloured by owner (unowned grey, owned accent, later
     clan colour). Label the 10 most expensive. Markers are buttons (tap target ≥ 32 px).
   - Tapping a hub opens a side panel (desktop right sheet, phone bottom sheet) with the same
     content/actions as a hub card today: name, price, owner, Earn/day, Buy with confirm,
     Claim rent. The existing list view stays as a "List" toggle under the map; Tabs become
     Map / Cards / Vault / Clans (Clans stub until M4b).
   - Polling continues; a sale moves the marker colour within 5 s.
3. `ui` — Map should not repaint the whole SVG every 5 s in a way that drops taps; keep
   markers keyed by asset id.

**Done when:** the map shows all 40 hubs at the right places, a tap on a phone opens the panel,
a buy and a rent claim work from the map; `hub_edges` seeded and tests green; hosted page
hard-reloaded shows it. Screenshots at 1440 px and 390 px.

---

## M4b — Clans and the treasury  (~4 h, core-heavy)
Why: clans are the social unit; the treasury is the war chest. No clan yet exists.

Schema (new migration):
- `clans(id uuid pk, tag text unique check ~ '^[A-Z0-9]{2,4}$', name text 2–32, leader_id uuid
  references profiles, treasury bigint not null default 0 check >=0, created_at)`.
- `clan_members(user_id uuid pk references profiles, clan_id uuid references clans, role text
  check in ('leader','officer','member'), joined_at)`. One clan per player. Index on clan_id.
- `profiles.last_clan_change_at timestamptz` for the 24 h switch cooldown.
- Ledger: add `'clan'` to the account check and `clan_id` column; `private.post` handles the
  clan account (locks the clan row). Treasury is real money in the ledger: `check_books()`
  gains a clan_mismatch check (`treasury` vs ledger sum).
- Functions (all security definer, `auth.uid()` only, revoke/public, grant to authenticated):
  - `create_clan(p_tag, p_name)` — cost: 0 for now (flag: decide; a 100 T fee is a sink if
    inflation appears). Creator becomes leader, joins as leader.
  - `join_clan(p_clan_id)` — enforces cooldown, max size (default 20, config in
    `economy_config` or a new `clan_config`), not already in a clan.
  - `leave_clan()` — leader cannot leave while members remain (must kick or disband);
    enforce cooldown.
  - `promote_member(p_user, p_role)` / `kick_member(p_user)` — leader only (officers can kick
    members only, optional).
  - `donate_clan(p_amount)` — wallet → clan treasury, reason `clan_donate` (new reason check).
  - `withdraw_clan(p_amount)` — leader/officer only, treasury → own wallet, reason `clan_withdraw`;
    cannot go below 0 (lock clan row first).
  - `disband_clan()` — leader only; refund treasury to leader (ledger), clear memberships.
- Lock order update: wallets by user_id → clan row (or assets → market → clan → wallets; pick
  one and write it into AGENTS.md; crossfire test must include clan functions).
- Tests: join/leave/cooldown, donation and withdrawal ledger + books, two concurrent
  withdrawals never overdraw, non-officer cannot withdraw, disband refund.

UI (`ui`):
- **Clans tab**: if in a clan → clan home (tag, name, treasury with Donate and — for
  leader/officer — Withdraw, member list with roles and leader actions, Leave). If not →
  browse list (name, tag, members, treasury) with Join, and a Create form (tag/name).
- Header can show `[TAG]` next to username. Toasts for errors (`not_in_clan`,
  `clan_full`, `cooldown`, `insufficient_tokens`, `not_officer`… map them in `format.ts`).
- Clans visible to all signed-in players (RLS select all), writes only through RPCs.

**Done when:** two accounts can create/join a clan, donate and withdraw with books balanced;
runs of the crossfire test ×10 stay deadlock-free; hosted demo works with two browser
profiles (or one + SQL-inserted second user).

Pending decisions (ask Ryan only if he cares; defaults in brackets):
- clan creation fee [free], max members [20], who can withdraw [leader & officers],
  leave cooldown [24 h].

---

## M4c — Territory: strongholds and adjacency  (~4 h, core-heavy)
Why: clans own land through member-owned hubs; connected land makes a Stronghold and pays more.

Mechanic (as decided: Power/overclaiming/encirclement/King tax are cut until after alpha):
- A hub belongs to the clan of its owner (if the owner is in a clan). A **Stronghold** is a
  connected component (via `hub_edges`) of ≥ 5 hubs whose owners share a clan.
- Each hub in a Stronghold earns **+10% rent per adjacent same-clan hub**, capped at +30%
  (decision to confirm: simple +10% flat is also fine — pick in chat, write it in DECISIONS).
  Implement in `private.rent_due` or a new `private.rent_bonus(asset)` so `claim_rent` and
  buyout rent payouts both use it; keep it pure SQL over ≤40 hubs (recursive CTE), no caching
  table unless it gets slow. Tests: 4-hub cluster no bonus, 5-hub cluster bonus, mixed
  ownership breaks the cluster, bonus applied to claimed rent and to buyout-settled rent.
- `hub_edges` already exists from M4a; nothing new to lock beyond `assets` rows.
- Feed entries: `clan_formed` / `stronghold_formed` in `asset_sales`? Add a small
  `events` table or reuse a view — simplest: a `public.events(id, kind, clan_id, asset_id,
  user_id, created_at, meta jsonb)` written by the RPCs and read by the feed. (Decide here;
  the current feed reads `asset_sales` only.)

UI (`ui`):
- Map colours: hubs tinted by clan (clan colour derived from tag hash, 8-colour palette);
  border strokes between adjacent hubs; Stronghold badge on qualifying hubs; a legend.
- Clans tab shows the clan's hubs and strongholds count, total hubs.

**Done when:** SQL tests for the cluster bonus pass ×10; map renders clan colours and the
Stronghold badge on the hosted app with two clans; the feed shows a stronghold formed.

---

## M4d — Fortification and sieges  (~4 h, core-heavy)
Why: conflict needs teeth. Today anyone can buy any hub at any moment; sieges make a clan
wall matter. This is the largest single design slice: decide the rule, write it in
`docs/DECISIONS.md`, then build.

Proposed minimal rule (confirm in chat before coding):
- Fortification: an owner (or their clan) can add **layers** to a hub (max 5). Each layer costs
  a % of current price in Tokens, burned (sink). A hub with ≥ 1 layer **cannot be bought out
  directly** — `buyout` raises `fortified` (UI says "Fortified: siege it").
- Siege: an officer/leader of clan A starts a siege on a fortified hub of clan B that is
  adjacent (via `hub_edges`) to any hub owned by a member of A. Cost to start: a fixed
  `siege_start` in economy_config (sink). Timer 4 h (`siege_ends_at`). During the siege:
  - attackers pay Tokens into the siege to drain 1 layer per payment (burned);
  - defenders may add layers (same cost as fortifying) or reinforce;
  - when the last layer falls, or at timer end if layers = 0: the attacker's chosen member
    becomes owner at a set price paid to the old owner (use the standard buyout split: fee
    5%, pool 3%; or a siege split — decide). If the timer ends with layers > 0: siege fails,
    nothing changes.
- One siege per hub at a time; a hub can be in only one siege. Ledger reasons `siege_start`,
  `siege_attack`, `fortify`. New tables: `hub_fortification(asset_id pk, layers int 0..5)`,
  `sieges(id, asset_id unique, attacker_clan_id, defender_clan_id, started_by, started_at,
  ends_at, status 'active|won|lost', drained int)`. Locks: `assets` by id first, then the
  siege row, then clans by id, then wallets by user_id — update AGENTS.md and the crossfire test.
- Tests: fortified hub refuses buyout; siege drains layer by layer; timer end both ways;
  double start rejected; books balance; concurrent attack/reinforce race safe.

UI (`ui`):
- Hub panel: Fortify button with layer cost, layer pips; "Start siege" (if eligible) with
  countdown, drain button for attackers, reinforce for defenders; map marker shows a siege ring
  and timer. Events written to the feed.
- Keep it async: no websockets; polling every 5 s is enough.

**Done when:** two clans fight over a border hub end to end on the hosted app and the result
is correct; tests ×10 green; both reviews on the migration (`core`).

---

## M4e — Balance, profile and leaderboard (playable pass)  (~3 h)
Why: even with the systems, it must feel like a game to a friend in the first 60 seconds.
- `core` + `bulk`: tune `economy_config` and seed prices with a short simulation (script in
  `scripts/` or a test): 1000 starting T at 40 hubs (avg 250 T) means players can buy ~2–3
  hubs/cards; rent 10%/day and card pools need to make coming back tomorrow worth it. Pick
  numbers, write them in DECISIONS, deploy as an `update economy_config` migration.
- `ui`: first-session guidance: 3 short dismissible hints on the map (buy a hub, buy a card,
  join a clan), empty states, clear "what to do next" line.
- `ui` + read: **Profile / leaderboard**: `/f top` equivalent — one view listing players by
  "Net worth" proxy that the client may compute for display only (sum of current_price of owned
  assets + balance — display only, never sent to the server) — or simply hub count + card count.
  Pick the simplest honest metric; label it.
- `bulk`: README refresh, STATE refresh.

**Done when:** economy numbers are written down and deployed; a new account has a clear first
action within 60 s; leaderboard renders; 375 px pass.

---

## M5 — Discord  (~4 h)
Why: Discord is the social hub; friends need a reason to open it and a way back to the game.
- Decisions to lock before coding: where the bot runs (options: Supabase Edge Function for the
  HTTP interactions endpoint + a tiny REST-only role sync on pg_cron/pg_net; or a small Node
  worker on the VPS). Ryan creates the bot in the Discord Developer Portal and pastes the token
  into Supabase secrets / the env file — never in chat.
- `core`: `profiles.discord_id` (from auth identity) + `clans.discord_role_id` mapping; admin
  to set role ids in a config table.
- Alerts (one-way, simplest): Discord webhook URL in a `discord_config` table (admin-set);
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
