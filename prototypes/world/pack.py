"""Writes world.json, everything the page needs except the picture: who owns which pixel, names, borders, banners.

Usage: /opt/hermes/.venv/bin/python prototypes/world/pack.py
"""
import json

from shape import BRIDGES, FERRIES, H, HERE, T, W, WAYS, cells, layout

BLEED = 24  # native pixels of extra sea drawn on every side, so the coast never ends at a hard edge

# Banners: k outline and emblem, a the owner's colour, b its dark side, w the pole. Emblems differ, so colour is never the only signal.
EMBLEMS = {
    'you': ['...k...', '..kkk..', '.kkkkk.', '..kkk..', '...k...'],      # diamond
    'vesper': ['..kkk..', '.kk....', '.kk....', '.kk....', '..kkk..'],   # crescent
    'marrow': ['kk...kk', '.kk.kk.', '..kkk..', '.kk.kk.', 'kk...kk'],   # crossed bones
    'halloran': ['..kkk..', '.k...k.', 'k..k..k', '.k...k.', '..kkk..'],  # an open eye
}


def banner(emblem, frame):
    """A 14 x 17 flag on a pole. Frame 1 is the same cloth with the ripple moved along."""
    rows = [list('.' * 14) for _ in range(17)]
    for x in range(2, 14):
        drop = 1 if (5 <= x <= 9 if frame else x >= 8) else 0
        for y in range(10):
            c = 'k' if y in (0, 9) or x == 13 else 'b' if y == 8 or x == 12 else 'a'
            if 4 <= x <= 10 and 2 <= y <= 6 and emblem[y - 2][x - 4] == 'k':
                c = 'k'
            rows[y + drop][x] = c
    for y in range(17):
        rows[y][0], rows[y][1], rows[y][2] = 'k', 'w' if 0 < y < 16 else 'k', 'k' if y > 9 or y == 0 else rows[y][2]
    return [''.join(r) for r in rows]


OWNERS = {
    'you': ('You', '#63f3e2', '#0d5f70'),
    'vesper': ('Vesper', '#ff4f7b', '#6d1038'),
    'marrow': ('Marrow', '#c6f24e', '#3b5310'),
    'halloran': ('Halloran', '#c06bff', '#3f1478'),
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
    beside = lambda k, pairs: sorted({b if a == k else a for a, b in pairs if k in (a, b)})
    return {
        'size': [W, H], 'bleed': BLEED, 'frames': 4, 'sea': '#141d4a',
        'regions': {k: {'name': r['name']} for k, r in layout['regions'].items()},
        'territories': [{**{k: v for k, v in t.items() if k != 'size'}, 'label': t.get('label', [t['at'][0], t['at'][1] + 16]), 'flag': t.get('flag', [t['at'][0] + 8, t['at'][1] - 25]),
                         'ways': beside(t['key'], WAYS), 'bridges': beside(t['key'], BRIDGES), 'ferry': ferry.get(t['key'])} for t in T.values()],
        'owners': {k: {'name': n, 'colour': c, 'dark': d, 'banner': [banner(EMBLEMS[k], f) for f in (0, 1)]} for k, (n, c, d) in OWNERS.items()},
        'demo': {t: o for o, list_ in DEMO.items() for t in list_},
        'clouds': CLOUDS,
        'cells': runs,
    }


if __name__ == '__main__':
    data = json.dumps(pack(), separators=(',', ':'))
    (HERE / 'world.json').write_text(data + '\n')
    print(f'world.json {len(data) / 1024:.0f} KB')
