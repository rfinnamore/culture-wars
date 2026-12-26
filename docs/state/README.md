# Culture Wars: read this first

Everything a new chat needs to work on the project. Read in this order, then the repo rules.

| # | File | What it is |
|---|---|---|
| 1 | `docs/state/STATE.md` | What exists right now: live URL, database, data, accounts, costs, known gaps |
| 2 | `docs/state/ROADMAP.md` | The plan of record: M5 the Alpha, step by step, with checks |
| 2a | `docs/state/BIG-PICTURE.md` | **Who the player is, what a Brotherhood is for, how a season is won.** Ryan's newest direction; playable in `prototypes/tower`, not on the server. Wins over older pages on those points |
| 2b | `docs/state/ALPHA.md` | **What we are building now** and why: front door, tutorial, Vault, profile, collecting, exchange, trades, items, economy, admin |
| 2c | `docs/state/VISUAL-STYLE.md` | **The locked look** and how pixelfx is used. Read before drawing or building any screen |
| 2d | `docs/state/FIGHT.md` | How a real fight will run on the server, and what is still open about it |
| 2e | `docs/state/REAL-TIME.md`, `ECONOMY.md`, `SERVER.md` | **The design M5.3 is built from:** clock and seats, Tokens and dials, tables and functions |
| 3 | `docs/state/OPERATIONS.md` | Runbook: commands, secrets locations, deploy, model routing, computer use |
| 4 | `docs/DECISIONS.md` | Ryan's locked decisions and open questions; do not re-open locked ones |
| 5 | `docs/HANDOFF.md` | Historical concept only; see DECISIONS.md for overrides |
| 6 | `AGENTS.md` | Hard rules for all code (money, locks, RLS, tests) |
| 7 | `docs/state/CORE-LOOP.md`, `docs/state/WORLD-MAP.md` | The turf war and its map: what Ryan agreed and why |
| 7b | `prototypes/turf/BRIEF.md`, `RULES.md`, `ENGINE.md`, `ui/SCREENS.md` | The working turf war. The real version starts from these |
| 8 | `docs/state/RELEASE-CREATURES.md` | How the creatures were released, and the pattern for the next release |
| 9 | `docs/state/REVIEW-LOG.md` | Every decision made on Ryan's behalf, and why |
| 10 | `docs/state/NEXT-CHAT.md` | The opening message for a fresh chat on the next milestone |

Reference, when you need it: `STATS.md` (natures and stats), `SPECIES.md` (generated), `MENUS.md` (every screen), `CREATURES.md` (data and art contract),
`PIVOT-AUDIT.md` (what the old game contained).

## Project in one paragraph
**Culture Wars** is a web-first game of escalating buyouts, collecting and clan warfare. Players own
original pixel-art creatures and city hubs, live since 2026-12-24. The Alpha now being built turns the game into a turf war over an original world.
Read [CREATURES.md](CREATURES.md) before art or schema work. Discord
is the social hub. React + Vite + TypeScript PWA on GitHub Pages, Supabase (Postgres, Auth,
Realtime-free polling) for everything stateful. Live: https://rfinnamore.github.io/culture-wars/

## How the work is done
- **Model routing**: load the skill `culture-wars-model-routing` before any code or planning.
  Orchestration and design in the chat (Opus), `core`, `ui` and `bulk` = DeepSeek 1214, Astra reviews
  every `core` diff. Run work through `route.py`; verify yourself; commit with the tier tag.
- **Database changes**: never edit a deployed migration; add a new file in
  `supabase/migrations/`; run `npm run test:db` at least 10 times; get the Astra review for `core`;
  deploy with the dry-run then `--yes` (see OPERATIONS.md).
- **Deploy**: push to `main` → GitHub Actions builds and deploys the web app to Pages.
- **Players are not invited until milestone M7.** Do not share the link for playtests before then.

## Keep this folder current
Every chat ends by updating the files here, then committing and pushing:
1. `STATE.md`: current data counts, live state, costs left on the key, new gaps.
2. `ROADMAP.md`: tick done items, move the pointer, adjust estimates and next milestone.
3. `NEXT-CHAT.md`: rewrite it for the following milestone (the next chat reads it first).
Commit message `docs(state): <what changed> [bulk]`.
