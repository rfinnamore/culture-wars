"""The wizard's isle: home, drawn by the world map's own painter so the two screens are one world. One isle for each home region, four frames each.

Usage: /opt/hermes/.venv/bin/python prototypes/tower/isle.py     Writes art/isle-<region>.png (four frames side by side) and isle.json (where things stand).
The layout is Ryan's sketch: lake top left, tower with the Apothecary leaning on it, forest top right, farm bottom right, the way out along the bottom.
"""
import json
import math
import random
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / 'world'))
sys.path.insert(0, str(HERE.parent / 'look'))  # first, because world/ has a paint.py too
sys.path.insert(0, str(HERE))
import ground  # noqa: E402
import paint  # noqa: E402,F401  (sets the canvas size)
from art import RGB, Art, Size, box, ell, line, poly, tube, wave  # noqa: E402
from landmarks import smoke  # noqa: E402
from scenes import LEAF, STONE, WOOD, apothecary, barn, pine, spire, tower, tree  # noqa: E402
from shape import noise  # noqa: E402

W, H, BLEED = 188, 236, 60
REGIONS = ('neon-grid', 'geothermal', 'canopy', 'solar-dunes')
LAKE = [(46, 47, 27, 15), (62, 54, 17, 10)]
# Tree colours: the same shapes in each region's own light.
WOODS = {'canopy': ('xvut', 'vuts'), 'geothermal': ('rqpo', 'qpon'), 'solar-dunes': ('xvut', 'CBAN'), 'neon-grid': ('8765', 'hgfe')}
FIELD = {'canopy': 'NAO', 'geothermal': 'mno', 'solar-dunes': 'NAO', 'neon-grid': 'eIa'}
WATER = {'geothermal': 'nopqr', 'canopy': '12347', 'solar-dunes': '12347', 'neon-grid': '12347'}


def coast(seed):
    """A rounded isle with bays. Everything within 1 of the middle, in squashed distance, bent by noise."""
    out = set()
    for y in range(H):
        for x in range(W):
            d = math.hypot((x - 94) / 90, (y - 116) / 113) ** 2.6
            if d + noise(x, y, seed, 34) * .17 + noise(x, y, seed + 9, 13) * .06 < .93 and 2 < x < W - 3 and 2 < y < H - 6:
                out.add((x, y))
    return out


class Isle(ground.Ground):
    """The map's ground with one land on it and none of the map's territories."""

    def __init__(self, region):
        self.b, self.w, self.h = BLEED, W + 2 * BLEED, H + 2 * BLEED
        ground.W, ground.H, ground.ISLETS = W, H, []
        self.name = region
        self.lake = {(x, y) for cx, cy, rx, ry in LAKE for x in range(W) for y in range(H) if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + noise(x, y, 5, 11) * .16 < 1}
        self.owner = {p: region for p in coast(6100)}
        self.region = dict(self.owner)
        self.rocks, self.peaks, self.pieces, self.edge = set(), [], [], set()
        self.far = self._distance()
        self.cliff = self._cliffs()
        self.lip = set()
        self.trails = {}
        self.taken = set()
        self.bits = []
        self.life = []  # the open sea is mostly off screen here, and an empty one keeps the eye on the isle

    def ways(self, paths):
        for pts in paths:
            for i, p in enumerate(sorted(tube(pts, .6), key=lambda q: (q[1], q[0]))):
                if p in self.owner and p not in self.lake:
                    self.trails.setdefault(p, i)

    def scatter(self, keep_off):
        """Clumps of the region's own small scenery, and bare ground between them."""
        rng, out, placed = random.Random(self.name), [], []
        bits = [b for b in ground.BITS[self.name] if len(b[0]) * len(b) <= (110 if self.name != 'neon-grid' else 60)]
        spots = sorted(self.owner, key=lambda p: wave(*p, 77))
        for x, y in spots:
            if noise(x, y, 31, 20) < .02 or len(out) > 46:
                continue
            bit = rng.choice(bits)
            w, h = len(bit[0]), len(bit)
            if any((x + i, y + j) not in self.owner or (x + i, y + j) in keep_off or (x + i, y + j) in self.lake for i in range(-1, w + 1) for j in range(-1, h + 1)):
                continue
            if any(abs(x + w / 2 - a) < (w + c) * .46 and abs(y + h / 2 - b) < (h + d) * .46 for a, b, c, d in placed):
                continue
            placed.append((x + w / 2, y + h / 2, w, h))
            out.append((y + h, x, y, bit))
        self.bits = sorted(out, key=lambda b: b[0])


def put(g, a, dx, dy, land=None):
    """With land: a shadow falls down and to the right first, in the land's own dark, as on the map."""
    px = a.pixels()
    if land:
        deep = ground.RAMP[land.name][0]
        low = max(y for _, y in a.solid) * .45
        for x, y in a.solid:
            for d in (2, 3, 4, 5):
                p = (x + dx + d, y + dy + 1)
                if y > low and p in land.owner and p not in land.lake and (d < 4 or sum(p) % 2):
                    g[p] = deep
    for (x, y), c in px.items():
        if (x + dx, y + dy) in g:
            g[x + dx, y + dy] = c


def drawn(fn, k, *args):
    a = Art()
    Size.k = k
    fn(a, *args)
    Size.k = 1.0
    return a


def lake(g, isle, f):
    deep, dark, main, light, shine = WATER[isle.name]
    rim = {p for p in isle.lake if any((p[0] + dx, p[1] + dy) not in isle.lake for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))}
    for x, y in isle.lake:
        if (x, y - 1) not in isle.lake:
            c = 'k'
        elif (x, y - 2) not in isle.lake:
            c = deep
        elif (x, y) in rim:
            c = light
        else:
            v = math.sin(x / 3.4 + math.sin(y / 3) * 1.6 + f * math.pi / 2) + math.sin(y / 1.6 + x / 11)
            c = shine if v > 1.8 else light if v > 1.55 else main if v > -.2 else dark
        g[x, y] = c
    shore = ground.RAMP[isle.name][4]
    for x, y in rim:
        for q in ((x, y + 1), (x + 1, y), (x - 1, y)):
            if q in isle.owner and q not in isle.lake:
                g[q] = shore


def field(g, isle):
    """Tilled rows beside the barn, with four short lines of crops."""
    a, b, c = FIELD[isle.name]
    for y in range(172, 199):
        for x in range(98 + (y - 172) // 5, 141 + (y - 172) // 6):
            if (x, y) in isle.owner:
                g[x, y] = a if (y - 172) % 7 in (0, 1) else b if wave(x, y, 4) > .3 else c
    art = Art()
    for j, y in enumerate((176, 183, 190, 197)):
        for i, x in enumerate(range(102 + j, 140 + j, 6)):
            if j == 0:
                art.dots('v', (x, y), (x - 1, y - 1), (x + 1, y - 1)).dots('q', (x, y - 2))
            elif j == 1:
                art.dots('H', (x, y - 2), (x, y - 1), (x + 1, y - 1)).dots('G', (x, y), (x + 1, y))
            elif j == 2:
                art.dots('u', (x, y), (x, y - 1)).dots('r', (x, y - 3), (x - 1, y - 2), (x + 1, y - 2)).dots('q', (x, y - 2))
            else:
                art.dots('u', (x, y)).dots('d', (x, y - 2), (x - 1, y - 1), (x, y - 1), (x + 1, y - 1)).dots('W', (x - 1, y - 2))
    put(g, art, 0, 0)


def fence(a):
    for x0, y0, x1, y1 in ((95, 171, 141, 171), (149, 200, 104, 200)):
        a.flat(line((x0, y0 - 3), (x1, y1 - 3)), 'O').flat(line((x0, y0 - 2), (x1, y1 - 2)), 'N')
        for x in range(min(x0, x1), max(x0, x1) + 1, 9):
            a.shade(box(x, y0 - 6, x + 1, y0), WOOD)


def jetty(a, f):
    """The way out: a jetty and a boat with the player's own sail."""
    a.shade(box(57, 211, 67, 237), WOOD)
    for y in range(213, 237, 3):
        a.flat(box(58, y, 66, y), 'N')
    for x, y in ((56, 226), (67, 226), (56, 237), (67, 237)):
        a.shade(box(x, y - 4, x + 1, y + 2), 'ONNN')
    bob = (0, 0, 1, 1)[f]
    a.shade(poly((72, 232 + bob), (99, 232 + bob), (95, 240 + bob), (76, 240 + bob)), 'BOON').flat(box(76, 234 + bob, 95, 234 + bob), 'N')
    a.shade(box(85, 207 + bob, 86, 232 + bob), 'ONNN')
    a.shade(poly((88, 209 + bob), (99, 225 + bob), (88, 228 + bob)), '8765').shade(poly((83, 211 + bob), (83, 228 + bob), (75, 226 + bob)), 'WWdc')
    a.dots('i', (86, 205 + bob), (87, 205 + bob), (88, 206 + bob), (87, 206 + bob), (86, 206 + bob))


def paint_isle(region):
    isle = Isle(region)
    isle.ways([
        [(58, 143), (62, 160), (64, 180), (62, 200), (63, 218)], [(64, 172), (78, 166), (92, 164), (108, 163)], [(92, 140), (102, 122), (116, 108), (128, 96)],
        [(46, 66), (36, 84), (36, 118), (44, 140), (58, 150)], [(84, 143), (80, 158), (66, 170)],
    ])
    keep = {(x, y) for x0, y0, x1, y1 in ((14, 26, 84, 74), (30, 60, 102, 152), (96, 18, 176, 100), (88, 122, 164, 206), (50, 205, 106, 236), (18, 150, 86, 206)) for x in range(x0, x1) for y in range(y0, y1)}
    keep |= {(x + i, y + j) for x, y in isle.trails for i in range(-3, 4) for j in range(-3, 4)}
    isle.scatter(keep)
    light, dark = WOODS[region]
    frames = []
    for f in range(4):
        g = isle.paint(f)
        lake(g, isle, f)
        a = Art()
        a.shade(poly((22, 60), (37, 60), (38, 63), (22, 63)), WOOD).shade(box(24, 64, 25, 67), 'ONNN').shade(box(35, 64, 36, 67), 'ONNN')
        for x, y in ((66, 60), (73, 55), (29, 38)):
            for i in range(3):
                a.flat(box(x + i * 2, y - 4 - (i * 5) % 3, x + i * 2, y), 'u' if region != 'geothermal' else 'o').dots('O', (x + i * 2, y - 5 - (i * 5) % 3))
        for x, y in ((44, 44), (55, 51)):
            a.shade(ell(x - 3, y, x + 3, y + 2), 'vuut').dots('j', (x, y - 1), (x + 1, y - 1)).dots('W', (x, y - 2))
        put(g, a, 0, 0)
        # the forest: back row dark, front row light, and a gap where the path goes in
        for x, y, r, kind in ((108, 48, 8, 'p'), (122, 41, 9, 'p'), (138, 40, 9, 'p'), (153, 46, 8, 'p'), (164, 58, 7, 'p'), (114, 65, 9, 'd'), (131, 60, 10, 'd'), (149, 64, 10, 'd'), (163, 78, 8, 'd'), (105, 82, 8, 'l'), (143, 82, 9, 'l'), (156, 95, 9, 'l'), (114, 92, 6, 'l')):
            a = Art()
            pine(a, x, y, r, dark) if kind == 'p' else tree(a, x, y, r, light if kind == 'l' else dark)
            put(g, a, 0, 0, isle)
        field(g, isle)
        a = Art()
        fence(a)
        put(g, a, 0, 0, isle)
        put(g, drawn(barn, .92, False), 28, 26, isle)
        put(g, drawn(spire, .9), 26, 40, isle)
        a = Art()
        Size.k = .9
        tower(a)
        apothecary(a)
        a.shade(box(58, 68, 63, 80), STONE).flat(box(57, 67, 64, 68), 'a')
        smoke(a, 60, 63, f, 'dcb', 1, 2.4)
        Size.k = 1.0
        put(g, a, 26, 40, isle)
        a = Art()
        jetty(a, f)
        put(g, a, 0, 0)
        im = Image.new('RGB', (W + 2 * BLEED, H + 2 * BLEED))
        im.putdata([RGB[g[x, y]] for y in range(-BLEED, H + BLEED) for x in range(-BLEED, W + BLEED)])
        frames.append(im)
    sheet = Image.new('RGB', (frames[0].width * 4, frames[0].height))
    for i, im in enumerate(frames):
        sheet.paste(im, (i * im.width, 0))
    sheet.quantize(64, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(HERE / 'art' / f'isle-{region}.png', optimize=True)
    return isle


if __name__ == '__main__':
    for r in sys.argv[1:] or REGIONS:
        paint_isle(r)
        print(r, (HERE / 'art' / f'isle-{r}.png').stat().st_size // 1024, 'KB')
