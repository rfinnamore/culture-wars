"""Paints the title screen: the logo and the night behind it. The page adds what moves (stars, clouds, lights) and the five wizards.

Usage: /opt/hermes/.venv/bin/python prototypes/tower/title.py     Writes art/title-night.png (900 x 470) and art/title-logo.png.
The wizards' feet stand on row FEET. The logo is lettered with Pirata One (SIL Open Font License, fonts/pirata-one.ttf), then coloured by hand here.
"""
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / 'world'))
sys.path.insert(0, str(HERE.parent / 'look'))  # first, because world/ has a paint.py too
sys.path.insert(0, str(HERE))
import paint  # noqa: E402
from art import Art, Size, wave  # noqa: E402
from scenes import pine, spire, tower  # noqa: E402
from shape import noise  # noqa: E402

W, H, MID, FEET = 900, 470, 450, 400
OX = MID - 260  # everything below is planned on the middle 520 and moved over; the wings are only for wide screens
MOON = (MID, 288, 50)
BAYER = ((0, 8, 2, 10), (12, 4, 14, 6), (3, 11, 1, 9), (15, 7, 13, 5))
# Daylight colours as they look by moonlight. Lit windows keep theirs.
NIGHT = dict(zip('WdcbahgfeDCBAONmxvutsPpon', 'dcbaIgfeIOONmmmIutsssnnmm'))


def dither(x, y, v, tones):
    v = max(0, min(len(tones) - 1.001, v))
    return tones[int(v) + ((v % 1) * 16 > BAYER[y % 4][x % 4] + .5)]


def mask(draw, w=W, h=H):
    im = Image.new('1', (w, h))
    draw(ImageDraw.Draw(im))
    px = im.load()
    return {(x, y) for y in range(h) for x in range(w) if px[x, y]}


def put(g, a, dx, dy, night=True):
    for (x, y), c in a.pixels().items():
        if (x + dx, y + dy) in g:
            g[x + dx, y + dy] = NIGHT.get(c, c) if night else c


def ridge(g, top, tones, rim, seed, rough=3.0):
    """A line of hills: top(x) is its height, the lit edge is rim, and it darkens downwards."""
    for x in range(W):
        y0 = round(top(x) - rough * noise(x, 0, seed, 9) - rough * .5 * noise(x, 0, seed + 1, 4))
        for y in range(max(0, y0), H):
            g[x, y] = rim if y == y0 else dither(x, y, (y - y0) / 16 + noise(x, y, seed + 2, 12) * .5, tones)


def stag():
    """Head up, looking left. Eighty pixels tall with its antlers."""
    def draw(d):
        for pts in (((28, 44), (34, 40), (52, 41), (64, 43), (67, 48), (66, 56), (60, 58), (46, 59), (34, 58), (28, 54)), ((28, 55), (23, 45), (19, 31), (25, 26), (30, 30), (37, 41)), ((26, 26), (20, 24), (10, 30), (9, 33), (13, 35), (21, 34), (27, 33)),
                    ((26, 28), (34, 24), (30, 30)), ((65, 44), (70, 49), (67, 53)), ((30, 56), (36, 57), (34, 68), (35, 80), (32, 80), (31, 68)), ((38, 57), (42, 57), (40, 68), (42, 80), (39, 80), (38, 68)),
                    ((58, 55), (66, 53), (65, 62), (61, 69), (63, 80), (60, 80), (58, 69), (60, 63)), ((52, 57), (57, 57), (55, 68), (54, 80), (51, 80), (52, 68))):
            d.polygon(pts, fill=1, outline=1)
        for pts, w in ((((25, 26), (20, 17), (12, 9), (9, 0)), 2), (((20, 17), (10, 17), (6, 11)), 2), (((15, 12), (18, 2)), 2), (((27, 26), (32, 16), (41, 9), (44, 0)), 2), (((32, 16), (42, 17), (47, 11)), 2), (((37, 12), (34, 2)), 2)):
            d.line(pts, fill=1, width=w)
    return mask(draw, 80, 84)


def night():
    g = {}
    mx, my, mr = MOON
    for y in range(H):
        for x in range(W):
            d = math.hypot(x - mx, y - my)
            v = (y / 330) ** 1.7 * 3.7 + noise(x, y * 2.4, 41, 46) * .38 + max(0, 1 - (d - mr) / 58) * 1.15
            g[x, y] = dither(x, y, v, 'IefEF')
    for i in range(360):  # stars: many faint, a few bright, none on the moon
        x, y = int(wave(i, 1, 51) * W), int(wave(i, 2, 52) ** 1.3 * 280)
        if math.hypot(x - mx, y - my) > mr + 12:
            g[x, y] = 'W' if i % 9 == 0 else 'h' if i % 3 == 0 else 'E'
            if i % 31 == 0:
                for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if q in g:
                        g[q] = 'h'
    for y in range(my - mr, my + mr + 1):  # the moon: ivory, with seas, and shaded on the lower right
        for x in range(mx - mr, mx + mr + 1):
            d = math.hypot(x - mx, y - my)
            if d > mr + .3:
                continue
            sea = noise(x, y, 61, 25) + noise(x, y, 62, 11) * .45
            light = .2 + max(0, ((x - mx) + (y - my)) / mr) * .8 + (1.05 if sea > .3 else 0) + (.5 if d > mr - 2 and x + y > mx + my else 0)
            g[x, y] = dither(x, y, light, 'WWHGF')
    for cx, cy, r in ((238 + OX, 262, 5), (281 + OX, 270, 4), (252 + OX, 306, 3), (290 + OX, 296, 6)):
        for x in range(cx - r, cx + r + 1):
            for y in range(cy - r, cy + r + 1):
                d = math.hypot(x - cx, y - cy)
                if d <= r and math.hypot(x - mx, y - my) < mr - 1:
                    g[x, y] = 'W' if d > r - 1.2 and x + y > cx + cy else 'G' if d > r - 1.2 else 'H'
    # far away: hills, with other wizards' windows lit
    ridge(g, lambda x: 330 - 9 * math.sin(x / 41 + 1) - 6 * math.sin(x / 17), 'Eff', 'F', 71)
    for x, y, h in ((172, 329, 12), (349, 326, 15), (66, 330, 18), (452, 322, 14), (408, 333, 9), (-70, 327, 13), (-150, 331, 10), (560, 326, 12), (650, 332, 16)):
        x += OX
        for i in range(-2, 3):
            for j in range(h):
                g[x + i, y - j] = 'f'
        for i in range(-3, 4):
            g[x + i, y - h] = 'f'
        for k in range(4):
            for i in range(-3 + k, 4 - k):
                g[x + i, y - h - 1 - k] = 'f'
        g[x, y - h + 4] = g[x, y - h + 5] = 'r'
    # the ridge the stag stands on
    def crag(x):
        d = abs(x - MID + 2)
        return 346 + (0 if d < 27 else (d - 27) * .62 if d < 70 else 27 + (d - 70) * .05)
    ridge(g, crag, 'eeI', 'g', 81, 1.6)
    s = stag()
    for x, y in s:
        lit = (x, y - 1) not in s and y > 24
        g[x + 221 + OX, y + 266] = 'f' if lit else 'I'
    g[221 + OX + 19, 266 + 29] = 'i'
    # your tower on the left, pines on the right, both cut off by a narrow screen on purpose
    for x, y, z in ((330, 380, 13), (346, 384, 17), (363, 380, 13), (384, 386, 18), (404, 383, 14), (430, 387, 19), (455, 384, 15), (480, 388, 20), (508, 386, 17), *((530 + i * 25, 384 + (i * 7) % 5, 14 + (i * 5) % 7) for i in range(8)), *((-10 - i * 25, 384 + (i * 3) % 5, 13 + (i * 4) % 7) for i in range(8)), (214, 379, 7), (138, 384, 15), (118, 381, 12), (96, 386, 18), (70, 383, 14), (44, 387, 19), (16, 385, 16)):
        a = Art()
        pine(a, 40, 70, z, 'vuts')
        put(g, a, x - 40 + OX, y - 70)
    for fn, dx in ((spire, 158 + OX), (tower, 158 + OX)):
        a = Art()
        Size.k = .86
        fn(a)
        Size.k = 1.0
        put(g, a, dx, 286)
    for x in (175 + OX, 183 + OX, 191 + OX):  # its windows
        for y in range(317, 322):
            g[x, y] = g[x + 1, y] = 'r' if y > 317 else 'l'
    # the ledge: moonlit grass, trodden in the middle where the five stand
    ridge(g, lambda x: 379 + 3 * math.sin(x / 23) + abs(x - MID) * .012, 'tsssss', 'u', 91, 2)
    for i in range(720):
        x, y = int(wave(i, 3, 95) * W), 384 + int(wave(i, 4, 96) * 82)
        for q, c in (((x, y), 'u' if i % 4 else 'v'), ((x, y - 1), 't'), ((x + 1, y), 't')):
            if q in g and y > 384 and abs(y - FEET - 1) > 2:
                g[q] = c
    for i in range(44):
        x, y = int(wave(i, 5, 97) * W), 388 + int(wave(i, 6, 98) * 70)
        g[x, y] = 'jHr'[i % 3]
    return g


def logo():
    """Blackletter in gold: lit from above, a dark edge, and depth below. A star for the dot of the i."""
    big, k = ImageFont.truetype(str(HERE / 'fonts' / 'pirata-one.ttf'), 60 * 6), 6
    b = big.getbbox('Sennight')
    im = Image.new('L', ((b[2] - b[0]) + 12 * k, (b[3] - b[1]) + 14 * k))
    ImageDraw.Draw(im).text((6 * k - b[0], 5 * k - b[1]), 'Sennight', font=big, fill=255)
    im = im.resize((im.width // k, im.height // k), Image.Resampling.BOX)
    px = im.load()
    body = {(x, y) for y in range(im.height) for x in range(im.width) if px[x, y] > 118}
    # the dot of the i is the piece that touches nothing else near the top
    todo, dot = set(body), set()
    while todo:
        piece, queue = set(), [todo.pop()]
        while queue:
            x, y = queue.pop()
            piece.add((x, y))
            for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1), (x + 1, y + 1), (x - 1, y - 1), (x + 1, y - 1), (x - 1, y + 1)):
                if q in todo:
                    todo.remove(q)
                    queue.append(q)
        if 8 < len(piece) < 90 and max(y for _, y in piece) < im.height * .4:
            dot = piece
    body -= dot
    top, low = min(y for _, y in body), max(y for _, y in body)
    g = {}
    solid = body | dot
    edge = {(x + i, y + j) for x, y in solid for i in range(-2, 3) for j in range(-2, 7) if abs(i) + abs(min(j, 0)) < 4 and not (abs(i) == 2 and j > 5)}
    for p in edge:
        g[p] = 'k'
    for x, y in body:  # depth
        for j in range(1, 5):
            if (x, y + j) not in body:
                g[x, y + j] = 'o' if j < 3 else 'n'
    for x, y in body:
        c = dither(x, y, (y - top) / (low - top) * 5.2, 'WlrCBB')
        if (x, y - 1) not in body or (x - 1, y) not in body and (x, y - 2) not in body:
            c = 'W'
        elif (x, y + 1) not in body or (x + 1, y) not in body:
            c = 'A' if (y - top) / (low - top) > .45 else 'B'
        g[x, y] = c
    if dot:  # a star instead, with an edge only as thick as itself
        cx, cy = round(sum(x for x, _ in dot) / len(dot)), round(sum(y for _, y in dot) / len(dot)) - 1
        for p in [q for q in g if math.hypot(q[0] - cx, q[1] - cy) < 13 and not any((q[0] + a, q[1] + b) in body for a in range(-2, 3) for b in range(-2, 5))]:
            del g[p]
        star = {(cx + n, cy): abs(n) for n in range(-6, 7)} | {(cx, cy + n): abs(n) for n in range(-7, 7)} | {(cx + a, cy + b): 3 for a in (-1, 1) for b in (-1, 1)}
        for (x, y) in star:
            for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                g.setdefault(q, 'k')
        for p, n in star.items():
            g[p] = 'W' if n < 4 else 'i'
    x0, y0, x1, y1 = min(x for x, _ in g), min(y for _, y in g), max(x for x, _ in g), max(y for _, y in g)
    return {(x - x0, y - y0): c for (x, y), c in g.items()}, x1 - x0 + 1, y1 - y0 + 1


if __name__ == '__main__':
    paint.save('title-night', night(), W, H, HERE / 'art')
    g, w, h = logo()
    paint.save('title-logo', g, w, h, HERE / 'art')
    print(f'title {W} x {H}, logo {w} x {h}')
