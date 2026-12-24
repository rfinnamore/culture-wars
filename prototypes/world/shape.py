"""The shape of the world: which territory owns each native pixel. Shared by the checker and the painter."""
import json
import math
from collections import deque
from pathlib import Path

HERE = Path(__file__).parent
layout = json.loads((HERE / 'layout.json').read_text())
W, H = layout['size']
T = {t['key']: t for t in layout['territories']}
WALLS = {tuple(sorted(p)) for p in layout['walls']}
FERRIES = {tuple(sorted(p)) for p in layout['ferries']}
WAYS = {tuple(sorted(p)) for p in layout['ways']}
TOUCH = 6  # a way through needs at least this many shared border pixels
SEED = 24000  # picked from 260: keeps every agreed way and wall, and the coast has some character
# Water cut in where regions meet, so each one has its own outline: x, y, radius.
INLETS = [(3, 103, 18), (3, 198, 18), (213, 101, 18), (213, 200, 18), (61, 9, 14), (157, 11, 12), (63, 305, 16), (153, 305, 16), (108, 68, 8), (108, 217, 9)]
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
            d, key = min((math.hypot(px - t['at'][0], py - t['at'][1]), k) for k, t in T.items())
            edge = min(x, y, W - 1 - x, H - 1 - y)
            ragged = rough(x, y, 37 + SEED)
            wet = any(math.hypot(x - a, y - b) < r - ragged * 5.4 for a, b, r in INLETS) or any(math.hypot(x - a, y - b) < 7 for a, b in bays)
            if edge >= 4 and d < 29.7 + ragged * 10.8 and not wet:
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
        if len(piece) < 24:
            for p in piece:
                owner[p] = min(T, key=lambda k: math.dist(p, T[k]['at']))
    # only agreed ways and walls may touch; anything else gets a channel of water, so the map never lies
    for pair in shared(owner):
        if pair not in WAYS and pair not in WALLS:
            for p in [p for p, k in owner.items() if k == pair[0]]:
                if any(owner.get((p[0] + dx, p[1] + dy)) == pair[1] for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
                    del owner[p]
    return owner
