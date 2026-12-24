# Roadmap to Alpha

_2026-12-24 · Plan of record. M0–M4.5 are live. **Next: M4.6, the turf war prototype on an original world map.** No invitations until 5b._

**Order:** M4.5 creatures (live) → M4.6 turf war prototype → M4.7 real version, with economy hardening → M5 Discord → 5b private Alpha. Deferred features stay on the roadmap without blocking the first playable test. No economy rewrite in the theme pass.

- [x] Audit existing assets, modules and economy. [Inventory](PIVOT-AUDIT.md) · [proposed data and art contract](CREATURES.md).
- Tiers follow the `culture-wars-model-routing` skill: `core`, `ui` and `bulk` = DeepSeek 1214, schema and RPC design = Opus, every `core` diff gets the Astra `review`. See OPERATIONS.md for test and deploy gates.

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

## M4.5a — Art proof ✅ 16-bit direction chosen

- [x] [16-bit comparison](../../prototypes/relay-moth/pixel.html): hand-pixelled 48×48 sprite and city, matched vector toggle. Ryan chose pixel art with a fixed palette per species. The vector switch is only for comparison.
- [x] [Interactive Relay Moth](../../prototypes/relay-moth/index.html) built and tested locally, outside the game.
- [x] `ui`: one original relay moth (working concept) in a standalone local sheet, one base silhouette, four slots (face, crest, tail, markings), one signature palette and mutation previews. Show two expressions, a personality note, motion off/on and the same individual at tile and detail sizes. No schema or live changes.
- **Done when:** Ryan picks the visual direction, it reads at 48 px and on a 375 px phone, and reloading preserves the individual. Done: Ryan picked the direction and the rest of the roster followed.

## M4.5b — Fixed founder roster and habitats ✅ LIVE 2026-12-24

- [x] Species list: 12 approved, plus four Ryan asked for (2026-12-23). All 16 redrawn with two options per part, natures, stats and a 68-founder draft; approved 2026-12-23. See [REVIEW-LOG.md](REVIEW-LOG.md).
- [x] `ui` + `bulk`: 16 species **total**, four per biome, four swappable slots, one signature palette per species. Only mutations change colour. Exclusive Glitch kits only for Omen and Filament (the two Glitch founders); Void kits wait for breeding and are a hard gate for it. Freeze the manifest and 68 distinct founder recipes. Keep the four biome keys separate from the eight market pools.
- [x] `core`: new migrations and tests per CREATURES.md (local only, reviewed). Rehearse locally on existing purchases and retired rows. No reset. Keep 40 hubs and 80 routes. Reserve 100–250 hubs for a larger player population.
- **Done when:** every founder renders consistently, every hub has a habitat, old and new reads work, the Astra review and ten straight DB runs pass, and the cutover comparison plus `private.check_books()` are clean. Hold any rollout for the integrated UI and Ryan's mapping approval.

## M4.5c — Playable creature loop ✅ LIVE 2026-12-24

- [x] `ui` (local only): exchange → individual → buyout → Vault → resale history; update rank, feed, guide, admin and map/list detail. Confirmed reactions, reduced motion, habitat icons, no legacy figures or categories in player-facing content.
- [x] Verify seeded local stack with two accounts, 375 px and desktop. Test a forced resale, price confirmation under polling, dividends, retirement and unchanged siege behaviour. Verify private wallet boundaries. No breeding, weather, garrison, habitat buffs or shield in Alpha.
- **Done when:** rehearse the backwards-compatible data update and UI on a disposable non-production stack, hard reload signed in, compare content and books, and confirm owners can recognize their converted assets. Any production release is a separate owner-controlled step, not authorized by this plan. Do not invite anyone yet.
- [x] Released on Ryan's word, 2026-12-24: [record](RELEASE-CREATURES.md). Still open: one signed-in purchase on the live site.

## M4.6 — Turf war prototype (next build)
Why: Ryan asked "why am i buying these areas, why do i want these creatures". Today Tokens buy land and creatures, which earn Tokens, and none of it is for anything.
Design: [CORE-LOOP.md](CORE-LOOP.md) · [WORLD-MAP.md](WORLD-MAP.md). Everything stays in `prototypes/`. Nothing touches the live game or the database.

Done so far:
- [x] First war prototype: eight types, 16 special rules, solved balance, bot. [`prototypes/war/`](../../prototypes/war/BRIEF.md). Ryan: "a little arbitrary at the moment but its a good start".
- [x] Direction agreed 2026-12-24: turf war, permanent stealing, exchange for listings and items, original world.
- [x] Draft world layout, checked for phone size and fairness: `prototypes/world/`.

Build, in this order:
- [x] **1. The map as art** (`design`). The world on a phone-sized page in the late-90s look: seven regions, 24 landmark drawings, moving water, ownership shown with
  made-up owners. **Show Ryan before going on.** Meets "Done when" in WORLD-MAP.md.
  _Ryan, 2026-12-24: "beautiful". Bigger world, uneven regions and two islands added at his request: [`prototypes/world/`](../../prototypes/world/BRIEF.md). New backdrops for tapped territories are in step 4._
- [x] **2. Rules and engine** (`design`, then `core`). _Done 2026-12-24: [`prototypes/turf/`](../../prototypes/turf/RULES.md), reviewed by Astra._ A new engine on `layout.json`, reusing `prototypes/war/rules.js` for fights. You and three rivals, one home region each; the rest
  is wild. Vault, guard or display; capture; wild creatures; legend and points; rest by rarity; exchange with listings and three items.
- [x] **3. Prove it isn't broken** before building screens (`bulk`). _Done 2026-12-24: playing well wins 26% against three rivals (fair is 25%), always attacking the leader 13 to 16%, simple habits 9 to 10%, the lazy plans 0 to 4%. The leader after night one wins 28%, after night four 64%._ Extend `strategies.mjs`. Hiding everything, never guarding, buying everything and only hunting wild
  creatures must all lose to playing well, and an early leader must not win nearly every time.
- [x] **4a. The look** (`design`). _Approved by Ryan 2026-12-24: [`prototypes/look/`](../../prototypes/look/BRIEF.md)._ Creature card and window style in the map's language: thick dark outlines, stone, sand, wood and glow from its palette, region materials on the card. Draw **one card and
  one window, show Ryan**, then the rest. Can run alongside steps 2 and 3.
- [x] **4b. Screens** (`ui`). _Done 2026-12-24: [`prototypes/turf/ui/`](../../prototypes/turf/BRIEF.md). First season has easier rivals (Ryan)._ Contents: map, territory scene, fight with a tell and a reason, Vault and display, exchange, night report, season end.
- [ ] **5. Play a whole season** at 375 px through the real buttons (_done 2026-12-24, six seasons at three screen sizes_), then give it to Ryan (_waiting for his verdict_). **Keep** if he starts another unasked and can say why he made each move.

## M4.7 — The real version (only if M4.6 is kept)
- [ ] `design`: real time instead of turns: when night falls, how long tired lasts, what happens to a sleeping player. Guard plans stay on the server and never reach a
  rival's browser; the server resolves every round.
- [ ] `design`: what is removed from the live game (forced buyouts, pools and dividends, hub prices, sieges, 40 cities) and what happens to what Ryan owns. **He decides.**
- [ ] `core`: economy hardening. An audit on 2026-12-23 found two high-priority gaps that already apply to the live game. Both must be closed before anyone is invited. Details stay
  out of this public repo (Ryan, 2026-12-23). Re-check them against the new design first, because it may remove the parts they concern.
- [ ] `core`: rules against passing Tokens or creatures between accounts through listings, with a simulation and the Astra review.
- [ ] `core` migrations, tests and review, then `ui` in the real app.

## M5 — Discord
_Written before the turf war. The alerts change with it: captures, territories taken, nightly scores and a season winner instead of buyouts and sieges._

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
  asynchronous delivery after commit (Discord downtime cannot block trades) for events (buyout ≥ a threshold, stronghold, siege start/win)
  posts an embed with a deep link `…/culture-wars/?asset=<id>` (add query-param handling in
  the app so links open the right hub/creature panel, including after login).
  Treat player and clan names as untrusted text. Disable automatic mentions (`allowed_mentions.parse = []`); no user-supplied text may trigger pings.
- `/f top` slash command and any clan chat: HTTP interactions endpoint verifying the Discord
  signature. Reply ephemerally to `/f top` and clan summaries. Use public standings first, labelled Holdings, not private net worth. Define a separate clan net-value formula before advertising it; never expose private wallets.
- Roles: sync `@clan-[tag]`, `@Prime Minister` (clan leader), `@King` (largest hub owner) — via
  bot REST calls on a schedule until it's stable.
- `ui`: "Link Discord" state on the profile/clan page; no new chat UI in the app.

**Done when:** a buyout posts to Ryan's Discord server with a working link back into the
game, `/f top` answers in the server, and a clan leader's role shows up. Confirm a signed-in clan and siege flow privately on a non-production stack before 5b.

## 5b — Private Alpha

**Risk to plan for:** five people on 24 territories may never meet. Start them near the Hollow, and write down beforehand what the test must answer.

Only now may Ryan invite five friends, for one seven-night season. Track first wild win, first capture, how often best creatures guard, exchange use and supply. Ask which individual they would buy back and why. Decide whether collecting plus war works **before** adding supply or another source of yield.

## Phase 2 and later — retained, not shipped

- First test one station per hub, native habitat bonus and siege defence; then one migration/weather event. Model overlapping Strongholds and the proposed +40% before paying anything. Species demand and resource output need explicit funding rules.
- Breeding/fusion: **Phase 2 recommendation**, not a launch blocker. Cosmetic offspring first, outside dividend shares. The small Glitch/Void parent bonus does not stack: only Shiny and Albino become slightly more likely, while Void stays at 1 in 100,000. Model this against breeding volume before enabling it.
- Void recognition: immutable discovery serial and first-breeder credit, dedicated animated Vault background behind the creature, one retry-safe global Discord announcement on issuance. No stat or payout advantages. No Void in the Alpha founder roster; first discovery through play. Full rules and failure boundaries are in CREATURES.md; they are not Alpha requirements.
- Keep a true bonding-curve share market as a separate design track: define the traded unit, reserve, redemption and relationship to forced buyouts before implementing. The current model has no sell-back or reserve.
- Retain Power and overclaiming, encirclement, treasury raids, PM/King politics, clan net-value `/f top`, seven-day Turf Seasons, trophies and reset policy. These require separate rules and tests, not theme edits. Expand the map only if scarcity warrants it.
- No real-world buzz feed. Payments, push notifications and paid protection are outside Alpha.
