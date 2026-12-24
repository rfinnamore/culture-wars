"""Writes world.json, everything the page needs except the picture: who owns which pixel, names, borders, banners.

Usage: /opt/hermes/.venv/bin/python prototypes/world/pack.py
"""
import json

from shape import FERRIES, H, HERE, T, W, WAYS, cells, layout

BLEED = 24  # native pixels of extra sea drawn on every side, so the coast never ends at a hard edge

# Banners: k outline, a the owner's colour, b its dark side, w the emblem. The emblem differs, so colour is never the only signal.
POLE = 11
EMBLEMS = {
    'you': ['.w.w.', 'wwwww', '.www.', '..w..'],
    'vesper': ['..w..', '.www.', 'wwwww', '.w.w.'],
    'marrow': ['w...w', '.w.w.', '..w..', '.w.w.'],
    'halloran': ['.www.', '.w.w.', '.www.', '..w..'],
}


def banner(emblem, frame):
    """An 11 x 12 flag on a pole. Frame 1 is the same flag with its tail lifted a pixel."""
    rows = [list('.' * 11) for _ in range(13)]
    for x in range(1, 10):
        drop = 1 if (x >= 6) != (frame == 1) and x >= 4 else 0
        for y in range(0, 8):
            edge = y in (0, 7) or x == 9
            c = 'k' if edge else ('b' if y == 6 or x == 8 else 'a')
            if not edge and 2 <= x <= 6 and 1 <= y - 1 <= 4 and emblem[y - 2][x - 2] == 'w':
                c = 'w'
            rows[y + drop][x] = c
    for y in range(0, 13):
        rows[y][0], rows[y][1] = 'k', 'w' if y < 12 else 'k'
    return [''.join(r) for r in rows]


OWNERS = {
    'you': ('You', '#63f3e2', '#1f8f96'),
    'vesper': ('Vesper', '#ff5f7e', '#9c2350'),
    'marrow': ('Marrow', '#ffd23f', '#a8641a'),
    'halloran': ('Halloran', '#d9a2ff', '#7440b0'),
}
DEMO = {
    'you': ['signal-hill', 'arclight', 'lowtown', 'tidewall'],
    'vesper': ['kilnmouth', 'blackvent', 'ashfall', 'mirrorpan', 'the-gate'],
    'marrow': ['long-noon', 'dry-court', 'saltgate'],
    'halloran': ['high-bough', 'greywater'],
}


def cloud(*puffs):
    """A cloud's shadow as rows of # and dots, from overlapping ellipses: centre x, y, half width, half height."""
    w, h = max(x + a for x, y, a, b in puffs) + 1, max(y + b for x, y, a, b in puffs) + 1
    return [''.join('#' if any(((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 <= 1 for cx, cy, a, b in puffs) else '.' for x in range(w)) for y in range(h)]


CLOUDS = [cloud((14, 9, 13, 6), (30, 7, 12, 7), (44, 10, 11, 5)), cloud((10, 6, 9, 5), (23, 7, 11, 6)), cloud((12, 8, 11, 5), (26, 6, 13, 6), (41, 9, 12, 6), (54, 10, 8, 4))]


def pack():
    owner, keys = cells(), list(T)
    flat = [keys.index(owner[x, y]) if (x, y) in owner else -1 for y in range(H) for x in range(W)]
    runs = []
    for v in flat:
        if runs and runs[-1][1] == v:
            runs[-1][0] += 1
        else:
            runs.append([1, v])
    ferry = {a: b for p in FERRIES for a, b in (p, p[::-1])}
    ways = {k: sorted({b if a == k else a for a, b in WAYS if k in (a, b)}) for k in T}
    return {
        'size': [W, H], 'bleed': BLEED, 'frames': 4, 'sea': '#141d4a',
        'regions': {k: {'name': r['name']} for k, r in layout['regions'].items()},
        'territories': [{**t, 'label': t.get('label', [t['at'][0], t['at'][1] + 16]), 'flag': t.get('flag', [t['at'][0] + 10, t['at'][1] - 22]),
                         'ways': ways[t['key']], 'ferry': ferry.get(t['key'])} for t in T.values()],
        'owners': {k: {'name': n, 'colour': c, 'dark': d, 'banner': [banner(EMBLEMS[k], f) for f in (0, 1)]} for k, (n, c, d) in OWNERS.items()},
        'demo': {t: o for o, list_ in DEMO.items() for t in list_},
        'clouds': CLOUDS,
        'cells': runs,
    }


if __name__ == '__main__':
    data = json.dumps(pack(), separators=(',', ':'))
    (HERE / 'world.json').write_text(data + '\n')
    print(f'world.json {len(data) / 1024:.0f} KB')
