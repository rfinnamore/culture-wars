"""The shape of the world: which territory owns each native pixel. Shared by the checker and the painter."""
import json
import math
from collections import deque
from pathlib import Path

HERE = Path(__file__).parent
layout = json.loads((HERE / 'layout.json').read_text())
W, H = layout['size']
T = {t['key']: t for t in layout['territories']}
CENTRE = {k: t.get('centre', t['at']) for k, t in T.items()}  # a landmark may stand away from the middle of its land
WALLS = {tuple(sorted(p)) for p in layout['walls']}
FERRIES = {tuple(sorted(p)) for p in layout['ferries']}
WAYS = {tuple(sorted(p)) for p in layout['ways']}
BRIDGES = {tuple(sorted(p)) for p in layout['bridges']}
ISLANDS = {'kilnmouth', 'lantern-reef'}  # no land border with anyone: bridges and ferries only
STRAIT = 15  # wider means more water round an island
TOUCH = 6  # a way through needs at least this many shared border pixels
SEED = 6100  # picked from 120: keeps every agreed way and wall, and the coast has some character
# Water cut in where regions meet, so each one has its own outline: x, y, radius.
INLETS = [(68, 20, 13), (124, 6, 15), (10, 118, 17), (152, 362, 30), (214, 378, 16), (6, 312, 13), (297, 308, 13), (150, 262, 12), (296, 122, 18), (190, 12, 13)]
AROUND = ((1, 0), (-1, 0), (0, 1), (0, -1))


def noise(x, y, seed, size):
    """Smooth value noise, -1 to 1. The same everywhere, so the world never changes between builds."""
    def corner(i, j):
        n = (i * 374761393 + j * 668265263 + seed * 2147483647) & 0xffffffff
        n = (n ^ (n >> 13)) * 1274126177 & 0xffffffff
        return ((n ^ (n >> 16)) & 0xffff) / 32767.5 - 1
    i, j = math.floor(x / size), math.floor(y / size)
    u, v = x / size - i, y / size - j
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    top = corner(i, j) * (1 - u) + corner(i + 1, j) * u
    low = corner(i, j + 1) * (1 - u) + corner(i + 1, j + 1) * u
    return top * (1 - v) + low * v


def rough(x, y, seed):
    return noise(x, y, seed, 25.65) * .6 + noise(x, y, seed + 1, 10.8) * .3 + noise(x, y, seed + 2, 5.4) * .15


def pieces(spots):
    left, out = set(spots), []
    while left:
        queue, piece = deque([left.pop()]), set()
        while queue:
            p = queue.popleft()
            piece.add(p)
            for dx, dy in AROUND:
                n = (p[0] + dx, p[1] + dy)
                if n in left:
                    left.discard(n)
                    queue.append(n)
        out.append(piece)
    return sorted(out, key=len, reverse=True)


def shared(owner):
    out = {}
    for (x, y), k in owner.items():
        for n in ((x + 1, y), (x, y + 1)):
            o = owner.get(n)
            if o and o != k:
                pair = tuple(sorted((k, o)))
                out[pair] = out.get(pair, 0) + 1
    return out


def cells():
    owner = {}
    bays = list(layout['harbours'].values())
    for y in range(H):
        for x in range(W):
            px, py = x + rough(x, y, 11 + SEED) * 12, y + rough(x, y, 23 + SEED) * 12
            (d, key), (d2, other) = sorted((math.hypot(px - CENTRE[k][0], py - CENTRE[k][1]) - t['size'], k) for k, t in T.items())[:2]
            ragged = rough(x, y, 37 + SEED)
            wet = any(math.hypot(x - a, y - b) < r - ragged * 6 for a, b, r in INLETS) or any(math.hypot(x - a, y - b) < 7 for a, b in bays)
            strait = (key in ISLANDS or other in ISLANDS) and d2 - d < STRAIT
            # neighbours reach out to meet; places that don't border each other fall away into bays and rivers
            m, met = d2 - d, tuple(sorted((key, other))) in WAYS | WALLS
            reach = 3 + ragged * 12 + (max(0, 14 - m) * .8 if met else -max(0, 10 - m) * .9)
            if min(x, y, W - 1 - x, H - 1 - y) >= 4 and d < reach and not wet and not strait:
                owner[x, y] = key
    # one solid piece each: no stray specks
    for k in T:
        for piece in pieces(p for p, o in owner.items() if o == k)[1:]:
            for p in piece:
                near = [owner.get((p[0] + dx, p[1] + dy)) for dx, dy in AROUND]
                near = [n for n in near if n and n != k]
                if near:
                    owner[p] = near[0]
                else:
                    del owner[p]
    # fill puddles too small to read as water
    sea = {(x, y) for x in range(W) for y in range(H)} - set(owner)
    for piece in pieces(sea)[1:]:
        if len(piece) < 70:
            for p in piece:
                owner[p] = min(T, key=lambda k: math.dist(p, CENTRE[k]) - T[k]['size'])
    # only agreed ways and walls may touch; anything else gets a channel of water, so the map never lies
    for pair in shared(owner):
        if pair not in WAYS and pair not in WALLS:
            for p in [p for p, k in owner.items() if k == pair[0]]:
                if any(owner.get((p[0] + dx, p[1] + dy)) == pair[1] for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
                    del owner[p]
    return owner


def crossing(owner, a, b):
    """The shortest straight line over water between two territories: the shore pixel at each end."""
    shore = {k: [p for p, o in owner.items() if o == k and any((p[0] + dx, p[1] + dy) not in owner for dx, dy in AROUND)] for k in (a, b)}
    return min(((p, q) for p in shore[a] for q in shore[b]), key=lambda s: math.dist(*s))


GROUND = 9  # a landmark stands this far below its marker, whatever its size


def frame_of(t):
    """Where a territory's landmark sits: left, top of its 40 x 40 plan, its flag, its foot, and the boxes to keep clear for its name and flag."""
    k, (x, y) = t['scale'], t['at']
    foot = y + GROUND + round((k - 1) * 16)  # tall ones stand lower, so they don't lean into the place behind them
    left, top = x - round(20 * k), foot - round(33 * k)
    flag = t.get('flag', [x + round(11 * k) - 3, top - 1])
    name = max(23, len(t['name']) * 2 + 4)
    return left, top, flag, foot, [(x - name, foot + 1, x + name, foot + 14), (flag[0] - 1, flag[1] - 1, flag[0] + 15, flag[1] + 18)]
