"""Paints the world: four animation frames side by side in world.png, the size and layout the page expects, and a 3x still in map.png.

Usage: /opt/hermes/.venv/bin/python prototypes/world/paint.py [PREVIEW_DIR]
A preview folder also gets the first frame at 3x, and a sheet of the landmarks at 6x.
"""
import sys
from pathlib import Path

from PIL import Image

from art import RGB
from ground import RAMP, Ground
from landmarks import LANDMARKS, bridges, harbours, serpent
from pack import BLEED
from shape import H, HERE, T, W

AX, AY = 20, 24  # the spot in a landmark drawing that sits on the territory's marker


def shade(g, ground, key, ox, oy, solid):
    """A shadow falling down and to the right, in the darkest colour of the land it falls on."""
    deep = RAMP[T[key]['region']][0]
    for x, y in solid:
        for d in (2, 3, 4):
            p = (ox + x + d, oy + y + 1)
            if y > 20 and ground.owner.get(p) == key and (d < 4 or sum(p) % 2):
                g[p] = deep


def frame(ground, f):
    g = ground.paint(f)
    layers = [(t['at'][1], t['at'][0] - AX, t['at'][1] - AY, LANDMARKS[k](f).pixels()) for k, t in T.items()]
    layers += bridges(ground) + harbours(ground, f) + serpent(f)
    for k, t in T.items():
        shade(g, ground, k, t['at'][0] - AX, t['at'][1] - AY, LANDMARKS[k](0).solid)
    for _, ox, oy, pixels in sorted(layers, key=lambda l: l[0]):
        for (x, y), c in pixels.items():
            if (ox + x, oy + y) in g:
                g[ox + x, oy + y] = c
    im = Image.new('RGB', (W + 2 * BLEED, H + 2 * BLEED))
    im.putdata([RGB[g[x, y]] for y in range(-BLEED, H + BLEED) for x in range(-BLEED, W + BLEED)])
    return im


def main():
    ground = Ground(BLEED)
    frames = [frame(ground, f) for f in range(4)]
    w, h = frames[0].size
    sheet = Image.new('RGB', (w * 4, h))
    for i, im in enumerate(frames):
        sheet.paste(im, (i * w, 0))
    small = sheet.quantize(64, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    if small.convert('RGB').tobytes() != sheet.tobytes():
        small = sheet
    small.save(HERE / 'world.png', optimize=True)
    frames[0].crop((BLEED, BLEED, BLEED + W, BLEED + H)).resize((W * 3, H * 3), 0).quantize(64, dither=Image.Dither.NONE).save(HERE / 'map.png', optimize=True)
    print(f"world.png {(HERE / 'world.png').stat().st_size / 1024:.0f} KB, {len(sheet.getcolors(4096))} colours")
    if len(sys.argv) > 1:
        out = Path(sys.argv[1])
        out.mkdir(parents=True, exist_ok=True)
        world = frames[0].crop((BLEED, BLEED, BLEED + W, BLEED + H))
        world.resize((W * 3, H * 3), 0).save(out / 'world3x.png')
        world.resize((W * 2, H * 2), 0).save(out / 'world2x.png')
        marks = Image.new('RGB', (6 * 42, 4 * 42), '#4d4463')
        for i, k in enumerate(T):
            for (x, y), c in LANDMARKS[k](0).pixels().items():
                if 0 <= x < 40 and 0 <= y < 40:
                    marks.putpixel((i % 6 * 42 + x + 1, i // 6 * 42 + y + 1), RGB[c])
        marks.resize((marks.width * 6, marks.height * 6), 0).save(out / 'landmarks6x.png')
        for f, im in enumerate(frames):
            im.crop((BLEED, BLEED, BLEED + W, BLEED + H)).resize((W * 2, H * 2), 0).save(out / f'frame{f}.png')


if __name__ == '__main__':
    main()
