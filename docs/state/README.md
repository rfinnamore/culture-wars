# Culture Wars: read this first

Everything a new chat needs to work on the project. Read in this order, then the repo rules.

| # | File | What it is |
|---|---|---|
| 1 | `docs/state/STATE.md` | What exists right now: live URL, database, data, accounts, costs, known gaps |
| 2 | `docs/state/ROADMAP.md` | Detailed plan from here to milestone 5: tasks, tiers, done-when, estimates |
| 3 | `docs/state/OPERATIONS.md` | Runbook: commands, secrets locations, deploy, model routing, computer use |
| 4 | `docs/DECISIONS.md` | Ryan's locked decisions and open questions; do not re-open locked ones |
| 5 | `docs/HANDOFF.md` | Ryan's original concept handoff |
| 6 | `AGENTS.md` | Hard rules for all code (money, locks, RLS, tests) |
| 7 | `docs/state/NEXT-CHAT.md` | The opening message for a fresh chat on the next milestone |

## Project in one paragraph
**Culture Wars** is a web-first multiplayer game: buy the world's cities out from under each
other (Stolen!-style escalating buyouts), collect pop-culture culture cards that are shares of
their markets, and (from milestone 4) fight over a world map with player-founded clans. Discord
is the social hub. React + Vite + TypeScript PWA on GitHub Pages, Supabase (Postgres, Auth,
Realtime-free polling) for everything stateful. Live: https://rfinnamore.github.io/culture-wars/

## How the work is done
- **Model routing**: load the skill `culture-wars-model-routing` before any code or planning.
  Planning/`core` in the chat, `ui` and `bulk` = DeepSeek 1214, reviews = GPT Terra (and Astra
  for `core`). Run work through `route.py`; verify yourself; commit with the tier tag.
- **Database changes**: never edit a deployed migration; add a new file in
  `supabase/migrations/`; run `npm run test:db` at least 10 times; get both reviews for `core`;
  deploy with the dry-run then `--yes` (see OPERATIONS.md).
- **Deploy**: push to `main` → GitHub Actions builds and deploys the web app to Pages.
- **Players are not invited until milestone 5b.** Do not share the link for playtests before then.

## Keep this folder current
Every chat ends by updating the files here, then committing and pushing:
1. `STATE.md`: current data counts, live state, costs left on the key, new gaps.
2. `ROADMAP.md`: tick done items, move the pointer, adjust estimates and next milestone.
3. `NEXT-CHAT.md`: rewrite it for the following milestone (the next chat reads it first).
Commit message `docs(state): <what changed> [bulk]`.
