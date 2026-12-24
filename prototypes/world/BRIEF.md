# World map proof

QUESTION:   Does this look like a place Ryan wants to fight over, and do the seven regions read without being explained?
CORE VERB:  Look, then tap a territory.
THROWAWAY:  the page, yes. The drawings, layout and names carry over if he likes them.
KEEP IF:    he likes how it looks, and someone new can point to the seven regions.
KILL IF:    it reads as clutter at phone size, or ownership hides the art.
RESULT:     waiting on Ryan. Provisional: built and checked by script and by eye at 320 to 1440 px wide, in headless Chromium only.

Owners are made up. There is no game behind it yet.

| File | Role |
|---|---|
| `layout.json` | Names, places, ways, walls, harbours, one line of copy each. The engine should read `ways` from here |
| `shape.py` | Turns the layout into a coastline: which territory owns each pixel |
| `check_layout.py` | Fairness and size checks. The drawn borders must match `ways` exactly |
| `art.py`, `ground.py`, `landmarks.py` | Palette and pixel kit; sea, terrain and mountains; the 24 drawings |
| `paint.py` | Writes `world.png` (four frames) and `map.png` (a still) |
| `pack.py` | Writes `world.json` for the page, including the made-up owners and their banners |
| `map.js`, `page.js`, `page.css`, `build.mjs` | The page. Built into `index.html` |
| `test_map.mjs` | Rules the page must follow |
