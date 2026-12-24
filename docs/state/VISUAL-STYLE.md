# Visual style: locked

_Ryan, 2026-12-24: "its time to lock in the visual style, so far its fantastic, so the next step is polish". pixelfx is to be "heavily used throughout the entire game including the UI", under one rule: **"beautiful but not busy"**._

**Locked** means new screens follow this page. Changing it needs Ryan. Reference: https://rfinnamore.github.io/culture-wars/turf/

![Left: stock fog over the map hides the names. Middle: one spark in our colours. Right: four effects at once bury the creatures.](../../prototypes/look/fx-calm-or-busy.png)

_A real test on our screens. **Middle is the target:** one effect, our colours, creatures clear. Left hides place names. Right is what we must never ship._

## The look
- **Late-90s pixel art.** Thick dark outlines (`#0d0a1a`), stone, sand, wood and glow. Favourites to measure against: Sunfall, Dry Court, Greywater.
- **50 colours**, in `INK` in [`prototypes/world/art.py`](../../prototypes/world/art.py). Nothing on screen uses a colour from outside it, except the text colours in `ui.css`.
- **Whole pixels.** Cards, windows and scenes at 3 screen pixels to one drawn, icons at 2, the header at 1.5. Phones under 360 px wide use 2.5 for cards. No blur, gradients, rounded corners or smooth scaling.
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

**Copy it in, don't install it.** Put `src/core` and only the effects we use in one vendor folder, with its `LICENSE` and `NOTICE.md` and the commit above. Its README allows this, it can't change under us, and it avoids a GitHub download in every build. Never copy `gallery/fonts`; that font isn't under the MIT licence.

**One door.** Screens call a small module of ours, such as `fx.play('hit.flame', element)`. Only that module knows pixelfx. It holds the colours, the volume, the one-at-a-time rule, reduced motion, and stopping when hidden or off screen.

### Measured (2026-12-24, on our server, not a phone)
| | |
|---|---|
| Size, compressed | core 12 KB; 30 effects plus core 79 KB. Load it after the screen is up |
| Speed, slow frames (95th percentile) | 125 effects under 1 ms, 97 at 1 to 3 ms, 22 over 3 ms. **A phone will be several times slower; test there before choosing** |
| Too heavy for us | `explosions/nuke` 19 ms, `explosions/big-explosion` 16 ms, `impacts/ground-slam` 13 ms |
| Fits inside a 132 x 84 fight scene | 80 of 244. Most are drawn for a bigger stage |
| Take our colours | 232 of 244. The 12 whole "moves" don't |
| **Draw their own grey man** | **73.** They need a body: most of `melee`, `status`, `holy`, all `moves`. Skip them, unless our creature can be passed in as `actor` (it accepts a mask and pixels; not tried) |
| See-through background | yes, `composite(frame, data, null)`. Glow looks right over dark, weaker over sand |

**Text inside effects:** some draw their own letters in their own font. Don't use `ui/quest-complete`, `ui/achievement` or `ui/countdown`; their words can't be changed through an option. Ours are drawn in Jersey 10.

### First picks, to be tried and thrown out freely
Sizes are what is actually drawn, in drawn pixels. A creature is 48.

| Where | Effect | Volume | Note |
|---|---|---|---|
| Fight, a hit by type | war `impacts/hit-spark` 97x57, storm `lightning/zap-hit` 110x61, flame `fire/fireball` 101x32, deep `water/splash` 127x96, root `nature/spore-burst` 92x100 | speak | The effect teaches the type. Law, dream and hunger still need one that fits |
| Fight, a block that holds | `impacts/blunt-hit` 87x57 | speak | `impacts/parry` is nicer but 172 wide; crop or skip |
| Fight, a trick | `spawn/poof` 82x72 | speak | |
| Creature won | `pickups/collect-burst` 70x77, then the card | shout | |
| A Crown appears | `shadow/eclipse` 149x135 behind the card | shout | Matches the black sun on its crest |
| Rarity in the exchange | `pickups/loot-beam` 54x161 in the crest's colour | whisper | Only on the one you opened, never on all four |
| Tokens paid | `pickups/coin-spin` 28x30, one coin into the counter | speak | |
| Tonic, Lure | `pickups/potion` 16x58, `critters/wisp` 94x88 | speak | |
| Season won | `ui/confetti` 161x86 | shout | |
| Front door | `weather/fireflies` or `weather/shooting-stars` | whisper | About 4 to 5 ms a frame here. May need half the frame rate |
| Into a fight | `transitions/iris`, closing half only | speak | Stock is 2.2 s; ours must be under 350 ms |

- **The world map keeps its own painted movement.** Its drawings are 24 to 35 pixels wide and most effects are bigger than that.
- **Lists, tables and forms get nothing.** Exchange rows, the Vault grid, Settings and Admin stay still.
- **Gaja, Ananta, Seraph and Ophan** never get curses, skulls or mockery played on them. Same rule as no Glitch or Void.

## How a screen passes
1. Look at it still, at 375 px. It has to be good with every effect off.
2. Turn effects on. Name the one thing that speaks. If you can't, remove one.
3. A capture at the loudest moment: name, numbers and faces readable.
4. Reduced motion on: nothing moves and nothing is missing.
5. On a real phone: smooth while an effect plays, and still when the tab is hidden.
