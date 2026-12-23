"""Plain-assert checks for build.py and the generated sprites.js."""
import sys

sys.dont_write_bytecode = True

import json
import pathlib
import subprocess

import build
from render import opts
from species import DRAW

HERE = pathlib.Path(__file__).resolve().parent


def run_build():
    proc = subprocess.run(
        [sys.executable, 'build.py'],
        cwd=str(HERE),
        capture_output=True,
        text=True,
    )
    assert proc.returncode == 0, 'build.py failed:\n' + proc.stderr
    return (HERE / 'sprites.js').read_bytes()


def main():
    first = run_build()

    for key in DRAW:
        for code in build.VARIANTS:
            f, c, t, m = (int(ch) for ch in code)
            open_rows = DRAW[key](opts(f, c, t, m)).rows()
            open_str = ''.join(open_rows)
            assert build.decode(build.encode(open_str)) == open_str, (key, code)

    text = first.decode()
    prefix = 'window.SPRITES = '
    assert text.startswith(prefix) and text.endswith(';'), 'bad sprites.js wrapper'
    data = json.loads(text[len(prefix):-1])
    assert set(data) == set(DRAW), 'species keys differ'
    manifest = json.loads((HERE / 'manifest.json').read_text())

    for key in DRAW:
        entry = data[key]
        has_glitch = 'glitch' in manifest['species'][key]
        expected_keys = set(build.VARIANTS) | ({'glitch'} if has_glitch else set())
        assert set(entry['v']) == expected_keys, (key, 'variants')
        assert set(entry['b']) == expected_keys, (key, 'blink variants')
        for code in build.VARIANTS:
            f, c, t, m = (int(ch) for ch in code)
            open_str = build.decode(entry['v'][code])
            blink_str = ''.join(DRAW[key](opts(f, c, t, m, True)).rows())
            assert build.apply_diff(open_str, entry['b'][code]) == blink_str, (key, code, 'blink diff')
        if has_glitch:
            glitch_open = build.decode(entry['v']['glitch'])
            assert build.decode(build.encode(glitch_open)) == glitch_open, (key, 'glitch round trip')
            expected_open = ''.join(DRAW[key](opts(glitch=True)).rows())
            assert glitch_open == expected_open, (key, 'glitch sprite')
            expected_blink = ''.join(DRAW[key](opts(blink=True, glitch=True)).rows())
            assert glitch_open != expected_blink, (key, 'glitch blink differs')
            assert build.apply_diff(glitch_open, entry['b']['glitch']) == expected_blink, (
                key, 'glitch blink diff'
            )
            for code in build.VARIANTS:
                ordinary = build.decode(entry['v'][code])
                changed = sum(1 for a, b in zip(glitch_open, ordinary) if a != b)
                assert changed >= 200, (key, code, 'glitch differs by only %d pixels' % changed)

    second = run_build()
    assert first == second, 'two builds differ'
    assert len(first) < 700 * 1024, 'sprites.js is %d bytes (limit 700 KB)' % len(first)
    print('ok: %d species, %d bytes' % (len(data), len(first)))


if __name__ == '__main__':
    main()
