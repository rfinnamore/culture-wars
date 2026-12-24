# Turf war screens: the contract

One page, phone first (375 x 667, must also work at 320 x 568 and 1280 x 800). The rules are in `../RULES.md`, the game API in `../ENGINE.md`.

| File | Registers | Owner |
|---|---|---|
| `kit.js` `ui.css` `app.js` `build.mjs` `dom.mjs` `test_screens.mjs` | `UI`, `App`, styles, tests | lead, do not edit |
| `map.js` `place.js` (`map.css`, `place.css`) | `App.tabs.map`, `App.sheets.place` | task map |
| `battle.js` `night.js` (`battle.css`, `night.css`) | `App.sheets.battle`, `.night`, `.ending`, `App.tabs.season` | task battle |
| `start.js` `creatures.js` `exchange.js` (`start.css`, `creatures.css`, `exchange.css`) | `App.tabs.start`, `.creatures`, `.exchange`, `App.sheets.creature`, `.item` | task creatures |

A css file with the same name as a script is packed automatically. Only add css for things `ui.css` and `shell.css` don't already do. Prefix your own classes with your file's name.

## How a screen works
Classic scripts in an IIFE, `'use strict'`, no imports, no libraries (effects come through the global `FX`, see below). Build elements with `const { h } = UI`: `h('div', { class, 'data-key', onclick, 'aria-label' }, ...children)`; false, null and undefined children are skipped.
- **Tab:** `App.tabs.name = () => element`. **Window:** `App.sheets.name = (args) => ({ title, body, foot, fixed, wide })`. `body` is one element or an array; `foot` stays visible under the scrolling part and holds the main button.
  `fixed: true` means no close button.
- Both are called again on **every** `App.render()`, so they are plain functions of the game state plus what the player has picked. Keep picks in `args` (mutate it, then `App.render()`) or in `App.ui`. Never keep them in elements or closures.
- Read with `App.game.state` and `App.game.get`. Change with `App.act(name, ...args)` only, then `App.render()`. It saves, and it shows the reason if the game refuses. **Never** change `state` yourself and never call `App.game.act`.
- `App.open(name, args)`, `App.swap(name, args)` (replace the top window), `App.close()`, `App.go(tab)`, `App.toast(text)`, `App.endDay()`, `App.begin({ home, level })`, `App.saved()`, `App.resume()`, `App.leave()`, `App.played()`.
- **Every button has a `data-key`**, exactly as listed here. Tests press them, and the shell uses them to give focus back after a redraw.
- Don't invent rules. If a button is blocked, show it disabled with the real reason as its `note`; when unsure, find the check in `../engine.js`.

## Words
Plain and short; a 12-year-old should follow it. Headline = species ("Hart"); the creature's own name is small, in quotes or after a dot. Never show ids, keys, stat maths or the words "odds", "edge", "tier", "AI" or "bot".
Say "starts 18 ahead", "wins about 7 times in 10", "tired until day 4". "1 day", "2 days". No exclamation marks.
Everywhere the player decides something, what it does to tonight's score should be in view: `UI.tonight(side)`. Seeing it takes a simple first-season player from 30% to 48% wins.
**Secret:** a rival's or wild creature's `plan` must never be read or shown. Its habit is public: `UI.nature(c).instinct`, shown as "Usually" plus `UI.plan(...)`.

## Pieces in `UI` (read `kit.js` first)
`view(landKey, { left, right, sign })` painted place, 216 px high, with creatures standing in it · `card(c)` full card · `tile(c, { state, key, onclick, chosen, grey })` small card, 112 px wide, three across on a phone inside `h('div', { class: 'cards' })`
· `row(c, { note, right, key, onclick, chosen, grey })` list line inside `.crows` · `button(label, { kind: 'gold' | 'steel' | 'stone', key, onclick, disabled, note })`: one gold button per screen, the thing to do next · `box(title, ...kids)` dark panel · `odds(p)` ten blocks
· `icon('strike' | 'block' | 'trick' | 'visitor' | 'wall' | 'lure' | 'tonic' | 'moon', zoom)` · `plan(moves)` · `flag(side, zoom)` · `tok(n)` Tokens with a coin · `tip(id, text)` hint for a first season
· helpers `who(side)`, `landName(key)`, `place(key)` (has `.region`, `.line`, `.at`, `.flag`, `.label`), `species(c)`, `nature(c)`, `plural(n, word)`, `tens(p)`, `chance(p)`, `price(c)`, `doing(c)`, `MOVE`, `LOSES`, `SIDES`.
CSS ready to use: `.pad` (padding inside a window), `.pair` (two columns), `.crows`, `.cards`, `.facts` (icon + text list), `.choice` (square toggle, `aria-pressed`), `.seg`, `.muted`, `.good`, `.bad`, `.row`, `.stack`. Text in windows sits in a `.pad`; `view` goes edge to edge.

---
## map.js: `App.tabs.map`
Start from `../../world/page.js`, which already draws all of this for a demo, and keep its drawing, scaling, `WorldMap` calls, beat and label layout. It must be **one element, made once and returned every time**, updated on each call.
- Owners come from `state.land[key].owner`, not `WORLD.demo`. `UI.owner(side)` gives colour, dark and banner art; the player's flag is `WORLD.owners.you`.
- 24 label buttons `terr:<key>`, `aria-label` = "Name, Region, yours | held by Vesper | wild" plus ", you can march here" and ", a wild Hart is visiting" when true. A press or a tap on the land sets `App.ui.sel = key` and renders. Tapping open sea clears it.
- **Where I can march** (`get.targets('me')`, only while I have marches and an awake creature): a thin outline along the inside of those territories in `#ffd65a`, blinking on the 520 ms beat, still when motion is reduced. Selection stays the black and white one.
- **Marks**, drawn on the map canvas at one native pixel per pixel from `UI.rows(name)` with `UI.INK`: `visitor` on land with a visitor, at the flag's position mirrored across the marker (`2 * at[0] - flag[0] - 12`, `flag[1] + 2`), bobbing one pixel on
  the beat; `wall` just below the flag (`flag[0] + 2`, `flag[1] + 16`) when `land.wall`. Owned land with no guard: its flag at half opacity.
- **Panel** under the map, fixed height about 124 px so the map never jumps, no scrolling at 375 px. Right column: `end-day` (steel, but gold when there is nothing left to do). Left column:
  - nothing chosen: what to do now in one line, for example "Pick a place with a gold edge to march on." / "Nobody is awake. End the day." / "No marches left. Check your guards, then end the day." and, if any of my land has no guard, "Lowtown has no guard."
  - chosen: name (24 px pixel font), owner flag and name, then one line: "Hart on guard, starts 18 ahead", "No guard", or for mine "Hart guards it, 3 points tonight"; plus "A wild Kraken is here" if visited. Button `open:<key>`: "Attack", "Hunt", "Guard" (mine) or "Look".
- `end-day`: ends at once if I have no marches left or no awake creature or no targets. Otherwise the first press only changes the label to "Sure? 2 marches left" and the second one ends the day. Keep that in `App.ui.arm`; picking anything else clears it.
- `UI.tip('map', 'Gold edges are places you can march on. You get three marches a day.')` floats at the top of the map.

## place.js: `App.sheets.place`, args `{ key, what, send, guard, plan, pick }`
Always: `UI.view(key, { right: the guard })`, then in a `.pad`: owner line with flag, region and `UI.place(key).line` in muted text, and `Signal Hill` / `The Gate` get their power from RULES.md in one line.

**Not mine.** Who is on guard: species, rarity, owner, "Starts 18 ahead" with why ("at home here" / "away from home" / "tired" / "wild"), "Usually" + plan icons, wall if it has one. A second creature visiting: segmented buttons `what:attack` and `what:hunt` ("The guard" / "The visitor") when both are in
`get.targets`; for a hunt the view shows the visitor. Default to whichever is possible.
- If I can march: "Who do you send?" and one `UI.row` per `get.awake('me')`, key `send:<id>`, sorted by `get.odds` best first, `right` = "7 in 10" over a small `odds` bar; the first is chosen by default. A creature that is guarding now says "Leaves Sunfall weaker tonight" in its note.
  Under the list, the stakes for the chosen one: "Win, and you keep the land and Ammit. Lose, and Hart is tired until day 5." Days come from `Fight.rest({ sides, score: [0, 1] }, [tier, tier])[0]` added to today; a hunt wins only the creature. With a wall: "Win, and the wall falls. The guard stays."
- Foot: gold `march` "Send Hart". No guard: "Nobody is on guard. Walk in." and the same button. After `App.act('march', ...)`: if `state.fight`, `App.stack = []; App.open('battle')`; if I walked in, stay here so I can choose a guard.
- If I can't: one sentence saying why, no `march` button: not next to your land · already fought over today · no marches left today · everybody is tired or has marched.

**Mine.** "Who guards it?" with one row per creature of mine in the Vault or on guard, key `guard:<id>`, current guard first, then best points tonight. Note: "At home, scores 3 tonight" (`get.fits` → its legend) or "Away from home, scores 1 tonight", plus "guards Sunfall now", "tired until day 4".
`args.pick` or the current guard is chosen at first. For the chosen one, the plan: three columns "Round 1, 2, 3", each with three `.choice` buttons `plan:<0-2>:<move>` with icon and word. Start from its current plan, else its nature's instinct if `War.goodPlan`, else any good plan.
Line: "Attackers know it usually goes" + instinct icons + ". Surprise them." Foot: gold `post` "Put Hart on guard" / "Save the plan"; disabled with "Use at least two different moves" when `!War.goodPlan`. Use `setPlan` if it already guards here, else `post`. After it: toast, stay.
Then steel buttons: `recall` "Back to the Vault" when guarded; `wall` "Build a wall · 50" and `lure` "Set a lure · 30" with icon and one line on what they do, disabled with the reason ("You need 40 more Tokens", "Already built this season", "Already lured today", "A visitor is already here", "One lure a day").
The game doesn't say whether I lured today, so keep that in `App.ui.lured = day` and still trust `App.act`. The visitor on my land can be hunted: segmented buttons `what:guard` ("Your guard") and `what:hunt` when `get.targets` allows it, defaulting to guard.
First season tip: `UI.tip('guard', 'Guards score every night, but whoever takes the land keeps the guard.')`

## battle.js: `App.sheets.battle`, no args, always `fixed`, everything from `state.fight`
The best screen in the game. **It never scrolls**, fighting or finished, at 375 x 667, 390 x 844, 320 x 568, 375 x 548 (a small iPhone with Safari's bars) or 1280 x 800. The real fight it has to leave room for is in `docs/state/FIGHT.md`.

`body` is one `div.bt`, a column that fills the window. `foot` holds what you press. Top to bottom:
1. **Stage**, `div.bt-stage` around `UI.view(fight.key, { left: attacker, right: foe })`. It takes whatever height is left (150 to 240 px), so nothing below it ever moves between rounds.
2. **Who**, `div.bt-names`: mine left, theirs right: species (24 px pixel font) over "Yours · Common" / "Wild · Rare" / "Vesper · Rare". On screens under 600 px tall the small line is hidden.
3. **Score**, `div.bt-nums`: my number, one bar split by share of the total (mine `--mint`, theirs `--red`), their number.
4. **Rounds**, `div.bt-slots`: a small table, always the same height. A narrow label column (`You`, the foe's species) and three columns `div.bt-slot`.
   - Played: `data-key="round:0"` and so on, class `mine`, `foe` or `tie`: my move (icon zoom 1.5 and word), theirs under it, then `+14 you`, `+3 Ophan` or `nobody`.
   - The coming one: class `now`, "Round 3" and "your move", gold outline. Later ones: class `next`, "Round 3", dim.
5. **While fighting:**
   - `p.bt-say`, two lines at most. Before round 1: "Ophan starts 8 ahead. Most points after three rounds wins." After a round: what happened and why, "Trick beats Block. Wind blows it out." (the reason from `War.why`, only when `r.myths` is empty), "Both Strike. The harder hit scores." or "Both Block. Nobody scores."; then "You need more than 32." In a first season, before round 1, `UI.tip('moves', 'Strike beats Trick. Trick beats Block. Block beats Strike.')` takes its place until dismissed.
   - `div.bt-know`: "Usually" + the instinct icons; on its right the steel button `peek` "Ask Signal Hill", small (44 px tall), only when I own `signal-hill`, `!state.sides.me.peeked` and the fight isn't done. Under them `p` with `data-key="tell"`, gold: "Signal Hill sees it: Strike next." or "It gives itself away: it will not Strike." or empty. It keeps its line of height when empty.
6. **Foot while fighting:** `div.bt-clock`, a full gold bar with the words "No clock in practice" beside it (the room for the real clock), then `div.bt-moves` with `move:strike`, `move:block`, `move:trick`: icon zoom 3 (2 under 600 px tall), word, "beats Trick", and "+12" followed by " · strong" or " · weak" when `War.edge(...).times` is not 1. Words and border colour, never colour alone.
7. **When `fight.done`:** instead of 5, `div.bt-result`: "You win" / "You lose", what changed, `why.decided`, `why.instead`, where a captured creature went, who is tired (all as before). Foot: gold `done` ("Choose a guard" when I took land, else "Back to the map").
   `done`: `App.ui.hit = null`, `globalThis.FX?.stop()`, `App.act('finish')`, `App.stack = []`, then `App.open('place', { key })` if I took land, else `App.render()`.

**The card.** When I captured a creature and it is mine now (`s.creatures[f.foe].owner === 'me'`, in the Vault or on display), a `div.bt-reveal` covers the whole window: "Ammit is yours" and `UI.card(captured, zoom)`, with a button `card:ok` "Carry on". A tap anywhere on it closes it: set `App.ui.seen = f.key + ':' + s.day` and render; don't show it again for that fight. It fades in 1400 ms after the last round, 2100 for a Crown (class `crown`) so the eclipse gets seen (at once when `Kit.still()`), and catches no taps before it can be seen. It is not an effect and does not close by itself. It fits the window: `zoom` is 2 under 620 px of `innerHeight`, 2.5 under 660 px or 360 px of `innerWidth`, else 3. Under 720 px tall the line above the card is for screen readers only.

**The moment after a press** (at most 700 ms, never blocks, a new press cuts it short, nothing under `Kit.still()`):
- `.bt-stage` gets `hit` and `w-left`, `w-right` or `w-none` (who won the round), only while `Date.now() - App.ui.hit.at < 700`.
- CSS, in steps: the winner winds back 6 px, strikes 18 px and holds there about 180 ms (the hit-stop); the loser holds still, flashes twice, then is knocked back 12 px. No winner: both strike.
- The flash is `filter: brightness(1.7)` on the loser's sprite only, so its outline and eyes stay dark. Never turn a creature into a flat white shape.
- When the hit is `hit.flame`, which flies at its target, the stage also gets `shot`: the loser's flash, knock-back and the points wait 0.24 to 0.36 s for it to land.
- A new fight puts keyboard focus on `move:strike` (`data-autofocus`), never on `peek`.
- `+14` rises at the top middle of the stage in the scorer's colour. No move icons over the creatures: the round table already shows both.
- Every creature on the stage has a stepped contact shadow, and the two breathe out of step (`data-phase` on the right one's canvas).
- **The effect**, asked for once, right after `App.render()` in the move handler, whether or not motion is off (`FX` decides that). `box` = the `.view`, `left`/`right` = its `.stand` elements, `w` = winner (0 = me, left), `move` = the winning move, `type` = `War.domainOf(winner species, move)`:

| Round | Call |
|---|---|
| no winner | `globalThis.FX?.stop()` |
| Strike won | `FX.play('hit.' + type, box, { target: loser, source: winner })` |
| Block won | `FX.play('block', box, { target: winner, source: loser })` |
| Trick won | `FX.play('trick', box, { target: loser, source: winner, type })` |
| Trick won against gaja, ananta, seraph or ophan | `FX.play('hit.' + type, box, { target: loser, source: winner })`: no death poof on a figure of living worship |

- **A capture**, right after that call: `FX.play(captured.tier === 'crown' ? 'crown' : 'won', box, { target: right, source: left, next: true })`. `next` waits for the round's effect to finish.
- `FX` may be absent (tests, old browser): always `globalThis.FX?.`. The screen says everything in words without it.
- In a lost fight my creature is greyed after the hit (`.bt-stage.over.lost .stand.left`).

## The effects module: `web/src/fx/fx.js`
The only file that knows pixelfx. ES module, so the real app imports it as it is; `build.mjs` packs it into this page as the global `FX`. What plays for each name is data in `web/src/fx/picks.js`.
- `play(name, box, { target, source, type, next } = {})` -> `true` if it started or was queued, `false` otherwise. `stop()` ends everything, the queued one too.
- A pick's `lead` is waited out first, so the blow lands when the attacker does. Times below count from after it.
- `false`, and nothing drawn: unknown name, no `box` or `target`, `box` not connected, `document.hidden`, `body.still` or `prefers-reduced-motion: reduce`.
- **One at a time.** `play` without `next` replaces what is playing and whatever is queued. With `next` it starts when the current one ends (at once if nothing plays); only one can wait.
- **Never waited for.** Returns at once; runs on `requestAnimationFrame`, drawing at most 30 times a second. Ends after `pick.ms`, or as soon as its box leaves the page or the tab is hidden.
- **The canvas:** one `canvas.fx`, appended to `box`, `aria-hidden`, `position:absolute; left:0; bottom:0; pointer-events:none; image-rendering:pixelated`. `width = ceil(box.clientWidth / 3)`, `height = ceil(box.clientHeight / 3)`, CSS size three times that. `box.style.isolation = 'isolate'` so `z-index:-1` means behind the creatures and in front of the painted background.
- **In front, then behind.** `z-index: 2` for the first `(pick.travel || 0) + (pick.front ?? 200)` ms, then `-1`, so faces are clear. `pick.behind`: `-1` from the first frame. An effect that would hide a whole creature (smoke, a column of light) gets `behind` or a short `front`.
- **Where.** Drawn pixels measured from the canvas's top left. For an element, use its `canvas` child if it has one: `x` = its middle; feet = its bottom minus 1; chest = feet minus 22; middle = feet minus 24. `on: 'source'` means the source's feet. `dir` = 1 if the target is right of the source (or there is no source), else -1. The origin is that point with `x + (pick.dx || 0) * dir`; `flip: dir < 0`.
- **Options:** `{ ...pick.opts, x, y, flip }`; each name in `pick.colour` gets `TYPES[type || pick.type]`; `pick.lift` adds `height: 22`.
- **Time:** the effect is first run to `pick.from` seconds in steps of 1/60 or less, then follows the clock at `pick.rate || 1`. Call the effect's `stop()` 200 ms before the end so it fades. `travel`: over that many ms move the origin from the source's chest to the target's (change `x` and `y` on the instance's `options`).
- Composite with `composite(frame, image.data, null)`: transparent where nothing is drawn.

## night.js
**`App.sheets.night`**, args `{ before: { day, points, tokens, land, owned } }`, `wide: false`, `fixed`. Reads `state.report`. Title "Night 3" with the moon icon. In this order:
1. **What happened to you**, only fights where `from === 'me'` or land of mine was walked into (`walk` with the key in `before.land`): one panel each, element `data-key="fight:<land key>"`, both creatures from `r.cast` (never look the creature up, it may be gone), "Vesper's Kraken took Lowtown and kept Hart" in `.bad` or
   "Hart held Lowtown against Vesper's Kraken" in `.good` or "Your wall at Lowtown fell. Hart is still there.", the rounds as small icon pairs, then `why.decided`. For the defender `why.instead` is no use, leave it out. Nothing happened: "Nobody touched your land."
2. **Points**: four rows sorted by points, flag, name, "+7", total, and a bar scaled to the best total. Mine highlighted. Changes in place are said ("You move up to 2nd").
3. **For you**: Tokens gained, listings sold, "Hart is ready again" for creatures awake now that weren't, new visitors on or next to my land ("A wild Kraken is at The Gate").
4. **Elsewhere**, inside a closed `<details>`: the other `text` lines.
Foot: gold `next`: "Start day 4", or "See how it ended" when `state.over` → `App.swap('ending')`; otherwise `App.close()`.

**`App.sheets.ending`**, `fixed`. "You win the season" or "Vesper wins the season"; `UI.view` of the winner's best place with their highest legend creature; four final rows as above; a small line chart drawn on a canvas from `state.history` (four colours plus the flag at the end of each line, 7 nights, pixel steps); "Your season": captured, stolen from
you, hunted, fights won of all, favourite move from `tally`; your best creature as a `UI.tile`. Foot: gold `again` "New season" → `App.leave()`; steel `look` "Look at the map" → `App.stack = []; App.go('season')`.

**`App.tabs.season`**: the same four rows, land held, the chart, "Night 3 of 7", the last night's report again (button `report` when `App.ui.before` exists; set it in `night`), a short "How to score" box from RULES.md, and a stone button `leave` "Leave this season" that asks "Sure?" on the first press.

## start.js: `App.tabs.start`
A title screen. The world map picture (`WORLD_PNG`, first of four frames side by side, use it as a background cropped to the middle) behind "Turf War" in big pixel type. If `App.saved()`: gold `resume` "Carry on, day 3" (day = 1 + number of `endDay` in `log`). Then:
- "Pick your home": four `.choice` buttons `home:<region>` for the home regions, each with `UI.img('card-' + region)` cropped to its picture, the region's name and "Omen, Ophan, Filament, Talaria" (its four species). One is chosen at first.
- "Rivals": `level:easy` "First season" (march once a day, make more mistakes) and `level:full` "Full strength". Default easy until `App.played() > 0`.
- Rules in four short `.facts` lines: beat a guard and you keep the land and the guard; guards score every night, more at home; anything on guard can be taken, the Vault is safe; most points after seven nights wins.
- `begin` "Start" (gold, or steel if there is a saved season, with the note "Your saved season ends"). `App.ui` is reset by `begin`, so keep the picks in `App.ui.home` and `App.ui.level`.

## creatures.js
**`App.tabs.creatures`**: "Working" with "4 of 6", tiles for vault, guard and listed ones, key `creature:<id>` → `App.open('creature', { id })`, tired ones `grey`, ready ones first; then "On display", "0 of 3", with one line saying what display is for (safe, seen by everyone, can't work). Empty places are drawn as dashed outlines, 112 x 178.

**`App.sheets.creature`**, args `{ id, mode, price }`. Body: `UI.card(c)`, one line in its own voice (`UI.species(c).voice.idle`, or `voice.idle2` if mine), what it is doing, "Usually" + instinct. Then what can be done, only what applies:
| Key | When | Does |
|---|---|---|
| `to-guard` gold "Put on guard" / "Move" | mine, vault or guard, I have land | lists my land as `at:<key>` buttons with "At home, scores 3" or "Away, scores 1" and who guards it now → `App.swap('place', { key, pick: id })` |
| `recall` | mine, guard | back to the Vault |
| `tonic` "Wake it · 40" | mine, tired, vault or guard | disabled with "You need 20 more Tokens" |
| `show` / `unshow` | mine, vault or guard / display | disabled with the reason when three are shown or six are working |
| `sell` | mine, vault | price stepper: starts at `UI.price(c)`, `price:-10`, `price:10`, clamped 10 to 999; "You get 57 after the 5% fee"; how likely in words (up to its usual price: sells most nights; up to a quarter more: some nights; up to half more: rarely; above: nobody pays that); gold `list` |
| `unlist` | mine, listed | shows its price |
| `buy` gold "Buy · 60" | stock | disabled with "You need 20 more Tokens" or "You have no free place". After buying say it can march tomorrow |
A rival's or wild creature shows the card, where it is and its habit, and nothing to press.

## exchange.js
**`App.tabs.exchange`**: "For sale": four tiles in two columns (`div.cards.exchange-stock`), `stock:<id>`, state = "60 Tokens" and "Too dear" when I can't pay,
each drawn with `UI.tile(c, { ..., still: true })` → `App.open('creature', { id })`. "One leaves every night." "Your listings" if any. "Items": three rows `item:lure`, `item:tonic`, `item:wall` with icon, price and one line on what they do → `App.open('item', { name })`.
**`App.sheets.item`**, args `{ name }`: big icon, what it does, then "Use it where?" with one `use:<land key or creature id>` button per place the game would accept (own land with no visitor; own land never walled; own tired creatures in vault or guard). None: say so in a sentence. Not enough Tokens: buttons disabled and the
missing amount shown. After use: toast, close.

### The quiet screen (M5.1)
One quiet loop (the creature you opened, breathing) and one event (a coin when you pay). Nothing else moves. No pixelfx here.

**`UI.tile(c, { still })`** (kit.js): `still: true` draws the sprite with `alive` false. Other callers are unchanged.

**A creature for sale** (`App.sheets.creature` when `c.place === 'stock' && c.owner === null`, and after it is bought in that same window):
- `body` starts with `UI.card(c, zoom)`. `zoom` is 3 when `innerHeight >= 720`, 2.5 when `innerHeight >= 620`, otherwise 2, and never above 2.5 when
  `innerWidth < 360`. Pick it on the first draw and keep it in `args.zoom`, so the card doesn't jump after buying.
- `foot` holds, in this order: `p.creatures-purse` with the words "You have" and `UI.tok(tokens)`, then the `buy` button (same label, key, note and
  disabled rule as before). `buy` is no longer in `body`.
- Buying: on success set `args.bought = <price paid>`, no toast (the window shows the receipt), `App.render()`. The window stays open and `body` shows the normal actions for my
  own creature. `foot` is then only `p.creatures-purse`: "Paid 60. You have" and `UI.tok(tokens)`.
- The first draw after buying, and only that one, gives the purse the class `exchange-paid`. Keep "already shown" in `args`.
- Every other creature window is unchanged and has no `foot`.

**Using an item** (`App.sheets.item`): on success set `App.ui.paid = true` before `App.close()`. In `app.js`, `header()` wraps `UI.tok(me.tokens, 20)` in
`span.purse`, adds `exchange-paid` when `App.ui.paid`, and sets `App.ui.paid = false` as it reads it.

**The coin** (`exchange.css`): under `.exchange-paid`, the coin icon (first child of `.tok`) drops in from 18 px above in stepped frames over about
450 ms and the number flashes once. No movement under `body.still` or `prefers-reduced-motion: reduce`. CSS only.

**Layout**
- `.exchange-stock` holds two cards to a row on a phone, with a lone last card centred, and one row on a screen 600 px or wider.
- The item window's last line is not clipped (today `.scroll>:last-child` pulls it 8 px under the frame).
- The creature window's last line is not clipped either, with or without a `foot`.
