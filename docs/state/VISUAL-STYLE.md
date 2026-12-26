# Visual style: locked

_Ryan, 2026-12-24: "its time to lock in the visual style, so far its fantastic, so the next step is polish". pixelfx is to be "heavily used throughout the entire game including the UI", under one rule: **"beautiful but not busy"**._

**Locked** means new screens follow this page. Changing it needs Ryan. Reference: https://rfinnamore.github.io/culture-wars/turf/

![Left: stock fog over the map hides the names. Middle: one spark in our colours. Right: four effects at once bury the creatures.](../../prototypes/look/fx-calm-or-busy.png)

_A real test on our screens. **Middle is the target:** one effect, our colours, creatures clear. Left hides place names. Right is what we must never ship._

## The look
- **Late-90s pixel art.** Thick dark outlines (`#0d0a1a`), stone, sand, wood and glow. Favourites to measure against: Sunfall, Dry Court, Greywater.
- **50 colours**, in `INK` in [`prototypes/world/art.py`](../../prototypes/world/art.py). Nothing on screen uses a colour from outside it, except the text colours in `ui.css`.
- **Whole pixels.** Cards, windows and scenes at 3 screen pixels to one drawn, icons at 2, the header at 1.5. Phones under 360 px wide use 2.5 for cards. A window that must show a whole card with its button (a creature for sale, a capture) goes to 2.5 or 2 on a short screen (M5.1, approved 2026-12-24). No blur, gradients, rounded corners or smooth scaling.
- **Cards** are built from their region. Rarity is a crest with its own shape. Species name first, own name small.
- **Windows** are cut stone with gold corners over deep blue. **One gold button per screen**, the thing to do next.
- **Type:** Jersey 10 for names, numbers and buttons; the plain font for sentences, never under 13 px.
- **Colour never carries meaning alone.** There is always a shape or a word.

Working source: `prototypes/look/paint.py` (art), `prototypes/turf/ui/kit.js` and `ui.css` (cards, windows, buttons).

## Beautiful but not busy: ten rules
1. **One thing speaks at a time.** On any screen: at most one quiet loop, plus one event. A new event replaces the old one.
2. **Three volumes.** *Whisper:* loops, small, dim, at the edge. *Speak:* a hit, a purchase, a landing; under 700 ms. *Shout:* a capture, a Crown, a season won; at most 2 seconds, and you can tap through it.
3. **A shout has to be earned.** If it happens more than about three times a day, it is a "speak".
4. **Never cover a name, a price, a button or a creature's face** once the first 200 ms have passed.
5. **Always our colours.** Every effect gets a ramp made from the 50. Stock colours are never shipped.
6. **Same pixel size as what it touches.** No fractional scaling and no shrinking to fit; pick a smaller effect.
7. **Never wait for an effect.** Buttons work at once, and a new press cuts it short.
8. **Repeats get quieter.** The first coin sparkles. The tenth just counts up.
9. **Reduced motion means still.** No loops, one frame or nothing, and the same news in words.
10. **If you notice the effect before the creature, it is too much.** Look at it on a phone at arm's length, then remove one thing.

## pixelfx: what it is and how we use it
[patch-gg/pixelfx](https://github.com/patch-gg/pixelfx) 0.3.1, checked at commit `5294518ce7c72e48b6100a744596e0acf57f2826`. 244 effects, all code, MIT, no dependencies. Ryan approved it on 2026-12-24, which is the exception AGENTS.md asks for.

**Copy it in, don't install it.** `src/core` and only the effects we use are in [`web/src/fx/pixelfx`](../../web/src/fx/pixelfx/VERSION.md), with its `LICENSE` and `NOTICE.md` and the commit above. Its README allows this, it can't change under us, and it avoids a GitHub download in every build. Never copy `gallery/fonts`; that font isn't under the MIT licence.

**One door.** Screens call a small module of ours, such as `fx.play('hit.flame', element)`. Only that module knows pixelfx. It holds the colours, the volume, the one-at-a-time rule, reduced motion, and stopping when hidden or off screen.

### Measured (2026-12-24, on our server, not a phone)
| | |
|---|---|
| Size, compressed | core 12 KB; 30 effects plus core 79 KB. Load it after the screen is up |
| Speed, slow frames (95th percentile) | 125 effects under 1 ms, 97 at 1 to 3 ms, 22 over 3 ms. **A phone will be several times slower; test there before choosing** |
| Too heavy for us | `explosions/nuke` 19 ms, `explosions/big-explosion` 16 ms, `impacts/ground-slam` 13 ms |
| Fits inside a 132 x 84 fight scene | 80 of 244. Most are drawn for a bigger stage |
| Take our colours | 232 of 244. The 12 whole "moves" don't |
| **Draw their own grey man** | **73.** They need a body: most of `melee`, `status`, `holy`, all `moves`. Our creatures can be that body in most of them (see below) |
| See-through background | yes, `composite(frame, data, null)`. Glow looks right over dark, weaker over sand |

**Text inside effects:** some draw their own letters in their own font. Don't use `ui/quest-complete`, `ui/achievement` or `ui/countdown`; their words can't be changed through an option. Ours are drawn in Jersey 10.

### Picks in the fight (M5.1, approved and frozen 2026-12-24)
Timing, colours and placement live in [`web/src/fx/picks.js`](../../web/src/fx/picks.js). Change them there.

| Where | Effect | Volume | Note |
|---|---|---|---|
| War / Storm / Flame / Deep hit | `melee/double-slash`, `lightning/zap-hit`, `fire/fireball`, `water/splash` | speak | The effect teaches the type |
| Root / Law / Dream / Hunger hit | `nature/thorns`, `holy/smite`, `holy/feather-burst`, `melee/claw-swipe` | speak | Dream is violet feathers |
| A block that holds | `impacts/blunt-hit` | speak | At the point of contact |
| A trick | `spawn/poof` | speak | Behind the creature, in the trickster's colour |
| Creature won | `pickups/collect-burst`, then its card | shout | |
| A Crown won | `shadow/eclipse` behind it, then its card | shout | |

Tried and dropped: `impacts/hit-spark` (too faint), `arcane/star-fall` (lands on both fighters), `nature/spore-burst` (taller than the stage).

Still to try, outside the fight: Tonic and Lure `pickups/potion`, `critters/wisp` · season won `ui/confetti` · front door `weather/fireflies` (may need half the frame rate) · into a fight `transitions/iris`, closing half, under 350 ms.

### The exchange (M5.1)
- **One loop:** the creature you opened, breathing. Creatures on the market hold still.
- **One event:** a coin drops into your Tokens when you pay. It is our own icon moved by CSS: pixelfx's `coin-spin` is 28 x 30 drawn pixels, 84 on screen, far bigger than the counter.
- **No loot beam.** It is 54 pixels wide on a card of 112: behind the card it can't be seen, in front it covers the creature.

### How a hit is staged
1. The attacker pulls back, strikes, and both hold for a beat. The effect waits for the strike (`lead`).
2. The one hit flashes inside its outline and is knocked back. Never a flat white shape.
3. An effect is in front for the impact only, then goes behind. Anything that hides a whole creature (smoke, a column of light) goes behind almost at once.
4. Creatures cast a stepped contact shadow and breathe out of step.

### Our creatures as pixelfx's `actor`: yes
Tried 2026-12-24 at 48 px: freeze, burning, halo, divine shield, petrify, stun, root snare, disintegrate, warp-in and hit flash all wrap our silhouettes correctly. Pass `actor = { mask, pixels, x, y, w, h, k: 2, head, chest }` built from the sprite, with the feet at (0, 0), and honour the effect's `actorAlpha` (hide our own sprite when it is 0). The 12 `moves` and the posed part of `melee` still animate a skeleton we don't have: their slash or blow works without the body.

- **The world map keeps its own painted movement.** Its drawings are 24 to 35 pixels wide and most effects are bigger than that.
- **Lists, tables and forms get nothing.** Exchange rows, the Vault grid, Settings and Admin stay still.
- **Gaja, Ananta, Seraph and Ophan** never get curses, skulls or mockery played on them. Same rule as no Glitch or Void.

## How a screen passes
1. Look at it still, at 375 px. It has to be good with every effect off.
2. Turn effects on. Name the one thing that speaks. If you can't, remove one.
3. A capture at the loudest moment: name, numbers and faces readable.
4. Reduced motion on: nothing moves and nothing is missing.
5. On a real phone: smooth while an effect plays, and still when the tab is hidden.

## Proportions and words (Ryan, 2026-12-26)
His words: "The creatures are too small on the creature card and too big on the farm; on screens with the creature always be checking for good proportions so that happens less" and "games too wordy".
- **A portrait fills its frame.** On a card the creature is 64 card pixels in a window of about 82 x 75. In lists, fights and choices it takes at least half the height.
- **In a landscape a creature is about seven tenths of a wizard.** On the isle 16 and 23 drawn pixels, inside a place 24 and 35. It is redrawn at that size, never squeezed.
- **At most 45 words to read on one screen**, map names and printed cards left out. A number and an icon beat a sentence. The lesson explains; the question mark repeats it.
- **Check:** `node prototypes/tower/walk.cjs 390x844` plays from the front door to day two by touch and fails on proportions, words, cut text, dead ends and errors. Run it at 320x568, 390x844 and 1280x800 before showing any screen. Then look at the pictures.
- **Home is drawn by the map's own painter** (`prototypes/tower/isle.py` uses `prototypes/world/ground.py`), so the two can't drift apart.
