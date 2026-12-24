"""Checks the draft world layout and draws a plain sketch of it. The sketch is for shape only; it is not the art.

Usage: /opt/hermes/.venv/bin/python prototypes/world/check_layout.py [SKETCH.png]
"""
import json
import math
import random
import sys
from collections import deque
from itertools import combinations
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).parent
layout = json.loads((HERE / 'layout.json').read_text())
founders = json.loads((HERE.parent / 'roster' / 'founders.json').read_text())['founders']
W, H = layout['size']
T = {t['key']: t for t in layout['territories']}
TAP = 22  # native pixels; 44 on screen at 2x

rng = random.Random(9)
waves = [(rng.uniform(.04, .16), rng.uniform(.04, .16), rng.uniform(0, 6.3), rng.uniform(.9, 1.7)) for _ in range(6)]
wobble = lambda x, y, o: sum(a * math.sin(fx * x + fy * y + p + o) for fx, fy, p, a in waves)

owner = {}
for y in range(H):
    for x in range(W):
        px, py = x + wobble(x, y, 0), y + wobble(y, x, 2)
        d, key = min((math.hypot(px - t['at'][0], py - t['at'][1]), k) for k, t in T.items())
        edge = min(x, y, W - 1 - x, H - 1 - y)
        if edge >= 4 and d < 22 + wobble(x, y, 4) * .6:
            owner[x, y] = key

shared = {}
for (x, y), k in owner.items():
    for n in ((x + 1, y), (x, y + 1)):
        o = owner.get(n)
        if o and o != k:
            pair = tuple(sorted((k, o)))
            shared[pair] = shared.get(pair, 0) + 1
walls = {tuple(sorted(p)) for p in layout['walls']}
ferries = {tuple(sorted(p)) for p in layout['ferries']}
touching = {p for p, n in shared.items() if n >= 6}
roads = touching - walls
edges = roads | ferries
near = {k: sorted({b if a == k else a for a, b in edges if k in (a, b)}) for k in T}

def far(start, skip=None):
    seen, queue = {start: 0}, deque([start])
    while queue:
        k = queue.popleft()
        for n in near[k]:
            if n not in seen and n != skip:
                seen[n] = seen[k] + 1
                queue.append(n)
    return seen

problems = []
say = lambda ok, text: (print('ok  ' if ok else 'FAIL', text), ok or problems.append(text))
say(len(T) == 24 and len(layout['regions']) == 7, '24 territories in 7 regions')
say(walls <= set(shared), f'walls sit on real borders {sorted(walls - set(shared))}')
names = {f['name'].lower() for f in founders}
say(not [t['name'] for t in T.values() if t['name'].lower() in names], 'no territory shares a name with a founder')
gap, a, b = min((math.dist(T[a]['at'], T[b]['at']), a, b) for a, b in combinations(T, 2))
say(gap >= TAP, f'closest markers are {gap:.0f} native px apart, {gap * 2:.0f} on screen ({a}, {b})')
area = {k: sum(1 for v in owner.values() if v == k) for k in T}
say(min(area.values()) >= TAP * TAP, f'smallest territory {min(area, key=area.get)} is {min(area.values())} px, needs {TAP * TAP}')
xs, ys = [p[0] for p in owner], [p[1] for p in owner]
print('     land spans', min(xs), max(xs), min(ys), max(ys), 'of', W, H)
degree = {k: len(v) for k, v in near.items()}
say(2 <= min(degree.values()) and max(degree.values()) <= 6, f'2 to 6 ways out of every territory: {dict(sorted(degree.items(), key=lambda i: i[1]))}')
say(all(len(far(next(o for o in T if o != k), k)) == 23 for k in T), 'losing any one territory never cuts the world in two')
homes = [r for r, v in layout['regions'].items() if 'home' in v]
mean = lambda l: sum(l) / len(l)
inside = {r: [k for k, t in T.items() if t['region'] == r] for r in layout['regions']}
reach = {r: mean([far(a)[b] for a in inside[r] for b in T if T[b]['region'] != r]) for r in homes}
centre = {r: mean([min(far(a)[h] for h in inside['hollow']) for a in inside[r]]) for r in homes}
doors = {r: sum(1 for a, b in edges if (T[a]['region'] == r) != (T[b]['region'] == r)) for r in layout['regions']}
say(max(reach.values()) - min(reach.values()) <= .35, f'home regions are equally central { {r: round(v, 2) for r, v in reach.items()} }')
say(max(centre.values()) - min(centre.values()) <= .5, f'and equally close to the Hollow { {r: round(v, 2) for r, v in centre.items()} }')
say(max(doors[r] for r in homes) - min(doors[r] for r in homes) <= 1, f'ways into each region {doors}')
print(f'     {len(roads)} roads, {len(ferries)} ferries, {len(walls)} walls; longest trip {max(max(far(k).values()) for k in T)}')
print('     borders without a wall:', ', '.join(f'{a}/{b} {shared[a, b]}' for a, b in sorted(roads) if T[a]['region'] != T[b]['region']))

if len(sys.argv) > 1:
    S = 4
    im = Image.new('RGB', (W, H), '#16244a')
    rgb = lambda h, f=1: tuple(min(255, int(int(h[i:i + 2], 16) * f)) for i in (1, 3, 5))
    for (x, y), k in owner.items():
        c = layout['regions'][T[k]['region']]['colour']
        border = [owner.get(n) for n in ((x + 1, y), (x, y + 1))]
        pair = next((tuple(sorted((k, o))) for o in border if o and o != k), None)
        shade = 1 + ((sum(map(ord, k)) % 5) - 2) * .06
        im.putpixel((x, y), rgb('#0b0714') if pair in walls else rgb(c, .6) if pair else rgb('#e9d9a8') if None in border else rgb(c, shade))
    im = im.resize((W * S, H * S), Image.NEAREST)
    d = ImageDraw.Draw(im)
    for a, b in walls:
        for (x, y), k in owner.items():
            if any(tuple(sorted((k, owner.get(n) or k))) == (a, b) for n in ((x + 1, y), (x, y + 1))):
                d.rectangle([x * S - 3, y * S - 3, x * S + 6, y * S + 6], fill='#f6efdf')
    for a, b in ferries:
        (x1, y1), (x2, y2) = T[a]['at'], T[b]['at']
        steps = 26
        for i in range(0, steps, 2):
            f = lambda n: ((x1 + (x2 - x1) * n / steps) * S, (y1 + (y2 - y1) * n / steps) * S)
            d.line([f(i), f(i + 1)], fill='#ffffff', width=2)
    for t in T.values():
        x, y = t['at'][0] * S, t['at'][1] * S
        d.rectangle([x - 5, y - 5, x + 5, y + 5], fill='#ffc94f', outline='#0b0714')
        w = d.textlength(t['name'])
        d.text((x - w / 2, y + 8), t['name'], fill='#ffffff', stroke_width=2, stroke_fill='#0b0714')
    im.save(sys.argv[1])
print('PASS' if not problems else f'{len(problems)} problems')
sys.exit(bool(problems))
