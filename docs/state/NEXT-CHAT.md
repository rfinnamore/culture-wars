# Next chat: release the creatures, then M5 Discord

Paste this as the opening message:

> Culture Wars: continue after M4.5c. You are my Lead Dev / PM. Repo: `/opt/data/projects/culture-wars`.
> Stay on branch `prototype/relay-moth` (the newest docs are only there, not on `main`).
> First: load `culture-wars-model-routing`; read `docs/state/README.md`, STATE, ROADMAP, OPERATIONS,
> `docs/DECISIONS.md`, `AGENTS.md`, `docs/state/CREATURES.md`, `docs/state/PIVOT-AUDIT.md` and this file;
> check git status and route.py budget and tell me what's left.
> Then pick up at the first unfinished item under "Order of work".

## Where things stand
- **Live game:** M4 on `main` (map, 40 hubs, clans, Strongholds, sieges, Ranks). Still pop-culture cards.
- **Built, not released:** creature migrations and the new interface, on this branch. Ryan approved the roster, stats line, names and founder rule.
- **How Ryan wants it run:** Opus designs and checks, DeepSeek codes, and Fable gives a second opinion on choices he would normally make when he is away. He does not want to be asked about design or naming calls: decide, log them, move on. Still ask before anything live, public or irreversible.
- **Rules chosen:** one signature palette per species; only mutations change colour. Base, Shiny and
  Albino have 16 part combinations each; Glitch and Void each have one exclusive fixed set (50 looks).
- **Void:** super rare, none in the Alpha founders. Parent bonus and odds (1 in 100,000), serial,
  first-breeder credit, Vault background and Discord announcement are Phase 2 proposals. Nothing is built.

## Order of work
0. Ask what Ryan thought of the war prototype (`prototypes/war/`, BRIEF.md). His verdict decides whether M4.6 comes before M5.
1. When Ryan says go, follow `docs/state/RELEASE-CREATURES.md` step by step: database first, then `main`.
2. Play the live site signed in with two accounts, including a siege.
3. M5 Discord: settle where the bot runs, then build alerts from `events` and `asset_sales`.
4. Before 5b invitations: a check on a real phone and in Safari, and the two-clan siege plan in the roadmap.

## Open items
- `prototype/relay-moth` is not merged. A push to `main` deploys the live site, so ask before merging.
- The last docs review's two findings were fixed but not re-reviewed; it warned it may have skipped part.
- Live game: Ranks bigint precision/pagination concern; two-account clan/siege UI not exercised on hosted.

## Rules
No hosted data changes, deploy, Discord setup or invitations without Ryan's say. No friends before 5b.
Never print or commit secrets. Don't lower the budget floor without asking.
