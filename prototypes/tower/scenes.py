"""Paints the wizard's home from Ryan's sketch of 2026-12-26 with the world map's tools and palette: the main view, the farm, the lab, the forest and the lake.

Usage: /opt/hermes/.venv/bin/python prototypes/tower/scenes.py     Writes PNGs into prototypes/tower/art/, one native pixel per pixel.
Each scene is 132 wide, like the turf war's places. Things that move (creatures, bubbles, smoke) are drawn by the page, not here.
"""
import math
import sys
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / 'world'))
sys.path.insert(0, str(HERE.parent / 'look'))  # first, because world/ has a paint.py too
import paint  # noqa: E402  (sets the canvas size)
from art import Art, Size, box, ell, line, poly, tube, wave  # noqa: E402

W = 132
X0, X1 = 0, W  # the main view is painted wider, so a big phone has no bare edges
STONE, WOOD, LEAF, DARKLEAF = 'dcba', 'BOON', 'xvut', 'vuts'


def sky(g, h, tones, stars=0):
    """Dithered bands, dusk above the hills."""
    for y in range(h):
        for x in range(X0, X1):
            v = y / h * (len(tones) - 1)
            i, f = int(v), v - int(v)
            g[x, y] = tones[min(len(tones) - 1, i + (1 if f > .75 or f > .5 and (x + y) % 2 or f > .25 and x % 2 == 0 and y % 2 == 0 else 0))]
    for i in range(stars):
        g[int(wave(i, 1, 31) * W), int(wave(i, 2, 32) * h * .6)] = 'W' if i % 3 == 0 else 'h'


def hills(g, y0, amp, c, edge, seed, to):
    for x in range(X0, X1):
        top = round(y0 - amp * (math.sin(x / 17 + seed) * .6 + math.sin(x / 7 + seed * 2) * .25) - 2 * wave(x // 3, 0, seed))
        for y in range(top, to):
            g[x, y] = edge if y == top else c


def meadow(g, top, bottom, seed=1):
    """Grass with clumps and bare patches, never an even sprinkle."""
    for y in range(top, bottom):
        for x in range(X0, X1):
            n = math.sin(x / 13 + seed) + math.sin(y / 5 + x / 29) + math.sin((x + y) / 21)
            g[x, y] = 'v' if n > 1.75 and (x + y) % 2 else 'u' if n > -1.3 else 't' if (x + y) % 2 or n < -1.8 else 'u'
    for i in range(W * (bottom - top) // 95):
        x, y = int(wave(i, 3, seed) * W), top + int(wave(i, 4, seed) * (bottom - top - 2))
        if wave(x // 22, y // 16, seed) > .45:
            for q, c in (((x, y), 'x'), ((x + 1, y + 1), 'v'), ((x - 1, y + 1), 't')):
                if q in g and q[1] >= top:
                    g[q] = c


def put(g, a, dx=0, dy=0):
    for (x, y), c in a.pixels().items():
        if (x + dx, y + dy) in g:
            g[x + dx, y + dy] = c


def shadow(g, x0, x1, y, h=2):
    for y1 in range(y, y + h):
        for x in range(x0 + (y1 - y) * 2, x1 + 1 + (y1 - y) * 2):
            if (x, y1) in g and ((x + y1) % 2 or y1 == y):
                g[x, y1] = 's'


def tree(a, x, foot, size, ramp=LEAF, trunk=True):
    """A round crown of three clumps on a visible trunk."""
    r = size
    if trunk:
        a.shade(box(x - max(1, r // 6), foot - r, x + max(1, r // 6), foot), WOOD)
    crown = ell(x - r, foot - r * 3, x + r, foot - r) | ell(x - round(r * 1.25), foot - round(r * 2.3), x, foot - round(r * .8)) | ell(x, foot - round(r * 2.4), x + round(r * 1.25), foot - round(r * .8))
    a.shade(crown, ramp)
    a.dots(ramp[0], *[p for p in crown if wave(*p, 9) > .93 and (p[0] - x) + (p[1] - foot + 2 * r) < 0]).dots(ramp[3], *[p for p in crown if wave(*p, 8) > .9 and (p[0] - x) + (p[1] - foot + 2 * r) > 0])


def pine(a, x, foot, size, ramp=DARKLEAF):
    a.shade(box(x, foot - 3, x + 1, foot), WOOD)
    for i in range(3):
        w, y = round(size * (1 - i * .27)), foot - 3 - i * round(size * .75)
        a.shade(poly((x - w, y), (x, y - round(size * 1.1)), (x + 1, y - round(size * 1.1)), (x + w + 1, y)), ramp)


def reeds(a, x, y, n=3):
    for i in range(n):
        a.flat(box(x + i * 2, y - 5 - (i * 5) % 4, x + i * 2, y), 'u').dots('O', (x + i * 2, y - 6 - (i * 5) % 4), (x + i * 2, y - 7 - (i * 5) % 4))


def road(g, top, bottom, seed=4):
    """Trodden earth with cart ruts."""
    for x in range(X0, X1):
        t, b = top + round(1.4 * math.sin(x / 11 + seed)), bottom + round(1.2 * math.sin(x / 15 + seed * 2))
        for y in range(t, b + 1):
            if (x, y) in g:
                rut = y in (t + 4, b - 3) and wave(x // 5, y, seed) > .3
                g[x, y] = 'N' if y in (t, b) else 'C' if y == t + 1 else 'O' if rut else 'B'
        if x % 9 == 4 and wave(x, 1, seed) > .35:
            for q in ((x, t + 2), (x + 1, t + 2)):
                if q in g:
                    g[q] = 'D'


def path(g, pts, r=2):
    for x, y in tube(pts, r):
        if (x, y) in g:
            g[x, y] = 'O' if (x, y + 1) not in tube(pts, r) else 'B'


def slates(a, body, ramp, step=3):
    """A roof: shaded, then rows of overlapping slates."""
    a.shade(body, ramp)
    a.flat({(x, y) for x, y in body if y % step == 0 and (x + (y // step) * 2) % 4 != 0 and (x, y - 1) in body and (x, y + 1) in body}, ramp[2])


def window(a, x, y, lit=True, w=2, h=4):
    a.flat(box(x - 1, y - 1, x + w, y + h), 'a').flat(box(x, y, x + w - 1, y + h - 1), 'r' if lit else 'e')
    if lit:
        a.dots('W', (x, y))


# --- the main view -------------------------------------------------------------------------------------------------------

def tower(a):
    """Ryan's tower: a wide battlemented head on a narrower shaft."""
    shaft = box(20, 52, 40, 112)
    a.shade(shaft, STONE)
    for j, y in enumerate(range(56, 112, 5)):
        a.flat({(x, y) for x in range(21, 40)}, 'b')
        a.dots('b', *[(x, y + k) for x in range(24 + (j % 2) * 4, 40, 8) for k in (1, 2, 3)])
    a.flat(box(37, 53, 40, 112), 'b').flat(box(39, 53, 40, 112), 'a')
    a.shade(poly((14, 48), (46, 48), (40, 55), (20, 55)), 'cbaa')
    head = box(13, 30, 47, 48)
    a.shade(head, STONE)
    for x in (13, 22, 31, 40):
        a.shade(box(x, 23, x + 7, 31), STONE)
    for j, y in enumerate((35, 40, 45)):
        a.flat({(x, y) for x in range(14, 46)}, 'b').dots('b', *[(x, y + k) for x in range(18 + (j % 2) * 4, 46, 8) for k in (1, 2, 3)])
    a.flat(box(44, 31, 47, 48), 'b')
    for x in (20, 29, 38):
        window(a, x, 36, True, 3, 6)
    window(a, 28, 62, True, 3, 6)
    window(a, 28, 79, False, 3, 5)
    # the lab door
    a.shade(ell(23, 94, 37, 112) | box(23, 102, 37, 112), 'cbaa').flat(ell(25, 96, 35, 112) | box(25, 103, 35, 112), 'N').flat(box(30, 97, 30, 112), 'k').dots('r', (32, 105), (28, 105))
    for y in (100, 108):
        a.flat(box(25, y, 35, y), 'A')
    # a banner with a flask on it
    a.shade(poly((42, 53), (50, 53), (50, 69), (46, 66), (42, 69)), 'jPnm').dots('W', (46, 56), (46, 57), (45, 58), (47, 58), (44, 59), (48, 59), (44, 60), (45, 61), (46, 61), (47, 61), (48, 60)).dots('i', (45, 60), (46, 60), (47, 60), (46, 59))
    # ivy
    for x, y, r in ((19, 108, 3), (21, 103, 2), (19, 98, 2), (22, 110, 3), (20, 92, 1)):
        a.shade(ell(x - r, y - r, x + r, y + r), DARKLEAF)


def spire(a):
    """The pointed roof behind the battlements, with a weather moon."""
    slates(a, poly((17, 26), (30, 3), (31, 3), (44, 26)), 'hgfe')
    a.flat(box(30, 0, 31, 4), 'C').dots('r', (32, 0), (33, 1), (33, 2), (32, 3))


def apothecary(a):
    """The lean-to against the tower: a sloping roof, a lit counter and bottles for sale."""
    a.shade(box(41, 88, 69, 112), 'CBAN')
    for x in (41, 55, 68):
        a.shade(box(x, 86, x + 1, 112), 'ONNN')
    slates(a, poly((39, 72), (43, 70), (75, 86), (75, 90), (39, 80)), 'pone')
    a.flat(box(44, 92, 53, 103), 'k').flat(box(45, 93, 52, 102), 'q').flat(box(45, 93, 52, 97), 'r')
    for x, c in ((45, 'i'), (48, 'j'), (51, 'v')):
        a.flat(box(x, 99, x + 1, 102), c).dots('W', (x, 99)).dots('d', (x, 98))
    a.shade(box(42, 103, 55, 105), WOOD)
    a.shade(box(58, 95, 66, 112), 'ONNN').dots('r', (64, 104)).flat(box(62, 96, 62, 111), 'm')
    # the hanging sign
    a.flat(box(70, 92, 78, 92), 'N').flat(box(73, 93, 73, 94), 'k').shade(box(70, 95, 77, 103), 'DCBA')
    a.dots('t', (73, 97), (74, 97), (73, 98), (74, 98), (72, 99), (73, 99), (74, 99), (75, 99), (72, 100), (75, 100), (72, 101), (73, 101), (74, 101), (75, 101)).dots('v', (73, 100), (74, 100))
    a.shade(box(44, 109, 49, 113), WOOD).shade(ell(43, 105, 50, 110), LEAF).dots('j', (45, 106), (48, 107)).dots('l', (47, 105))


def barn(a):
    """The farm: a barn with a big gambrel roof, and its fence."""
    a.shade(box(88, 128, 119, 146), 'oonn')
    for x in range(91, 119, 4):
        a.flat(box(x, 129, x, 146), 'n')
    slates(a, poly((83, 130), (89, 117), (97, 111), (110, 111), (118, 117), (124, 130)), 'CBAN', 4)
    a.flat(line((83, 130), (124, 130)), 'N')
    a.shade(box(97, 132, 110, 146), 'WdNN').flat(box(98, 133, 109, 146), 'N').flat(line((98, 133), (109, 146)) | line((109, 133), (98, 146)), 'd').flat(box(103, 133, 104, 146), 'd')
    a.flat(box(100, 119, 107, 125), 'k').flat(box(101, 120, 106, 125), 'r').flat(box(101, 123, 106, 125), 'C')
    for y in (139, 143):
        a.shade(box(64, y, 88, y + 1), WOOD)
    for x in (65, 74, 83):
        a.shade(box(x, 135, x + 2, 148), WOOD)
    a.shade(ell(121, 138, 130, 147), 'DCBA').flat(box(122, 142, 129, 142), 'B')


TOP, FOOT = 34, 24  # spare sky and grass, so a tall phone is filled and a short one crops them
SIDE = 12
STAND = 13  # the tower stands this far right, which leaves the lake in view


def home():
    """Everything is planned on 132 x 190 and moved down by TOP; the page crops what a screen has no room for."""
    global X0, X1
    X0, X1 = -SIDE, W + SIDE
    g = {}
    sky(g, 62 + TOP, 'eeffEFGj', 24)
    g = {(x, y - TOP): c for (x, y), c in g.items()}
    moon = ell(104, 6, 118, 20) - ell(109, 3, 121, 15)
    for q in moon:
        g[q] = 'l'
    hills(g, 46, 6, 'E', 'F', 2, 62)
    hills(g, 54, 5, 't', 'u', 5, 64)
    meadow(g, 58, 190 + FOOT, 1)
    water = {(x, y) for x, y in ell(0, 60, 80, 94) | {(x, y) for x in range(-SIDE, 41) for y in range(62, 91)}} - {(x, y) for x in range(41) for y in range(56, 63) if y < 61 + x // 14}
    for x, y in water:
        rim = y > 66 and ((x, y + 1) not in water or (x + 1, y) not in water)
        far = (x, y - 1) not in water
        g[x, y] = '9' if rim else 't' if far else '7' if math.sin(y * 1.3 + math.sin(x / 6) * 1.5) > .82 else '3' if y < 74 else '2'
    a = Art()
    a.shade(box(2, 80, 17, 82), WOOD)
    for x in (4, 15):
        a.shade(box(x, 83, x + 1, 87), 'ONNN')
    reeds(a, 21, 93, 3)
    put(g, a)
    a = Art()
    for x, f, z in ((94, 72, 8), (106, 68, 9), (119, 70, 9), (130, 69, 9)):
        pine(a, x, f, z, 'utss')
    put(g, a)
    a = Art()
    for x, f, z, ramp in ((127, 88, 8, DARKLEAF), (112, 86, 8, DARKLEAF), (103, 97, 8, LEAF), (120, 101, 10, LEAF)):
        shadow(g, x - z, x + z, f)
        tree(a, x, f, z, ramp)
    put(g, a)
    path(g, [(30 + STAND, 112), (34 + STAND, 130), (52, 146), (58, 162)], 2.2)
    path(g, [(62 + STAND, 112), (72, 126), (66, 144), (62, 162)], 2.2)
    path(g, [(112, 100), (102, 108), (86, 120), (72, 128)], 1.8)
    path(g, [(104, 146), (102, 154), (100, 162)], 2.4)
    path(g, [(12, 96), (18, 112), (32, 128), (46, 140)], 1.8)
    shadow(g, 20 + STAND, 72 + STAND, 112, 3)
    for draw in ((spire,), (tower, apothecary)):
        a = Art()
        for fn in draw:
            fn(a)
        put(g, a, STAND)
    a = Art()
    shadow(g, 86, 124, 146, 3)
    barn(a)
    put(g, a)
    road(g, 160, 177)
    a = Art()
    a.shade(box(118, 150, 119, 166), WOOD).shade(poly((112, 151), (126, 151), (130, 154), (126, 157), (112, 157)), 'DCBA').dots('n', *[(x, 154) for x in range(115, 125)], (122, 153), (122, 155), (123, 154))
    for x, y in ((8, 150), (13, 154), (78, 184), (28, 186), (112, 186), (50, 204), (120, 206)):
        a.shade(ell(x - 4, y - 3, x + 4, y + 2), LEAF).dots('j', (x - 1, y - 1)).dots('l', (x + 2, y))
    for x, y in ((8, 128), (56, 186), (94, 185), (14, 203), (90, 206)):
        a.shade(ell(x - 3, y - 2, x + 3, y + 2), STONE)
    put(g, a)
    X0, X1 = 0, W
    return {(x + SIDE, y + TOP): c for (x, y), c in g.items()}, 190 + TOP + FOOT


# --- the close-ups -------------------------------------------------------------------------------------------------------

def farm():
    """Furrows, a rail fence running up to the right as in the sketch, and rows of four crops."""
    g = {}
    sky(g, 34, 'EFGjq')
    hills(g, 26, 5, 'E', 'F', 3, 40)
    hills(g, 32, 4, 't', 'u', 1, 44)
    meadow(g, 36, 110, 3)
    for y in range(52, 104):
        for x in range(W):
            left = 6 - (y - 52) // 6
            if left <= x < 128 + (y - 52) // 8:
                row = (y - 52) % 13
                g[x, y] = 'N' if row in (0, 1) else 'A' if row in (2, 12) or wave(x, y, 4) > .93 else 'O' if row in (3, 4) else 'A' if (x + y) % 2 and row > 9 else 'O' if row < 8 else 'N' if wave(x // 2, y, 6) > .8 else 'A'
    a = Art()
    for i, x in enumerate(range(4, 132, 18)):  # the fence climbs to the right
        y = 48 - i * 2
        a.shade(box(x, y - 10, x + 2, y + 3), WOOD)
    for off in (-7, -2):
        a.flat(line((0, 49 + off), (131, 34 + off)) | line((0, 50 + off), (131, 35 + off)), 'O').flat(line((0, 49 + off), (131, 34 + off)), 'B')
    # a scarecrow in a wizard's hat
    a.shade(box(112, 38, 113, 58), WOOD).shade(box(105, 43, 120, 44), WOOD).shade(poly((107, 43), (118, 43), (120, 53), (105, 53)), 'hgfe').shade(ell(109, 34, 116, 41), 'DCBA').dots('k', (111, 37), (114, 37)).shade(poly((105, 35), (120, 35), (115, 32), (116, 23), (110, 32)), 'gffe').flat(box(109, 33, 115, 33), 'r')
    crops = (('sap', 58), ('salt', 71), ('sulphur', 84), ('quicksilver', 97))
    for j, (kind, y) in enumerate(crops):
        for i, x in enumerate(range(10 - j * 2, 128, 12)):
            if kind == 'sap':
                a.shade(ell(x - 3, y - 6, x + 3, y), LEAF).dots('q', (x, y - 3), (x + 2, y - 1))
            elif kind == 'salt':
                a.shade(poly((x - 3, y), (x - 2, y - 5), (x, y - 7), (x + 1, y - 4), (x + 3, y)), 'WHGF')
            elif kind == 'sulphur':
                a.flat(box(x, y - 5, x, y), 'u').shade(ell(x - 3, y - 9, x + 3, y - 4), 'lrqo')
            else:
                a.flat(line((x, y), (x - 3, y - 6)) | line((x, y), (x + 3, y - 6)), 'u').shade(ell(x - 2, y - 9, x + 2, y - 5), 'Wdcb').dots('i', (x + 1, y - 7))
    put(g, a)
    return g, 110


def flask(a, x, foot, r, neck, body='4'):
    """An empty round-bottomed flask; the page pours the colour in. Glass is an outline and a shine."""
    a.flat(ell(x - r, foot - 2 * r, x + r, foot), 'e', line='G').flat(box(x - 2, foot - 2 * r - neck, x + 2, foot - 2 * r + 1), 'e')
    a.flat(box(x - 3, foot - 2 * r - neck, x - 3, foot - 2 * r), 'G').flat(box(x + 3, foot - 2 * r - neck, x + 3, foot - 2 * r), 'G').flat(box(x - 4, foot - 2 * r - neck - 1, x + 4, foot - 2 * r - neck - 1), 'H')
    a.dots('W', (x - r + 3, foot - r - 3), (x - r + 3, foot - r - 2), (x - r + 4, foot - r - 5))


FLASKS = ((26, 88, 13, 12), (70, 84, 13, 14), (111, 90, 10, 0))  # x, foot, radius, neck: two that you fill and the one it drips into


def lab():
    """Inside the tower: a curved stone wall, shelves, an arched window, and two flasks piped into a third."""
    g = {}
    for y in range(120):
        for x in range(W):
            j, off = y // 8, (y // 8 % 2) * 7
            g[x, y] = 'I' if y % 8 == 7 or (x + off) % 14 == 13 else 'K' if wave((x + off) // 14, j, 2) > .8 and y % 8 == 0 else 'J'
    a = Art()
    # window with the moon
    a.shade(ell(54, 4, 80, 34) | box(54, 19, 80, 38), 'baaI').flat(ell(57, 7, 77, 34) | box(57, 19, 77, 36), 'f').flat(ell(67, 11, 75, 19), 'l').flat(ell(65, 10, 72, 17), 'f').dots('W', (60, 16), (63, 27), (73, 28), (61, 33)).flat(box(67, 7, 67, 36), 'a').flat(box(57, 23, 77, 23), 'a')
    # shelves with jars, left and right, as in the sketch
    for x0, x1, y in ((4, 44, 24), (4, 44, 44), (90, 128, 24), (90, 128, 44)):
        a.shade(box(x0, y, x1, y + 2), WOOD)
    jars = 'iqvjlHrMP3'
    for n, (x, y) in enumerate([(7 + i * 8, 23) for i in range(5)] + [(9 + i * 9, 43) for i in range(4)] + [(93 + i * 8, 23) for i in range(5)] + [(95 + i * 9, 43) for i in range(4)]):
        h = 5 + (n * 7) % 5
        if n % 5 == 3:
            for k, c in enumerate('nfAt'):
                a.shade(box(x + k * 2 - 1, y - 9 + k % 2, x + k * 2, y), c * 4)
            continue
        a.flat(box(x - 1, y - h, x + 3, y), 'e', line='k').flat(box(x - 1, y - h + 3, x + 3, y), jars[n % len(jars)]).dots('W', (x - 1, y - h + 1), (x - 1, y - h + 4)).flat(box(x, y - h - 2, x + 2, y - h - 1), 'O')
    # bench
    a.shade(box(0, 91, 131, 97), WOOD).flat(box(0, 93, 131, 93), 'O')
    for x in (6, 62, 120):
        a.shade(box(x, 98, x + 5, 119), 'ONNN')
    a.flat(box(12, 98, 61, 119), 'I').flat(box(68, 98, 119, 119), 'I')
    # burners and stands
    for x, foot in ((26, 88), (70, 84)):
        a.shade(box(x - 8, foot + 1, x + 8, foot + 2), STONE).shade(box(x - 7, foot + 3, x - 6, 90), STONE).shade(box(x + 6, foot + 3, x + 7, 90), STONE)
    # pipes: the first neck runs into the second's stand, the second into the round flask
    for pts in ([(30, 50), (47, 50), (47, 78), (56, 84)], [(74, 42), (111, 42), (111, 72)]):
        pipe = line(*pts)
        a.flat(pipe | {(x, y + 1) for x, y in pipe} | {(x + 1, y) for x, y in pipe}, 'c', line='k').flat(pipe, 'd')
    for x, foot, r, neck in FLASKS:
        flask(a, x, foot, r, neck)
    a.shade(box(101, 90, 121, 91), STONE)
    a.shade(box(48, 86, 53, 90), 'Wdcb').flat(box(50, 82, 51, 85), 'D').dots('q', (50, 81), (51, 81)).dots('r', (50, 80))
    put(g, a)
    return g, 120


def forest():
    """A hanging canopy and dark trunks, as scribbled in the sketch, with a lit clearing."""
    g = {}
    for y in range(120):
        for x in range(W):
            d = math.hypot((x - 74) / 1.25, y - 62)
            g[x, y] = 'x' if d < 9 else 'v' if d < 17 + (x + y) % 2 * 3 else 'u' if d < 31 + (x + y) % 2 * 4 else 't' if d < 47 + (x + y) % 2 * 4 else 's'
    for x0, w in ((38, 3), (54, 2), (92, 3), (104, 2)):
        for y in range(0, 82):
            for x in range(x0, x0 + w):
                g[x, y] = 't' if x == x0 else 's'
    for y in range(78, 120):
        for x in range(W):
            lit = math.hypot((x - 74) / 2.4, y - 88) < 13 + (x + y) % 2 * 3
            n = math.sin(x / 9) + math.sin(y / 3 + x / 17)
            g[x, y] = ('x' if wave(x // 2, y, 12) > .88 else 'v') if lit else 'u' if n > .4 or y < 80 else 't'
    path(g, [(74, 82), (70, 92), (58, 104), (50, 122)], 4)
    a = Art()
    for x, lean, r, foot in ((10, 3, 7, 116), (30, -2, 4, 98), (118, -4, 7, 114), (98, 2, 4, 96)):
        a.shade({p for p in tube([(x + lean, 6), (x, 50), (x - 1, foot - 8), (x + (2 if lean > 0 else -2), foot)], r * .7, r) if p[0] < W}, 'ONNm')
        for s in (-1, 1):
            a.shade(tube([(x + s * r * .5, foot - 5), (x + s * (r + 4), foot + 1)], 2.4, 1), 'ONNm')
        a.dots('N', (x - 1, 40), (x - 2, 46), (x + 1, 58), (x, 70))
    a.shade(ell(6, 60, 13, 70), 'ONNk').flat(ell(8, 62, 11, 68), 'k').dots('r', (9, 65), (11, 65))
    for i, (x, y, r) in enumerate(((2, 8, 17), (26, 4, 15), (50, 0, 14), (74, -3, 13), (98, 1, 15), (124, 6, 18), (14, 22, 11), (116, 24, 12), (40, 13, 9), (90, 14, 9))):
        leaf = {p for p in ell(max(0, x - r), max(0, y - r), min(W - 1, x + r), y + round(r * .8))}
        a.shade(leaf, DARKLEAF if i % 2 else 'utss')
        a.dots('v' if i % 2 else 'u', *[p for p in leaf if wave(*p, 7) > .9 and p[1] < y + r * .3])
    for x, n in ((22, 20), (46, 14), (84, 17), (108, 22), (63, 9)):
        a.flat(box(x, 14, x, 14 + n), 'u').dots('v', *[(x + (1 if k % 4 else -1), 14 + k) for k in range(3, n, 3)])
    for x, y in ((26, 108), (92, 104), (104, 110)):
        a.shade(box(x, y - 2, x + 1, y + 1), 'WWdc').shade(ell(x - 3, y - 6, x + 4, y - 2), 'jPnn').dots('W', (x - 1, y - 5), (x + 2, y - 4))
    for x, y in ((40, 112), (84, 114), (122, 118), (2, 118)):
        for k in (-4, -2, 0, 2, 4):
            a.flat(line((x, y), (x + k, y - 7 + abs(k))), 'v' if k < 1 else 'u')
    put(g, a)
    for i, (x, y) in enumerate(((60, 50), (88, 58), (78, 38), (66, 70), (96, 72), (50, 66))):
        g[x, y] = 'l' if i % 2 else 'W'
    return g, 120


def lake():
    """Still water under the moon, warm stones, a jetty."""
    g = {}
    sky(g, 40, 'eeffEF', 22)
    for q in ell(86, 6, 104, 24):
        g[q] = 'l'
    for q in ell(89, 9, 94, 13) | ell(97, 15, 100, 18):
        g[q] = 'D'
    hills(g, 34, 7, 'f', 'g', 4, 46)
    a = Art()
    for i in range(14):
        pine(a, 3 + i * 10, 47 - (i * 3) % 4, 6 + (i * 5) % 4, 'tsss')
    for x in range(W):
        for y in range(45, 120):
            v = math.sin(y * .9 + math.sin(x / 8) * 1.4 + x * .03)
            deep = (y - 45) / 40
            g[x, y] = '0' if y == 45 else ('4' if v > .93 else '3' if v > .72 else '2' if deep < .7 or v > -.4 else '1')
    for y in range(47, 92):
        w = 3 + (y - 47) // 5 + round(2 * math.sin(y * 1.7))
        for x in range(95 - w, 95 + w):
            if y % 3 != 1 and (x + y) % 3:
                g[x, y] = 'l' if abs(x - 95) < w * .5 else 'G'
    shore = {(x, y) for x in range(W) for y in range(120) if y > 98 + 5 * math.sin(x / 19 + 1) + 2 * math.sin(x / 6)}
    for x, y in shore:
        g[x, y] = 'W' if (x, y - 1) not in shore else '9' if (x, y - 3) not in shore else 'v' if wave(x // 2, y, 13) > .86 else 't' if wave(x // 3, y, 14) > .93 else 'u'
    put(g, a)
    a = Art()
    a.shade(poly((0, 82), (44, 82), (48, 87), (0, 87)), WOOD)
    for x in range(4, 46, 7):
        a.flat(box(x, 83, x, 86), 'N')
    for x in (12, 28, 42):
        a.shade(box(x, 88, x + 2, 97), 'ONNN')
    a.shade(box(40, 70, 41, 82), WOOD).shade(box(38, 64, 43, 70), 'baaa').flat(box(39, 65, 42, 69), 'r').dots('W', (40, 66), (40, 67))
    for x, y, r in ((64, 104, 6), (76, 108, 5), (122, 98, 8), (110, 104, 5)):
        a.shade(ell(x - r, y - round(r * .8), x + r, y + round(r * .5)), STONE)
    reeds(a, 86, 104, 4)
    reeds(a, 4, 112, 4)
    for x, y in ((62, 74), (78, 82), (112, 76)):
        a.shade(ell(x - 5, y - 1, x + 5, y + 2), 'vuut').dots('j', (x, y - 2), (x + 1, y - 2), (x, y - 1)).dots('W', (x, y - 3))
    put(g, a)
    return g, 120


def wizard():
    """The player: a hood, a beard of shadow, a staff with a light. Two frames, 40 x 48 like a creature's box."""
    a = Art()
    a.shade(poly((14, 46), (15, 26), (19, 20), (27, 20), (31, 26), (33, 46)), 'hgfe')
    a.flat(line((23, 27), (22, 46)), 'f').flat(line((27, 30), (29, 46)), 'f')
    a.shade(poly((15, 21), (17, 12), (22, 6), (30, 2), (28, 8), (31, 14), (31, 22), (27, 25), (19, 25)), 'hgfe')
    a.flat(ell(18, 13, 28, 23), 'I').dots('r', (21, 17), (25, 17)).dots('W', (21, 16), (25, 16))
    a.shade(poly((19, 21), (28, 21), (26, 30), (23, 34), (20, 29)), 'WWdc')
    a.flat(box(16, 34, 31, 35), 'C').dots('W', (23, 34)).dots('r', (24, 34))
    a.shade(tube([(17, 27), (12, 31), (9, 30)], 2.4, 1.8), 'hgfe').dots('D', (8, 30), (8, 29), (7, 30))
    a.shade(box(7, 10, 8, 46), WOOD)
    a.shade(ell(4, 4, 11, 11), '8765').dots('W', (6, 6), (7, 6))
    a.shade(tube([(30, 27), (34, 32), (33, 36)], 2.2, 1.6), 'hgfe')
    a.dots('r', (18, 40), (29, 42), (26, 38)).dots('N', *[(x, 47) for x in range(15, 21)], *[(x, 47) for x in range(26, 32)])
    return a


def save(name, g, h, w=W):
    paint.save(name, g, w, h, HERE / 'art')


if __name__ == '__main__':
    (HERE / 'art').mkdir(exist_ok=True)
    for fn in (home, farm, lab, forest, lake):
        g, h = fn()
        save(f'tower-{fn.__name__}', g, h, W + 2 * SIDE if fn is home else W)
    paint.save('tower-wizard', wizard().pixels(), 42, 50, HERE / 'art')
    Size.k = .55  # redrawn small, not shrunk
    paint.save('tower-wizard-small', wizard().pixels(), 24, 28, HERE / 'art')
    Size.k = 1.0
    print('painted 7')
