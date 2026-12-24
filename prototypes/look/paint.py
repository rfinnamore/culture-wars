"""Paints the pieces of the new interface with the world map's tools and palette: four card frames, crests, scenes, and stretchable window and button frames.

Usage: /opt/hermes/.venv/bin/python prototypes/look/paint.py     Writes PNGs into prototypes/look/art/, one native pixel per pixel.
"""
import math
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / 'world'))
import art  # noqa: E402

art.N = 240  # these canvases are bigger than a landmark
from art import RGB, Art, Size, box, ell, line, poly, tube, wave  # noqa: E402
from landmarks import LANDMARKS  # noqa: E402

W, H = 112, 178           # one card
OPEN = (15, 25, 96, 94)   # the opening the creature stands in
SLAB = (6, 112, 105, 162)  # the calm stone that carries the words
DIM = dict(zip('WDCBlrqpoxvutHGFdcbhgfiMjP', 'DCBArqpomvutsGFEcbagfeghnn'))  # every colour one step darker, for things far away


def bricks(a, x0, y0, x1, y1, ramp, bw, bh, seed=0):
    """Cut stone, each block lit from the top left, with worn corners."""
    a.flat(box(x0, y0, x1, y1), ramp[3])
    for j, y in enumerate(range(y0, y1 + 1, bh)):
        x = x0 - (bw // 2 if j % 2 else 0)
        while x <= x1:
            b = box(max(x0, x), y, min(x1, x + bw - 2), min(y1, y + bh - 2))
            if len(b) > bh:
                a.shade(b, ramp, line=None)
                if wave(x, y, seed) > .72:
                    a.dots(ramp[3], (min(x1, x + bw - 2), min(y1, y + bh - 2)), (max(x0, x) + 3, y + bh // 2), (max(x0, x) + 4, y + bh // 2))
            x += bw
    return a


def slab(a, ramp, fill):
    x0, y0, x1, y1 = SLAB
    a.shade(box(x0 - 2, y0 - 2, x1 + 2, y1 + 2), ramp).flat(box(x0, y0, x1, y1), fill)
    a.flat(box(x0, y0, x1, y0), ramp[3]).flat(box(x0, y0, x0, y1), ramp[3]).flat(box(x0 + 1, y1, x1, y1), ramp[0]).flat(box(x1, y0 + 1, x1, y1), ramp[0])


def dunes():
    """A temple front, after Dry Court."""
    a, r = Art(), 'WDCB'
    bricks(a, 0, 164, 111, 176, 'DCBA', 19, 7, 3)
    slab(a, r, 'D')
    a.shade(box(2, 98, 109, 108), r)
    for x in (4, 96):
        a.shade(box(x, 28, x + 11, 93), r)
        for i in (3, 6, 9):
            a.flat(box(x + i, 31, x + i, 90), 'B')
        a.shade(box(x - 2, 23, x + 13, 28), r).shade(box(x - 2, 92, x + 13, 97), r)
        a.dots('A', (x + 4, 47), (x + 5, 48), (x + 5, 49), (x + 7, 74), (x + 8, 75))
    a.shade(box(0, 8, 111, 22), r).shade(box(4, 3, 107, 7), 'DCBA')
    a.flat(box(4, 11, 107, 11), 'C').flat(box(4, 20, 107, 20), 'B')
    a.dots('k', (0, 8), (1, 8), (0, 9), (111, 21), (111, 22), (110, 22)).dots('B', (12, 12), (13, 13), (13, 14), (14, 15), (97, 19), (96, 18), (96, 17))
    a.dots('l', *[(x, 170) for x in range(10, 104, 19)])
    return a


def geothermal():
    """A furnace mouth of knuckled basalt with the heat showing through."""
    a, r = Art(), 'cbam'
    a.shade(box(0, 164, 111, 176), 'onmm')
    slab(a, 'ponm', 'm')
    a.shade(box(2, 98, 109, 108), 'ponm')
    for side in (0, 1):
        body = set()
        for i, y in enumerate(range(96, 22, -9)):
            wide = (8, 6, 7, 5, 6, 5, 6, 7, 8)[i % 9]
            body |= ell(9 - wide, y - 7, 9 + wide, y + 4)
        if side:
            body = {(111 - x, y) for x, y in body}
        a.shade({p for p in body if 0 <= p[0] < W}, r)
        cx = 102 if side else 9
        crack = line((cx, 30), (cx - 2, 42), (cx + 2, 55), (cx - 1, 70), (cx + 1, 84), (cx, 94))
        a.flat(crack, 'q').dots('r', *[p for p in crack if p[1] % 7 < 3])
    top = poly((0, 22), (0, 10), (8, 5), (20, 7), (32, 2), (46, 6), (56, 1), (68, 6), (80, 2), (92, 7), (104, 4), (111, 10), (111, 22))
    a.shade(top, r).flat(box(8, 9, 103, 20), 'm').flat(box(8, 9, 103, 9), 'k').flat(box(8, 20, 103, 20), 'b')
    for x, n in ((19, 7), (27, 4), (38, 9), (52, 4), (63, 6), (74, 10), (86, 5), (92, 8)):
        a.shade(poly((x - 2, 23), (x + 2, 23), (x, 23 + n)), r)
    for pts in ([(4, 168), (18, 171), (30, 167), (46, 172), (60, 168), (78, 172), (94, 168), (108, 171)],):
        seam = line(*pts)
        a.flat(seam, 'q').dots('r', *[p for p in seam if p[0] % 9 < 4])
    a.flat(box(4, 103, 107, 103), 'm')
    return a


def canopy():
    """Two living trunks, a plank between them, and the forest coming in at the top."""
    a, r = Art(), 'BOON'
    a.shade(box(0, 166, 111, 176), 'cbaa')
    slab(a, 'BOON', 'N')
    a.shade(box(2, 98, 109, 108), r)
    for side in (0, 1):
        m = (lambda s: {(111 - x, y) for x, y in s}) if side else (lambda s: s)
        for pts, r0, r1 in (([(9, 22), (6, 50), (10, 76), (8, 98)], 6, 7), ([(12, 80), (15, 92), (20, 97)], 3, 1.2), ([(5, 78), (2, 90), (1, 97)], 2.6, 1.4)):
            a.shade({p for p in m(tube(pts, r0, r1)) if 0 <= p[0] < W}, r)
        a.flat(m(line((8, 30), (5, 50), (9, 74), (7, 94))), 'N').flat(m(line((12, 34), (9, 52), (12, 70))), 'N')
        a.shade(m(ell(4, 58, 10, 66)), 'ONNk').dots('l', *m({(7, 62)}))
    a.shade(box(5, 9, 106, 22), r).flat(box(8, 12, 103, 12), 'O').flat(box(20, 16, 34, 16), 'N').flat(box(70, 19, 92, 19), 'N')
    for x0, y0, x1, y1 in ((-3, 2, 15, 17), (96, 2, 114, 17), (10, -3, 28, 9), (84, -3, 102, 9), (25, -5, 45, 6), (67, -5, 87, 6), (41, -6, 71, 4)):
        leaf = ell(max(0, x0), max(0, y0), min(111, x1), y1)
        a.shade(leaf, 'xvut')
        a.dots('x', *[p for p in leaf if wave(*p, 4) > .93 and p[1] > 0]).dots('t', *[p for p in leaf if wave(*p, 5) > .93])
    for x, y, n in ((20, 22, 15), (24, 22, 8), (86, 22, 20), (91, 22, 9), (81, 22, 6)):
        a.flat(box(x, y, x, y + n), 'u').dots('v', *[(x + (1 if i % 4 else -1), y + i) for i in range(2, n, 2)])
    for x0, x1, y in ((0, 14, 164), (40, 56, 165), (92, 111, 163), (70, 80, 165)):
        a.shade(box(x0, y, x1, y + 3), 'xvut')
    a.dots('j', (12, 162), (96, 161)).dots('W', (48, 164), (3, 163))
    return a


def neon():
    """Two steel towers with their windows lit and a sign that never goes off."""
    a, r = Art(), 'hgfe'
    a.shade(box(0, 164, 111, 176), r)
    slab(a, r, 'e')
    a.shade(box(2, 98, 109, 108), r)
    for x in (2, 97):
        a.shade(box(x, 25, x + 12, 97), r)
        for y in range(30, 94, 6):
            for i in (2, 6, 10):
                n = wave(x + i, y, 8)
                a.rect('l' if n > .55 else 'i' if n > .45 else 'j' if n > .4 else 'e', x + i, y, x + i + 1, y + 2)
        a.rect('b', x + 6, 16, x + 6, 24)
    a.shade(box(0, 6, 111, 22), 'gffe').flat(box(3, 9, 108, 19), 'k')
    tube_ = box(5, 10, 106, 10) | box(5, 18, 106, 18) | box(5, 10, 5, 18) | box(106, 10, 106, 18)
    a.flat(tube_, 'j').dots('W', *[p for p in tube_ if (p[0] + p[1]) % 17 < 3])
    for x in (18, 93):
        a.flat(box(x, 26, x, 94), 'i').dots('W', *[(x, y) for y in range(28, 94, 13)], *[(x, y) for y in range(29, 94, 13)])
    for x in (14, 40, 70, 96):
        a.rect('b', x, 1, x, 5).dots('P', (x, 0))
    a.flat(line((14, 2), (27, 5), (40, 2)), 'k').flat(line((70, 2), (83, 5), (96, 2)), 'k')
    for x in range(4, 108, 8):
        a.dots('l', (x, 170), (x + 1, 170))
    a.flat(box(4, 103, 107, 103), 'f')
    return a


# --- scenes: a painted place, seen from the ground ------------------------------------------------------------------

SKY = {
    'solar-dunes': ['f', 'E', 'n', 'o', 'p', 'q', 'r'], 'geothermal': ['k', 'm', 'n', 'n', 'o', 'p'],
    'canopy': ['s', 's', 't', 't', 'u'], 'neon-grid': ['0', 'e', 'f', 'E', 'j'],
    'shallows': ['0', '1', '2', '5', '6', '7'], 'glass-fields': ['e', 'E', 'E', 'F', 'G'], 'hollow': ['I', 'I', 'J', 'J', 'K'],
}
GROUND = {'solar-dunes': 'DCBA', 'geothermal': 'onmm', 'canopy': 'uttss', 'neon-grid': 'gfee', 'shallows': '8655', 'glass-fields': 'HGFE', 'hollow': 'LKJI'}
HAZE = {'solar-dunes': 'o', 'geothermal': 'm', 'canopy': 's', 'neon-grid': 'e', 'shallows': '5', 'glass-fields': 'E', 'hollow': 'J'}


def scene(region, w, h, floor, landmark, k, at, dim=True, frame=0):
    """Sky in dithered bands, far shapes, one landmark redrawn large, then ground. at = where the landmark's foot goes."""
    g, sky = {}, SKY[region]
    for y in range(h):
        for x in range(w):
            v = (y / floor) * (len(sky) - 1)
            i = min(len(sky) - 1, int(v))
            f = v - i
            g[x, y] = sky[min(len(sky) - 1, i + (1 if f > .75 or f > .5 and (x + y) % 2 or f > .25 and x % 2 == 0 and y % 2 == 0 else 0))]
    for x in range(w):
        up = {'solar-dunes': 5 + 4 * math.sin(x / 9), 'geothermal': 9 + 6 * abs(math.sin(x / 7)) + wave(x // 2, 0, 1) * 3, 'canopy': 14 + 6 * wave(x // 6, 0, 2) + 3 * math.sin(x / 3),
              'neon-grid': 8 + 18 * wave(x // 7, 0, 3), 'shallows': 3 + 5 * max(0, math.sin(x / 13)) + wave(x // 3, 0, 4) * 2,
              'glass-fields': 6 + 16 * abs(((x * 7) % 23) / 23 - .5), 'hollow': 7 + 5 * math.sin(x / 8) + 5 * wave(x // 4, 0, 5)}[region]
        for y in range(round(floor - up), floor):
            lit = region == 'neon-grid' and x % 7 in (2, 4) and y % 4 == 1 and wave(x, y, 6) > .5
            if (x, y) in g:
                g[x, y] = 'l' if lit else HAZE[region]
    if region in ('neon-grid', 'solar-dunes', 'hollow', 'glass-fields'):
        for i in range(w * floor // 260):
            x, y = int(wave(i, 1, 21) * w), int(wave(i, 2, 22) * floor * .45)
            g[x, y] = 'W' if i % 4 == 0 else 'c'
    ramp = GROUND[region]
    for y in range(floor, h):
        for x in range(w):
            swell = math.sin((y - floor) * 1.1 + math.sin(x / 9) * 1.6 + x * .05)
            g[x, y] = ramp[0] if y == floor or swell > .8 else ramp[2] if swell < -.75 else ramp[1]
    if landmark:
        Size.k = k
        px = LANDMARKS[landmark](frame).pixels()
        Size.k = 1.0
        ox, oy = at[0] - round(20 * k), at[1] - round(33 * k)
        for (x, y), c in px.items():
            if (ox + x, oy + y) in g:
                g[ox + x, oy + y] = DIM.get(c, c) if dim else c
    return g


def shadow(g, cx, y, rx):
    for dx in range(-rx, rx + 1):
        for dy in (-1, 0, 1, 2):
            if (dx / rx) ** 2 + ((dy - .5) / 2.2) ** 2 <= 1 and (cx + dx, y + dy) in g:
                g[cx + dx, y + dy] = 'k' if (dx + dy) % 2 or abs(dx) < rx * .7 else g[cx + dx, y + dy]


def places(folder):
    """One backdrop for every territory, 132 x 84. The landmark stands in the middle; pages crop the sides as they need."""
    from shape import T
    for key, t in T.items():
        k = min(2.0, 1.25 + t['scale'] * .5)
        g = scene(t['region'], 132, 84, 57, key, k, (66, 69), False)
        save(f'scene-{key}', g, 132, 84, folder)


# --- small pieces ----------------------------------------------------------------------------------------------------

def crest(tier):
    """Rarity sits on top of the card, and each has its own shape as well as its own colour."""
    a = Art()
    if tier == 'common':
        a.shade(poly((13, 17), (13, 11), (18, 8), (23, 11), (23, 17)), 'dcba').dots('a', (18, 12), (18, 13))
    elif tier == 'rare':
        a.shade(poly((9, 18), (11, 10), (25, 10), (27, 18)), 'dcba').shade(poly((18, 4), (24, 10), (18, 18), (12, 10)), '4321').dots('W', (16, 8), (15, 9), (16, 9))
    elif tier == 'epic':
        for s in (0, 1):
            wing = tube([(17, 14), (9, 12), (2, 4)], 2.6, .6) | tube([(17, 16), (9, 16), (3, 12)], 2, .5)
            a.shade({(36 - x, y) for x, y in wing} if s else wing, 'dcba')
        a.shade(poly((18, 2), (24, 9), (18, 19), (12, 9)), 'HGFE').dots('W', (16, 7), (15, 8), (16, 8)).dots('j', (19, 13), (18, 14))
    else:
        for i, deg in enumerate(range(180, 361, 20)):
            c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
            far, nx, ny = (17 if i % 2 else 13), -s * 2.4, c * 2.4
            a.shade(poly((round(18 + c * 8 + nx), round(18 + s * 8 + ny)), (round(18 + c * far), round(18 + s * far)), (round(18 + c * 8 - nx), round(18 + s * 8 - ny))), 'lrqo')
        a.flat(ell(9, 9, 27, 27) & box(0, 0, 40, 20), 'q', line='k').flat(ell(10, 10, 26, 26) & box(0, 0, 40, 20), 'W').flat(ell(12, 12, 24, 24) & box(0, 0, 40, 20), 'k')
        a.flat(line((15, 14), (17, 17), (16, 20)) | line((17, 17), (21, 16)), 'q')
    return a


def legend(on):
    a = Art()
    if on:
        a.flat(ell(2, 2, 8, 8), 'q', line='k').flat(ell(3, 3, 7, 7), 'W').flat(ell(4, 4, 6, 6), 'k').dots('r', (5, 0), (0, 5), (10, 5), (5, 10), (1, 1), (9, 1), (1, 9), (9, 9))
    else:
        a.flat(ell(3, 3, 7, 7), 'a', line='k').flat(ell(4, 4, 6, 6), 'J')
    return a


def window():
    """24 x 24, corners of 9: cut stone round deep water. Stretches along its edges."""
    a = Art()
    a.flat(box(1, 1, 22, 22), 'k').flat(box(5, 5, 18, 18), '0')
    for x, y, w, h in ((9, 1, 6, 3), (9, 20, 6, 3), (1, 9, 3, 6), (20, 9, 3, 6)):
        a.flat(box(x, y, x + w - 1, y + h - 1), 'c')
        a.flat(box(x, y, x + w - 1, y) if w > h else box(x, y, x, y + h - 1), 'd').flat(box(x, y + h - 1, x + w - 1, y + h - 1) if w > h else box(x + w - 1, y, x + w - 1, y + h - 1), 'b')
    for x in (1, 16):
        for y in (1, 16):
            a.shade(box(x, y, x + 6, y + 6), 'WDCB').flat(poly((x + 3, y + 1), (x + 5, y + 3), (x + 3, y + 5), (x + 1, y + 3)), 'q').dots('W', (x + 2, y + 2), (x + 3, y + 2)).dots('o', (x + 4, y + 4), (x + 3, y + 5), (x + 5, y + 3))
    return a


def button(ramp):
    """18 x 18, corners of 6: one block with a thick foot."""
    a = Art()
    a.flat(box(1, 1, 16, 16), ramp[1]).flat(box(1, 1, 16, 1) | box(1, 1, 1, 13), ramp[0]).flat(box(1, 14, 16, 16), ramp[3]).flat(box(1, 13, 16, 13) | box(16, 2, 16, 13), ramp[2])
    return a


def save(name, pixels, w, h, folder=None):
    im = Image.new('RGBA', (w, h))
    for (x, y), c in pixels.items():
        if 0 <= x < w and 0 <= y < h:
            im.putpixel((x, y), (*RGB[c], 255))
    im.convert('P', palette=Image.Palette.ADAPTIVE, colors=64).save(folder / f'{name}.png', optimize=True) if folder else im.save(HERE / 'art' / f'{name}.png', optimize=True)


CARDS = {
    'solar-dunes': (dunes, 'sunfall', 2.25, (41, 66), False), 'geothermal': (geothermal, 'blackvent', 2.0, (41, 63), True),
    'canopy': (canopy, 'greywater', 2.1, (36, 62), True), 'neon-grid': (neon, 'arclight', 2.0, (41, 62), True),
}


def main():
    (HERE / 'art').mkdir(exist_ok=True)
    x0, y0, x1, y1 = OPEN
    for region, (frame, mark, k, at, dim) in CARDS.items():
        back = scene(region, x1 - x0 + 1, y1 - y0 + 4, 56, mark, k, at, dim)
        shadow(back, 41, 66, 19)
        pixels = {(x + x0, y + y0): c for (x, y), c in back.items()}
        pixels.update(frame().pixels())
        save(f'card-{region}', pixels, W, H)
    for tier in ('common', 'rare', 'epic', 'crown'):
        px = crest(tier).pixels()
        drop = 21 - max(y for _, y in px)  # every crest stands on the frame, whatever its height
        save(f'crest-{tier}', {(x, y + drop): c for (x, y), c in px.items()}, 37, 22)
    save('legend-on', legend(True).pixels(), 11, 11)
    save('legend-off', legend(False).pixels(), 11, 11)
    save('window', window().pixels(), 24, 24)
    for name, ramp in (('gold', 'WDCA'), ('stone', 'dcba'), ('steel', 'hgfe')):
        save(f'button-{name}', button(ramp).pixels(), 18, 18)
    court = scene('solar-dunes', 116, 72, 50, 'dry-court', 1.75, (40, 60), False)
    shadow(court, 86, 63, 18)
    save('scene-dry-court', court, 116, 72)
    folder = HERE.parent / 'turf' / 'ui' / 'art'
    folder.mkdir(parents=True, exist_ok=True)
    places(folder)
    print('painted', len(list((HERE / 'art').glob('*.png'))), 'pieces')


if __name__ == '__main__':
    main()
