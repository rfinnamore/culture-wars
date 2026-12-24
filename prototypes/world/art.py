"""The world's palette and a small pixel kit. Every shape lands on whole native pixels; nothing is scaled, blurred or blended."""
import math

from PIL import Image, ImageDraw

INK = {
    'k': '#0d0a1a', 'W': '#fffdf0',
    '0': '#141d4a', '1': '#1d3273', '2': '#2a55a3', '3': '#4490d0', '4': '#a2dcee',  # open sea, deep to foam
    '5': '#1d6f86', '6': '#2fa3ab', '7': '#6fd8c2', '8': '#c4f3dc', '9': '#f0dca0',  # the Shallows, and sand
    'a': '#38304a', 'b': '#645a70', 'c': '#a0949b', 'd': '#ddd2c8',                  # stone
    'e': '#1a1742', 'f': '#2c2a6e', 'g': '#4a4bab', 'h': '#8488e2',                  # Neon Grid
    'i': '#50e6f2', 'j': '#f4569f', 'l': '#ffe57d',                                  # signs and lit windows
    'm': '#28111d', 'n': '#512029', 'o': '#8a3630', 'p': '#c4603c',                  # Geothermal
    'q': '#ff8a2b', 'r': '#ffd65a',                                                  # lava
    's': '#0f2e25', 't': '#1d5434', 'u': '#36863f', 'v': '#74bb4c', 'x': '#c0e070',  # Canopy
    'A': '#87502a', 'B': '#c58038', 'C': '#eab656', 'D': '#fde09a',                  # Solar Dunes
    'E': '#4b4179', 'F': '#8173b4', 'G': '#b9a9df', 'H': '#eee6fc',                  # the Glass Fields
    'I': '#191529', 'J': '#2f2843', 'K': '#4d4463', 'L': '#776c8b', 'M': '#a8f5d4',  # the Hollow
    'N': '#55311f', 'O': '#96602f', 'P': '#d8404a',                                  # wood, and warning red
}
RGB = {c: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for c, h in INK.items()}
N = 40  # room for one landmark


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
    return {(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)}


def line(*pts):
    return _mask(lambda d: d.line(pts, fill=1))


def tube(pts, r0, r1=None):
    """A tapered curve through the points: radius r0 at the start, r1 at the end."""
    r1 = r0 if r1 is None else r1
    p = [pts[0], *pts, pts[-1]]
    path = []
    for i in range(1, len(p) - 2):
        for s in range(24):
            t = s / 24
            path.append(tuple(.5 * (2 * p[i][k] + (p[i + 1][k] - p[i - 1][k]) * t
                                    + (2 * p[i - 1][k] - 5 * p[i][k] + 4 * p[i + 1][k] - p[i + 2][k]) * t * t
                                    + (3 * p[i][k] - p[i - 1][k] - 3 * p[i + 1][k] + p[i + 2][k]) * t ** 3) for k in (0, 1)))
    path.append(pts[-1])
    out = set()
    for i, (cx, cy) in enumerate(path):
        r = r0 + (r1 - r0) * i / (len(path) - 1)
        for y in range(int(cy - r) - 1, int(cy + r) + 3):
            for x in range(int(cx - r) - 1, int(cx + r) + 3):
                if (x - cx) ** 2 + (y - cy) ** 2 <= max(r * r, .3):
                    out.add((x, y))
    return out


class Art:
    """One drawing. `solid` gets a dark outline round the whole thing; `glow` floats on top without one."""

    def __init__(self):
        self.solid, self.glow, self.under = {}, {}, {}

    def flat(self, mask, c, line=None):
        if line:
            self._edge(mask, line)
        for p in mask:
            self.solid[p] = c
        return self

    def _edge(self, mask, c):
        for x, y in mask:
            for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if q not in mask:
                    self.solid[q] = c

    def shade(self, mask, ramp, line='k'):
        """Lit from the top left. ramp runs light, main, dark, deep."""
        if line:
            self._edge(mask, line)
        light, main, dark, deep = ramp
        for x, y in mask:
            up = low = 0
            while (x - up - 1, y - up - 1) in mask:
                up += 1
            while (x + low + 1, y + low + 1) in mask:
                low += 1
            size = up + low + 1
            if up == 0 and ((x, y - 1) not in mask or (x - 1, y) not in mask) and size > 2:
                c = light
            elif low == 0 and size > 3:
                c = deep
            elif low <= size * .36:
                c = dark
            else:
                c = main
            self.solid[x, y] = c
        return self

    def rect(self, c, x0, y0, x1, y1):
        return self.flat(box(x0, y0, x1, y1), c)

    def dots(self, c, *pts):
        for p in pts:
            self.solid[p] = c
        return self

    def light(self, c, *pts):
        for p in pts:
            self.glow[p] = c
        return self

    def rows(self, x, y, rows):
        for j, row in enumerate(rows):
            for i, c in enumerate(row):
                if c not in '. ':
                    self.solid[x + i, y + j] = c
        return self

    def ground(self, mask, c, dither=False):
        """Painted on the land, under the outline: shadows, pools, spilled light."""
        for x, y in mask:
            if not dither or (x + y) % 2 == 0:
                self.under[x, y] = c
        return self

    def pixels(self):
        out = dict(self.under)
        for x, y in self.solid:
            for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if q not in self.solid:
                    out[q] = 'k'
        out.update(self.solid)
        out.update(self.glow)
        return out


def wave(x, y, seed=0):
    """A repeatable number from 0 to 1 for a spot."""
    n = (x * 73856093 ^ y * 19349663 ^ seed * 83492791) & 0xffffffff
    n = (n ^ (n >> 13)) * 1274126177 & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535


def ring(cx, cy, r, a0, a1, step=3):
    """Points along an arc, in degrees, for signal rings and light."""
    return {(round(cx + r * math.cos(math.radians(a))), round(cy + r * math.sin(math.radians(a)))) for a in range(a0, a1 + 1, step)}
