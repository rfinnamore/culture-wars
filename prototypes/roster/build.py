"""Build sprites.js from the drawing functions, and optional PNG contact sheets.

Usage: python build.py [--sheets DIR]
"""
import sys

sys.dont_write_bytecode = True

import itertools
import json
import pathlib

from render import opts, sheet, tile
from species import DRAW

HERE = pathlib.Path(__file__).resolve().parent
VARIANTS = [''.join(q) for q in itertools.product('01', repeat=4)]
MIN_OPTION_DIFF = 6


class BuildError(Exception):
    pass


class _CachedRows:
    def __init__(self, rows):
        self._rows = rows

    def rows(self):
        return self._rows


def encode(text):
    """Run-length encode: count then letter, count omitted when 1."""
    parts = []
    i = 0
    n = len(text)
    while i < n:
        j = i + 1
        while j < n and text[j] == text[i]:
            j += 1
        count = j - i
        parts.append((str(count) if count > 1 else '') + text[i])
        i = j
    return ''.join(parts)


def decode(code):
    """Inverse of encode."""
    out = []
    i = 0
    n = len(code)
    while i < n:
        j = i
        while j < n and code[j].isdigit():
            j += 1
        count = int(code[i:j]) if j > i else 1
        if j >= n:
            raise ValueError('missing letter after count in %r' % code[i:])
        out.append(code[j] * count)
        i = j + 1
    return ''.join(out)


def diff_frames(base, other):
    flat = []
    for i, (a, b) in enumerate(zip(base, other)):
        if a != b:
            flat.extend((i, b))
    return flat


def apply_diff(base, diff):
    chars = list(base)
    for i in range(0, len(diff), 2):
        chars[diff[i]] = diff[i + 1]
    return ''.join(chars)


def _variant_opts(code, blink=False, glitch=False):
    if glitch:
        return opts(0, 0, 0, 0, blink, True)
    f, c, t, m = (int(ch) for ch in code)
    return opts(f, c, t, m, blink)


def _draw(key, code, palette, blink=False, glitch=False):
    sprite = DRAW[key](_variant_opts(code, blink, glitch))
    rows = sprite.rows()
    where = '%s/%s%s' % (key, code, '/blink' if blink else '')
    if len(rows) != 48:
        raise BuildError('%s: expected 48 rows, got %d' % (where, len(rows)))
    for y, row in enumerate(rows):
        if len(row) != 48:
            raise BuildError('%s: row %d has %d characters, expected 48' % (where, y, len(row)))
    used = set(''.join(rows)) - {'.'}
    missing = sorted(used - set(palette))
    if missing:
        raise BuildError('%s: colour roles missing from palette: %s' % (where, ', '.join(missing)))
    return sprite, rows


def build_data():
    manifest = json.loads((HERE / 'manifest.json').read_text())
    species_meta = manifest['species']
    data = {}
    open_sprites = {}
    glitch_sprites = {}
    violations = []

    for key in DRAW:
        if key not in species_meta:
            raise BuildError('%s: missing from manifest.json' % key)
        palette = species_meta[key]['palette']['colours']
        v_map = {}
        b_map = {}
        open_rows = {}
        for code in VARIANTS:
            sprite, rows = _draw(key, code, palette, blink=False)
            open_str = ''.join(rows)
            _, blink_rows = _draw(key, code, palette, blink=True)
            blink_str = ''.join(blink_rows)
            diff = diff_frames(open_str, blink_str)
            if not diff:
                violations.append('%s/%s: blink frame is identical to the open frame' % (key, code))
            v_map[code] = encode(open_str)
            b_map[code] = diff
            open_rows[code] = open_str
            open_sprites[(key, code)] = sprite

        for code in VARIANTS:
            for bit in range(4):
                if code[bit] != '0':
                    continue
                flipped = code[:bit] + '1' + code[bit + 1:]
                a = open_rows[code]
                b = open_rows[flipped]
                changed = sum(1 for x, y in zip(a, b) if x != y)
                if changed < MIN_OPTION_DIFF:
                    violations.append(
                        '%s: options %s vs %s change only %d pixels (minimum %d)'
                        % (key, code, flipped, changed, MIN_OPTION_DIFF)
                    )

        glitch = species_meta[key].get('glitch')
        if glitch:
            glitch_palette = glitch['colours']
            glitch_sprite, glitch_rows = _draw(key, 'glitch', glitch_palette, glitch=True)
            glitch_open = ''.join(glitch_rows)
            glitch_blink_sprite, glitch_blink_rows = _draw(
                key, 'glitch', glitch_palette, blink=True, glitch=True
            )
            glitch_blink = ''.join(glitch_blink_rows)
            glitch_diff = diff_frames(glitch_open, glitch_blink)
            if not glitch_diff:
                violations.append('%s/glitch: blink frame is identical to the open frame' % key)
            v_map['glitch'] = encode(glitch_open)
            b_map['glitch'] = glitch_diff
            glitch_sprites[key] = (glitch_sprite, glitch_blink_sprite)

        data[key] = {'v': v_map, 'b': b_map}

    return data, violations, open_sprites, manifest, glitch_sprites


def render_js(data):
    return 'window.SPRITES = ' + json.dumps(data, separators=(',', ':')) + ';'


def write_sheets(out_dir, open_sprites, manifest, glitch_sprites):
    out = pathlib.Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    palettes = {k: manifest['species'][k]['palette']['colours'] for k in DRAW}

    def make_tile(key, code, solid=False):
        return tile(open_sprites[(key, code)], palettes[key], solid=solid)

    all_tiles = [make_tile(k, '0000') for k in DRAW]
    sheet(all_tiles, 4, 6, out / 'all.png')
    solid_tiles = [make_tile(k, '0000', solid=True) for k in DRAW]
    sheet(solid_tiles, 4, 4, out / 'solid.png')
    for key in DRAW:
        tiles = [make_tile(key, code) for code in VARIANTS]
        sheet(tiles, 4, 4, out / ('parts-%s.png' % key))
    glitch_tiles = []
    for key in DRAW:
        if key not in glitch_sprites:
            continue
        pal = manifest['species'][key]['glitch']['colours']
        for sprite in glitch_sprites[key]:
            glitch_tiles.append(tile(sprite, pal))
    if glitch_tiles:
        sheet(glitch_tiles, 4, 4, out / 'glitch.png')


def main(argv):
    sheet_dir = None
    if len(argv) == 3 and argv[1] == '--sheets':
        sheet_dir = argv[2]
    elif len(argv) != 1:
        print('usage: python build.py [--sheets DIR]', file=sys.stderr)
        return 2

    try:
        data, violations, open_sprites, manifest, glitch_sprites = build_data()
    except BuildError as exc:
        print('build failed: %s' % exc, file=sys.stderr)
        return 1

    if violations:
        for violation in violations:
            print(violation, file=sys.stderr)
        print('%d rule violation(s); sprites.js not written' % len(violations), file=sys.stderr)
        return 1

    (HERE / 'sprites.js').write_text(render_js(data))
    if sheet_dir is not None:
        write_sheets(sheet_dir, open_sprites, manifest, glitch_sprites)
    print('%d species built' % len(data))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
