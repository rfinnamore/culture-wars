# Next chat: M5.3b, wizards and Brotherhoods, as a prototype

Paste this as the opening message:

> Culture Wars: M5.3b. You are my Lead Dev / PM.
> Repo: `/opt/data/projects/culture-wars`, branch `prototype/relay-moth`.
> Load `culture-wars-model-routing` and `prototype-fast`. Read `docs/state/NEXT-CHAT.md` first, then `docs/state/BIG-PICTURE.md`, `ROADMAP.md`, `ECONOMY.md` and `prototypes/turf/ENGINE.md`.
> The game is called Sennight. Five friends may be in a running season on the hosted database: read "Sennight, the friends' build" in `docs/state/OPERATIONS.md` before you touch the engine or publish.
> Check git status, then ask Ryan how the season is going before building more.

**M5.4 is on hold.** Its notes are kept below for later. New rules go behind switches in `prototypes/turf/engine.js`, off by default, so `/turf/` plays as before. **Built:** front door, lesson and home in `prototypes/tower/index.html` (`node prototypes/tower/build.mjs`, tests in `test_tower.mjs`). The rules are simulated: `rules.craft` in the engine, `craft-lab.mjs` (600 seasons take about a minute), `test_craft.mjs`. Ryan turned the familiar down: people collect enough creatures for both jobs.

## Kept for M5.4
Its opening message:

> Culture Wars: M5.4. You are my Lead Dev / PM.
> Repo: `/opt/data/projects/culture-wars`, branch `prototype/relay-moth`.
> Load `culture-wars-model-routing` and `supabase-postgres-best-practices`. Read `docs/state/NEXT-CHAT.md` first, then `docs/state/SERVER.md`, `ROADMAP.md`, `ECONOMY.md` and `AGENTS.md`.
> Check git status, then build listings and trades on the local database, tests first.

## Models: only the Claude subscription
**Ryan, 2026-12-25: OpenRouter is out.** Don't use the `core`, `ui`, `bulk`, `basic`, `plan` or `review` tiers until he says it has credit. Write the code in the chat; a fresh `route.py run design` (Opus) reviews each part. Before M5.8 a second model family must read everything that moves Tokens or creatures.

## Where things stand
- **M5.3 is done and not deployed:** migrations `20261226000100` to `…500`, `supabase/functions/turf-rivals`, `web/src/turf`. The live game is untouched. While they aren't deployed these migrations may still be edited.
- **How to run and play it:** [OPERATIONS.md](OPERATIONS.md#the-turf-war-on-this-machine).
- Not built: listings, trades, the admin console (M5.4), profiles (M5.5), the practice season (M5.6), the job that calls the rivals (M5.8).
- **Not checked:** a real phone, Safari, a screen reader. Real hours: only friends can show whether three marches in 12 hours feels right.
- Ask Ryan what he thought if he has played it. Prices follow from that.

## M5.4
1. `list`, `unlist`, `buy` from a player: price within 80% to 125% of usual, 5% burned, two purchases from players a season, never a given creature. `turf.creatures` already has the place `listed` and a price; `join_side`, `uses` and the seller in `world` are ready.
2. `offer`, `answer`, `withdraw`: one for one, same rarity, only for a creature on display, two trades a season. New table `offers`.
3. End of season and nightfall: listings and offers end cleanly. The feed row for a sale must not say who bought.
4. `admin_*`: open, start and pause a season, the guest list, dials within their limits, hand-outs, the log. Each checks for an admin inside.
5. Screens: sell and trade in `creatures.js` and `exchange.js`, and an admin page.
Proof: a crossfire on trades and listings that counts real trades, a second account that gains nothing worth having, and `scripts/turf-soak.ts` with listings and trades in it.

## How Ryan wants it run
- Decide design, naming and taste yourself, log it in REVIEW-LOG.md, move on. Ask before anything live, public or irreversible, and before changing what the game is.
- Short, plain messages. He reads on his phone and answers by number. One composite picture beats a description.

## Watch out
- **A push to `main` deploys the live site.** Push only to `prototype/relay-moth`, docs included.
- The repo is public. Read `git log origin/<branch>..HEAD` before pushing. The audit's findings stay out of docs, commits and comments; the report is in `/opt/data/profiles/app/secrets/culture-wars-audit/`.
- Everything that changes a season locks its row first, test helpers too.
- Every function says `set search_path = pg_catalog, pg_temp`; a test checks.
- Files in `web/src/turf/shared` and the rivals' `rules.js`, `fight.js` and `facts.json` are generated copies. Change the prototype's file, then run the two `make-turf-*` scripts.
- Never print or hint which old card became which creature. Never rerun `scripts/make-creature-seed.mjs`.
- Scratch is wiped after a day idle. Tools live in `/opt/data/profiles/app/tools/`.

## Rules
No hosted data changes, deploy, Discord setup or invitations without Ryan's say. No friends before M7.
Never print or commit secrets.
