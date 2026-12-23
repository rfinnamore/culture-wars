# Next chat: M4.5b, parts and founder recipes

Paste this as the opening message:

> Culture Wars: continue M4.5b. You are my Lead Dev / PM. Repo: `/opt/data/projects/culture-wars`.
> Stay on branch `prototype/relay-moth` (the newest docs are only there, not on `main`).
> First: load `culture-wars-model-routing`; read `docs/state/README.md`, STATE, ROADMAP, OPERATIONS,
> `docs/DECISIONS.md`, `AGENTS.md`, `docs/state/CREATURES.md`, `docs/state/PIVOT-AUDIT.md` and this file;
> check git status and route.py budget and tell me what's left.
> Then pick up at the first unfinished item under "Order of work".

## Where things stand
- **Live game:** M4 on `main` (map, 40 hubs, clans, Strongholds, sieges, Ranks). Still pop-culture cards.
- **Designs, all waiting for Ryan:** roster, natures and stats, menus, Showdown, 68 founders. Start with `docs/state/REVIEW-LOG.md`.
- **How Ryan wants it run:** Opus designs and checks, DeepSeek codes, and Fable gives a second opinion on choices he would normally make when he is away.
- **Rules chosen:** one signature palette per species; only mutations change colour. Base, Shiny and
  Albino have 16 part combinations each; Glitch and Void each have one exclusive fixed set (50 looks).
- **Void:** super rare, none in the Alpha founders. Parent bonus and odds (1 in 100,000), serial,
  first-breeder credit, Vault background and Discord announcement are Phase 2 proposals. Nothing is built.

## Order of work
1. Go through "Still yours to decide" in `docs/state/REVIEW-LOG.md` with Ryan.
2. Redraw anything he rejects. Freeze the manifest and the 68 founders once he has read every pair.
3. M4.5b `core` migrations and tests, local rehearsal only. The migration never prints an old-to-new pair.
4. M4.5c: rebuild the approved menus in the React app, in the order given in `docs/state/MENUS.md`.

## Open items
- `prototype/relay-moth` is not merged. A push to `main` deploys the live site, so ask before merging.
- The last docs review's two findings were fixed but not re-reviewed; it warned it may have skipped part.
- Live game: Ranks bigint precision/pagination concern; two-account clan/siege UI not exercised on hosted.

## Rules
No hosted data changes, deploy, Discord setup or invitations without Ryan's say. No friends before 5b.
Never print or commit secrets. Don't lower the budget floor without asking.
