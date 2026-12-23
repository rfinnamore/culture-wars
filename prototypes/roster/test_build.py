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

    for key in DRAW:
        entry = data[key]
        assert set(entry['v']) == set(build.VARIANTS), (key, 'variants')
        assert set(entry['b']) == set(build.VARIANTS), (key, 'blink variants')
        for code in build.VARIANTS:
            f, c, t, m = (int(ch) for ch in code)
            open_str = build.decode(entry['v'][code])
            blink_str = ''.join(DRAW[key](opts(f, c, t, m, True)).rows())
            assert build.apply_diff(open_str, entry['b'][code]) == blink_str, (key, code, 'blink diff')

    second = run_build()
    assert first == second, 'two builds differ'
    assert len(first) < 700 * 1024, 'sprites.js is %d bytes (limit 700 KB)' % len(first)
    print('ok: %d species, %d bytes' % (len(data), len(first)))


if __name__ == '__main__':
    main()
