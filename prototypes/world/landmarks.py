"""Twenty-four landmarks, one per territory. Each is about 24 x 24 inside a 40 x 40 space; (20, 24) sits on the marker and (20, 33) is the ground.

Each function takes the animation frame, 0 to 3. Only smoke, light, water and signs may change between frames.
"""
import math

from art import Art, box, ell, line, poly, ring, tube
from shape import BRIDGES, W, crossing, layout

STONE, GOLD, GLASS, PALE = 'dcba', 'lDCB', 'HGFE', 'WWdc'


def smoke(a, x, y, f, tones='cba', lean=1, size=2):
    """Four puffs climbing and thinning out; the loop is seamless."""
    for i in range(3):
        rise = i * 4 + f
        cx, cy, r = x + lean * (rise * rise // 26) + (i % 2), y - rise, size + i * .5 - (1 if i == 2 and f > 1 else 0)
        puff = {(px, py) for px in range(int(cx - r), int(cx + r) + 2) for py in range(int(cy - r), int(cy + r) + 2) if (px - cx) ** 2 + (py - cy) ** 2 <= r * r + .6}
        for p in puff:
            if i == 2 and (p[0] + p[1]) % 2:
                continue
            a.light(tones[0] if (p[0] - 1, p[1] - 1) not in puff else tones[1] if (p[0] + 1, p[1] + 1) in puff else tones[2], p)


def signal_hill(f):
    a = Art()
    a.shade(poly((8, 33), (11, 28), (15, 25), (25, 25), (29, 28), (32, 33)), 'hgfe')
    a.dots('h', (13, 29), (24, 28), (27, 31)).dots('e', (15, 31), (21, 30), (18, 28))
    a.shade(box(23, 24, 28, 28), 'hgfe').rect('l', 25, 26, 26, 27)
    for x0, x1 in ((15, 19), (25, 21)):
        a.flat(line((x0, 27), (x1, 8)), 'd')
    a.flat(box(20, 5, 20, 26), 'c')
    for y, w in ((12, 1), (16, 2), (20, 3), (24, 4)):
        a.rect('d', 20 - w, y, 20 + w, y)
    a.shade(tube([(15, 15), (13, 17)], 2.2), 'Wdcb')
    a.dots('P', (20, 4), (20, 3), (19, 3), (21, 3), (20, 2)) if f % 2 == 0 else a.dots('n', (20, 4), (20, 3), (19, 3), (21, 3), (20, 2))
    for i, r in enumerate((6, 9, 12)):
        if f and i < f:
            tone = 'i' if i == f - 1 else 'h'
            a.light(tone, *ring(20, 4, r, -38, 38, 6), *ring(20, 4, r, 142, 218, 6))
    return a


def arclight(f):
    a = Art()
    a.shade(box(8, 29, 32, 33), 'hgfe')
    a.rect('i', 10, 31, 11, 31).rect('i', 29, 31, 30, 31).rect('l', 19, 31, 21, 31)
    for x in (12, 28):
        a.shade(poly((x - 3, 29), (x - 1, 14), (x + 1, 14), (x + 3, 29)), 'dcba')
        for y in (16, 19, 22, 25):
            a.rect('O', x - 2, y, x + 2, y).dots('r', (x - 1, y))
        a.shade(ell(x - 3, 7, x + 3, 13), 'Wdcb')
    bolts = [[(16, 10), (18, 7), (19, 11), (21, 8), (22, 12), (24, 10)], [(16, 9), (17, 12), (20, 9), (21, 13), (23, 9), (24, 11)],
             [(16, 11), (18, 9), (19, 13), (22, 10), (23, 12), (24, 9)], [(16, 10), (18, 12), (20, 7), (21, 10), (23, 8), (24, 10)]]
    path = line(*bolts[f])
    a.light('i', *{(x + dx, y + dy) for x, y in path for dx, dy in ((0, 1), (0, -1))})
    a.light('W', *path)
    tip = [(9, 5), (14, 4), (31, 6), (26, 4)][f]
    a.light('i', *line((12 if tip[0] < 20 else 28, 7), tip))
    return a


def switchyard(f):
    a = Art()
    a.ground(poly((14, 22), (26, 22), (35, 34), (5, 34)), 'e')
    for x0, x1 in ((15, 6), (18, 13), (22, 27), (25, 34)):
        a.ground(line((x0, 22), (x1, 34)), 'c')
    for y in (24, 27, 30, 33):
        a.ground(line((15 - (y - 22) * 3 // 4, y), (25 + (y - 22) * 3 // 4, y)), 'O', dither=True)
    a.rect('b', 9, 9, 10, 27).rect('b', 30, 9, 31, 27).rect('c', 9, 9, 9, 27).rect('c', 30, 9, 30, 27)
    a.shade(box(8, 7, 32, 10), 'dcba')
    for i, x in enumerate((12, 28)):
        a.shade(box(x - 2, 11, x + 2, 16), 'baak')
        lit = (f // 2) == i
        a.dots('P' if lit else 'n', (x, 12), (x - 1, 12), (x, 13), (x - 1, 13)).dots('n' if lit else 'M', (x, 15), (x - 1, 15))
    a.shade(poly((15, 15), (17, 13), (23, 13), (25, 15), (26, 31), (14, 31)), 'hgfe')
    a.rect('k', 16, 16, 24, 21).rect('i', 17, 17, 19, 20).rect('i', 21, 17, 23, 20).dots('W', (17, 17), (21, 17), (18, 17))
    a.rect('P', 14, 23, 26, 24).dots('j', (14, 23), (15, 23), (16, 23))
    a.rect('r', 15, 26, 17, 28).rect('r', 23, 26, 25, 28).dots('W', (15, 26), (16, 26), (23, 26), (24, 26))
    a.shade(poly((13, 30), (27, 30), (24, 34), (16, 34)), 'dcba').dots('a', (17, 32), (19, 32), (21, 32), (23, 32))
    return a


def lowtown(f):
    a = Art()
    a.shade(box(10, 12, 17, 33), 'hgfe').shade(box(22, 9, 29, 33), 'hgfe')
    a.shade(box(8, 21, 14, 33), 'pone').shade(box(26, 19, 32, 33), 'hgfe').shade(box(15, 17, 24, 33), 'gffe')
    for x, y in ((11, 14), (13, 14), (15, 17), (11, 17), (24, 12), (27, 12), (24, 15), (27, 16), (9, 24), (12, 24), (9, 27), (28, 22), (30, 22), (30, 26), (17, 27), (22, 27), (28, 30)):
        lit = (x * 3 + y + f) % 7 != 0
        a.rect('l' if lit else 'e', x, y, x + 1, y + 1)
    a.shade(box(18, 28, 21, 33), 'nmmk').dots('r', (20, 31))
    a.rect('k', 15, 11, 19, 25)
    on = 'j' if f != 2 else 'n'
    a.rect(on, 16, 12, 18, 24)
    if f != 2:
        a.dots('W', (17, 13), (17, 14), (16, 15), (17, 16), (18, 17), (17, 18), (16, 19), (17, 20), (17, 22), (17, 23))
    a.rect('k', 23, 20, 31, 24).rect('i' if f != 1 else 'g', 24, 21, 30, 23)
    if f != 1:
        a.dots('W', (25, 22), (27, 21), (27, 22), (27, 23), (29, 22))
    a.rect('b', 25, 5, 25, 8).rect('b', 23, 6, 27, 6).rect('b', 12, 8, 12, 11).dots('P', (25, 4))
    a.shade(box(26, 6, 29, 8), 'dcba')
    a.light('k', *line((14, 10), (18, 9), (23, 8)))
    return a


def kilnmouth(f):
    a = Art()
    a.shade(poly((6, 33), (9, 25), (11, 17), (15, 10), (18, 9), (19, 6), (24, 6), (25, 10), (29, 17), (31, 25), (34, 33)), 'pone')
    a.dots('m', (10, 24), (11, 21), (13, 15), (30, 23), (28, 17), (9, 29), (32, 29), (27, 13)).dots('p', (12, 20), (14, 13), (17, 11))
    a.shade(ell(11, 16, 29, 37) & box(0, 0, 39, 33), 'dcbb')
    for x, y in ((12, 24), (13, 20), (16, 17), (20, 16), (24, 17), (27, 20), (28, 24), (11, 29), (29, 29)):
        a.dots('a', (x, y), (x, y + 1))
    a.flat(ell(14, 19, 26, 37) & box(0, 0, 39, 33), 'n', line='k')
    glow = {0: 'q', 1: 'r', 2: 'q', 3: 'r'}[f]
    a.flat(ell(15, 22, 25, 38) & box(0, 0, 39, 33), 'q')
    a.flat(ell(16, 25 - (f % 2), 24, 39) & box(0, 0, 39, 33), 'r').flat(ell(18, 28, 22, 39) & box(0, 0, 39, 33), 'W')
    for x in (16, 20, 24):
        a.rect('k', x, 19, x, 24).dots('k', (x, 25))
    a.rect('k', 19, 7, 24, 7).rect(glow, 20, 7, 23, 7)
    a.ground(poly((15, 33), (25, 33), (29, 36), (11, 36)), 'q', dither=True)
    smoke(a, 21, 4, f, 'cba', 1, 1.6)
    return a


def ashfall(f):
    a = Art()
    a.shade(poly((13, 30), (15, 12), (24, 10), (27, 29)), 'cbaa')
    a.shade(poly((13, 13), (17, 3), (19, 2), (26, 10)), 'ponm')
    a.dots('k', (18, 1), (18, 0)).dots('q', (17, 17), (17, 18), (18, 17), (18, 18), (22, 16), (22, 17)).dots('r', (17, 17), (22, 16))
    a.rect('a', 14, 21, 25, 21)
    a.shade(poly((27, 32), (28, 25), (31, 20), (34, 24), (34, 32)), 'ponm').dots('q', (31, 26), (31, 27))
    a.shade(poly((5, 34), (8, 29), (12, 28), (16, 24), (20, 26), (25, 25), (28, 28), (32, 28), (36, 34)), 'Wdcb')
    a.dots('d', (13, 29), (18, 27), (24, 28)).dots('b', (16, 31), (22, 30), (28, 32), (11, 32), (25, 33)).dots('W', (9, 30), (17, 26), (29, 29))
    a.shade(poly((9, 27), (9, 22), (10, 20), (12, 22), (12, 27)), 'cbaa')
    for i in range(9):
        x, y = 7 + (i * 11 + f) % 27, (i * 7 + f * 2) % 24 + 2
        a.light('d' if i % 3 else 'W', (x, y))
    return a


def blackvent(f):
    """Three chimneys that grew: knobbly, leaning, cracked with heat."""
    a = Art()
    a.shade(poly((4, 34), (8, 29), (14, 31), (20, 27), (28, 30), (33, 28), (37, 34)), 'onnm')
    for x, top, base, lean, knobs in ((29, 17, 5, -2, (0, 1, 0, 1)), (11, 14, 5, 1, (1, 0, 1, 0)), (20, 7, 7, 2, (0, 1, 1, 0, 1, 0, 1))):
        body = set()
        for i, y in enumerate(range(33, top + 1, -4)):
            t = (33 - y) / (33 - top)
            r = round(base - (base - 2) * t) + knobs[i % len(knobs)]
            cx = round(x + lean * t)
            body |= ell(cx - r, y - 4, cx + r, y + 2)
        cx = x + lean
        body |= poly((cx - 3, top + 5), (cx - 3, top), (cx - 1, top + 2), (cx + 2, top + 1), (cx + 3, top + 5))
        a.shade({p for p in body if p[1] <= 33}, 'cbam')
        a.dots('q', (cx - 1, top + 2), (cx, top + 2), (cx + 1, top + 2)).dots('r', (cx, top + 2))
        crack = line((cx, top + 5), (cx - 1, top + 9), (cx + 1, top + 12), (x, 32)) & body
        a.flat({p for p in crack if p[1] < 33}, 'q' if f % 2 else 'o').dots('r', *[p for p in crack if (p[1] - f * 2) % 8 == 0 and p[1] < 33])
    a.rect('q', 7, 34, 14, 34).rect('q', 24, 34, 31, 34).dots('r', (8 + f, 34), (26 + f, 34))
    smoke(a, 27, 14, (f + 2) % 4, 'bak', 1, 1.4)
    smoke(a, 12, 11, (f + 1) % 4, 'bak', 1, 1.4)
    smoke(a, 22, 4, f, 'bak', 1, 2.3)
    return a


def ember_coast(f):
    a = Art()
    a.shade(poly((6, 28), (6, 14), (10, 7), (17, 10), (22, 5), (30, 8), (34, 15), (34, 28)), 'onmk')
    a.shade(poly((6, 14), (10, 7), (17, 10), (22, 5), (30, 8), (34, 15), (27, 17), (20, 14), (13, 17)), 'poon')
    a.dots('m', (12, 12), (25, 10), (29, 13), (18, 12), (9, 14), (32, 14))
    a.flat(ell(4, 24, 36, 35), '3', line='k').flat(ell(7, 25, 33, 34), 'q').flat(ell(11, 26, 29, 32), 'r')
    for x, top, w in ((10, 16, 1), (20, 14, 2), (30, 16, 1)):
        a.flat(poly((x - w, top), (x + w, top), (x + w + 1, 27), (x - w - 1, 27)), 'q', line='k')
        for y in range(top, 28):
            if (y - f * 2 + x) % 5 < 2:
                a.dots('r', (x, y))
            if w == 2 and (y - f * 2) % 8 < 3:
                a.dots('W', (x, y), (x - 1, y))
    a.flat(line((16, 10), (19, 12), (20, 14)), 'q').flat(line((27, 9), (30, 16)), 'q').flat(line((10, 10), (10, 16)), 'q')
    a.dots('m', (11, 29), (12, 29), (28, 30), (29, 30), (18, 33), (17, 33))
    smoke(a, 6, 25, f, 'Wdc', -1, 1.3)
    smoke(a, 34, 25, (f + 2) % 4, 'Wdc', 1, 1.3)
    return a


def tidewall(f):
    a = Art()
    # the wave that has been waiting behind it
    a.shade(poly((6, 26), (6, 17), (9, 10), (15, 6), (22, 6), (27, 9), (29, 13), (27, 15), (24, 12), (20, 12), (18, 16), (20, 21), (33, 22), (33, 26)), '7655')
    a.flat(tube([(9, 22), (10, 14), (15, 9), (21, 9)], .7), '7').flat(tube([(13, 23), (13, 16), (16, 12)], .7), '8')
    a.flat(line((9, 10), (15, 6), (22, 6), (27, 9), (29, 13)), 'W')
    lip = [(28, 15), (30, 14), (26, 16), (23, 13), (20, 13), (24, 14)]
    a.dots('W', *lip).dots('8', (27, 11), (25, 9), (22, 8), (19, 7), (28, 13))
    a.light('W', *[(x + (f % 2), y + f) for x, y in ((30, 15), (27, 17), (33, 13), (24, 15))])
    a.shade(box(5, 22, 35, 31), 'dcbb')
    for y in (25, 28):
        a.rect('b', 6, y, 34, y)
    for y, off in ((23, 0), (26, 3), (29, 0)):
        for x in range(8 + off, 35, 6):
            a.dots('b', (x, y), (x, y + 1))
    for x in (5, 17, 31):
        a.shade(box(x - 1, 18, x + 5, 32), 'Wdcb').rect('k', x + 1, 22, x + 2, 25)
        a.dots('k', (x + 1, 18), (x + 3, 18))
    for x in (12, 26):
        a.rect('k', x, 26, x + 2, 28).rect('7', x, 28, x + 2, 32).dots('W', (x + f % 3, 30), (x + (f + 1) % 3, 32))
    a.ground(box(5, 33, 35, 34), '8', dither=True)
    return a


def drowned_market(f):
    a = Art()
    a.ground(ell(5, 17, 35, 36), '5').ground(ell(7, 19, 33, 35), '6', dither=True)
    a.shade(poly((18, 25), (18, 9), (24, 9), (24, 25)), 'dcba')
    a.shade(poly((16, 9), (21, 2), (26, 9)), 'Pnnm').flat(ell(19, 11, 23, 15), 'l', line='k').dots('k', (21, 12), (21, 13), (22, 13))
    stalls = ((7, 16, 'PW', 0), (22, 18, 'iW', 1), (13, 23, 'lW', 2))
    for x, y, (c, w), s in stalls:
        a.shade(box(x + 1, y + 4, x + 11, y + 9), 'ONNN')
        a.rect('k', x + 3, y + 5, x + 9, y + 9).rect('q', x + 4, y + 6, x + 5, y + 7)
        for i in range(13):
            tone = c if i // 2 % 2 == 0 else w
            for j in range(5):
                if not (j == 0 and i in (0, 12)) and not (j == 4 and i // 2 % 2):
                    a.dots(tone, (x + i, y + j))
        bob = (f + s) % 4 // 2
        a.flat(box(x - 1, y + 9 - bob, x + 13, y + 9), '7').dots('W', *[(x + i, y + 9 - bob) for i in range((f + s) % 4, 13, 4)])
    a.shade(poly((28, 32), (35, 32), (33, 35), (29, 35)), 'OONN').rect('N', 31, 28, 31, 31).dots('r', (31, 28))
    return a


def lantern(a, x, y, w, h, f):
    """A paper lantern: ribs, a dark cap at each end, and a glow that breathes."""
    body = ell(x - w, y - h, x + w, y + h)
    a.shade(body, 'rqoo')
    a.flat({(px, py) for px, py in body if abs(px - x) <= w - 2 and abs(py - y) <= h - 1}, 'r')
    a.flat({(px, py) for px, py in body if (py - y) % 3 == 2 and abs(px - x) < w}, 'q')
    a.flat({(px, py) for px, py in body if abs(px - x) <= f % 2 and abs(py - y) <= h // 2 and (py - y) % 3 != 2}, 'W')
    a.shade(box(x - w + 2, y - h - 1, x + w - 2, y - h), 'Pnnn').shade(box(x - w + 2, y + h, x + w - 2, y + h + 1), 'Pnnn')
    a.dots('P', (x, y + h + 2), (x, y + h + 3))


def lantern_reef(f):
    a = Art()
    a.ground(ell(4, 21, 36, 36), '5').ground(ell(8, 23, 32, 34), '3')
    a.ground(ell(12, 27, 28, 33), 'q', dither=True)
    for x, y, c, h in ((6, 30, 'j', 6), (34, 30, 'j', 6), (10, 33, 'q', 4), (30, 33, 'q', 4), (4, 25, '9', 3), (36, 25, '9', 3)):
        a.flat(tube([(x, y + 2), (x, y - h + 2)], 1), c).flat(line((x, y), (x - 2, y - h + 1)), c).flat(line((x, y), (x + 2, y - h)), c)
        a.dots('W', (x - 1, y - h + 2))
    bob = (0, 1, 1, 0)[f]
    a.flat(tube([(20, 34), (20, 6), (17, 3)], .9), 'N').flat(tube([(10, 7), (20, 5), (30, 7)], .9), 'O')
    lantern(a, 9, 15 + bob, 4, 4, f)
    lantern(a, 31, 14 + (1 - bob), 4, 4, f + 1)
    lantern(a, 20, 16 + bob, 5, 6, f)
    a.shade(poly((13, 34), (16, 30), (24, 30), (27, 34)), 'dcba')
    a.light('W', *[(11 + (i * 7 + f) % 18, 31 + i % 3) for i in range(3)])
    return a


def mirrorpan(f):
    a = Art()
    a.shade(ell(5, 12, 35, 34), 'HGFE')
    a.flat(ell(7, 14, 33, 32), '0', line='E')
    inside = ell(7, 14, 33, 32)
    a.flat({p for p in inside if p[1] > 26}, '1').flat({p for p in inside if p[1] > 29}, '2')
    a.flat({p for p in inside if p[1] in (26, 29) and p[0] % 2}, '1')
    a.flat(ell(21, 16, 29, 24), 'l').flat(ell(24, 15, 31, 22) & inside, '0').dots('W', (22, 19), (22, 20), (23, 22))
    stars = ((11, 18), (15, 16), (13, 23), (18, 21), (17, 27), (28, 27), (10, 25), (23, 28), (31, 23))
    for i, p in enumerate(stars):
        a.dots('i' if (i + f) % 4 == 0 else 'W', p)
    x, y = stars[f * 2]
    a.dots('W', (x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))
    for i in range(5):
        a.dots('H', (9 + i, 28 - i), (10 + i, 28 - i))
    a.shade(poly((5, 24), (7, 13), (10, 20), (9, 26)), 'WHGF').shade(poly((31, 32), (34, 22), (36, 30), (35, 34)), 'WHGF')
    return a


def shatterline(f):
    a = Art()
    shards = [((13, 30), (6, 13), (10, 12), (18, 30)), ((27, 30), (33, 11), (29, 9), (22, 30)), ((16, 31), (13, 6), (18, 3), (22, 31)), ((20, 31), (22, 7), (26, 5), (27, 31)),
              ((8, 33), (4, 23), (8, 21), (15, 33)), ((25, 33), (33, 20), (36, 22), (32, 33)), ((16, 33), (18, 17), (22, 16), (25, 33))]
    for (x0, y0), (x1, y1), (x2, y2), (x3, y3) in shards:
        body = poly((x0, y0), (x1, y1), (x2, y2), (x3, y3))
        mid = poly((x0, y0), (x1, y1), ((x1 + x2) // 2, (y1 + y2) // 2 + 1), ((x0 + x3) // 2, y3))
        a.flat(body, 'F', line='k').flat(mid & body, 'H').flat(line(((x1 + x2) // 2, (y1 + y2) // 2 + 1), ((x0 + x3) // 2, y3)) & body, 'G')
        a.flat(line((x2, y2), (x3, y3)) & body, 'E')
    a.flat(line((17, 8), (18, 22)), 'G').flat(line((24, 10), (25, 24)), 'E')
    glint = ((15, 7), (30, 12), (9, 15), (21, 19))[f]
    a.light('W', glint, *[(glint[0] + dx, glint[1] + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (2, 0), (-2, 0), (0, 2), (0, -2))])
    a.dots('H', (12, 34), (28, 34), (20, 34))
    return a


def quiet_furnace(f):
    a = Art()
    a.shade(ell(7, 26, 33, 35), 'dcba')
    dome = ell(8, 8, 32, 40) & box(0, 0, 39, 30)
    a.shade(dome, 'HGFE')
    inner = ell(11, 12, 29, 40) & box(0, 0, 39, 30)
    a.flat(inner, 'E').flat(ell(13, 17, 27, 40) & box(0, 0, 39, 30), 'n').flat(ell(15, 20 - f % 2, 25, 40) & box(0, 0, 39, 30), 'q').flat(ell(17, 23, 23, 40) & box(0, 0, 39, 30), 'r')
    a.flat(ell(19, 26, 21, 40) & box(0, 0, 39, 30), 'W')
    for x in (13, 20, 27):
        a.flat({(x, y) for y in range(9, 31)} & dome, 'G')
    a.flat({(x, 18) for x in range(8, 33)} & dome, 'G')
    a.flat(line((12, 22), (13, 16), (16, 12)), 'W').dots('W', (18, 11), (11, 25))
    a.rect('k', 18, 5, 22, 8).rect('r', 19, 5, 21, 7).dots('W', (19, 5)).rect('b', 20, 2, 20, 4)
    a.rect('a', 9, 31, 31, 31).dots('d', *[(x, 32) for x in range(11, 30, 4)])
    return a


def the_gate(f):
    a = Art()
    a.shade(box(5, 31, 35, 34), 'LKJI').shade(box(7, 28, 33, 31), 'cbaI')
    a.shade(poly((8, 29), (8, 11), (12, 4), (20, 0), (28, 4), (32, 11), (32, 29)), 'dcba')
    door = (ell(12, 6, 28, 26) & box(0, 0, 39, 16)) | box(12, 16, 28, 29)
    a.flat(door, 'I', line='k')
    a.shade({p for p in door if p[0] < 19 - (p[1] > 20)}, 'LKJJ', line=None).shade({p for p in door if p[0] > 22 + (p[1] > 20)}, 'KJJI', line=None)
    slit = {p for p in door if 19 - (p[1] > 20) <= p[0] <= 22 + (p[1] > 20)}
    a.flat(slit, 'M').flat({p for p in slit if 20 <= p[0] <= 21}, 'W')
    for y in (13, 18, 23, 27):
        a.dots('I', (14, y), (15, y), (16, y), (25, y), (26, y))
    a.dots('r', (16, 20), (16, 21), (25, 20), (25, 21))
    # a shut eye over the door
    a.dots('k', (17, 3), (18, 4), (19, 4), (20, 4), (21, 4), (22, 4), (23, 3), (18, 6), (20, 6), (22, 6))
    for i, y in enumerate((11, 16, 21, 26)):
        lit = (i + f) % 4 == 0
        a.dots('M' if lit else 'a', (10, y), (30, y)).dots('W' if lit else 'a', (10, y + 1), (30, y + 1))
    a.ground(poly((17, 32), (24, 32), (29, 38), (12, 38)), 'M', dither=True)
    a.rect('M', 18, 29, 23, 34).rect('W', 20, 29, 21, 33)
    return a


def the_well(f):
    a = Art()
    a.shade(ell(5, 12, 35, 35), 'dcba')
    rings = (((8, 14, 32, 33), 'L'), ((9, 16, 31, 33), 'K'), ((11, 18, 29, 33), 'J'), ((13, 20, 27, 33), 'I'), ((15, 23, 25, 33), 'k'))
    for box_, c in rings:
        a.flat(ell(*box_), c)
    for y0, y1, xs in ((13, 14, (14, 20, 26)), (17, 18, (8, 32)), (28, 29, (8, 32)), (33, 34, (13, 20, 27))):
        for x in xs:
            a.dots('a', (x, y0), (x, y1))
    for x, y in ((12, 21), (28, 21), (16, 18), (24, 18)):
        a.dots('L', (x, y), (x + 1, y))
    a.flat(ell(18, 27, 22, 30), 'M' if f in (1, 2) else 'L').dots('W', *([(20, 28), (19, 28)] if f in (1, 2) else [(20, 28)]))
    # four standing stones keep watch
    for x, y, h in ((7, 15, 8), (32, 15, 8), (13, 10, 7), (27, 10, 7)):
        a.shade(box(x - 1, y - h + 2, x + 2, y + 2), 'dcba').dots('M', (x, y - h + 5))
    a.shade(box(3, 25, 7, 33), 'dcba').dots('M', (5, 28)).shade(box(33, 25, 37, 33), 'dcba').dots('M', (35, 28))
    return a


def rootway(f):
    a = Art()
    a.ground(poly((17, 24), (23, 24), (28, 36), (12, 36)), '9').ground(poly((18, 26), (22, 26), (24, 36), (16, 36)), 'C', dither=True)
    for pts, r in (([(16, 15), (10, 21), (8, 28), (5, 33)], 2.6), ([(24, 15), (30, 21), (32, 28), (35, 33)], 2.6), ([(17, 14), (13, 22), (13, 28), (11, 34)], 2.3), ([(23, 14), (27, 22), (27, 28), (29, 34)], 2.3)):
        a.shade(tube(pts, r, 1.2), 'BOON')
    a.shade(poly((13, 17), (15, 7), (25, 7), (27, 17), (24, 20), (20, 17), (16, 20)), 'BOON')
    a.flat(line((17, 9), (16, 16)), 'N').flat(line((21, 9), (21, 15)), 'N').flat(line((24, 9), (25, 16)), 'N')
    for x0, y0, x1, y1 in ((22, 3, 34, 13), (6, 3, 18, 13), (12, 0, 28, 11)):
        a.shade(ell(x0, y0, x1, y1), 'xvut')
    a.dots('x', (10, 6), (14, 4), (17, 3), (22, 2), (27, 6), (12, 8)).dots('t', (13, 10), (20, 8), (24, 9), (29, 10), (17, 9), (31, 8), (9, 10))
    a.dots('v', (22, 6), (25, 5), (30, 6), (16, 6))
    a.light('l', (15 + f, 23 - f % 2), (24 - f, 27 + f % 2))
    return a


def greywater(f):
    a = Art()
    a.shade(ell(6, 19, 35, 35), 'dccb')
    a.flat(ell(8, 21, 33, 33), 'b').flat(ell(10, 22, 32, 31), 'c').flat(ell(15, 23, 30, 28), 'd')
    a.dots('W', *[(17 + (i * 4 + f) % 13, 24 + i) for i in range(3)])
    for x, y in ((14, 30), (27, 30), (22, 28)):
        a.rect('u', x, y, x + 3, y).dots('v', (x + 1, y), (x, y))
    a.dots('j', (15, 29), (28, 29)).dots('W', (16, 29))
    a.shade(tube([(10, 27), (11, 18), (14, 10)], 2.2, 1.4), 'BOON')
    a.shade(ell(6, 3, 24, 14), 'xvut')
    for i, (x, n) in enumerate(((6, 11), (8, 15), (11, 9), (14, 13), (17, 10), (20, 14), (22, 10), (24, 6))):
        sway = 1 if (f + i) % 4 == 0 else 0
        a.flat({(x + (sway if y > 9 + n - 3 else 0), y) for y in range(9, 9 + n)}, 'v' if i % 2 else 'u').flat({(x + 1, y) for y in range(10, 7 + n)}, 't')
    a.dots('x', (10, 5), (13, 4), (16, 5), (9, 7))
    a.shade(box(30, 15, 33, 23), 'dcba').shade(poly((25, 21), (26, 17), (28, 17), (29, 21)), 'dcba')
    return a


def thornmere(f):
    """Woody briars closing over a black lake. The spikes are bone."""
    a = Art()
    a.ground(ell(4, 16, 36, 37), 's')
    a.flat(ell(9, 19, 31, 34), '5', line='k').flat(ell(11, 20, 29, 32), '0').dots('6', *[(14 + (i * 5 + f * 2) % 13, 24 + i * 2) for i in range(3)])
    a.dots('M', (18, 27), (22, 27)) if f != 3 else a.dots('5', (18, 27), (22, 27))
    canes = (([(6, 34), (4, 20), (13, 8), (27, 7)], 2.1), ([(34, 34), (36, 20), (28, 9), (14, 5)], 2.1), ([(3, 31), (9, 18), (20, 14), (32, 19)], 1.6), ([(37, 31), (30, 17), (20, 11), (9, 16)], 1.6))
    for pts, r in canes:
        a.shade(tube(pts, r, .8), 'BOON')
    spikes = ((5, 27, -4, -2), (4, 19, -4, -3), (8, 12, -4, -4), (15, 8, -2, -5), (35, 27, 4, -2), (36, 19, 4, -3), (32, 12, 4, -4), (25, 7, 2, -5), (20, 13, 0, 5), (12, 17, 1, 5), (28, 17, -1, 5))
    for x, y, dx, dy in spikes:
        wide = (1, 0) if abs(dy) > abs(dx) else (0, 1)
        a.shade(poly((x - wide[0], y - wide[1]), (x + dx, y + dy), (x + wide[0], y + wide[1])), 'WWdc')
    for x, y in ((9, 22), (31, 23), (20, 5)):
        a.shade(ell(x - 2, y - 2, x + 1, y + 1), 'jPnn')
    a.rows(9, 32, ['kvvk....', 'vxvuk...']).rows(25, 32, ['...kvvk.', '..kvxvuk'])
    return a


def high_bough(f):
    a = Art()
    a.shade(poly((16, 34), (18, 24), (17, 12), (23, 12), (22, 24), (25, 34)), 'BOON')
    a.flat(line((20, 14), (19, 32)), 'N').shade(tube([(18, 33), (13, 35)], 1.6, .8), 'BOON').shade(tube([(22, 33), (28, 35)], 1.6, .8), 'BOON')
    a.shade(tube([(20, 25), (13, 21)], 1.4), 'BOON').shade(tube([(21, 22), (28, 19)], 1.4), 'BOON')
    for x0, y0, x1, y1 in ((5, 13, 18, 23), (23, 11, 36, 21), (8, 4, 21, 15), (20, 2, 33, 13), (13, -3, 28, 9)):
        a.shade(ell(x0, max(0, y0), x1, y1), 'xvut')
    a.dots('x', (9, 15), (12, 7), (17, 2), (24, 5), (27, 13), (20, 3)).dots('t', (14, 19), (17, 12), (29, 9), (31, 17), (24, 7), (10, 19), (19, 7))
    for x, y in ((9, 22), (27, 20)):
        a.shade(box(x - 1, y + 3, x + 6, y + 4), 'BOON').shade(box(x, y - 1, x + 5, y + 3), 'BOON').shade(poly((x - 1, y - 1), (x + 2, y - 5), (x + 3, y - 5), (x + 6, y - 1)), 'Pnnm')
        a.rect('l' if (f + x) % 4 else 'q', x + 2, y + 1, x + 3, y + 2)
    for x in range(15, 27):
        a.dots('N' if x % 2 else 'B', (x, 26 + (1 if 18 < x < 23 else 0)))
    a.rect('k', 18, 30, 21, 33).rect('q', 19, 31, 20, 33)
    return a


def saltgate(f):
    a = Art()
    a.shade(box(11, 17, 29, 32), 'WWdc')
    for y, off in ((20, 0), (24, 2), (28, 0)):
        for x in range(13 + off, 29, 5):
            a.dots('c', (x, y), (x + 1, y))
    for x in (12, 16, 20, 24, 28):
        a.shade(box(x - 1, 14, x + 1, 17), 'WWdc')
    for x in (9, 31):
        a.shade(box(x - 4, 11, x + 4, 33), 'WWdc').shade(box(x - 5, 8, x + 5, 12), 'WWdc')
        for i in (-5, -1, 3):
            a.shade(box(x + i, 5, x + i + 2, 8), 'WWdc')
        a.rect('k', x - 1, 16, x, 20).rect('c', x - 3, 25, x - 2, 25).rect('c', x + 1, 22, x + 2, 22).rect('c', x, 29, x + 1, 29)
        a.rect('B', x - 4, 13, x + 4, 13)
    a.flat(ell(15, 19, 25, 40) & box(0, 0, 39, 33), 'B', line='k').flat(ell(16, 20, 24, 40) & box(0, 0, 39, 33), 'k')
    for x in (18, 20, 22):
        a.rect('A', x, 21, x, 25)
    a.flat({(x, 24) for x in range(17, 24)}, 'A')
    a.shade(poly((3, 34), (6, 29), (9, 34)), 'WWdc').shade(poly((31, 34), (34, 30), (37, 34)), 'WWdc')
    a.ground(poly((16, 34), (24, 34), (26, 37), (14, 37)), 'D')
    return a


def long_noon(f):
    a = Art()
    a.shade(ell(4, 17, 36, 36), 'DCBA')
    a.flat(ell(6, 18, 34, 33), 'D', line='A').flat(ell(9, 20, 31, 31), 'C').flat(ell(10, 20, 30, 30), 'D')
    for x, y in ((20, 19), (28, 20), (32, 25), (28, 31), (20, 32), (12, 31), (8, 25), (12, 20)):
        a.dots('A', (x, y), (x + 1, y)).dots('A', (x, y + 1))
    a.flat(poly((20, 26), (30, 27), (33, 29), (22, 29)), 'A')
    a.shade(poly((14, 27), (18, 4), (20, 2), (22, 4), (25, 27), (20, 30)), 'WDCB')
    a.flat(poly((20, 3), (22, 5), (25, 27), (20, 30)), 'B').flat(line((20, 3), (20, 29)), 'A')
    a.shade(poly((17, 8), (18, 4), (20, 1), (22, 4), (23, 8), (20, 9)), 'WlrC')
    a.dots('A', (18, 13), (17, 14), (18, 15), (17, 19), (18, 19), (16, 22), (17, 23), (18, 22))
    if f in (1, 2):
        a.light('W', (20, 1), (19, 1), (21, 1), (20, 0), (20, 2))
    return a


def sunfall(f):
    """A black sun, half sunk. The rim is still white-hot."""
    a = Art()
    a.shade(ell(3, 24, 37, 36), 'DCBA')
    for i, deg in enumerate(range(180, 361, 20)):
        c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
        far, nx, ny = 19 if i % 2 else 15, -s * 2.8, c * 2.8
        a.shade(poly((round(20 + c * 10 + nx), round(24 + s * 10 + ny)), (round(20 + c * far), round(24 + s * far)), (round(20 + c * 10 - nx), round(24 + s * 10 - ny))), 'lrqo')
    above = box(0, 0, 39, 31)
    a.flat(ell(9, 12, 31, 34) & above, 'q', line='k').flat(ell(10, 13, 30, 33) & above, 'r').flat(ell(11, 14, 29, 32) & above, 'W')
    a.flat(ell(13, 16, 27, 31) & above, 'n').flat(ell(14, 17, 27, 31) & above, 'k')
    cracks = line((16, 18), (18, 22), (17, 25), (20, 28)) | line((18, 22), (22, 21), (24, 24)) | line((22, 21), (23, 18))
    a.flat(cracks, 'q' if f % 2 else 'o').dots('r' if f % 2 else 'q', (18, 22), (22, 21))
    a.shade(poly((3, 35), (7, 29), (13, 31), (20, 30), (27, 31), (33, 28), (37, 35)), 'DCBB')
    a.flat(line((8, 32), (14, 33)), 'B').flat(line((24, 33), (32, 32)), 'B').dots('r', (15, 31), (18, 30), (22, 30), (25, 31))
    a.light('r', *[(8 + (i * 6 + f) % 25, 8 - (i * 5 + f * 2) % 8) for i in range(4)])
    return a


def dry_court(f):
    a = Art()
    a.shade(poly((7, 21), (33, 21), (38, 35), (2, 35)), 'DCBA')
    for x0, x1 in ((13, 9), (27, 31)):
        a.flat(line((x0, 24), (x1, 34)), 'B')
    a.shade(box(3, 3, 14, 6), 'WDCB').shade(poly((27, 5), (37, 3), (37, 6), (28, 8)), 'WDCB')
    for x, top in ((5, 7), (12, 7), (28, 11), (35, 7)):
        a.shade(box(x - 1, top, x + 2, 23), 'WDCB').shade(box(x - 2, 23, x + 3, 25), 'WDCB')
        a.dots('B', (x, top + 4), (x + 1, top + 9), (x, top + 12))
    # the empty seat
    a.shade(poly((16, 25), (16, 8), (20, 3), (24, 8), (24, 25)), 'WDCB').flat(poly((18, 20), (18, 9), (20, 7), (22, 9), (22, 20)), 'A').flat(poly((19, 19), (19, 10), (20, 9), (21, 10), (21, 19)), 'N')
    a.dots('r', (20, 5), (20, 4)).shade(box(14, 17, 16, 25), 'WDCB').shade(box(24, 17, 26, 25), 'WDCB').shade(box(15, 21, 25, 26), 'DCBA')
    a.shade(box(12, 27, 28, 29), 'WDCB').shade(box(10, 30, 30, 32), 'WDCB')
    a.shade(tube([(31, 31), (35, 33)], 1.6), 'WDCB').shade(box(4, 30, 7, 33), 'WDCB')
    return a


LANDMARKS = {
    'signal-hill': signal_hill, 'arclight': arclight, 'switchyard': switchyard, 'lowtown': lowtown,
    'kilnmouth': kilnmouth, 'ashfall': ashfall, 'blackvent': blackvent, 'ember-coast': ember_coast,
    'tidewall': tidewall, 'drowned-market': drowned_market, 'lantern-reef': lantern_reef,
    'mirrorpan': mirrorpan, 'shatterline': shatterline, 'quiet-furnace': quiet_furnace,
    'the-gate': the_gate, 'the-well': the_well,
    'rootway': rootway, 'greywater': greywater, 'thornmere': thornmere, 'high-bough': high_bough,
    'saltgate': saltgate, 'long-noon': long_noon, 'sunfall': sunfall, 'dry-court': dry_court,
}

SAILS = {'signal-hill': 'P', 'kilnmouth': 'P', 'lantern-reef': 'l', 'quiet-furnace': 'l', 'high-bough': 'i', 'dry-court': 'i'}


def harbours(ground, f):
    """A jetty and a boat at each ferry end. Both ends of a route fly the same sail."""
    out = []
    for key, (x, y) in layout['harbours'].items():
        a = Art()
        east = x > W // 2
        land = next((d for d in range(1, 14) if ground.owner.get((x - d if east else x + d, y + 3))), 6)
        a.rect('O', 20, 24, 20 + land, 25)
        for i in range(0, land + 1, 2):
            a.dots('N', (20 + i, 24), (20 + i, 26))
        bob = (0, 0, 1, 1)[f]
        c = SAILS[key]
        a.rows(16, 15 + bob, ['...k....', '..Wk....', '.WWkcc..', 'W%sWk%s%s.' % (c, c, c), '%s%s%sk%s%s%s' % (c, c, c, c, c, c), '...k....', 'BBBBBBB.', '.ONNNO..'])
        pixels = a.pixels()
        if east:
            pixels = {(40 - px, py): v for (px, py), v in pixels.items()}
        out.append((y, x - 20, y - 21, pixels))
    return out


def serpent(f):
    """Something in the southern strait."""
    a = Art()
    dip = (0, 1, 1, 0)[f]
    for x, r, d in ((34, 3, 1 - dip), (26, 5, dip)):
        a.shade({(px, py) for px, py in ell(x - r, 24 - r + d, x + r, 34) if py <= 27}, '6510')
        a.shade(poly((x - 1, 23 - r + d), (x + 1, 20 - r + d), (x + 2, 24 - r + d)), 'jPnn')
    a.shade(tube([(15, 28), (17, 21 + dip), (14, 14 + dip), (11, 11 + dip)], 3.4, 2.4), '6510')
    for x, y in ((18, 15), (20, 19), (19, 11)):
        a.shade(poly((x - 1, y - 1 + dip), (x + 3, y - 2 + dip), (x, y + 2 + dip)), 'jPnn')
    a.rows(1, 5 + dip, ['...........kk.kk', '.........kk6kW6k', '.....kkkk6666kk.', '..kkk66666661k..', '.k6666666rk611k.', 'k6k66666lrk6511k', 'k666666666665555', '.kWkWk66666511k.', '..k.kPkkk66511k.', '...kWkkW666511k.', '....k66666511k..', '.....kkkkkk11k..'])
    a.ground({(x, 28) for x in range(8, 39)}, '4', dither=True).ground({(x, 29) for x in range(10, 38, 3)}, '3')
    return [(500, 138, 345, {p: c for p, c in a.pixels().items() if p[1] <= 29 and not (c == 'k' and p[1] > 27)})]


def bridges(ground):
    """A plank bridge with stone ends for every crossing to an island."""
    out = []
    for pair in sorted(BRIDGES):
        (x0, y0), (x1, y1) = crossing(ground.owner, *pair)
        n = math.dist((x0, y0), (x1, y1))
        ux, uy = (x1 - x0) / n, (y1 - y0) / n
        g, shadow = {}, {}
        for i in range(-6, round(n * 2) + 7):
            t = i / 2
            for j in range(-6, 7):
                w = j / 2
                p = (round(x0 + ux * t - uy * w), round(y0 + uy * t + ux * w))
                rail = abs(w) > 1.6
                g[p] = min(g.get(p, (9, '')), (abs(w), 'k' if abs(w) > 2.4 else 'B' if rail else 'N' if int(t) % 3 == 0 else 'O'))
                shadow[p[0] + 1, p[1] + 2] = '0'
        pixels = {p: c for p, c in shadow.items() if p not in ground.owner}
        pixels.update({p: c for p, (_, c) in g.items()})
        for t in (-2, n + 2):
            for side in (-3, 3):
                px, py = round(x0 + ux * t - uy * side), round(y0 + uy * t + ux * side)
                for dx in range(-2, 3):
                    for dy in range(-4, 2):
                        edge = dx in (-2, 2) or dy in (-4, 1)
                        pixels[px + dx, py + dy] = 'k' if edge else 'W' if dy == -3 else 'd' if dx < 1 else 'b'
        out.append((-1, 0, 0, pixels))
    return out
