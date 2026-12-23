"""Build index.html from template.html plus the sprites, and optional PNG sheets. Usage: python3 build.py [sheet_dir]"""
import json
import pathlib
import sys
from PIL import Image
from species import PALETTES, SPECIES

here = pathlib.Path(__file__).parent
omen = json.loads((here / 'omen.json').read_text())
data = []
for biome, key, make in SPECIES:
    name, pal = ('Oxidized Mint', omen['p']) if make is None else PALETTES[key]
    rows = omen['rows'] if make is None else make().rows()
    assert len(rows) == 48 and all(len(r) == 48 for r in rows), key
    used = set(''.join(rows)) - {'.'}
    assert used <= set(pal), (key, used - set(pal))
    data.append(dict(key=key, biome=biome, palette=name, colours={c: pal[c] for c in sorted(used)}, main=pal['a'], rows=rows))
(here / 'index.html').write_text((here / 'template.html').read_text().replace('/*ROSTER*/[]', json.dumps(data, separators=(',', ':'))))

if len(sys.argv) > 1:
    out = pathlib.Path(sys.argv[1])
    rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
    def sheet(z, solid, name, keys=None, cols=4):
        d = [x for x in data if not keys or x['key'] in keys]
        im = Image.new('RGB', (cols * 52, -(-len(d) // cols) * 52), '#11142e')
        for i, sp in enumerate(d):
            for y, r in enumerate(sp['rows']):
                for x, c in enumerate(r):
                    if c != '.':
                        im.putpixel((i % cols * 52 + 2 + x, i // cols * 52 + 2 + y), (235, 235, 240) if solid else rgb(sp['colours'][c]))
        im.resize((im.width * z, im.height * z), 0).save(out / name)
    sheet(6, False, 'all.png'); sheet(4, True, 'solid.png'); sheet(1, False, 'native.png')
    for b in dict.fromkeys(s[0] for s in SPECIES):
        sheet(10, False, b + '.png', [s[1] for s in SPECIES if s[0] == b], 2)
print(len(data), 'species built')
