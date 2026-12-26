# The wizard's home

**Question:** with a home of your own, does a player know what they want to do tomorrow, and why?
**From:** Ryan's sketch, 2026-12-26: a main view with tower, Apothecary, lake, forest and farm, and close-ups of the farm, lab and forest. "give each some unique function". His cap: about 25 creatures.
**Core verb:** decide who works, who rests and who fights today.
**Throwaway:** the page, yes. The rules (`rules.craft` in `../turf/engine.js`), the art and the brain (`../turf/craft-bot.js`) are meant to be reused.

| Place | Its one job | Rule |
|---|---|---|
| Lab (in the tower) | brew and discover | three known recipes; the rest is found by mixing two or three materials. One creature a day helps and signs what is made |
| Apothecary | trade | buy from rivals, sell your own goods, buy creatures |
| Farm | steady work | 2 of the creature's own material, even when it is tired |
| Forest | luck | 1 material of any kind; 35 in 100 a wild creature follows home. Only if awake |
| Lake | rest | two tired creatures a day are ready again tomorrow |
| Boat | the war | the turf war's map |

Farm and forest share one trip a day for each guard that has stood a night, and at least one. The places' jobs are my design; the sketch only names them.

**The way in (Ryan, 2026-12-26: "package the whole thing from login to ENGAGING tutorial to game now like a real new player will be onboarded"):** front door, name and robe, companion, lesson, first season.
- `title.py` paints the title screen and the logo (Pirata One, SIL Open Font License, then coloured by hand); `title.js` adds what moves and the five wizards. A free robe is a shadow with eyes. Ryan on the first version: "name looks bad make that screen look cooler".
- **Shared world:** `people.js` (homes, companions, robes), `world.js` (the list, the clock, your own moves on the way), `rules.world` in the engine. Tests: `test_world.mjs` (copies agree under shuffled moves), `phones.mjs` (real pages, real SQL). Runbook: OPERATIONS.md.
- In a shared world nothing but words may depend on who is looking. Anything random on a player's move uses that player's own dice; anything the clock does needs dice of its own too, or a copy picked up later rolls differently.
- `door.js`: five profiles instead of a sign-in, one robe each, kept on one device (`App.use(slot)`). No passwords. Real Discord sign-in belongs to the server version.
- **When a window can't save** (a preview inside another app, a private window), everything is held in memory until it closes. Before 2026-12-26 that sent Ryan back to the front door after picking a companion; `walk.cjs ... nosave` plays that case.
- `lesson.js`: a practice game on the real rules, led by the companion. Six chapters: a fight, land and a guard, work and the night, potions, selling, ready. About 44 taps. It can be skipped or replayed at any time, carries on after a reload at the same chapter, and gives nothing. The first fight can't be lost; the second can, and starts again.
- The companion is one of the six creatures everybody starts with, so it is no advantage.
- `rules.calm`: in a first season nobody moves before the player has. Before, a rival could take a guard before the first tap.

**Files:** `isle.py` paints home, `scenes.py` the places, `tower.js` and `tower.css` are the screens, `walk.cjs` plays it in a real browser, `build.mjs` packs `index.html` with the turf war's screens, `test_tower.mjs` presses every button. `/turf/` isn't affected: the shared screens only change when `MODE` is set.
**Four sides here,** as in the turf war prototype. The balance numbers in `docs/state/BIG-PICTURE.md` are for six unless they say four.

**Keep if:** after three days Ryan can say what he is building towards and which place he goes to first.
**Rework if:** the daily round feels like chores, or a place is never visited. Watch the lake.
**Result:** waiting for Ryan.
