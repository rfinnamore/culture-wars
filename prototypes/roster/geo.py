"""Geothermal: Seraph, Fafnir, Kraken, Ananta."""
from pixels import Sprite, blob, box, ell, mir, poly, tube


def seraph(o):
    s = Sprite()

    def wing(m, ribs, ramp, rib):
        s.paint(m, ramp)
        for q in ribs:
            s.fill(tube(q, .45), rib, ramp)

    def flip(pts):
        return tuple((47 - x, y) for x, y in pts)

    if o.t == 0:
        s.paint(poly((17, 40), (15, 47), (19, 44), (22, 47), (24, 43), (27, 47), (29, 44), (33, 47), (30, 40)), 'fggh')
    else:
        s.form(tube([(24, 38), (27, 45), (36, 46), (43, 42), (42, 35), (37, 36)], 2.8, .9), 'gghh'); s.dots('f', (37, 35), (36, 36))
    # Two in flight, thrown wide and high.
    fly = ((21, 28), (16, 19), (10, 12), (4, 7), (0, 0), (0, 8), (1, 13), (0, 17), (4, 21), (3, 25), (8, 27), (8, 31), (16, 31))
    ribs = ([(17, 22), (9, 13), (1, 4)], [(17, 25), (9, 18), (1, 12)], [(17, 28), (10, 23), (3, 20)], [(17, 30), (11, 28)])
    for f in (lambda q: q, flip):
        wing(poly(*f(fly)), [f(r) for r in ribs], 'dacb', 'b')
        s.fill(tube(f([(17, 19), (9, 10), (1, 2)]), .5), 'd', 'acb')
    # Two over the feet, folded to a point like a sheathed blade.
    low = ((25, 28), (17, 29), (13, 34), (15, 36), (14, 40), (17, 41), (18, 45), (23, 47), (27, 38))
    for f in (flip, lambda q: q):
        wing(poly(*f(low)), [f(r) for r in ([(19, 31), (16, 35), (17, 39)], [(22, 32), (19, 38), (20, 44)])], 'achb', 'b')
    # A head made of shadow and fire.
    if o.c == 0:
        s.paint(poly((14, 10), (12, 4), (16, 6), (17, 0), (21, 4), (24, 0), (27, 4), (31, 0), (32, 6), (36, 4), (34, 10)), 'fggh')
    else:
        for x, y in ((12, 5), (15, 2), (19, 0), (24, 0), (29, 0), (33, 2), (36, 5)):
            s.put(x - 1, y, ['.g.', 'gfg', '.h.'])
    s.paint(blob((15, 10), (19, 5), (24, 4), (29, 5), (33, 10), (33, 18), (24, 25), (15, 18)), 'kkkk', line='k')
    if o.f == 0:
        s.eyes(o.blink, (15, 11, ['gg......', 'gfggg...', '.gfffkg.', '..ggggg.']), (25, 11, ['......gg', '...gggfg', '.gkfffg.', '.ggggg..']))
    else:
        s.eyes(o.blink, (15, 9, ['ggg.....', 'gffggg..', 'gffffkgg', '.gffkkfg', '..gggggg']), (25, 9, ['.....ggg', '..gggffg', 'ggkffffg', 'gfkkffg.', 'gggggg..']))
    # Two over the face. Veiled leaves a slit; parted lets it look at you.
    if o.f == 0:
        brow = ((24, 11), (19, 9), (13, 11), (8, 8), (7, 2), (11, 4), (13, 1), (16, 5), (20, 3), (25, 7))
        for f in (flip, lambda q: q):
            wing(poly(*f(brow)), [f([(21, 8), (14, 7), (10, 4)])], 'fdda', 'a')
        up, vein = ((25, 28), (15, 27), (9, 21), (8, 13), (13, 16), (19, 16), (25, 18), (28, 22)), ([(23, 25), (14, 22), (10, 16)], [(25, 22), (18, 19), (13, 18)])
    else:
        up, vein = ((25, 28), (15, 27), (9, 21), (6, 12), (10, 14), (14, 16), (19, 17), (25, 20), (28, 23)), ([(23, 25), (14, 22), (8, 14)], [(25, 23), (18, 20), (12, 17)])
    for f in (flip, lambda q: q):
        wing(poly(*f(up)), [f(r) for r in vein], 'fdda', 'a')
    if o.m == 1:
        for f in (lambda q: q, flip):
            for x, y in f([(1, 2), (1, 12), (3, 20), (6, 26), (15, 38), (18, 43)]):
                s.fill({(x, y), (x, y + 1), (x + 1, y + 1), (x, y + 2)}, 'h', 'dacbf')
    # Hands out, palms up. The coal is for you.
    s.form(tube([(33, 27), (36, 32), (29, 36)], 2.1, 1.7), 'fdac'); s.form(tube([(14, 27), (11, 32), (18, 36)], 2.1, 1.7), 'fdac')
    s.put(18, 28, ['....h..h....', '..h.kkkk.h..', '...khgghk...', '.hkhgffghkh.', '..kgffffgk..', '.hkhgffghk..', '...khgghk.h.', '....kkkk....'])
    return s


def fafnir(o):
    s = Sprite()
    # Folded wing and body behind.
    s.paint(poly((25, 24), (27, 9), (33, 0), (34, 8), (41, 2), (41, 10), (47, 9), (44, 26)), 'cbbb')
    for q in ([(28, 22), (32, 3)], [(33, 22), (40, 5)], [(37, 23), (46, 11)]):
        s.fill(tube(q, .5), 'd')
    s.form(blob((22, 24), (30, 17), (40, 18), (47, 26), (47, 38), (40, 44), (22, 44)))
    if o.t == 0:
        s.form(tube([(36, 41), (44, 40), (46, 31), (43, 26)], 3, 1.2)); s.paint(poly((39, 28), (42, 19), (46, 27)), 'gghh')
    else:
        s.form(tube([(36, 41), (44, 40), (46, 32), (44, 27)], 3, 1.6)); s.paint(blob((41, 27), (40, 21), (44, 18), (47, 22), (46, 28)), 'fdac')
    if o.m == 0:
        for q in ([(30, 21), (32, 26), (37, 28), (36, 33)], [(42, 23), (41, 28)], [(28, 31), (31, 35)]):
            s.fill(tube(q, .5), 'g'); s.dots('h', tuple(map(int, q[-1])))
    else:
        for x, y in ((30, 21), (35, 21), (40, 23), (32, 25), (37, 26), (42, 28), (34, 30), (39, 31)):
            s.put(x, y, ['b.b', '.b.', '.d.'])
    # The hoard.
    s.paint(blob((0, 47), (0, 40), (8, 36), (20, 38), (32, 39), (42, 41), (47, 45), (47, 47)), 'fwgh')
    for x, y in ((3, 41), (8, 44), (14, 42), (19, 45), (24, 42), (29, 45), (34, 42), (39, 45), (43, 44), (2, 45), (12, 46), (36, 46)):
        s.put(x, y, ['kf', 'hk'] if y < 46 else ['kf'])
    s.put(24, 43, ['.kkk.', 'krrfk', '.krk.', '..k..'])
    # Arm across the gold: mine.
    s.form(tube([(31, 34), (20, 37), (9, 37)], 3.6, 2.6)); s.put(2, 35, ['..ff', 'ffkk', '..ff', 'ffkk', '..ff'])
    if o.c == 0:
        s.form(tube([(26, 14), (35, 11), (41, 3)], 2.3, .6), 'fdac'); s.form(tube([(20, 11), (26, 6), (28, 0)], 1.9, .6), 'fdac')
    else:
        s.form(tube([(26, 13), (35, 9), (38, 17), (32, 21), (30, 17)], 2.6, .8), 'fdac'); s.paint(tube([(18, 11), (20, 6), (17, 3)], 1.6, .6), 'fdac')
    s.form(blob((33, 18), (27, 11), (18, 9), (11, 14), (3, 18), (0, 23), (2, 29), (12, 32), (25, 32), (34, 27)))
    s.paint(poly((10, 15), (15, 9), (25, 9), (29, 13), (20, 14)), 'dacb')
    s.put(2, 20, ['.kk', 'kk.']); s.dots('g', (3, 19), (1, 22))
    if o.f == 0:
        s.fill(tube([(1, 27), (12, 28), (22, 27), (28, 21)], .7), 'k'); s.put(4, 27, ['f...f....f', 'f...f.....'])
        s.eyes(o.blink, (13, 14, ['kkkkkkkkkk', 'kkkkkkkkkk', '.kgfgkkggk', '..kggkkgk.', '...kkkkk..']))
    else:
        s.fill(poly((0, 26), (14, 25), (26, 20), (25, 28), (12, 31), (3, 30)), 'k'); s.fill(tube([(22, 25), (13, 28), (6, 28)], .8), 'g'); s.dots('f', (15, 27), (16, 27), (10, 28))
        s.put(1, 26, ['ff.f...f...f', 'f..f...f...f']); s.put(4, 29, ['f..f...f'])
        s.eyes(o.blink, (13, 13, ['......kkkk', '...kkkkkkk', 'kkkkkgffgk', '.kggfkfgk.', '..kggkgk..', '...kkkk...']))
    # A curl of smoke.
    s.fill(tube([(1, 17), (0, 13), (3, 10), (1, 6), (4, 3)], .6), 'c')
    return s


def kraken(o):
    s = Sprite()
    s.paint(blob((8, 47), (14, 41), (24, 39), (36, 41), (42, 47)), 'cbbb'); s.fill(tube([(20, 47), (23, 42), (26, 40)], 1), 'g'); s.fill(tube([(31, 47), (29, 42)], .8), 'h')
    suck = 'g'
    def arm(pts, r0, r1, dots=()):
        s.form(tube(pts, r0, r1))
        for p in dots:
            s.dots(suck, p)
    # Back arms: one raised to strike.
    if o.t == 0:
        arm([(38, 24), (45, 20), (45, 10), (40, 6), (38, 10)], 3, 1, ((43, 22), (43, 18), (43, 14), (42, 10)))
    else:
        arm([(38, 24), (44, 18), (42, 8), (45, 1)], 3, .9, ((42, 20), (41, 16), (41, 12), (42, 7)))
    if o.t == 0:
        arm([(19, 25), (8, 25), (3, 17), (6, 7), (13, 6), (13, 11), (9, 12)], 3.8, 1, ((13, 26), (9, 24), (6, 20), (5, 16), (6, 12), (8, 9), (11, 8)))
    else:
        arm([(19, 26), (9, 28), (4, 20), (8, 11), (4, 3)], 3.9, 2.4, ((13, 28), (9, 27), (6, 23), (5, 18), (7, 13), (6, 9), (4, 5)))
    arm([(37, 27), (45, 31), (45, 39), (39, 41)], 3, 1, ((41, 31), (43, 34), (43, 37)))
    arm([(20, 29), (10, 32), (4, 37), (4, 44), (9, 45)], 3.2, 1, ((12, 33), (8, 36), (6, 39), (6, 42)))
    arm([(25, 30), (19, 37), (17, 44), (11, 46)], 3, 1, ((21, 37), (19, 40), (18, 43)))
    arm([(33, 30), (37, 37), (34, 44), (38, 47)], 3, 1, ((36, 36), (36, 39), (35, 42)))
    # Mantle leans back; the brow leans in.
    if o.c == 0:
        s.paint(poly((38, 12), (47, 5), (43, 16), (38, 20)), 'cbbb'); s.paint(poly((21, 9), (14, 1), (25, 4)), 'cbbb')
    else:
        for q in (((22, 7), (19, 0), (27, 4)), ((28, 3), (31, 0), (33, 4)), ((35, 4), (42, 0), (39, 8)), ((39, 10), (46, 9), (40, 16))):
            s.paint(poly(*q), 'fggh')
    s.form(blob((15, 21), (16, 12), (22, 4), (32, 1), (39, 6), (42, 16), (38, 26), (28, 32), (18, 29)))
    if o.m == 0:
        for q in ([(22, 6), (30, 7), (39, 10)], [(19, 11), (29, 12), (40, 15)]):
            s.fill(tube(q, .5), 'b', 'dac')
    else:
        for x, y in ((25, 5), (32, 4), (36, 9), (28, 10), (22, 10)):
            s.put(x, y, ['.d.', 'dgd', '.d.'])
    if o.f == 0:
        s.eyes(o.blink, (14, 15, ['kk.......', 'kkkkk....', 'kgfgkkkk.', '.kgfkfggk', '..kggkgk.', '...kkkk..']), (27, 14, ['.......kkk', '....kkkkkk', '.kkkkgffgk', 'kggfkfggk.', '.kggkggk..', '..kkkkk...']))
        s.put(18, 23, ['...kkkkkkkkkk...', '.kkffkkffkkffkk.', 'kkkkkkkkkkkkkkkk', 'k.kfkkffkkffkk.k', '...kkk....kkk...'])
    else:
        s.eyes(o.blink, (15, 15, ['.kkkkk..', 'kgffggk.', 'kgfkkgk.', 'kggkkgk.', '.kkkkk..']), (27, 14, ['..kkkkk.', '.kgffggk', '.kgfkkgk', '.kggkkgk', '..kkkkk.']))
        s.put(18, 22, ['k..............k', 'kkkkkkkkkkkkkkkk', '.kfkkffkkfkkffk.', '.kkffkkffkkfkkk.', '...kkkkkkkkkk...'])
    return s


def ananta(o):
    s = Sprite()
    # Seven hoods lean in over him.
    for pts in ([(36, 36), (44, 26), (43, 14)], [(12, 36), (3, 28), (3, 18)], [(32, 34), (38, 20), (35, 8)], [(14, 34), (9, 20), (8, 9)], [(28, 30), (30, 14), (26, 4)], [(18, 30), (18, 14), (17, 4)]):
        s.form(tube(pts, 2.2, 3.6), 'cbbb')
        x, y = pts[-1]
        s.fill(tube([(x, y + 3), (x, y + 8)], .8), 'h', 'cb')
        s.eyes(o.blink, (x - 2, y - 1, ['gk.gk', '.....', '.kkk.']))
    s.form(blob((2, 43), (10, 36), (26, 37), (42, 38), (47, 43), (40, 47), (8, 47)), 'cbbb')
    if o.t == 0:
        s.form(tube([(40, 43), (47, 40), (45, 32)], 2, .6), 'cbbb')
    else:
        s.form(tube([(8, 44), (1, 41), (2, 34), (6, 35)], 2, .6), 'cbbb')
    for x in range(6, 44, 5):
        s.dots('h', (x, 44), (x + 1, 43), (x + 2, 44))
    # Reclining, propped on one arm, ankles crossed.
    s.form(blob((22, 31), (32, 32), (42, 34), (46, 38), (40, 41), (26, 41), (18, 38)), 'gghh'); s.fill(tube([(26, 38), (36, 36), (44, 38)], .5), 'r', 'gh')
    s.form(tube([(41, 37), (46, 40)], 1.8, 1.4))
    s.form(blob((15, 25), (24, 23), (30, 29), (29, 36), (20, 38), (14, 33)))
    s.form(tube([(26, 26), (34, 25), (37, 18)], 2.2, 1.7)); s.form(tube([(27, 30), (35, 31), (41, 27)], 2.1, 1.7))
    s.form(tube([(16, 28), (8, 33), (12, 38)], 2.3, 1.7)); s.form(tube([(18, 31), (22, 36), (29, 35)], 2.1, 1.7))
    if o.m == 0:
        s.fill(tube([(16, 26), (21, 33), (28, 28)], .9), 'g', 'dacb'); s.dots('e', (19, 31), (23, 32))
    else:
        s.fill(tube([(16, 26), (20, 30), (26, 27)], .5), 'g', 'dacb'); s.put(19, 29, ['.g.', 'geg', '.g.'])
    # Discus, conch, lotus, mace.
    s.paint(ell(33, 8, 42, 17), 'fggh'); s.fill(ell(35, 10, 40, 15), 'k'); s.fill(box(37, 12, 38, 13), 'f')
    s.put(39, 19, ['.kkkk..', 'kfffwk.', 'kfkkfwk', 'kfwkffk', '.kffwwk', '..kkwk.'])
    s.put(27, 31, ['..k.k..', '.kekek.', 'kerfrek', '.kerek.', '..kkk..'])
    s.paint(tube([(12, 38), (4, 40)], .8), 'gggh'); s.form(ell(0, 36, 5, 42), 'fggh')
    # Calm face, tall crown.
    if o.c == 0:
        s.paint(poly((12, 13), (15, 7), (18, 2), (21, 0), (24, 3), (26, 8), (28, 13)), 'fggh'); s.dots('e', (20, 5), (20, 9), (16, 11), (24, 11)); s.fill(box(13, 12, 27, 12), 'h')
    else:
        s.paint(poly((11, 13), (11, 6), (15, 9), (17, 2), (20, 7), (23, 1), (25, 8), (29, 5), (28, 13)), 'fggh'); s.dots('e', (17, 6), (23, 6), (20, 10)); s.fill(box(13, 12, 27, 12), 'h')
    s.form(blob((12, 14), (20, 12), (28, 14), (28, 21), (23, 26), (17, 26), (12, 21)))
    s.fill(box(19, 13, 20, 15), 'g')
    if o.f == 0:
        s.put(13, 17, ['k....k..k....k', '.kkkk....kkkk.']); s.put(17, 22, ['k.....k', '.kkkkk.'])
    else:
        s.eyes(o.blink, (13, 16, ['kkkkkk', '.kfkfk', '..kkk.']), (21, 16, ['kkkkkk', 'kfkfk.', '.kkk..'])); s.put(17, 22, ['......k', '.kkkkk.'])
    s.dots('g', (11, 21), (29, 21), (11, 22), (29, 22))
    return s
