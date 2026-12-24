"""Sea, coast, terrain, scenery, mountains and harbours. Everything under the 24 landmarks."""
import math
import random

from art import wave
from features import PIECES, piece
from shape import AROUND, BRIDGES, H, T, W, WALLS, cells, crossing, rough

# Per region: deep, dark, main, light, shore line, two cliff tones.
RAMP = {
    'neon-grid': 'effghfe', 'geothermal': 'mnoppnm', 'canopy': 'stuv9As', 'solar-dunes': 'ABCDDBA',
    'shallows': '5678855', 'glass-fields': 'EFGHHFE', 'hollow': 'IJKLLJI',
}

# Small scenery. Drawn many times, so each is simple and has its own dark edge.
BITS = {
    'neon-grid': [
        ['.kkkk.', 'khhhhk', 'kgggfk', 'kglgfk', 'kgggfk', 'kgigfk', 'kgggfk', 'kkkkkk'],
        ['.kkkkk.', 'khhhhhk', 'kgggffk', 'kglgjfk', 'kgggffk', 'kkkkkkk'],
        ['.kkk.', 'khhhk', 'kggfk', 'kigfk', 'kggfk', 'kglfk', 'kggfk', 'kigfk', 'kkkkk'],
        ['.kkkk.', 'khhhhk', 'kgjgfk', 'kgggfk', 'kkkkkk'],
        ['..kk....', '..kbk...', '.kkkkkk.', 'khhhhhfk', 'kgggggfk', 'kglgigfk', 'kgggggfk', 'kgigglfk', 'kgggggfk', 'kglgigfk', 'kgggggfk', 'kkkkkkkk'],
        ['.kkkkkkk.', 'khhhhhhhk', 'kgjjjjgfk', 'kgjWjWgfk', 'kgjjjjgfk', 'kglglglfk', 'kgggggffk', 'kkkkkkkkk'],
    ],
    'canopy': [
        ['...kkkk..', '..kvvvuk.', '.kvxvvuuk', '.kvvvuuuk', 'kvvuvuutk', 'kvuuuuutk', '.kuuuttk.', '..kkNkk..', '...kNk...', '...kkk...'],
        ['..kkk..', '.kvvuk.', 'kvxvuuk', 'kvvuutk', 'kuuuutk', '.kuttk.', '..kNk..', '..kkk..'],
        ['...k...', '..kvk..', '..kuk..', '.kvuuk.', '.kuutk.', 'kvuuutk', 'kuutttk', '.kkNkk.', '..kkk..'],
        ['..k..', '.kvk.', '.kuk.', 'kvutk', 'kuttk', '.kNk.', '.kkk.'],
    ],
    'geothermal': [
        ['.....k.....', '....krk....', '...kqrqk...', '...kpqok...', '..kpopnok..', '..kpoqonk..', '.kppoonnnk.', 'kppoonqnnmk', 'kkkkkkkkkkk'],
        ['...k...', '..kpk..', '..kpnk.', '.kponnk', '.kkkkk.'],
        ['..kk..', '.kpok.', 'kponnk', 'kkkkkk'],
        ['.kkkkkk.', 'kqrrrqqk', 'kqqrqqok', '.kkkkkk.'],
    ],
    'solar-dunes': [
        ['..kk....', '.kvuk.k.', '.kvukkvk', 'kkvukvuk', 'vkvuuukk', 'uuvukkk.', 'kkvuk...', '.kvuk...', '.kkkk...'],
        ['...kkk...', '..kDCBk..', '.kDCkBAk.', 'kDCCkBBAk', 'kDCCkBBAk', 'kkkkkkkkk'],
        ['.kkk.', 'kDCBk', 'kCBAk', 'kkkkk'],
        ['....DDDD...', '..DDCCCBBA.', 'DDCCCBBAAAA'],
        ['...DDD..', '.DDCCBA.', 'DCCBBAAA'],
    ],
    'shallows': [
        ['...k....', '..kOk...', '.kOONk..', 'kOOONNk.', '.kdlNk..', '.kddNk..', '.kk5kk..', '.k.5.k..'],
        ['....v.v..', '..vvvuv..', '.v.vNvv..', '....N..v.', '...N.....', '.99N999..', '999999999', '.CCC99CC.'],
        ['..9999..', '99999999', '.CC99CC.'],
        ['.999.', '99999', '.CCC.'],
        ['.kk..', 'kdck.', 'kcbkk', '4k4kk', '.444.'],
        ['j..j.j', '.j.jj.', 'jjj.j.', '..jj..', '..j...'],
    ],
    'glass-fields': [
        ['....kk..', '...kHk..', '..kHFk..', '..kHFkk.', '.kHGFkHk', '.kHFEkHF', '.kGFkHFE', '.kkkkkkk'],
        ['.kk....', '.kHk...', '.kHGk..', '..kHFk.', '..kGFEk', '..kGFEk', '..kkkkk'],
        ['..kk', '.kHk', 'kHFk', 'kGEk', 'kkk.'],
    ],
    'hollow': [
        ['k..k..k', '.k.k.k.', '.kkkk..', '...kkk.', '...kL..', '...kL..', '..kkkL.'],
        ['.kk.', 'kLKk', 'kLKk', 'kLJk', 'kKJk', 'kkkk'],
        ['.kkk.', 'kLLKk', 'kKJJk', 'kkkkk'],
        ['.k...k', '.kk.k.', '..kkk.', '..kL..', '..kL..'],
    ],
}
# How empty the open country is. Higher leaves more bare ground between clusters.
BARE = {'geothermal': .12, 'solar-dunes': .2, 'glass-fields': .08, 'shallows': .05, 'hollow': 0, 'canopy': -.34}
ROOM = {'neon-grid': 1.0, 'canopy': .78, 'geothermal': 1.5, 'solar-dunes': 1.6, 'shallows': 1.7, 'glass-fields': 1.35, 'hollow': 1.7}



def peak(half, seed):
    """One mountain: a crooked ridge, a lit west face, a shaded east face, snow that runs down the gullies."""
    h, rows, ridge = round(half * 1.15), [], 0
    for y in range(h + 1):
        ridge += (wave(seed, y, 1) > .68) - (wave(seed, y, 2) > .72)
        left, right = -round(y * half / h) - (y > h * .7), round(y * half / h) + (y > h * .6)
        snow = h * (.34 + .16 * wave(seed, y // 2, 3))
        row = {}
        for x in range(left - 1, right + 2):
            if x in (left - 1, right + 1):
                row[x] = 'k'
            elif x <= ridge:
                gully = (x - ridge) % 4 == 2 and wave(seed + x, y // 3, 4) > .35
                row[x] = ('d' if gully else 'W') if y < snow + (x - ridge) % 3 else 'b' if gully else 'd' if x == left or x == ridge else 'c'
            else:
                gully = (x - ridge) % 4 == 3 and wave(seed + x, y // 3, 5) > .3
                row[x] = 'c' if y < snow - 2 else 'a' if gully or x >= right - (y > h // 2) else 'b'
        rows.append(row)
    rows.insert(0, {0: 'k'})
    return rows


PEAKS = [peak(8, 3), peak(5, 14), peak(10, 25), peak(7, 36), peak(9, 47)]

# Rocks nobody owns, in open water: left, top, drawing.
ISLETS = [
    (10, 8, ['......vv.vv..', '....vvvuvvvv.', '...vv.uNu..vv', '...v..Nv.v..v', '......N..vv..', '.....N....v..', '..999N9999...', '.99999999999.', '9999C99999999', '.CCCCCCCCCCC.']),
    (281, 108, ['....kkk....', '..kkdddkk..', '.kdWWWddck.', '.kWWWWdddck', 'kWkkWWkkdck', 'kWkkWWkkdck', 'kddWkkWddbk', '.kdkWWkdbk.', '..kWkWkWbk.', '..kkkkkkkk.']),
    (6, 112, ['....kk.....', '...kdck....', '..kWdcbk...', '..kdccbk.kk', '.kddcbbkkdk', '.kdccbakdck', 'kddccbakcbk', 'kkkkkkkkkkk']),
    (102, 366, ['...k.....', '..kdk..k.', '.kWdck.dk', '.kdccbkck', 'kddcbbkbk', 'kkkkkkkkk']),
    (144, 255, ['.....k......', '.....kWk....', '..k..kWWk...', '..kdkkWWWk..', '..kckk.kk...', 'kkONNk.k.kk.', '.kOONNNkkOk.', '..kkOONNNk..', '....kkkkk...']),
]


class Ground:
    def __init__(self, bleed):
        self.b = bleed
        self.owner = cells()
        self.region = {p: T[k]['region'] for p, k in self.owner.items()}
        self.w, self.h = W + 2 * bleed, H + 2 * bleed
        self.rocks = {(x + i, y + j) for x, y, rows in ISLETS for j, row in enumerate(rows) for i, c in enumerate(row) if c != '.'}
        self.far = self._distance()
        self.cliff = self._cliffs()
        self.near = {p: min(math.hypot(p[0] - t['at'][0], p[1] - t['at'][1]) for t in T.values()) for p in self.owner}
        self.peaks = self._range()
        self.taken = {(x + i, y + j) for _, x, y, rows in self.peaks for j, row in enumerate(rows) for i in row}
        for pair in BRIDGES:
            for x, y in crossing(self.owner, *pair):
                self.taken |= {(x + i, y + j) for i in range(-8, 9) for j in range(-9, 8)}
        self.pieces = []
        self.bits = self._scatter()
        self.lip = {p for p, k in self.owner.items() if any(self.owner.get((p[0] - dx, p[1] - dy), k) != k for dx, dy in ((1, 0), (0, 1)))}
        self.edge = {p for p, k in self.owner.items() if any(self.owner.get((p[0] + dx, p[1] + dy), k) != k for dx, dy in ((1, 0), (0, 1)))}

    def spots(self):
        return ((x, y) for y in range(-self.b, H + self.b) for x in range(-self.b, W + self.b))

    def _distance(self):
        far = {p: 0 if p in self.owner or p in self.rocks else 99 for p in self.spots()}
        order = list(self.spots())
        for scan, back in ((order, ((-1, 0, 1), (0, -1, 1), (-1, -1, 1.4), (1, -1, 1.4))), (order[::-1], ((1, 0, 1), (0, 1, 1), (1, 1, 1.4), (-1, 1, 1.4)))):
            for x, y in scan:
                far[x, y] = min([far[x, y]] + [far.get((x + dx, y + dy), 99) + c for dx, dy, c in back])
        return far

    def _cliffs(self):
        """South-facing coast drops away: you see three pixels of rock under it."""
        out = {}
        for x, y in self.owner:
            if self.region[x, y] == 'shallows' or (x, y + 1) in self.owner:
                continue
            for d in (1, 2, 3):
                if (x, y + d) in self.owner:
                    break
                out[x, y + d] = (self.region[x, y], d)
        return out

    def _scatter(self):
        """Fill the edges of each territory and leave the middle calm, so the landmark stands out."""
        out = []
        for key, t in T.items():
            rng = random.Random(key)
            region, mine = t['region'], [p for p, k in self.owner.items() if k == key]
            rng.shuffle(mine)
            placed = []
            def clear(foot, side=17):
                for p in foot:
                    dx, dy = p[0] - t['at'][0], p[1] - t['at'][1]
                    drawing, name, flag = abs(dx) < side and -20 < dy < 23, abs(dx) < 23 and 9 < dy < 23, 6 < dx < 24 and -27 < dy < -6
                    if self.owner.get(p) != key or p in self.taken or drawing or name or flag:
                        return False
                return True

            if key in PIECES:
                drawing, w, h = piece(PIECES[key])
                spots = [(x, y) for x, y in mine if clear([(x + i, y + j) for i, j in drawing], 14)]
                if not spots:
                    raise SystemExit(f'{key}: no room for its set piece, {w} x {h}')
                # as far from the landmark as from the coast, so it sits inland
                x, y = max(spots, key=lambda p: min(math.dist((p[0] + w / 2, p[1] + h / 2), t['at']), 48) + rng.random())
                placed.append((x + w / 2, y + h / 2, w, h))
                self.pieces.append((x, y, drawing))
            most = len(mine) // {'canopy': 380, 'neon-grid': 330, 'glass-fields': 480}.get(region, 800)
            order = sorted(mine, key=lambda p: -round(self.near[p] / 4))
            big, small = [b for b in BITS[region] if len(b[0]) * len(b) > 48], [b for b in BITS[region] if len(b[0]) * len(b) <= 48]
            for x, y, kinds in [(x, y, big) for x, y in order] + [(x, y, small) for x, y in order]:
                if not kinds or kinds is big and len(placed) >= most:
                    continue
                if kinds is small and region in BARE and rough(x, y, 640) < BARE[region]:
                    continue
                bit = rng.choice(kinds)
                w, h = len(bit[0]), len(bit)
                foot = [(x + i, y + j) for i in range(w) for j in range(h)]
                if not clear(foot):
                    continue
                gap = ROOM[region]
                if any(abs(x + w / 2 - a) < (w + c) / 2 * gap and abs(y + h / 2 - b) < (h + d) / 2 * gap for a, b, c, d in placed):
                    continue
                placed.append((x + w / 2, y + h / 2, w, h))
                out.append((y + h, x, y, bit))
        return sorted(out, key=lambda b: b[0])

    def _range(self):
        out = []
        for pair in WALLS:
            path = sorted((p for p, k in self.owner.items() if k in pair and any(tuple(sorted((k, self.owner.get((p[0] + dx, p[1] + dy)) or k))) == pair for dx, dy in AROUND)),
                          key=lambda p: p[1] * 1.001 + p[0] * .01)
            last, side = None, 1
            for x, y in path:
                if last and math.dist(last, (x, y)) < 4.6:
                    continue
                last, side = (x, y), -side
                rows = PEAKS[(len(out) * 2) % len(PEAKS)]
                out.append((y + 6, x + side * 4, y + 6 - len(rows), rows))
        return sorted(out, key=lambda p: p[0])

    # --- painting -------------------------------------------------------------------------------------------------

    def sea(self, x, y, f):
        d = self.far[x, y] + rough(x, y, 77) * 1.6
        dash = wave(x // 3, y // 3, 5) > .45
        roll = (6.2, 4.8, 3.4, 2.2)[f]
        if d <= 1.4:
            return '4' if f == 3 or dash else '3'
        if abs(d - roll) < .5 and dash:
            return '4' if d < 4 else '3'
        odd = (x + y) % 2
        if d < 4.2:
            return '3'
        if d < 5.4:
            return '3' if odd else '2'
        if d < 8.5:
            return '2'
        if d < 10:
            return '2' if odd else '1'
        if d < 14:
            return '1'
        return '1' if d < 16 and odd else '0'

    def land(self, x, y, f):
        r = self.region[x, y]
        deep, dark, main, light, shore = RAMP[r][:5]
        k = self.owner[x, y]
        if any((x + dx, y + dy) not in self.owner for dx, dy in ((-1, 0), (0, -1), (1, 0))):
            return shore
        if (x, y + 1) not in self.owner:
            return light if r != 'canopy' else '9'
        if (x, y) in self.edge:
            return self.seam(x, y, r, f)
        if (x, y) in self.lip:
            return {'geothermal': 'm', 'neon-grid': 'g', 'solar-dunes': 'D', 'shallows': '8', 'glass-fields': 'H', 'hollow': 'L'}.get(r, 'v')
        n, h = rough(x, y, 300), wave(x, y, 9)
        odd = (x + y) % 2
        if r == 'neon-grid':
            if (x + 2) % 7 == 0 or (y + 3) % 7 == 0:
                return 'g' if ((x + 2) % 7 == 0) != ((y + 3) % 7 == 0) else 'h'
            return 'f' if n > -.15 or odd else 'e'
        if r == 'geothermal':
            crack = abs(rough(x, y, 520)) < .035
            if crack and n > -.1:
                return 'q' if wave(x // 2, y // 2, f) > .3 else 'r'
            return 'n' if n < -.2 or (n < .02 and odd) else 'p' if h > .975 else 'o'
        if r == 'canopy':
            if h > .95:
                return 'x' if h > .985 else 'v'
            return 'u' if n > -.1 or (n > -.28 and odd) else 't'
        if r == 'solar-dunes':
            swell = math.sin((y * 1.5 + math.sin(x / 6) * 4 + x * .35) / 2.6)
            return 'D' if swell > .86 else 'B' if swell < -.9 else 'C'
        if r == 'shallows':
            shine = math.sin(x / 3.1 + math.sin(y / 4) * 2 + f * math.pi / 2) + math.sin(y / 1.7 + x / 9)
            return '8' if shine > 1.82 else '7' if n > .16 or (n > .02 and odd) else '6'
        if r == 'glass-fields':
            slant = (x + y * 2 + int(n * 7)) % 23
            if slant in (0, 1):
                return 'H'
            return 'F' if n < -.24 or (n < -.08 and odd) else 'G'
        return 'J' if n < -.05 or (n < .12 and odd) else 'L' if h > .985 else 'K'

    def seam(self, x, y, r, f):
        """Borders inside the land, drawn as something that belongs there."""
        other = {self.region.get((x + dx, y + dy), r) for dx, dy in ((1, 0), (0, 1))} - {r}
        if other:
            return RAMP[r][0]
        if r == 'geothermal':
            return 'r' if wave(x // 2, y // 2, 40 + f) > .7 else 'q'
        if r == 'neon-grid':
            return 'l' if (x + y) % 4 == 0 else 'e'
        return {'canopy': 's', 'solar-dunes': 'A', 'shallows': '5', 'glass-fields': 'E', 'hollow': 'I'}[r]

    def paint(self, f):
        g = {}
        for x, y in self.spots():
            if (x, y) in self.owner:
                g[x, y] = self.land(x, y, f)
            elif (x, y) in self.cliff:
                r, d = self.cliff[x, y]
                a, b = RAMP[r][5:7]
                g[x, y] = 'k' if d == 3 and wave(x, 0, 3) > .5 else b if d > 1 or wave(x, y // 2, 8) > .7 else a
            else:
                g[x, y] = self.sea(x, y, f)
        self.swell(g, f)
        for x, y, rows in ISLETS:
            self.stamp(g, x, y, rows)
        for _, x, y, bit in self.bits:
            self.stamp(g, x, y, bit)
        for x, y, drawing in self.pieces:
            for (i, j), c in drawing.items():
                g[x + i, y + j] = c
        for _, x, y, rows in self.peaks:
            for j, row in enumerate(rows):
                for i, c in row.items():
                    if j < len(rows) - 2 or (i + j) % 2 or c != 'k':
                        g[x + i, y + j] = c
        return g

    def stamp(self, g, x, y, rows):
        for j, row in enumerate(rows):
            for i, c in enumerate(row):
                if c != '.' and (x + i, y + j) in g:
                    g[x + i, y + j] = c

    def swell(self, g, f):
        """Short wave marks on open water, breathing over four frames."""
        for j in range(-self.b, H + self.b, 9):
            for i in range(-self.b, W + self.b, 13):
                x, y = i + int(wave(i, j, 1) * 9), j + int(wave(i, j, 2) * 6)
                if self.far.get((x, y), 0) < 8 or self.far.get((x + 5, y), 0) < 8:
                    continue
                t = (f + int(wave(i, j, 3) * 4)) % 4
                for dx in range((0, 2, 4, 2)[t] and (1, 0, 0, 1)[t], (0, 3, 5, 4)[t]):
                    g[x + dx, y + (1 if dx in (0, 4) else 0)] = '2'
