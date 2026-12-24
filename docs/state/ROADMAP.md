# Roadmap

_2026-12-24 · Plan of record. **Now: M5, the Alpha.** M5.1 is done. Next step: M5.2, design on paper._

| Milestone | What | State |
|---|---|---|
| M0 to M4.5 | Accounts, economy, map, clans, sieges, 68 creatures, pixel interface | live |
| M4.6 | Turf war prototype | **done and kept**, playable at [/turf/](https://rfinnamore.github.io/culture-wars/turf/) |
| **M5** | **The Alpha: a whole game around the turf war** | **now** |
| M6 | Discord | after M5 |
| M7 | Private Alpha: five friends, one season | after M6. **Nobody is invited before this** |

Old names in older documents: "M4.7" is now part of M5, the old "M5 Discord" is M6, and "5b" is M7. The previous roadmap: `git show 93b5576:docs/state/ROADMAP.md`.

---

# M5: the Alpha
Set by Ryan, 2026-12-24: bring everything together around the core mechanics into a fully functional alpha. What is in it and why: **[ALPHA.md](ALPHA.md)**. How it looks: **[VISUAL-STYLE.md](VISUAL-STYLE.md)**, locked.

**How to run it**
- Each step ends with something Ryan can open and play. Nothing goes to the live game until M5.8.
- Tiers follow `culture-wars-model-routing`. Anything that moves Tokens or creatures, or grants power, is `core` and gets the Astra review.
- One new chat per step.

### M5.1 The look, proven on one screen **done 2026-12-24**
Prototype only. Needs no decisions from Ryan.
- [x] `design`: how a real fight runs: [FIGHT.md](FIGHT.md).
- [x] `ui`: pixelfx copied into `web/src/fx/pixelfx` (core and 12 effects) behind `web/src/fx/fx.js`.
- [x] `design`: a hit for each of the eight types, a block, a trick, a capture and a Crown, staged with wind-up, hit-stop and recoil.
- [x] Our creatures work as pixelfx's `actor`.
- [x] The fight window fits with no scrolling at 375 x 667, 390 x 844, 320 x 568, 375 x 548 and 1280 x 800.
- [x] Ryan saw the filmed fight: "looks great" (2026-12-24).
- [x] One quiet screen, the exchange: Buy and your Tokens in view, two creatures to a row, one coin when you pay.
- [x] Both published to `/turf/` together, as he asked (2026-12-24).
- [x] Ryan on the published build: "this looks good". **The fight, the `fx` module and the volumes are now frozen.** He didn't say how it ran on his phone, so smoothness and Safari stay open in M5.7.
- **Done when:** Ryan has played a fight on his own phone and says yes, and both screens pass the five checks. Then the fight, the `fx` module and the volumes are frozen.

### M5.2 Design on paper, and simulate it ← in progress
- [x] Ryan's three decisions, at the bottom of this page (2026-12-24).
- [x] The open list in [FIGHT.md](FIGHT.md): friendly shield, plan scouting by a second account, fights as locks, Mandrake, one clock or three.
- [x] Real time: [REAL-TIME.md](REAL-TIME.md), switches in the prototype engine, 200 seasons on both levels (2026-12-24). Attacked once by Opus; Fable still to come on the whole design.
- [ ] Economy: item limits are done (they stop carried Tokens buying wins). Still to do: the four drains in ALPHA.md, one at a time. First target: a player who shops ends a season with less than three nights' income unspent.
- [ ] Exchange range, trade limits and waiting times, with second accounts in the simulation. Include feeding a main account through captures.
- [ ] **Seats: six players on a map with four home starts.** Layout and balance run, before the tables.
- [ ] Tables, functions, who may read what, and lock order. The admin dials with their lowest and highest values. Seasons: start, end, what carries over.
- [x] Re-checked the two high-priority gaps from the 2026-12-23 audit against this design, on paper (2026-12-24). What M5.3 must do about them is noted outside the repo. They must be closed before anyone is invited. **Details stay out of this public repo.**
- **Done when:** every rule has a number and a simulation behind it, Fable has attacked it once, and Ryan has seen a one-page summary.

### M5.3 The turf war for real
- [ ] `core`: territories, creatures, guards, marches, server-resolved fights, visitors, nights, points. Plans never leave the server. New migrations only, tested ten times in a row, reviewed.
- [ ] `core`: close the two audit gaps, or show the new design removed them.
- [ ] `core`: Vesper, Marrow and Halloran run by the server (Ryan agreed).
- [ ] Seed geothermal on ashfall + blackvent, and re-measure home balance.
- [ ] `ui`: map, place, fight and night screens in the real app, from the prototype's kit.
- **Done when:** a full seven-night season has been played on the local stack with at least two real accounts and the server's rivals, and the books balance every night. **Play it before starting M5.4:** prices and limits depend on what we learn.

### M5.4 Exchange, items, trades and the admin console
- [ ] `core`: listings with a price range, the three items, trades with double confirmation.
- [ ] `core` then `ui`: admin dials, hand-outs, brakes, gauges and the log. Events last; they are the first thing to cut.
- [ ] Looks for profiles, if the simulation says Tokens still need somewhere to go.
- **Done when:** a crossfire test on trades and listings passes with a minimum number of real trades counted, a second-account attempt gains nothing worth having, and Ryan has changed a dial and put it back himself.

### M5.5 Vault, profile and collection
- [ ] `ui`: Vault with history for every creature. Public profile, opened from any name. The book of 16 species and the Founders.
- [ ] `core`: what others may read. Tokens, the Vault and plans stay private, and a test proves it.
- **Done when:** you can look up who took your creature, see what they show off, and find what you are missing.

### M5.6 The front door
- [ ] `ui`: landing page with "Try a fight", a link preview picture, a short privacy note, and a small first download.
- [ ] `ui`: the practice season after signing in, with special rules one at a time, skip and resume.
- [ ] `core`: joining gives starters once per account. The tutorial gives nothing.
- **Done when:** somebody who has never seen it gets from the link to a first posted guard in under ten minutes on a slow phone, without help.

### M5.7 Polish
- [ ] **First:** Omen's blink removes its eyes, so the face goes blank about one beat in nine. Draw closed eyes. It is the creature Ryan would most want back.
- [ ] Every screen through the five checks in VISUAL-STYLE.md, still first, then with effects.
- [ ] A real phone, Safari, a screen reader, reduced motion, 320 px. None has been checked yet.
- [ ] Empty, loading, offline and error states for every screen.

### M5.8 Rehearsal and switch
- [ ] The finish line in ALPHA.md, on a private copy.
- [ ] Astra pass over everything not yet reviewed.
- [ ] Rehearse the switch from the old game on a copy of the live data, following the pattern in [RELEASE-CREATURES.md](RELEASE-CREATURES.md).
- [ ] **Release only on Ryan's word.** Database first, then the site. Then a signed-in check on the live site.

### Ryan's decisions, 2026-12-24
The old game is wiped at the switch; the 68 Founders go into the wild. Creatures, looks, trophies, history, results **and Tokens** carry between seasons; land and points reset. Computer rivals stay until enough people join. See [DECISIONS.md](../DECISIONS.md).

---

# M6: Discord
_The friends' reason to open the game, and the way back to it._
- Alerts first, one way: captures, land taken, the night's points, a season's winner. Sent after the change is saved, so Discord being down never blocks a fight. Each links to the right place in the game, also after signing in.
- Then `/f top` and roles. The bot's home is still open: a Supabase function, or a small worker on the VPS. Ryan creates it in the Discord Developer Portal and stores the token himself, never in chat.
- `core`: Discord ids from the sign-in. Check Discord's signature on every command. Rankings show public standings, never anybody's Tokens.
- **Safety:** a webhook address is a secret; keep it where players can't read it. Player names are untrusted text; turn off all mentions (`allowed_mentions.parse = []`).
- **Done when:** a capture posts to Ryan's server with a working link back, and `/f top` answers.

# M7: Private Alpha
**Only now may Ryan invite five friends**, for one seven-night season.
- Start them near the Hollow so they meet. Write down beforehand what the test must answer.
- Track first wild win, first capture, how often best creatures guard, exchange and trade use, idle Tokens. Ask which creature they want back, and why.
- Decide whether it works **before** adding creatures, land or another way to earn.

---

# Later, kept but not promised
- **Breeding and Void.** Looks only at first. Void stays at 1 in 100,000, can't come from an admin, and can't exist before its art does. Recognition rules are in [CREATURES.md](CREATURES.md).
- **Clans in the turf war**, once the loop is fun for single players: shared land, treasury, raids, titles, clan `/f top`. They need their own rules and tests.
- Weather and migration events that change rules. Each needs a simulation first.
- A true share market (bonding curve): a separate idea, needs a reserve and a way to sell back.
- More land or species, only when scarcity calls for it.
- Outside all plans: real-world news feeds, paid protection. Payments and push notifications are not in the Alpha.

---

# Done
| | What | Record |
|---|---|---|
| M3 | Admin switch, polish, local stack. Live 2026-12-23 | [STATE.md](STATE.md) |
| M4 | 40 hubs, clans, Strongholds, sieges, month-long simulation. Live 2026-12-23. Two real accounts have never fought on the live site | [DECISIONS.md](../DECISIONS.md) |
| M4.5 | Pixel art, 16 species, 68 Founders, new interface. Live 2026-12-24. One signed-in purchase on the live site was never checked | [RELEASE-CREATURES.md](RELEASE-CREATURES.md) |
| M4.6 | Turf war prototype: world map, rules, engine, rivals, look, ten screens. Playing well wins 26% against three rivals (fair is 25%); lazy plans 0 to 4%; always attacking the leader 13 to 16%. Played through six times by script at three screen sizes | [turf BRIEF](../../prototypes/turf/BRIEF.md) |

**M4.6 verdict.** Ryan went straight to building a full game around it: "bring everything around the core mechanics we've built". That is a **keep**. The creature he would want back: **Omen** (2026-12-24).
