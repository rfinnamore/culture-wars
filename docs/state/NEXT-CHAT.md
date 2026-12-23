# Next chat: M4.5b, plan the pixel roster

Paste this as the opening message:

> Culture Wars: start M4.5b. You are my Lead Dev / PM. Repo: `/opt/data/projects/culture-wars`.
> Stay on branch `prototype/relay-moth` (the newest docs are only there, not on `main`).
> First: load `culture-wars-model-routing`; read `docs/state/README.md`, STATE, ROADMAP, OPERATIONS,
> `docs/DECISIONS.md`, `AGENTS.md`, `docs/state/CREATURES.md`, `docs/state/PIVOT-AUDIT.md` and this file;
> check git status and route.py budget and tell me what's left.
> Then propose the 12 species (three per biome) with silhouette, signature palette and personality,
> for my approval before drawing or coding any of them.

## Where things stand
- **Live game:** M4 on `main` (map, 40 hubs, clans, Strongholds, sieges, Ranks). Still pop-culture cards.
- **M4.5a done:** Ryan picked 16-bit pixel art for the whole game, native 48x48 creatures.
  Proof: `prototypes/relay-moth/pixel.html`. `index.html` is the old vector version.
- **Rules chosen:** one signature palette per species; only mutations change colour. Base, Shiny and
  Albino have 16 part combinations each; Glitch and Void each have one exclusive fixed set (50 looks).
- **Void:** super rare, none in the Alpha founders. Parent bonus and odds (1 in 100,000), serial,
  first-breeder credit, Vault background and Discord announcement are Phase 2 proposals. Nothing is built.

## Order of work
1. 12 species proposal, then Ryan approves.
2. Glitch founder count, then freeze the 68 founder recipes and the old-to-new mapping (Ryan approves).
3. M4.5b `core` migrations and tests, local rehearsal only.
4. M4.5c playable creature loop. Plan the pixel restyle of map, hubs and UI here; it is not scoped yet.

## Open items
- `prototype/relay-moth` is not merged. A push to `main` deploys the live site, so ask before merging.
- The exclusive Glitch/Void art was browser-checked but had no model review.
- The last docs review's two findings were fixed but not re-reviewed; it warned it may have skipped part.
- Live game: Ranks bigint precision/pagination concern; two-account clan/siege UI not exercised on hosted.

## Rules
No hosted data changes, deploy, Discord setup or invitations without Ryan's say. No friends before 5b.
Never print or commit secrets. Don't lower the budget floor without asking.
