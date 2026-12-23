"""Tiny native-grid pixel kit. Everything lands on whole pixels of a 48x48 canvas; nothing is scaled or filtered.

Colour roles match the approved moth: k outline, v dark interior, d/a/c/b light-main-mid-deep,
w/s/r second material, g/h accents, e eye glow, f white-hot highlight.
"""
import math
from PIL import Image, ImageDraw

N = 48


def _mask(draw):
    im = Image.new('1', (N, N))
    draw(ImageDraw.Draw(im))
    px = im.load()
    return {(x, y) for y in range(N) for x in range(N) if px[x, y]}


def poly(*pts):
    return _mask(lambda d: d.polygon(pts, fill=1, outline=1))


def ell(x0, y0, x1, y1):
    return _mask(lambda d: d.ellipse((x0, y0, x1, y1), fill=1, outline=1))


def box(x0, y0, x1, y1):
    return {(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1) if 0 <= x < N and 0 <= y < N}


def _spline(pts, steps=60):
    p = [pts[0], *pts, pts[-1]]
    out = []
    for i in range(1, len(p) - 2):
        for s in range(steps):
            t = s / steps
            out.append(tuple(.5 * (2 * p[i][k] + (p[i + 1][k] - p[i - 1][k]) * t
                                   + (2 * p[i - 1][k] - 5 * p[i][k] + 4 * p[i + 1][k] - p[i + 2][k]) * t * t
                                   + (3 * p[i][k] - p[i - 1][k] - 3 * p[i + 1][k] + p[i + 2][k]) * t ** 3) for k in (0, 1)))
    return out + [pts[-1]]


def tube(pts, r0, r1=None):
    """Tapered curve: radius r0 at the start, r1 at the end."""
    r1 = r0 if r1 is None else r1
    line = _spline(pts)
    out = set()
    for i, (cx, cy) in enumerate(line):
        r = r0 + (r1 - r0) * i / (len(line) - 1)
        for y in range(int(cy - r) - 1, int(cy + r) + 3):
            for x in range(int(cx - r) - 1, int(cx + r) + 3):
                if (x - cx) ** 2 + (y - cy) ** 2 <= max(r * r, .3) and 0 <= x < N and 0 <= y < N:
                    out.add((x, y))
    return out


def blob(*pts):
    """Smooth closed shape through the points."""
    n = len(pts)
    out = []
    for i in range(n):
        q = [pts[(i + k) % n] for k in (-1, 0, 1, 2)]
        for s in range(14):
            u = s / 14
            out.append(tuple(.5 * (2 * q[1][k] + (q[2][k] - q[0][k]) * u
                                   + (2 * q[0][k] - 5 * q[1][k] + 4 * q[2][k] - q[3][k]) * u * u
                                   + (3 * q[1][k] - q[0][k] - 3 * q[2][k] + q[3][k]) * u ** 3) for k in (0, 1)))
    return _mask(lambda d: d.polygon([(round(x), round(y)) for x, y in out], fill=1, outline=1))


def mir(m):
    return m | {(N - 1 - x, y) for x, y in m}


class Sprite:
    def __init__(self):
        self.g = [['.'] * N for _ in range(N)]

    def paint(self, m, ramp='dacb', line='k', sym=False, flat=None):
        if line:
            for x, y in m:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    q = (x + dx, y + dy)
                    if q not in m and 0 <= q[0] < N and 0 <= q[1] < N:
                        self.g[q[1]][q[0]] = line
        d, a, c, b = ramp
        for x, y in m:
            if flat:
                v = flat
            else:
                mx = N - 1 - x if sym and x >= N // 2 else x
                i = lambda ox, oy: (mx + ox, y + oy) in m
                if sym and mx >= N // 2 - 2:
                    i = lambda ox, oy: (min(mx + ox, N // 2 - 1), y + oy) in m
                top, left = not i(0, -1), not i(-1, 0)
                low, right = not i(0, 1), not i(1, 0)
                if (top or left) and not (low and top) and not low:
                    v = d
                elif low or right:
                    v = b if not (top or left) else a
                elif not i(1, 1) or not i(0, 2) or not i(2, 0):
                    v = c
                else:
                    v = a
            self.g[y][x] = v
        return self

    def form(self, m, ramp='dacb', line='k'):
        """Like paint, but shaded as a rounded volume lit from the top left."""
        self.paint(m, ramp, line)
        d, a, c, b = ramp
        for x, y in m:
            up = low = 0
            while (x - up - 1, y - up - 1) in m:
                up += 1
            while (x + low + 1, y + low + 1) in m:
                low += 1
            size = up + low + 1
            if size < 4:
                continue
            if up <= (1 if size > 9 else 0) and (x, y - 1) not in m or up == 0 and (x - 1, y) not in m:
                v = d
            elif low <= size * .12:
                v = b
            elif low <= size * .34:
                v = c
            else:
                v = a
            self.g[y][x] = v
        return self

    def eyes(self, blink, *eyes):
        """Each eye is (x, y, rows). A blink keeps only a lid line across the widest row."""
        for x, y, rows in eyes:
            if blink:
                j = max(range(len(rows)), key=lambda r: len(rows[r].replace('.', '')))
                self.put(x, y + j, [''.join('k' if c != '.' else '.' for c in rows[j])])
            else:
                self.put(x, y, rows)
        return self

    def dots(self, colour, *pts, sym=False):
        for x, y in pts:
            self.g[y][x] = colour
            if sym:
                self.g[y][N - 1 - x] = colour
        return self

    def fill(self, m, colour, only=None):
        for x, y in m:
            if only is None or self.g[y][x] in only:
                self.g[y][x] = colour
        return self

    def put(self, x, y, rows, sym=False):
        for j, row in enumerate(rows):
            for i, c in enumerate(row):
                if c != '.':
                    self.g[y + j][x + i] = c
                    if sym:
                        self.g[y + j][N - 1 - x - i] = c
        return self

    def rows(self):
        return [''.join(r) for r in self.g]
