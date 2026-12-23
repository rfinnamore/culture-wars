"""Shared: options, palettes to colours, and PNG sheets for looking at the art while drawing."""
import itertools
from types import SimpleNamespace

from PIL import Image

STAGE = '#11142e'


def opts(f=0, c=0, t=0, m=0, blink=False, glitch=False):
    return SimpleNamespace(f=f, c=c, t=t, m=m, blink=blink, glitch=glitch)


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def tile(sprite, pal, solid=False):
    im = Image.new('RGB', (52, 52), STAGE)
    for y, r in enumerate(sprite.rows()):
        for x, c in enumerate(r):
            if c != '.':
                im.putpixel((x + 2, y + 2), (235, 235, 240) if solid else rgb(pal[c]))
    return im


def sheet(items, cols, zoom, path):
    im = Image.new('RGB', (cols * 52, -(-len(items) // cols) * 52), STAGE)
    for i, t in enumerate(items):
        im.paste(t, (i % cols * 52, i // cols * 52))
    im.resize((im.width * zoom, im.height * zoom), 0).save(path)


ALL = [opts(*q) for q in itertools.product((0, 1), repeat=4)]
