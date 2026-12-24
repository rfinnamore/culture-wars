# Turf war prototype: engine and bot contract

Rules for players: `RULES.md`. This page is the exact contract for `engine.js` and `bot.js`. Fights, tiers, edges, tells, rest and odds already exist in `fight.js` (global `Fight`) and
`../war/rules.js` (global `War`): use them, never re-implement them.

## Files
Both are classic scripts wrapped in an IIFE, no DOM, no imports, usable in Node and inlined in a page.
- `engine.js` sets `globalThis.createTurf`. - `bot.js` sets `globalThis.TurfBot = { turn(game, side, style) }`.

## Switches

`createTurf(data, seed, home = 'neon-grid', level = 'full', rules = {})` keeps the switches in `state.rules`:
`{ standing: false, staggered: false, tries: 1, tonics: 0, buys: 0, walls: 0, redraw: false }`, overridden by `rules` (0 = no limit). With every switch at its default, behaviour and the order of `rng()` calls are exactly as before. `state.acted` is always an array (rivals that have moved today).

- **standing:** every creature has `stood` (the day it took its current post, or null), shown by `get.view`; `get.standing(id)` is true when the guard would score tonight (always true for a guard with the switch off). At set-up all four sides guard two lands with `stood = 0` (the player too). A guard scores and grows its legend only if `stood < state.day`. `post` keeps `stood` when the creature already guards that same land, else sets it to `state.day`.
- **lapse:** always available, not a switch. `lapse()` may be called during its own fight before it is done; the attacker loses as if the clock ran out, with the usual rest, `fight.lapsed = true`, `fight.why = { decided: 'The clock ran out.', instead: null }`.
- **tries:** each land has `tried: { day, sides, lapsed }`, reset each day. A side may attack a land once a day and the land closes for the day when `sides.length - lapsed >= tries`; a lapsed march does not use a try and can reopen the land. Walk-ins always set `fought`, and so does a fallen wall. With `tries` above 1 a guard that holds is never tired, Mandrake's myth included.
- **staggered:** at the start of every day (including day 1) each rival, in shuffled order, moves with chance 1/2 and is added to `state.acted`; `endDay` runs only the rest. The night clears `acted`.
- **endDay hooks:** `act('endDay', before, after)` calls `before(game)` after the rivals move and before scoring, and `after(game)` after scoring and the day has advanced, before any early rival of the new day moves (`after` is skipped when the season just ended). Non-functions are ignored.
- **redraw:** a guard or visitor that survives a fight (held, wall fell, got away, or clock ran out) draws a new plan from its habit, independent of the old one. In the real game, a plan the owner set after the fight started is kept instead (the prototype can't change a plan mid-fight).
- **tonics, buys:** each side may use at most `rules.tonics` Tonics and `rules.buys` exchange purchases per day; counters reset at night.
- **walls:** each side may build at most `rules.walls` walls in a season.

### Six seats, drains and trade limits (M5.2)
More switches in `rules`, also off by default: `{ seats: 4, first: null, pay: 10, release: false, wallStep: 0, perFoe: 0, market: null, homes: null }`.

- **seats:** 4 or 6. With 6 the sides are `me, vesper, marrow, halloran, sable, corrigan` ("Sable", "Corrigan") and the homes `neon-grid, neon-grid:b, geothermal, canopy, canopy:b, solar-dunes`; `me` takes `home`, the others the rest in that order. A name with `:b` is a second seat in that region, with the same four species.
  First land: neon-grid `signal-hill, switchyard`; neon-grid:b `arclight, lowtown`; geothermal `blackvent, ember-coast`; canopy `greywater, high-bough`; canopy:b `rootway, thornmere`; solar-dunes `saltgate, long-noon`.
  Everything that is a count of the four-seat world grows with it: `seats` creatures for sale (never above `seats + 2`), `seats - 1` visitors at the start, `seats` visitors at most and `seats / 2` new ones a night. `TurfBot` works for any number of sides.
- **homes:** a list of homes that replaces the six (or four) above. `shallows` and `glass-fields` work too: their starters are two random species from each habitat in the region's `mix`. This is the layout that lost, kept so it can be measured again.
- **first:** an object `{ [home]: [key, key] }` that replaces the first land of the homes it names.
- **pay:** Tokens per territory per night.
- **release:** when true, a creature won with no free place still goes to the exchange, but pays nothing.
- **wallStep:** a wall costs `50 + wallStep` for every territory held above two. `get.wallPrice(side)` gives the price now; bots use it.
- **perFoe:** each side may send at most this many attacks a day at land owned by the same other side (walk-ins and lost clocks count; wild land and hunts don't). `targets` leaves out what is used up, and `march` says so in a plain sentence.
- **market:** `{ low, high, buys }`. `list` refuses a price below `low`% or above `high`% of the tier price (round the lowest price up and the highest down). `buy(id)` also works on a creature another side has listed: the same checks as stock (a free place, enough Tokens), the seller gets `floor(95%)`, legend
  starts over, `marched = true`, and a `sold` entry goes in the report. Each side may buy at most `buys` creatures from other players in a season (0 = none), and the sales at night count and respect it. `rules.buys`, the daily limit, counts stock only.
- **books:** always on: `state.books[side] = { pay, release, sold, stock, players, lure, tonic, wall }`, running totals with money out negative (`sold` is what the seller received, `players` what a buyer paid another side). A side's Tokens are always 60 plus the sum of its books.

## `createTurf(data, seed, home = 'neon-grid', level = 'full', rules = {})` -> game
`data = { layout, manifest }`: `prototypes/world/layout.json` and `prototypes/roster/manifest.json`. All randomness comes from one seeded generator; the same seed, home and actions
give the same season. `level` is `'full'` or `'easy'`, kept in `state.level`; easy rivals use `TurfBot.EASY`. `game = { state, get, act(name, ...args), play(side, name, ...args), random }`. `act` is `play('me', ...)`.

### state
```
day: 1, days: 7, over: false, winner: null,
sides: { [side]: { name, home, tokens: 60, points: 0, marches: 3, peeked: false } }      side = 'me' | 'vesper' | 'marrow' | 'halloran'
creatures: { [id]: { id, species, name, tier, nature, parts, mutation: 'none', stats, owner, place, at, plan, legend, rested, marched, price, until } }
land: { [key]: { key, owner: side|null, guard: id|null, visitor: id|null, wall: false, walled: false, fought: 0, hunted: 0 } }
fight: null, report: [], history: [], tally
```
- `owner`: a side, `'wild'`, or null (exchange stock). `place`: `'vault' | 'guard' | 'display' | 'listed' | 'visit' | 'stock'`. `at`: territory key when guarding or visiting, else null.
- `stats`: species stats + nature (+1 / -1) then `Fight.strong(stats, tier)`. `plan`: three moves while guarding, else null. `legend`: starts at `Fight.TIERS[tier].legend`.
- `rested`: first day it is awake. Tired means `state.day < rested`. `marched`: marched today. `price`: only when listed or in stock. `until`: last day a visitor is there.
- `fought` / `hunted`: the day this land / its visitor was last fought over. A walk-in counts as fought.
- `report`: what happened since the player's last `endDay` began. `history`: one `{ day, points: { side: total } }` per night. `tally`: for the player only: `{ marches, won, lost, captured, stolen, hunted, moves: { strike, block, trick } }`
  (`captured` = rival guards I took, `stolen` = guards taken from me, `hunted` = visitors won).

### Setting up
- Home regions: `neon-grid, geothermal, canopy, solar-dunes`. `me` gets `home`; vesper, marrow, halloran take the others in that order.
- First land: neon-grid `signal-hill, switchyard`; geothermal `kilnmouth, blackvent`; canopy `greywater, high-bough`; solar-dunes `long-noon, dry-court`.
- Each side: one creature of each of its habitat's four species; three Common, one Rare (random which). For rivals the two best at `stats[1] + stats[3]` start on guard; the player's four start in the Vault.
- The other 16 territories get a wild guard of a species whose habitat fits (`fits` below). Tier: common 75%, rare 20%, epic 5%. `the-gate` instead: rare 70%, epic 22%, crown 8%.
- Exchange stock: four creatures, any species; common 50, rare 30, epic 15, crown 5. Three visitors on random land.
- Nature and `parts` (four digits, each 0 or 1) are random. Names come from the species' `names` in the manifest, no repeats while any are left, then `"Name II"`, `"Name III"`.
- `habitat fits`: a home region has one habitat, `region.home`; a mixed region has all in `region.mix`. A creature fits land when its species' `biome` is one of them.

### Links
`next(key)` = every territory linked by `layout.ways`, `layout.bridges` or `layout.ferries`. `walls` are not links.

## get (never changes anything)
- `tired(id)`, `fits(id, key)`, `next(key)`, `land(side)` -> keys, `owned(side)` -> creatures, `working(side)` (vault, guard, listed), `shown(side)` (display).
- `awake(side)`: creatures in vault or guard, not tired, not marched. `reach(side)`: keys not owned by the side that touch its land; every key not its own if it has no land.
- `edge(key, what)`: what the guard or visitor starts ahead by: visitors and wild guards `EDGE.wild`; otherwise tired -> `tired`, fits -> `home`, else `away`.
- `targets(side)` -> `[{ key, what: 'attack' | 'hunt', foe: id | null }]`, only what may be marched on now: attack = in `reach`, not fought today; hunt = has a visitor, on own land or in `reach`, not hunted today.
- `odds(id, key, what)`: `Fight.odds` against that foe with its nature's instinct; 1 if there is no foe. Cache by species, stats, edge and instinct.
- `view(id)`: a copy of the creature; `plan` is null unless it is mine. `standings()`: sides sorted by points, then land, then the order in `state.sides`.

## play(side, name, ...args) -> { ok: true, message } | { ok: false, error }
State is unchanged on failure. After `over` everything fails; during a fight only `move`, `peek` and `finish` work, and only for the side that marched. Errors are one plain sentence a player understands,
such as "Kraken is tired until day 4." or "You need 20 more Tokens."

| Action | Rule |
|---|---|
| `march(id, key, what)` | own creature, awake, not marched, `marches > 0`, target in `targets(side)`. Costs one march and sets `marched`. No guard: take the land at once (walk-in). Otherwise `state.fight = { side, key, what, attacker: id, foe: id, from: the foe's owner when it began, edge, s: Fight.begin(...), tell: null, peek: null, done: false, won: null, why: null }` |
| `move(m)` | one round against the foe's planned move. When the round about to be played is `Fight.TELL_ROUND`, `fight.tell = Fight.tell(planned, random)` is already set, before the player chooses. After the third round: settle |
| `peek()` | holder of `signal-hill` only, once a day, during its own fight, before the last round is played: `fight.peek = { round, move }`, the true move for the coming round |
| `finish()` | clears a finished fight |
| `post(id, key, plan?)` | own vault or guarding creature (tired is fine) onto own land; leaves its old post; a guard already there goes to the vault. No plan given: `habitPlan` |
| `recall(id)` | guard -> vault. `plan` null |
| `setPlan(id, plan)` | own guard, `War.goodPlan` |
| `show(id)` / `unshow(id)` | vault or guard -> display (at most 3) / display -> vault (at most 6 working) |
| `list(id, price)` / `unlist(id)` | vault -> listed, whole number 10 to 999 / back to vault. A listed creature can't do anything else |
| `buy(id)` | stock only, pays `price`, needs a free place; `marched = true` today |
| `lure(key)` | 30 Tokens, own land with no visitor, one lure per side and per territory a day: a fitting visitor is certain there tonight |
| `tonic(id)` | 40 Tokens, own tired creature in vault or guard: awake now, `marched = false` |
| `wall(key)` | 50 Tokens, own land, never walled this season: `wall = walled = true` |
| `endDay()` | `me` only: rivals, then night |

`habitPlan(creature)`: 60% its nature's instinct with one slot changed (retry until `War.goodPlan`), 40% any of `War.PLANS`.

**Settling.** `fight.won` = attacker's score is strictly higher. `fight.why = Fight.explain(s, [attacker name, foe name], edge)`. Rest: `Fight.rest(s, tiers)`; `rested = max(rested, day + days)` for each side
with days > 0. Set `fought` or `hunted` to today when the march starts.
- Won an attack on land with `wall`: the wall falls, nothing else changes hands. - Won an attack: the land is the attacker's, `guard` null, and the foe joins the attacker's side.
- Won a hunt: the visitor joins, `visitor` null. - Lost: nothing changes hands. A visitor stays.
- *Joining:* legend back to its start, plan null; to the vault if the side has fewer than 6 working, else display if fewer than 3, else it becomes stock at its tier price and the side gets half of it.
- A creature that is captured or leaves for any reason never stays as a guard anywhere. A visitor on land that changes hands stays.

**Report entries**: `{ day, side, kind, key, text, ... }`. kinds: `take`, `walk`, `hold` (the guard or wall held), `hunt`, `flee` (hunt lost), `buy`, `sold`, `visit`, `score`. Fights add
`{ attacker, foe, cast: [attacker, foe] as { species, name, tier, parts, mutation } (use it for pictures: the creature itself may be gone), from: previous owner, edge, rounds, start, score, won, why }`. One plain sentence in `text`, with names. Only rivals' marches and the night are reported; the player saw their own.

## Night, after the rivals
Rivals act in a random order: `TurfBot.turn(game, side)`. Then:
1. **Points:** each guard with an owner: fits -> `legend` points, then `legend + 1` if awake, at most start + 3. Doesn't fit -> 1 point. One `score` entry per side.
2. **Tokens:** 10 per territory owned.
3. **Listings:** price against its tier price: up to 1x sells 70% of nights, up to 1.25x 35%, up to 1.5x 10%, above that never. The buyer is a random other side with the Tokens and a free place; no such side, no sale.
   The seller gets `floor(95%)`. Legend starts over.
4. **Exchange:** the oldest unsold creature leaves, then refill to four. Stock is never above six.
5. **Visitors:** those with `until <= day` leave. Lured ones arrive first. Then up to two more on random land without a visitor, never above four in all (lured ones may go over). `until = day + 2`.
   Tier: common 62, rare 26, epic 9, crown 3; `the-gate` rare 70, epic 22, crown 8.
6. History. If `day === days`: `over`, `winner = standings()[0]`. Otherwise `day + 1`, `marches = 3`, `peeked = false`, `marched = false` for all.

## bot.js: `turn(game, side, style)`
Changes the game through `game.play` only, and may read public facts from `game.state`. It must never read another side's `plan` (the word `plan` may appear only for its own guards), and it uses `game.random` for chance.
`style` defaults to `TurfBot.STYLES[side]`; numbers live in one table at the top:
`{ slip: chance of a random move in a fight, land, creature, hunt: weights, nerve: how little it fears losing a guard, walls, lures: booleans, floor: least value worth a march }`.
vesper raids (land high, nerve high), marrow holds (nerve low, walls), halloran collects (creature and hunt high, lures). `me` gets a balanced style.

1. **Shop:** buy at most one creature when it has fewer than 6 working: the best affordable by tier, preferring one that fits land it owns, keeping 20 Tokens. Tonic for a tired Rare or better if it has 90 or more.
2. **March**, up to three times, re-reading the board each time. For every awake creature and target: `value = p * gain - (1 - p) * cost - exposure`.
   `gain` for attack = land weight * (2, +2 if it owns a creature that fits, +2 for `the-gate` or `signal-hill`) + creature weight * worth of the foe + the foe's legend if a rival's.
   `gain` for hunt = hunt weight * worth. Worth by tier 2, 4, 6, 9, times 0.4 when it has no free place. `cost` = 1 + rest days of its tier. `exposure` = for a creature on guard: its nightly points times
   how many of its neighbours belong to rivals, capped at 2, divided by 2 * nerve. March on the best if above `floor`. Fight with `Fight.advise(s, tell, instinct)[0]`, or a random move with chance `slip`.
   After winning land, post at once the best free creature there if one fits, else any free one that isn't needed.
3. **Guard:** give out all working creatures, best score first: points tonight (legend if it fits, else 1) times the chance to survive (from edge: home 0.75, away 0.6, tired 0.45; 0.95 when no rival
   can reach it), plus a little for a legend that will grow, minus worth * chance of losing it * (1 - nerve), which counts less as the season ends. Never leave a creature in the Vault when its score is above 0 and there is unguarded land. Awake ones to the front.
   With `standing` on, moving a guard forfeits tonight's points, so the `pts` in the survival term is `(tonight + later) / 2`; on the last day no guard is posted except where it already stands. A guard that has already stood a night is never moved to other land.
4. **Items:** wall under its best home guard (legend 3 or more) if `walls` and it can pay; lure on own guarded land next to the fewest rivals if `lures` and it has 60 or more.
5. New plans for all its guards with `setPlan` (leave the plan out of `post` and it gets a habit plan; to renew, `recall` then `post` again).
