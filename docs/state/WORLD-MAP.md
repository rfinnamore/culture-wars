# The world map

_Drawn 2026-12-24, waiting for Ryan's verdict. Play with it: `prototypes/world/index.html`. Ryan asked for a custom map that fits the phone, with 24 territories in 6 or 7 regions, "interesting and complex", in "nice pixel graphics
(late 90s style)". The layout, names, art and landmark effects are mine._

![The map](../../prototypes/world/map.png)

Data: `prototypes/world/layout.json`. How the files fit together: [BRIEF.md](../../prototypes/world/BRIEF.md). Build commands: [OPERATIONS.md](OPERATIONS.md).

## Seven regions, 24 territories
| Region | Home ground for | Territories |
|---|---|---|
| **Neon Grid** | Omen, Ophan, Filament, Talaria | Signal Hill, Arclight, Switchyard, Lowtown |
| **Geothermal** | Seraph, Fafnir, Kraken, Ananta | Kilnmouth, Ashfall, Blackvent, Ember Coast |
| **Canopy** | Lerna, Hart, Mandrake, Gaja | Rootway, Greywater, Thornmere, High Bough |
| **Solar Dunes** | Sphinx, Ammit, Sirocco, Ares | Saltgate, Long Noon, Sunfall, Dry Court |
| **The Shallows** | Neon Grid and Canopy | Tidewall, Drowned Market, Lantern Reef |
| **The Glass Fields** | Geothermal and Solar Dunes | Mirrorpan, Shatterline, Quiet Furnace |
| **The Hollow** | everyone | The Gate, The Well |

Four habitats stay, so no new species are needed. The three mixed regions are where two kinds of creature both score, so people meet there.

## What makes it interesting
- **The Hollow is the crossroads.** Mountains (the cream lines) split west from east. The only ways across are the Hollow or a ferry.
- **Three ferries**, north, middle and south, link far coasts. You can sail from a harbour you hold. Draw each as two matching harbours, not a line across the land.
- **Dead ends and doorways.** Arclight, Thornmere and Sunfall have two ways in and are easy to hold. Lantern Reef, Quiet Furnace and Saltgate have five.
- **One landmark per region**, each with a single effect. Start with two, and add the rest only if the map feels flat:

| Landmark | Whoever holds it |
|---|---|
| Signal Hill | sees one hidden move of any guard, once a night |
| Kilnmouth | pays half for walls |
| Greywater | rests tired creatures a day faster |
| Long Noon | its guard fights at full strength even when tired |
| Lantern Reef | can sail to any harbour, not just the one opposite |
| Quiet Furnace | buys one item a night at half price |
| The Gate | the rarest wild creatures turn up here |

## Checked
All four home regions are equally central (about 3.3 steps from everywhere else, 2 from the Hollow), every territory has 2 to 5 ways in, losing one never cuts the world in two,
markers are at least 60 px apart on a phone, and no name repeats a Founder's. **Not checked:** whether it plays well.

## The look
Think of role-playing and strategy games from 1995 to 1999: a hand-tiled world seen from slightly above. Original art only; borrow the feel, never anyone's tiles.
- **Native 216 × 320 pixels, portrait**, about 1.5× on phones (324 × 480) and 2× or 3× where there is room, always a whole number of device pixels. The whole world shows at once: no panning, no zooming.
  The first draft was 160 × 236 at 2×; the drawings filled their territories and left no room for land, names or banners. This is the same size on screen on a finer grid.
- **One palette** of 50 colours, with a four-step ramp per region. Dithered shading, crisp coastlines, no gradients or blur.
- **Every territory has its own landmark drawing**, about 28 × 28, recognisable without its label.
- **Small loops:** four-frame water, smoke at Blackvent, flickering signs in Neon Grid, drifting cloud shadows. All stop with reduced motion.
- **Ownership is a banner and a coloured border** with a dark line inside it, so it shows on any land. Each owner has an emblem as well as a colour. Never repaint the land, or the art disappears as the map fills up.
- Names use the game's pixel font over the canvas, not drawn into it. Colour is never the only signal.
- **Tapping a territory opens a painted scene** of that place with its guard and any wild creature. Four region backdrops exist in the app; the Shallows, the Glass Fields and
  the Hollow need new ones.

## Done when
- At 375 × 667 the whole map shows under the header and above the tabs without scrolling, and at 320 px wide nothing goes sideways.
- Every territory can be tapped, reached by keyboard, and read from a plain list.
- Someone who has never seen it can point to the seven regions.
- Ryan likes how it looks. Show him the map alone before building screens around it.
