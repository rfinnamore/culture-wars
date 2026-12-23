"""Neon Grid: Omen, Ophan, Filament, Talaria."""
import json
import math
import pathlib

from pixels import N, Sprite, blob, box, ell, poly, tube

_moth = json.loads((pathlib.Path(__file__).parent / 'omen.json').read_text())
MOTH_GLITCH = _moth['pg']


def _tear(s):
    """Glitch damage: a few rows slip sideways and leave their colour behind."""
    for y, by in ((9, 2), (10, 2), (18, -3), (27, 3), (28, 3), (37, -2)):
        row = s.g[y]
        s.g[y] = [row[x - by] if 0 <= x - by < N else '.' for x in range(N)]
        for x in range(3 if by < 0 else 38, 9 if by < 0 else 45):
            if s.g[y][x] == '.':
                s.g[y][x] = 'x' if by < 0 else 'y'
    return s


def omen(o):
    s = Sprite()
    if o.glitch:
        # The approved Glitch kit from the Relay Moth proof: Error X, split signal, data cable, circuit traces.
        s.g = [list(r) for r in _moth['v']['glitch']]
        if o.blink:
            s.fill(box(15, 16, 19, 20), 'k'); s.fill(box(28, 16, 32, 20), 'k'); s.put(15, 18, ['xyxyx']); s.put(28, 18, ['yxyxy'])
        return s
    rows = _moth['v'][','.join((('loop', 'plume')[o.c], ('fork', 'ribbon')[o.t], ('bars', 'moons')[o.m]))]
    s.g = [list(r) for r in rows]
    # Empty the hood, then light the eyes.
    s.fill(box(14, 14, 33, 24), 'k', 'adefcgh')
    if o.f == 0:
        s.eyes(o.blink, (15, 15, ['hh.....', 'hgghh..', 'hgffggh', '.hgfkgh', '..hhhh.']), (26, 15, ['.....hh', '..hhggh', 'hggffgh', 'hgkfgh.', '.hhhh..']))
    else:
        s.eyes(o.blink, (16, 15, ['.hhh..', 'hgggh.', 'hgfkgh', 'hgkkgh', '.hhhh.']), (26, 15, ['..hhh.', '.hgggh', 'hgkfgh', 'hgkkgh', '.hhhh.']))
        s.put(17, 21, ['f............f', 'ff.f..ff..f.ff', '.ffffffffffff.', '...f.ff.ff.f..'][:3])
    # The bulb it took from the last street.
    s.put(20, 34, ['..kkkk..', '.kggggk.', 'kggffggk', 'kgffffgk', 'kggffggk', '.kggggk.', '..kssk..', '..ksrk..', '...kk...'])
    s.put(18, 36, ['kk', 'ack', 'kaak', '.kk.'], sym=True)
    return s


def ophan(o):
    s = Sprite()
    if o.t == 0:
        for x, y, c in ((34, 45, 'h'), (37, 43, 'g'), (40, 45, 'h'), (43, 41, 'g'), (45, 44, 'h'), (30, 46, 'g'), (46, 38, 'h'), (41, 47, 'h')):
            s.dots(c, (x, y))
    else:
        s.paint(poly((36, 38), (45, 40), (41, 42), (47, 47), (36, 44), (39, 42)), 'fggh')
    if o.c == 0:
        s.paint(poly((14, 8), (12, 3), (16, 5), (18, 0), (21, 3), (24, 0), (27, 3), (30, 0), (31, 5), (35, 3), (33, 9)), 'fggh')
    else:
        for x, y in ((23, 1), (12, 3), (34, 3)):
            s.put(x - 1, y - 1, ['.g.', 'gfg', '.g.']); s.dots('h', (x, y + 2), (x, y + 3))
    wheel = ell(3, 5, 44, 45)
    s.form(wheel - ell(11, 13, 36, 37))
    s.paint(ell(3, 5, 44, 45) - ell(5, 7, 42, 43), 'dacb', line=None)
    if o.m == 0:
        for t in range(22, 360, 45):
            u = math.radians(t)
            s.fill(tube([(23.5 + 13.5 * math.cos(u), 25 + 13 * math.sin(u)), (23.5 + 19 * math.cos(u), 25 + 18.5 * math.sin(u))], .5), 'b', 'dacb')
    else:
        for t in range(22, 360, 45):
            u = math.radians(t)
            x, y = round(23.5 + 16.5 * math.cos(u)), round(25 + 16 * math.sin(u))
            s.put(x - 1, y - 1, ['.k.', 'kgk', '.k.'])
    a = math.radians(-36)

    def tilt(rx, ry):
        return {(x, y) for x in range(N) for y in range(N)
                if (((x - 23.5) * math.cos(a) + (y - 25) * math.sin(a)) / rx) ** 2
                + ((-(x - 23.5) * math.sin(a) + (y - 25) * math.cos(a)) / ry) ** 2 <= 1}
    s.form(tilt(17.5, 10.5) - tilt(13, 6))
    # A flame that happens to look back at you.
    s.paint(poly((25, 10), (25, 15), (29, 20), (30, 27), (26, 33), (21, 33), (17, 27), (18, 21), (22, 17)), 'ghhh')
    s.fill(poly((24, 15), (27, 21), (28, 27), (25, 31), (22, 31), (20, 27), (20, 22)), 'g')
    s.eyes(o.blink, (19, 21, ['..kkkkkk..', '.kffffffk.', 'kfffkkfffk', '.kffkkffk.', '..kkkkkk..']))
    for i, t in enumerate((90, 135, 180, 225, 270, 315, 0, 45)):
        u = math.radians(t)
        x, y = round(23.5 + 16.8 * math.cos(u)) - 3, round(25 + 16.4 * math.sin(u)) - 2
        d = (1, 1) if o.f == 0 else ((0, 1), (2, 0), (1, 1), (2, 1), (0, 0), (1, 0), (2, 1), (0, 1))[i]
        rows = [list('.kkkkk.'), list('kfffffk'), list('kfffffk'), list('.kkkkk.')]
        for dy in (0, 1):
            for dx in (0, 1):
                rows[1 + dy][1 + d[0] + dx] = 'k' if (dx, dy) != (0, 0) else 'g'
        s.eyes(o.blink and i % 2 == 0, (x, y, [''.join(r) for r in rows]))
    return s


def _filament_glitch(o):
    """Exclusive kit: no signal, snapped antenna, frayed cable, dead segments."""
    s = Sprite()
    path = [(44, 38), (39, 45), (22, 45), (9, 40), (9, 32), (22, 30), (37, 29), (43, 22), (39, 13), (29, 11)]
    for q, c in (([(43, 39), (47, 33), (43, 29), (46, 24)], 'x'), ([(43, 39), (41, 33), (46, 30)], 'y'), ([(43, 39), (38, 35), (40, 31)], 'x')):
        s.fill(tube(q, .6), c)
    s.form(tube(path, 1.2, 4.2))
    for i, (x, y) in enumerate(sorted(tube(path[1:-1], .3, 1))):
        s.g[y][x] = 'k' if (x // 4 + y // 5) % 3 == 0 else 'xy'[(x // 3) % 2]
    s.form(tube([(33, 30), (30, 36), (23, 36)], 2.4, 1.6)); s.put(17, 34, ['.ff..', 'f.kkk', '.ffk.', 'f....'])
    s.paint(tube([(26, 5), (31, 1), (36, 5), (41, 0)], .9), 'yyxx'); s.put(41, 6, ['x.y', '.y.', 'x..']); s.paint(tube([(20, 4), (20, 0)], .7), 'xxyy')
    s.form(blob((33, 12), (30, 18), (18, 22), (7, 24), (6, 27), (18, 29), (30, 26), (36, 18)), 'accb')
    s.fill(poly((30, 17), (4, 18), (6, 24), (16, 24), (28, 21)), 'k')
    for x in range(8, 27, 2):
        s.dots('xy'[x // 2 % 2], (x, 20 + x // 2 % 3), (x + 1, 21 - x // 2 % 2))
    s.form(blob((33, 6), (26, 2), (18, 3), (12, 9), (3, 10), (0, 14), (3, 18), (13, 18), (22, 17), (30, 19), (36, 13)))
    s.put(2, 18, ['ff.f..f...f..f', '.f....f...f...'])
    s.fill(box(14, 5, 23, 12), 'k')
    if o.blink:
        s.put(15, 8, ['xyxyxyxy'])
    else:
        s.put(15, 6, ['xk..kkyk', '.xk.ky.k', '..xky...', '..kfk...', '..ykx...', '.y.k.x..'])
    s.put(3, 12, ['.kk', 'kk.'])
    return _tear(s)


def filament(o):
    if o.glitch:
        return _filament_glitch(o)
    s = Sprite()
    path = [(44, 38), (39, 45), (22, 45), (9, 40), (9, 32), (22, 30), (37, 29), (43, 22), (39, 13), (29, 11)]
    if o.t == 0:
        s.paint(poly((41, 40), (46, 35), (43, 34), (47, 27), (39, 33), (42, 35), (39, 38)), 'fggh')
    else:
        s.paint(box(41, 31, 47, 38), 'fwsr'); s.paint(box(42, 27, 43, 30), 'fwsr'); s.paint(box(45, 27, 46, 30), 'fwsr')
    s.paint(tube([(17, 43), (13, 47)], 1.6, 1), 'dacb'); s.put(9, 46, ['f.f'])
    for x, y in ((14, 28), (22, 25), (31, 25), (40, 17), (42, 13)):
        s.paint(poly((x - 2, y + 2), (x + 1, y - 3), (x + 3, y + 2)), 'gghh')
    s.form(tube(path, 1.2, 4.2))
    inner = tube(path[1:-1], .3, 1)
    s.fill(inner if o.m == 0 else {(x, y) for x, y in inner if (x + y) % 7 < 4}, 'f', 'dacb')
    s.form(tube([(33, 30), (30, 36), (23, 36)], 2.4, 1.6)); s.put(17, 34, ['.ff..', 'f.kkk', '.ffk.', 'f....'])
    if o.c == 0:
        s.paint(tube([(27, 5), (35, 3), (43, 6)], 1.8, .6), 'fggh'); s.paint(tube([(23, 4), (29, 0), (37, 0)], 1.6, .5), 'fggh')
    else:
        s.paint(poly((22, 6), (24, 0), (28, 3), (33, 0), (34, 5), (41, 4), (37, 9), (43, 13), (35, 14), (32, 20), (28, 14)), 'fggh')
    if o.f == 0:
        s.form(blob((33, 12), (30, 18), (18, 22), (7, 24), (6, 27), (18, 29), (30, 26), (36, 18)), 'accb')
        s.fill(poly((30, 17), (4, 18), (6, 24), (16, 24), (28, 21)), 'k'); s.fill(tube([(26, 20), (17, 22), (10, 22)], 1), 'h')
    s.form(blob((33, 6), (26, 2), (18, 3), (12, 9), (3, 10), (0, 14), (3, 18), (13, 18), (22, 17), (30, 19), (36, 13)))
    s.paint(poly((14, 8), (17, 3), (27, 1), (30, 4), (21, 6)), 'dacb')
    s.paint(poly((28, 11), (35, 8), (33, 12), (38, 14), (32, 15), (34, 19), (28, 16)), 'gghh')
    s.fill(tube([(5, 12), (11, 11)], .5), 'd'); s.dots('b', (24, 14), (26, 16), (22, 16), (13, 15), (10, 16))
    if o.f == 0:
        s.put(2, 18, ['ff.f..f...f..f', '.f....f...f...']); s.put(7, 22, ['f...f...f', 'f...f....'])
        s.eyes(o.blink, (15, 6, ['.......kkk', '....kkkkkk', '.kkkkfffek', 'kkfffkkek.', '.kffekkk..', '..kkkk....']))
    else:
        s.fill(tube([(3, 17), (12, 18), (20, 17), (26, 12)], .6), 'k'); s.put(5, 17, ['f...f', 'f....'])
        s.eyes(o.blink, (15, 7, ['kkkkkkkkkk', 'kkffkkfffk', '.kfekkefk.', '..kkkkkk..']))
    s.put(3, 12, ['.kk', 'kk.'])
    s.fill(tube([(4, 15), (0, 21), (3, 27), (1, 32)], .5), 'g'); s.fill(tube([(9, 9), (5, 5), (6, 0)], .5), 'g')
    return s


def talaria(o):
    s = Sprite()
    # Scarf or split cape, blown back.
    if o.t == 0:
        s.paint(tube([(22, 22), (12, 27), (5, 24), (0, 29)], 2.8, 1), 'gghh')
    else:
        s.paint(poly((22, 21), (12, 23), (1, 21), (6, 26), (0, 30), (8, 31), (6, 36), (22, 31)), 'gghh')
        s.fill(tube([(21, 25), (8, 27)], .5), 'r', 'gh')
    # Herald's staff over the shoulder.
    s.paint(tube([(29, 36), (43, 11)], .7), 'gwss')
    s.put(39, 3, ['.ff..ff', 'fffkfff', '.kgggk.', 'eekgkhh', 'e.kgk.h', '.ekgkh.', '..hge..'])
    s.fill(tube([(43, 11), (38, 14), (41, 19), (34, 22)], .6), 'e'); s.fill(tube([(41, 9), (42, 16), (36, 17), (36, 24)], .6), 'h')
    # Back leg, front leg.
    s.form(tube([(26, 32), (17, 36), (9, 42)], 3, 1.6)); s.paint(poly((5, 40), (11, 41), (7, 47), (3, 46)), 'cbbb')
    s.paint(poly((9, 40), (4, 33), (0, 33), (3, 36), (0, 38), (5, 41)), 'ffwg')
    s.form(tube([(28, 32), (39, 33), (40, 41)], 3.1, 1.7)); s.paint(poly((37, 41), (42, 40), (47, 45), (46, 47), (38, 46)), 'cbbb')
    s.paint(poly((38, 43), (32, 38), (28, 39), (31, 42), (29, 44), (37, 46)), 'ffwg')
    s.form(blob((20, 20), (31, 20), (32, 27), (30, 34), (23, 34), (21, 27)))
    if o.m == 0:
        s.fill(tube([(20, 23), (30, 31)], .9), 'g', 'dacb')
    else:
        s.put(23, 24, ['..g..', 'ggfgg', '.ggg.', '.g.g.'])
    s.fill(box(23, 32, 30, 33), 's')
    # Staff hand, coin hand.
    s.form(tube([(31, 23), (37, 27), (36, 24)], 2, 1.7))
    s.form(tube([(20, 23), (11, 24), (7, 17)], 2, 1.6))
    s.put(2, 5, ['.kkkk.', 'kwwwsk', 'kwfwsk', 'kwfwsk', 'kwwssk', '.kkkk.']); s.dots('f', (2, 13), (8, 12), (10, 8))
    # Mask first, helm on top.
    s.paint(blob((15, 8), (31, 8), (32, 14), (28, 20), (20, 21), (15, 15)), 'fdac')
    if o.c == 0:
        for q in (((15, 7), (12, 1), (3, 0), (6, 2), (2, 4), (7, 5), (6, 8), (12, 9)), ((32, 7), (33, 1), (38, 0), (37, 3), (39, 5), (36, 8))):
            s.paint(poly(*q), 'ffwg')
        s.form(blob((13, 9), (15, 3), (22, 0), (30, 2), (34, 9), (24, 7))); s.fill(tube([(14, 9), (23, 7), (33, 9)], .5), 'g')
        s.put(22, 1, ['ggg', '.g.'])
    else:
        s.form(blob((16, 8), (18, 2), (24, 0), (29, 2), (31, 8))); s.paint(ell(9, 6, 38, 10), 'dacb'); s.fill(box(17, 5, 30, 5), 'g')
        for x in (10, 32):
            s.put(x, 1, ['ff..ff', '.ffff.', '..ff..'])
    s.fill(tube([(20, 20), (27, 19), (31, 15)], .7), 'c', 'fda'); s.dots('g', (16, 15), (17, 15), (29, 15), (30, 15))
    if o.f == 0:
        s.eyes(o.blink, (16, 11, ['kkkkkk', '.kfek.', '..kk..']), (24, 11, ['kkkkkkk', '.kfekk.', '..kkk..']))
        s.put(19, 16, ['.......k', 'k.....k.', '.kkkkk..'])
    else:
        s.eyes(o.blink, (16, 11, ['.kkkk.', 'k....k'])); s.eyes(o.blink, (24, 10, ['.kkkkk.', 'kfffekk', 'kffkekk', '.kkkkk.']))
        s.put(18, 15, ['kkkkkkkkkk', 'kffkffkffk', '.kffkffkk.', '..kkkkk...'])
    return s
