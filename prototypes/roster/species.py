"""First-pass Base forms for the 16 species. One function per species, each returns a Sprite."""
import math

from pixels import N, Sprite, box, ell, mir, poly, tube


def ophan():
    s = Sprite()
    # Crown of fire, then the great wheel.
    s.paint(poly((19, 8), (19, 3), (21, 4), (23, 0), (24, 0), (26, 4), (28, 3), (28, 8)), 'fggh')
    s.paint(ell(2, 5, 45, 47) - ell(10, 13, 37, 39), 'dacb')
    # The second wheel stands inside it at an angle, axle to axle.
    a = math.radians(-38)
    def tilt(rx, ry):
        return {(x, y) for x in range(N) for y in range(N)
                if (((x - 23.5) * math.cos(a) + (y - 26) * math.sin(a)) / rx) ** 2
                + ((-(x - 23.5) * math.sin(a) + (y - 26) * math.cos(a)) / ry) ** 2 <= 1}
    s.paint(tilt(17.5, 10) - tilt(13, 5.6), 'dacb')
    s.paint(poly((23, 19), (26, 24), (26, 29), (23, 31), (20, 28), (21, 24)), 'fggh')
    s.fill(box(23, 25, 24, 28), 'f')
    eye = ['.kkkk.', 'kfggfk', 'kfkkfk', '.kffk.', '..kk..']
    for x, y in ((21, 8), (9, 12), (33, 12), (3, 23), (39, 23), (8, 35), (34, 35), (21, 41)):
        s.put(x, y, eye)
    for t in (35, 90, 145, 215, 270, 325):
        u, v = 15.2 * math.cos(math.radians(t)), 7.8 * math.sin(math.radians(t))
        x, y = round(23.5 + u * math.cos(a) - v * math.sin(a)), round(26 + u * math.sin(a) + v * math.cos(a))
        s.put(x - 1, y - 1, ['kfk', 'fkf', 'kfk'])
    return s


def filament():
    s = Sprite()
    path = [(43, 45), (30, 43), (13, 42), (6, 35), (13, 28), (28, 27), (39, 21), (36, 11), (24, 9)]
    for a, b, c in (((14, 40), (12, 45), (16, 47)), ((34, 24), (40, 28), (43, 27)), ((20, 28), (17, 33), (20, 35))):
        s.paint(tube([a, b, c], 1.2, .6), 'dacb')
    for x, y in ((9, 31), (18, 25), (27, 24), (36, 18), (32, 8)):
        s.paint(poly((x - 2, y), (x, y - 4), (x + 2, y)), 'gghh')
    s.paint(tube(path, .8, 3.2), 'dacb')
    s.fill(tube(path[1:-1], .2, .9), 'f', 'dacb')
    s.paint(tube([(27, 7), (33, 3), (41, 3)], 1.3, .5), 'gghh')
    s.paint(tube([(24, 6), (28, 1), (34, 0)], 1.2, .5), 'gghh')
    s.paint(poly((27, 4), (17, 5), (7, 9), (6, 12), (15, 13), (27, 15)), 'dacb')
    s.paint(poly((20, 15), (9, 16), (11, 18), (22, 18)), 'accb')
    s.put(8, 13, ['f.f.f.f.f', '.......'])
    s.put(16, 7, ['kkkkk', 'kffek', '.kkk.'])
    s.dots('k', (8, 10))
    s.fill(tube([(8, 12), (3, 16), (2, 23), (5, 26)], .5), 'g')
    s.fill(tube([(9, 9), (4, 6), (3, 1)], .5), 'g')
    s.dots('f', (5, 26), (3, 1), (43, 45), (42, 45))
    return s


def lerna():
    s = Sprite()
    s.paint(tube([(36, 40), (43, 36), (45, 28)], 2.5, .6), 'dacb')
    s.paint(ell(5, 33, 42, 46), 'dacb')
    s.paint(tube([(15, 38), (6, 31), (6, 22), (11, 16)], 3.6, 2.4), 'dacb')
    s.paint(tube([(32, 38), (41, 31), (41, 22), (36, 16)], 3.6, 2.4), 'dacb')
    s.paint(tube([(24, 40), (20, 31), (27, 24), (24, 14)], 4.6, 3.2), 'dacb')
    left = poly((12, 9), (9, 9), (0, 14), (0, 17), (8, 18), (12, 18), (15, 15), (15, 12))
    s.paint(left, 'dacb')
    s.paint({(47 - x, y) for x, y in left}, 'dacb')
    s.put(0, 17, ['.f.f.f'])
    s.put(42, 17, ['f.f.f.'])
    s.put(6, 11, ['kkkk', 'keek', '.kk.'], sym=True)
    s.paint(mir(tube([(11, 9), (13, 6), (13, 1)], 1.4, .5)), 'gghh', sym=True)
    s.paint(mir(tube([(20, 6), (17, 2), (18, 0)], 1.3, .5)), 'gghh', sym=True)
    s.paint(mir(poly((23, 3), (17, 6), (17, 11), (20, 18), (23, 19))), 'dacb', sym=True)
    s.put(17, 8, ['kkk...', 'kekkk.', 'kefeek', '.kkkkk'], sym=True)
    s.fill(mir(box(23, 5, 23, 13)), 'd'); s.dots('b', (19, 5), (21, 5), (20, 6), sym=True)
    s.put(20, 15, ['k.kk'], sym=True)
    s.put(20, 17, ['.f.f'], sym=True)
    for y in (22, 26, 30, 34, 38):
        x = {22: 25, 26: 25, 30: 21, 34: 21, 38: 23}[y]
        s.fill(box(x, y, x + 3, y), 'g', 'acdb')
    s.fill(tube([(9, 42), (24, 45), (38, 42)], .6), 'g', 'acdb')
    return s


def hart():
    s = Sprite()
    beams = [([(20, 21), (13, 17), (5, 13), (4, 3)], 1.9, .7), ([(14, 17), (13, 10), (15, 4)], 1.4, .6),
             ([(7, 14), (1, 11), (1, 7)], 1.1, .5), ([(8, 14), (9, 8), (8, 3)], 1.2, .5), ([(18, 20), (19, 12), (21, 7)], 1.2, .5)]
    m = set()
    for p, a, b in beams:
        m |= tube(p, a, b)
    s.paint(mir(poly((23, 34), (15, 33), (8, 39), (5, 47), (23, 47))), 'cbbb', sym=True)
    s.paint(mir(m), 'dacb', sym=True)
    for x, y, n in ((6, 16, 4), (10, 18, 6), (15, 20, 4), (3, 14, 3)):
        for j in range(n):
            s.dots('g' if j < n - 1 else 'h', (x, y + j), sym=True)
    s.paint(mir(poly((19, 23), (11, 20), (10, 23), (18, 27))), 'dacb', sym=True)
    s.paint(mir(poly((23, 20), (18, 21), (16, 27), (19, 33), (20, 41), (23, 43))), 'fdac', sym=True)
    s.put(17, 25, ['.kkkk', 'kkeek', 'kkekk', '.kkk.'], sym=True)
    s.put(21, 36, ['.kk', '.kk', '..k'], sym=True)
    s.fill(box(23, 22, 24, 33), 'a')
    s.dots('k', (22, 30), (21, 32), sym=True)
    for q in ([(18, 36), (13, 41), (12, 46)], [(20, 42), (17, 46)], [(13, 37), (9, 42)]):
        s.fill(mir(tube(q, .45)), 'k')
    s.put(10, 39, ['..g', '.g.', '.gg', 'g..'], sym=True)
    s.put(20, 41, ['kfkf'], sym=True)
    return s


def mandrake():
    s = Sprite()
    leaf = [((23, 14), (18, 10), (17, 4), (20, 0), (23, 2)), ((21, 15), (13, 12), (8, 6), (9, 1), (14, 2), (19, 9)), ((19, 16), (9, 15), (3, 11), (1, 5), (8, 6), (15, 11))]
    for q in reversed(leaf):
        s.paint(mir(poly(*q)), 'eghh', sym=True)
    for a, b in (((20, 11), (20, 3)), ((17, 11), (11, 4)), ((13, 13), (4, 8))):
        s.fill(mir(tube([a, b], .4)), 'h', 'eg')
    s.paint(mir(tube([(13, 31), (4, 28), (3, 36), (6, 43)], 2.8, 1.8)), 'dacb', sym=True)
    for x in (0, 5, 10):
        s.paint(mir(tube([(6, 41), (x + 1, 44), (x, 47)], 1.1, .5)), 'dacb', sym=True)
    s.paint(mir(poly((23, 13), (16, 14), (11, 20), (8, 32), (12, 42), (17, 47), (18, 45), (23, 47))), 'dacb', sym=True)
    # Thorn horns and heavy brow.
    s.paint(mir(tube([(15, 18), (7, 20), (2, 14)], 1.9, .5)), 'dacb', sym=True)
    for q in ([(17, 15), (14, 19)], [(20, 14), (19, 19), (21, 23)], [(10, 25), (10, 33), (12, 38)], [(15, 42), (17, 45)], [(21, 43), (21, 46)]):
        s.fill(mir(tube(q, .45)), 'b', 'dac')
    s.fill(mir(poly((23, 28), (13, 25), (11, 31), (14, 40), (23, 43))), 'k')
    s.fill(mir(poly((23, 33), (16, 33), (17, 38), (23, 41))), 'v')
    s.fill(mir(poly((23, 36), (20, 37), (20, 41), (23, 41))), 'r')
    for x, y, n in ((13, 26, 4), (16, 27, 5), (19, 28, 3), (22, 28, 4)):
        for j in range(n):
            s.put(x, y + j, ['ff' if j < n - 2 else 'f'], sym=True)
    for x, y, n in ((15, 40, 3), (18, 42, 3), (21, 42, 2)):
        s.fill(mir(box(x, y - n + 1, x, y)), 'f')
    s.put(12, 18, ['kkk.....', 'kfekkk..', '.kfeeekk', '..kkffek', '....kkkk'], sym=True)
    s.dots('k', (22, 25), sym=True)
    for x, y in ((16, 12), (20, 12), (23, 12)):
        s.put(x - 1, y - 1, ['.k.', 'krk', '.k.'], sym=True)
    return s


def seraph():
    s = Sprite()
    def wing(pts, ribs, ramp, rib):
        s.paint(mir(poly(*pts)), ramp, sym=True)
        for q in ribs:
            s.fill(mir(tube(q, .45)), rib, ramp)
    s.paint(mir(poly((23, 4), (20, 12), (19, 34), (23, 47))), 'fggh', sym=True)
    # Two over the feet: ember red.
    wing(((21, 28), (14, 30), (10, 36), (9, 45), (13, 41), (14, 47), (17, 43), (19, 47), (21, 43), (23, 46), (23, 30)),
         ([(20, 31), (14, 36), (11, 42)], [(21, 32), (17, 38), (15, 45)], [(23, 34), (20, 40), (19, 45)]), 'achb', 'b')
    s.fill(tube([(25, 31), (23, 38), (24, 47)], .5), 'k'); s.fill(tube([(26, 32), (24, 38), (25, 46)], .4), 'g')
    # Two in flight: open, feather by feather.
    wing(((20, 27), (19, 21), (12, 16), (6, 9), (1, 3), (0, 10), (3, 13), (0, 15), (4, 19), (1, 21), (7, 24), (5, 27), (12, 28)),
         ([(18, 23), (9, 15), (2, 7)], [(18, 25), (9, 19), (2, 14)], [(18, 26), (10, 23), (4, 20)]), 'dacb', 'b')
    s.fill(mir(tube([(18, 22), (10, 14), (2, 5)], .45)), 'd', 'acb')
    # Two over the face: white hot, tips held high.
    wing(((22, 25), (17, 22), (13, 15), (13, 8), (17, 0), (19, 5), (21, 3), (22, 9), (23, 12), (23, 22)),
         ([(21, 22), (16, 13), (17, 4)], [(22, 22), (19, 14), (21, 7)]), 'fgda', 'a')
    s.fill(mir(box(22, 11, 23, 20)), 'k'); s.fill(mir(box(23, 12, 23, 19)), 'f')
    s.dots('e', (22, 14), (22, 15), (22, 16), sym=True)
    # Hands holding the live coal.
    s.put(17, 25, ['kkkkkk', 'kddaak', 'kkkkdk', '...kkk'], sym=True)
    s.put(21, 24, ['.khhk.', 'khffhk', 'khffhk', '.khhk.'])
    for p in ((8, 3), (39, 3), (5, 33), (42, 32), (3, 39), (44, 40), (11, 1), (36, 0)):
        s.dots('h', p)
    return s


def fafnir():
    s = Sprite()
    s.paint(poly((26, 24), (26, 8), (31, 1), (34, 8), (40, 4), (41, 12), (47, 12), (43, 26)), 'cbbb')
    s.fill(tube([(28, 22), (31, 3)], .5), 'd'); s.fill(tube([(32, 22), (40, 6)], .5), 'd'); s.fill(tube([(36, 22), (45, 13)], .5), 'd')
    s.paint(ell(16, 18, 45, 44), 'dacb')
    s.paint(tube([(24, 34), (16, 26), (20, 15), (15, 13)], 5.5, 4), 'dacb')
    s.paint(tube([(40, 35), (34, 41), (20, 41), (7, 38), (3, 32)], 4, 1.4), 'dacb')
    s.paint(poly((0, 32), (2, 25), (6, 31)), 'ghhh')
    s.paint(tube([(17, 10), (24, 6), (25, 1)], 1.7, .5), 'fdac')
    s.paint(tube([(13, 9), (18, 3), (18, 0)], 1.5, .5), 'fdac')
    for x, y in ((22, 13), (24, 17), (25, 21)):
        s.paint(poly((x - 2, y - 2), (x + 3, y - 3), (x, y + 2)), 'fdac')
    s.paint(poly((20, 19), (10, 21), (3, 23), (4, 26), (14, 26), (21, 22)), 'accb')
    s.fill(poly((18, 18), (5, 20), (4, 22), (12, 21), (19, 20)), 'h'); s.fill(tube([(17, 20), (8, 21)], .6), 'g')
    s.paint(poly((20, 9), (14, 7), (10, 10), (2, 13), (0, 17), (2, 19), (13, 18), (20, 18)), 'dacb')
    s.put(2, 19, ['f.f..f..f']); s.put(5, 22, ['f..f..f'])
    s.put(9, 10, ['kkk....', 'kkkkkk.', '.kggffk', '..kkkk.'])
    s.dots('g', (3, 15)); s.dots('k', (4, 15)); s.dots('c', (8, 16), (11, 16), (14, 16), (17, 15), (17, 12))
    for pts in ([(22, 24), (25, 28), (23, 32)], [(30, 22), (32, 27), (38, 29), (37, 34)], [(27, 31), (31, 35)], [(41, 24), (40, 28)]):
        s.fill(tube(pts, .5), 'g'); s.dots('h', tuple(map(int, pts[-1])))
    for x, y in ((28, 22), (34, 24), (22, 29), (27, 26), (35, 31), (41, 21), (33, 36), (26, 38), (39, 33)):
        s.put(x, y, ['b.b', '.b.'])
    s.paint(poly((0, 47), (0, 43), (4, 41), (10, 44), (18, 45), (27, 44), (35, 45), (41, 42), (47, 44), (47, 47)), 'fwgh')
    for x, y in ((3, 44), (8, 45), (13, 46), (20, 46), (25, 46), (30, 46), (36, 46), (41, 44), (44, 46)):
        s.put(x, y, ['kf', 'hk'] if y < 46 else ['kf'])
    s.dots('f', (6, 38), (40, 39)); s.put(4, 41, ['.k.', 'krk', '.k.'])
    return s


def kraken():
    s = Sprite()
    s.paint(mir(poly((23, 40), (16, 42), (11, 47), (23, 47))), 'cbbb', sym=True)
    arms = [([(18, 24), (8, 22), (3, 29), (6, 36), (10, 33)], 2.8, .8), ([(19, 27), (11, 30), (9, 40), (3, 42), (2, 38)], 2.6, .8),
            ([(21, 28), (17, 36), (17, 43), (12, 45), (9, 44)], 2.6, .9)]
    for p, a, b in arms:
        s.paint(mir(tube(p, a, b)), 'dacb', sym=True)
    s.fill(mir(tube([(23, 41), (21, 44), (18, 47)], .8)), 'g'); s.fill(mir(box(22, 42, 23, 46)), 'f')
    s.paint(mir(poly((23, 0), (17, 3), (12, 10), (12, 20), (16, 28), (23, 31))), 'dacb', sym=True)
    for y, x in ((5, 17), (10, 14), (15, 13)):
        s.fill(mir(tube([(23, y), (x + 2, y + 2), (x, y + 5)], .5)), 'b')
        s.fill(mir(tube([(23, y + 1), (x + 3, y + 3)], .4)), 'd', 'ac')
    s.put(14, 19, ['kkk....', 'kggkk..', '.kffgk.', '..kkkkk'], sym=True)
    s.put(20, 25, ['k.k.', '.kkk'], sym=True)
    for p in ((5, 24), (3, 28), (5, 33), (9, 35), (8, 39), (15, 38), (16, 42), (12, 29)):
        s.dots('g', p, sym=True)
    return s


def sphinx():
    s = Sprite()
    s.paint(tube([(41, 43), (46, 38), (44, 31)], 1.4, .8), 'dacb')
    s.paint(poly((23, 27), (27, 12), (35, 3), (46, 0), (45, 9), (42, 16), (43, 22), (36, 30)), 'dacb')
    for a, b in (((29, 24), (43, 3)), ((32, 27), (43, 11)), ((35, 29), (42, 19))):
        s.fill(tube([a, b], .5), 'b')
    s.fill(tube([(27, 14), (35, 5), (45, 1)], .5), 'g')
    s.paint(ell(23, 25, 43, 47), 'dacb')
    s.paint(poly((10, 23), (27, 23), (32, 34), (29, 45), (11, 45)), 'dacb')
    s.paint(box(9, 42, 16, 46), 'dacb'); s.paint(box(20, 42, 28, 46), 'dacb')
    s.fill(box(18, 34, 18, 46), 'k'); s.fill(box(33, 43, 41, 43), 'b')
    for x in (10, 13, 16, 21, 24, 27):
        s.dots('f', (x, 46))
    s.fill(tube([(28, 34), (34, 30), (41, 35)], .5), 'b')
    # Striped headcloth.
    s.paint(poly((18, 1), (10, 4), (4, 22), (8, 26), (29, 26), (33, 22), (27, 4), (19, 1)), 'dacb')
    for y in range(6, 26, 3):
        s.fill(box(3, y, 34, y), 'g', 'dacb')
    # Stone mask.
    s.paint(poly((13, 7), (24, 7), (26, 12), (24, 20), (19, 25), (18, 25), (13, 20), (11, 12)), 'fwsr')
    s.put(12, 12, ['kkkkk.kkkkk', '.kefk.kfek.'][:2]); s.put(12, 14, ['..kk...kk..'])
    s.put(16, 19, ['kkkkk'])
    s.fill(tube([(22, 7), (20, 10), (23, 13)], .4), 'k'); s.fill(tube([(23, 16), (21, 18), (22, 22)], .4), 'e')
    s.put(17, 0, ['.g.', 'gfg', '.g.'])
    s.fill(tube([(11, 29), (18, 33), (28, 29)], .8), 'g')
    return s


def ammit():
    s = Sprite()
    s.paint(tube([(43, 26), (47, 30), (45, 36)], 1.3, .8), 'dacb')
    s.paint(box(38, 36, 44, 46), 'cbbb'); s.paint(box(27, 36, 32, 46), 'cbbb')
    s.paint(ell(22, 15, 45, 42), 'dacb')
    s.paint(box(33, 34, 39, 46), 'dacb'); s.paint(box(20, 32, 26, 46), 'dacb')
    for x in (20, 23, 26, 33, 36, 39):
        s.dots('f', (x, 46))
    mane = poly((19, 5), (24, 7), (29, 7), (31, 12), (35, 15), (33, 20), (35, 26), (30, 29), (29, 35), (24, 33), (19, 37), (16, 31), (12, 29), (14, 10))
    s.paint(mane, 'gghh')
    for a, b in (((22, 9), (22, 14)), ((28, 11), (25, 16)), ((32, 17), (27, 19)), ((31, 25), (26, 24)), ((27, 32), (24, 27)), ((19, 33), (20, 28))):
        s.fill(tube([a, b], .5), 'r')
    s.paint(poly((25, 12), (17, 11), (13, 15), (0, 17), (0, 21), (12, 22), (24, 23)), 'dacb')
    s.paint(poly((24, 24), (12, 27), (1, 29), (2, 32), (14, 32), (24, 29)), 'accb')
    s.fill(poly((22, 23), (12, 23), (3, 28), (12, 27), (22, 25)), 'k')
    s.put(1, 22, ['f..f..f..f..f', 'f..f..f..f']); s.put(3, 27, ['.f..f..f'])
    s.paint(ell(17, 9, 22, 14), 'dacb'); s.put(17, 11, ['kkkkk', 'keefk', '.kkk.'])
    s.dots('k', (2, 18)); s.dots('b', (6, 19), (9, 18), (12, 18), (30, 28), (35, 22), (38, 27), (33, 31))
    s.put(5, 23, ['.kk.kk.', 'keekeek', 'keeeeek', '.keeek.', '..kek..'][:5])
    s.dots('f', (6, 24)); s.dots('r', (8, 26), (9, 25))
    return s


def sirocco():
    s = Sprite()
    wing = poly((21, 24), (14, 13), (10, 0), (6, 8), (1, 2), (2, 14), (0, 20), (6, 21), (6, 28), (13, 26), (20, 31))
    s.paint(mir(wing), 'cbbb', sym=True)
    for q in ([(20, 24), (14, 14), (10, 2)], [(20, 25), (9, 16), (2, 4)], [(20, 27), (8, 20), (1, 19)]):
        s.fill(mir(tube(q, .8, .4)), 'a')
    s.fill(mir(tube([(20, 23), (14, 13), (10, 1)], .5)), 'd')
    # From the ribs down it is only weather: a leaning funnel of sand.
    s.paint(poly((10, 31), (37, 31), (35, 35), (30, 39), (28, 43), (26, 47), (24, 47), (21, 42), (16, 38), (12, 35)), 'dacb')
    for q in ([(11, 33), (22, 37), (35, 34)], [(16, 37), (24, 40), (31, 37)], [(20, 41), (24, 43), (29, 41)], [(23, 45), (26, 46)]):
        s.fill(tube(q, .9), 'g', 'dacb'); s.fill({(x, y + 1) for x, y in tube(q, .5)}, 'h', 'dacb')
    for q in ([(9, 36), (6, 38), (8, 41)], [(38, 35), (41, 38), (38, 41)], [(14, 44), (17, 46), (21, 47)], [(33, 43), (36, 45)]):
        s.fill(tube(q, .4), 'g')
    for p in ((4, 34), (43, 33), (11, 45), (39, 44), (7, 44), (45, 39)):
        s.dots('h', p)
    s.paint(mir(poly((23, 20), (18, 22), (16, 28), (18, 33), (23, 34))), 'dacb', sym=True)
    s.fill(mir(box(22, 25, 23, 33)), 'g')
    for y in (27, 30, 33):
        s.fill(mir(box(22, y, 23, y)), 'h')
    s.paint(mir(tube([(20, 10), (15, 6), (17, 0)], 1.7, .5)), 'fggh', sym=True)
    s.paint(mir(poly((23, 6), (18, 9), (15, 13), (19, 19), (21, 24), (23, 25))), 'dacb', sym=True)
    s.fill(mir(tube([(23, 8), (23, 19)], .4)), 'd')
    s.put(16, 12, ['kkkk...', 'kfeekk.', '.kkfeek', '...kkkk'], sym=True)
    s.dots('k', (22, 21), sym=True); s.put(20, 23, ['f'], sym=True)
    return s


def gaja():
    s = Sprite()
    # Upper arms behind the ears, holding goad and noose.
    s.paint(mir(tube([(14, 30), (5, 27), (4, 17)], 2.2, 1.7)), 'dacb', sym=True)
    s.fill(box(4, 3, 4, 17), 'g'); s.paint(poly((1, 3), (8, 3), (8, 7), (5, 5), (1, 7)), 'fggh'); s.dots('f', (4, 1), (4, 2))
    s.paint(ell(39, 6, 46, 14) - ell(41, 8, 44, 12), 'fggh')
    s.paint(mir(poly((23, 40), (8, 38), (3, 43), (6, 47), (23, 47))), 'wssr', sym=True)
    s.paint(mir(ell(12, 24, 35, 44)), 'dacb', sym=True)
    s.paint(mir(poly((16, 12), (9, 9), (6, 14), (8, 23), (13, 27), (18, 24))), 'dacb', sym=True)
    s.fill(mir(poly((14, 15), (10, 12), (9, 15), (11, 21), (14, 23))), 'c')
    s.paint(mir(poly((23, 9), (16, 11), (15, 18), (18, 25), (23, 27))), 'dacb', sym=True)
    s.paint(mir(poly((23, 0), (20, 3), (16, 5), (15, 11), (23, 10))), 'fggh', sym=True)
    s.dots('h', (20, 7), (18, 9), sym=True); s.fill(mir(box(23, 4, 23, 6)), 'h')
    s.paint(tube([(24, 19), (24, 28), (21, 34), (15, 35), (14, 31)], 3, 1.4), 'dacb')
    for y in (23, 26, 29, 32):
        s.fill(box(22, y, 25, y), 'c', 'da')
    s.put(17, 16, ['kkkk', 'kfek', '.kk.'], sym=True)
    s.fill(mir(box(23, 12, 23, 15)), 'h'); s.dots('f', (24, 13))
    s.paint(tube([(28, 23), (33, 26), (35, 24)], 1.3, .6), 'ffwg')   # whole tusk
    s.paint(box(17, 23, 19, 24), 'ffwg'); s.dots('g', (17, 24))        # broken tusk, gold cap
    s.paint(tube([(13, 32), (7, 34), (9, 38)], 2.1, 1.6), 'dacb'); s.paint(tube([(34, 32), (40, 34), (40, 31)], 2.1, 1.6), 'dacb')
    s.paint(ell(6, 36, 13, 40), 'gghh'); s.dots('f', (9, 35), (10, 35), (8, 36))
    s.put(38, 26, ['.kkk.', 'kdddk', 'kdhdk', 'kdddk'])
    s.fill(mir(tube([(16, 30), (20, 40), (23, 41)], .6)), 'g', 'dacb')
    return s


def ananta():
    s = Sprite()
    # Seven cobra hoods fan out behind.
    for pts, r in (([(20, 32), (8, 30), (4, 21)], 3.6), ([(20, 28), (10, 20), (7, 8)], 3.8), ([(22, 24), (16, 13), (14, 4)], 3.8)):
        s.paint(mir(tube(pts, 2.4, r)), 'cbbb', sym=True)
        x, y = pts[-1]
        s.fill(mir(tube([(x, y + 2), (x + 1, y + 8)], .5)), 'h')
        s.put(x - 2, y - 2, ['.....', 'gk.kg', '.....', '.k.k.'], sym=True)
    s.paint(mir(tube([(23, 20), (23, 3)], 3, 4.4)), 'cbbb', sym=True)
    s.dots('g', (21, 1), sym=True)
    s.paint(mir(ell(4, 38, 43, 47)), 'cbbb', sym=True); s.paint(mir(ell(9, 34, 38, 42)), 'cbbb', sym=True)
    for x in range(8, 24, 4):
        s.dots('h', (x, 44), (x + 1, 45), sym=True)
    s.paint(mir(tube([(18, 24), (11, 24), (8, 17)], 1.9, 1.5)), 'dacb', sym=True)
    s.paint(mir(tube([(18, 26), (12, 31), (13, 35)], 1.9, 1.5)), 'dacb', sym=True)
    s.paint(mir(poly((23, 21), (17, 22), (18, 30), (20, 35), (23, 36))), 'dacb', sym=True)
    s.paint(mir(poly((23, 33), (18, 34), (10, 37), (12, 40), (23, 41))), 'gghh', sym=True)
    s.paint(mir(poly((23, 11), (18, 12), (18, 18), (21, 22), (23, 22))), 'dacb', sym=True)
    s.paint(mir(poly((23, 3), (21, 6), (18, 12), (23, 12))), 'fggh', sym=True); s.dots('e', (23, 9), sym=True)
    s.put(19, 15, ['bbbb', 'kkk.'], sym=True); s.fill(mir(box(23, 13, 23, 15)), 'f'); s.put(22, 19, ['bk'], sym=True)
    s.fill(mir(tube([(18, 23), (21, 27), (23, 28)], .6)), 'g'); s.dots('e', (23, 29), sym=True)
    # Discus, conch, mace, lotus.
    s.paint(ell(4, 8, 12, 16), 'fggh'); s.fill(ell(6, 10, 10, 14), 'k'); s.dots('f', (8, 12))
    s.put(35, 7, ['..kkkkk..', '.kfffffk.', 'kffwwwffk', 'kfwfkfwfk', 'kffwkkwfk', '.kfffwwfk', '..kkkfffk', '....kfwk.', '.....kk..'])
    s.fill(tube([(13, 34), (9, 40)], .6), 'g'); s.paint(ell(6, 38, 11, 43), 'fggh')
    s.put(31, 30, ['....k....', '..kkekk..', '.kekrkek.', 'kerkrkrek', 'kerrerrek', '.keeeeek.', '..kkkkk..'])
    return s


def talaria():
    s = Sprite()
    # Cloak and trailing leg first: mid-stride, already leaving.
    s.paint(poly((28, 15), (17, 11), (6, 12), (0, 16), (8, 18), (1, 23), (11, 23), (5, 29), (22, 28)), 'gghh')
    for q in ([(26, 17), (14, 15), (4, 16)], [(24, 21), (14, 20), (5, 22)], [(22, 25), (15, 25), (9, 28)]):
        s.fill(tube(q, .5), 'r', 'gh')
    s.paint(tube([(23, 29), (15, 32), (8, 38)], 2.5, 1.3), 'dacb')
    s.paint(poly((5, 36), (10, 38), (6, 42), (2, 46), (2, 41)), 'cbbb')
    s.paint(poly((9, 37), (4, 29), (0, 28), (2, 32), (0, 33), (5, 38)), 'ffwg')
    s.paint(tube([(27, 29), (36, 30), (35, 39)], 2.6, 1.4), 'dacb')
    s.paint(poly((33, 38), (37, 37), (46, 44), (34, 43)), 'cbbb')
    s.paint(poly((34, 40), (28, 33), (24, 33), (26, 36), (24, 37), (32, 43)), 'ffwg')
    s.paint(poly((25, 15), (34, 15), (32, 23), (29, 31), (21, 30), (23, 22)), 'dacb')
    s.fill(poly((27, 16), (32, 17), (30, 23), (26, 22)), 'c'); s.fill(tube([(22, 28), (31, 29)], .7), 'g')
    s.paint(tube([(32, 18), (37, 23), (42, 20)], 1.8, 1.3), 'dacb')
    # Herald's staff.
    s.fill(box(42, 3, 42, 33), 's')
    for y, r in ((9, '.hh.ee.'), (10, 'h..s..e'), (11, 'h..s..e'), (12, '.hhsee.'), (13, '.eeshh.'), (14, 'e..s..h'), (15, 'e..s..h'), (16, '.eeshh.'), (17, '..hge..')):
        s.put(39, y, [r])
    s.put(36, 4, ['ff.....', '.fff.f.', '..wffff']); s.put(43, 4, ['..ff', 'fff.', 'ffw.']); s.dots('f', (42, 2), (42, 3), (41, 3), (43, 3))
    # Featureless mask, one line of light, winged helm.
    s.put(25, 2, ['...kkkkkk...', '..kddaaack..', '.kdaaaaacbk.', '.kdaaaaaacbk', '.kaaaaaaccbk', 'kggggggggggk',
                  '.kffkkkkkkkk', '.kffkeeeeefk', '.kfddkkkkkkk', '.kfdddddddk.', '..kfddddak..', '..kaddaak...', '...kaaak....', '....kkk.....'])
    s.paint(poly((29, 7), (24, 1), (12, 0), (17, 3), (11, 4), (17, 6), (13, 8), (22, 9), (27, 9)), 'ffwg')
    for q in ([(26, 5), (18, 2)], [(26, 7), (17, 5)]):
        s.fill(tube(q, .4), 's')
    return s


def ares():
    s = Sprite()
    s.fill(box(41, 8, 42, 47), 'g'); s.fill(box(40, 8, 40, 47), 'k'); s.fill(box(43, 8, 43, 47), 'k')
    s.paint(poly((41, 0), (42, 0), (45, 8), (42, 12), (41, 12), (38, 8)), 'ffwg')
    s.paint(poly((14, 26), (33, 26), (37, 44), (33, 47), (28, 44), (24, 47), (18, 44), (12, 47)), 'hhrr')
    s.paint(box(19, 37, 23, 46), 'dacb'); s.paint(box(27, 37, 31, 46), 'dacb')
    s.paint(poly((15, 25), (33, 25), (31, 38), (17, 38)), 'dacb')
    s.fill(tube([(18, 30), (24, 32), (30, 30)], .5), 'b'); s.fill(box(24, 26, 24, 36), 'b'); s.fill(box(17, 37, 31, 38), 'g')
    s.paint(tube([(33, 28), (39, 30), (40, 26)], 2.4, 1.8), 'dacb'); s.paint(ell(29, 23, 37, 29), 'dacb')
    # Crest runs shoulder to shoulder.
    s.paint(poly((10, 15), (9, 8), (14, 2), (20, 0), (28, 0), (34, 2), (38, 8), (37, 15), (33, 11), (29, 7), (19, 7), (14, 11)), 'hhrr')
    for a, b in (((11, 9), (15, 11)), ((14, 4), (17, 8)), ((20, 1), (20, 6)), ((27, 1), (27, 6)), ((33, 4), (30, 8)), ((36, 9), (32, 11))):
        s.fill(tube([a, b], .5), 'r')
    s.paint(poly((23, 6), (17, 9), (15, 16), (16, 25), (20, 27), (22, 22), (25, 22), (27, 27), (31, 25), (32, 16), (30, 9), (24, 6)), 'dacb')
    s.fill(box(23, 16, 24, 27), 'k'); s.fill(poly((17, 15), (22, 16), (22, 19), (18, 18)), 'k'); s.fill(poly((30, 15), (25, 16), (25, 19), (29, 18)), 'k')
    s.dots('e', (19, 16), (20, 17), (28, 16), (27, 17)); s.dots('f', (21, 17), (26, 17))
    s.fill(box(23, 7, 24, 15), 'd'); s.fill(tube([(17, 13), (23, 14), (30, 13)], .4), 'g')
    # Round shield.
    s.paint(ell(1, 23, 21, 43), 'dacb'); s.paint(ell(4, 26, 18, 40), 'hhrr', line='b')
    s.put(7, 29, ['f...f...f', '.f..f..f.', '..f.f.f..', '...fff...', 'fffffffff', '...fff...', '..f.f.f..', '.f..f..f.', 'f...f...f'])
    return s


SPECIES = [
    ('neon-grid', 'omen', None), ('neon-grid', 'ophan', ophan), ('neon-grid', 'filament', filament), ('neon-grid', 'talaria', talaria),
    ('canopy', 'lerna', lerna), ('canopy', 'hart', hart), ('canopy', 'mandrake', mandrake), ('canopy', 'gaja', gaja),
    ('geothermal', 'seraph', seraph), ('geothermal', 'fafnir', fafnir), ('geothermal', 'kraken', kraken), ('geothermal', 'ananta', ananta),
    ('solar-dunes', 'sphinx', sphinx), ('solar-dunes', 'ammit', ammit), ('solar-dunes', 'sirocco', sirocco), ('solar-dunes', 'ares', ares),
]

# role -> hex. Shared: k outline, f white-hot.
def _p(a, d, c, b, g, h, e, w='#fff3d3', s='#edb58c', r='#7a3340', v='#262041', k='#0c0921', f='#fffce8'):
    return dict(a=a, d=d, c=c, b=b, g=g, h=h, e=e, w=w, s=s, r=r, v=v, k=k, f=f)

PALETTES = {
    'ophan': ('Beryl', _p('#4fb8e8', '#cdf0ff', '#2f86c4', '#225089', '#ffc14d', '#ff7a3d', '#ffc14d')),
    'filament': ('Neon Red', _p('#f0484e', '#ffb3a0', '#b52a4a', '#6d1a3c', '#ffd9a0', '#ff9d5c', '#ffe9a8')),
    'talaria': ('Quicksilver', _p('#d3dee8', '#ffffff', '#98a9bd', '#5c6a84', '#e2574c', '#a8324a', '#7ff0dc', '#ffe9b0', '#c9a25c', '#6d1f3a')),
    'lerna': ('Venom', _p('#8fc63f', '#dcf29a', '#5b9434', '#33602f', '#f0d060', '#d9703b', '#ff5a3d')),
    'hart': ('Lichen', _p('#aebcaa', '#e6eedc', '#7d8f80', '#4b5d59', '#6fd08a', '#2f8f6a', '#7dffc8')),
    'mandrake': ('Bloodroot', _p('#a9592b', '#eba873', '#7c3b25', '#4d2320', '#5fae4a', '#2f6b3a', '#c4ee7a', r='#d9483b')),
    'gaja': ('Lotus', _p('#f5a3a0', '#ffe0d2', '#cf7080', '#8f4560', '#ffc14d', '#d9482f', '#3a1430', '#ffd98a', '#e08a3c', '#a34a34')),
    'seraph': ('Live Coal', _p('#ff8b2e', '#ffe0b0', '#d95a26', '#8f2f2a', '#ffd36b', '#ff4a2a', '#fff3c0')),
    'fafnir': ('Obsidian', _p('#6b7080', '#bcc3d3', '#4a4f63', '#2f3245', '#ff9a2e', '#e0432a', '#ffb347', '#ffcf5a')),
    'kraken': ('Black Smoker', _p('#1a7a8c', '#7fd0d0', '#155a70', '#123c52', '#ff9d3c', '#e0532a', '#ffc14d')),
    'ananta': ('Raincloud', _p('#9db0ea', '#e2eaff', '#6f80c4', '#3f4c8c', '#ffc94f', '#e0803a', '#ff9ab0', '#ffe9b0', '#c9a25c', '#ffd0dc')),
    'sphinx': ('Lapis', _p('#3f7cff', '#a9ccff', '#2b56c8', '#22357f', '#f2cf8a', '#c98d3f', '#ffd23f', '#d9c7a0', '#b09a78', '#7d6a5c')),
    'ammit': ('Nile', _p('#1f8f5a', '#8fdc9a', '#187050', '#144a42', '#e8b45a', '#a8622f', '#ff6a3d', r='#6d3a2c')),
    'sirocco': ('Blood Sand', _p('#a8466a', '#e79ab0', '#7d2f58', '#4c1f42', '#f2cf8a', '#c98a5a', '#ffd76a')),
    'ares': ('War Bronze', _p('#9c7b3c', '#e8cf8a', '#705428', '#46341f', '#d9b45a', '#c22f3a', '#ff5a2a', r='#701f33')),
}
