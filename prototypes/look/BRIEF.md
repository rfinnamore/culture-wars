# The look: cards and windows

Sample for Ryan before the screens are built. Open `index.html`; it works offline.

- **Cards** are built from their habitat: a sandstone temple, basalt with heat behind it, living trunks, a lit tower. The backdrop is a landmark from the world map.
- **Rarity** is a crest on top, and each one has its own shape: stone, gem, winged gem, black sun. The words are there too.
- **Legend** is the row of small black suns on the base. Filled ones are earned.
- **Coloured numbers** are stats raised by rarity or nature.
- **Small cards** are the same art at one third, for the Vault and the exchange. Tired creatures go grey.
- **Windows** are cut stone with gold corners. The scene on top is the territory you tapped.

Everything shown uses the real rules in `../turf/fight.js`, including the odds.

Build: `/opt/hermes/.venv/bin/python prototypes/look/paint.py`, then `node prototypes/look/build.mjs`. Pieces are drawn with the map's tools (`../world/art.py`) and its 50 colours, and shown at whole-number sizes
(2.5 on screens narrower than 360 px).
