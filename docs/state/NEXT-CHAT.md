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
- **Roster:** 16 species, four per biome. 12 approved by Ryan, four added at his request. First-pass Base sprites:
  `prototypes/roster/index.html`. Relay Moth is now Omen; its original proof stays in `prototypes/relay-moth/`.
- **Rules chosen:** one signature palette per species; only mutations change colour. Base, Shiny and
  Albino have 16 part combinations each; Glitch and Void each have one exclusive fixed set (50 looks).
- **Void:** super rare, none in the Alpha founders. Parent bonus and odds (1 in 100,000), serial,
  first-breeder credit, Vault background and Discord announcement are Phase 2 proposals. Nothing is built.

## Order of work
1. Ryan signs off the 16 sprites and the names Gaja, Ananta and Talaria.
2. Ryan decides: delay Void art to Phase 2 (recommended, no Void can exist in Alpha)? No Glitch or Void for Gaja and Ananta?
3. Second option for each of the four parts, per species. Then Glitch kits only where a founder needs one.
4. Glitch founder count, then freeze the 68 founder recipes (4 or 5 per species) and the old-to-new mapping (Ryan approves).
   Suggestion: give Ophan and Seraph the two crown-rarity slots in their biomes. No price or rarity changes.
   The mapping migration is public, so check how each old card and new creature read side by side.
5. M4.5b `core` migrations and tests, local rehearsal only.
6. M4.5c playable creature loop. Plan the pixel restyle of map, hubs and UI here; it is not scoped yet.

## Open items
- `prototype/relay-moth` is not merged. A push to `main` deploys the live site, so ask before merging.
- The exclusive Glitch/Void art for the moth was browser-checked but had no model review, and it was drawn for the old face.
- The last docs review's two findings were fixed but not re-reviewed; it warned it may have skipped part.
- Live game: Ranks bigint precision/pagination concern; two-account clan/siege UI not exercised on hosted.

## Rules
No hosted data changes, deploy, Discord setup or invitations without Ryan's say. No friends before 5b.
Never print or commit secrets. Don't lower the budget floor without asking.
