"""Set pieces: one-off scenery that gives the bigger territories something of their own. About half a landmark's size, so they never compete."""
from art import Art, box, ell, line, poly, tube


def bones():
    """A dragon that didn't make it across the dunes: a horned skull, and ribs standing out of the sand."""
    a = Art()
    for x, h in ((14, 9), (18, 10), (22, 7)):
        a.flat(line((x, 15), (x - 1, 15 - h // 2), (x, 15 - h + 2), (x + 2, 15 - h)), 'W').dots('c', (x, 15), (x, 14))
    a.shade(poly((1, 13), (3, 9), (7, 7), (10, 9), (10, 13), (7, 15), (2, 15)), 'WWdc')
    a.flat(line((9, 8), (11, 5), (10, 2)), 'd').flat(line((6, 7), (7, 4), (6, 2)), 'W')
    return a.dots('k', (6, 10), (7, 10), (6, 11), (2, 12), (3, 15), (5, 15), (7, 15))


def oasis():
    a = Art()
    a.flat(ell(2, 10, 18, 17), '6', line='k').flat(ell(4, 11, 16, 15), '3').dots('4', (7, 12), (8, 12), (9, 12), (11, 14), (12, 14))
    for x, y, lean in ((4, 11, -1), (15, 10, 1)):
        a.flat(line((x, y), (x, y - 3), (x + lean, y - 6)), 'O')
        top, side = y - 7, x + lean
        a.dots('v', (side, top), (side - 1, top), (side + 1, top), (side - 2, top - 1), (side + 2, top - 1))
        a.dots('u', (side - 3, top), (side + 3, top), (side - 3, top + 1), (side + 3, top + 1), (side - 1, top + 1), (side + 1, top + 1))
    return a


def pyramid():
    """Three broken steps of something older than the sand."""
    a = Art()
    for x0, y0, x1, y1 in ((1, 11, 16, 14), (4, 7, 13, 11), (6, 3, 11, 7)):
        a.shade(box(x0, y0, x1, y1), 'DCBA').flat(box((x0 + x1) // 2 + 2, y0 + 1, x1 - 1, y1 - 1), 'B')
    a.rect('k', 8, 4, 9, 7).rect('D', 7, 8, 10, 14).rect('B', 7, 9, 10, 9).rect('B', 7, 11, 10, 11).rect('B', 7, 13, 10, 13)
    return a


def colossus():
    """A stone face the forest has nearly finished with."""
    a = Art()
    a.shade(poly((3, 19), (2, 8), (4, 3), (9, 1), (14, 3), (16, 8), (15, 19)), 'dcba')
    a.rect('d', 3, 7, 15, 7).rect('k', 4, 9, 7, 10).rect('k', 11, 9, 14, 10).dots('M', (6, 10), (12, 10))
    a.flat(box(8, 8, 10, 14), 'c').rect('d', 8, 8, 8, 13).rect('a', 7, 15, 11, 15).rect('k', 5, 17, 13, 17)
    a.dots('u', (4, 4), (4, 5), (4, 6), (13, 3), (13, 4), (13, 5), (13, 6), (13, 7), (15, 12), (15, 13), (15, 14)).dots('v', (4, 5), (13, 5), (15, 13))
    a.shade(ell(2, 0, 9, 3), 'xvut').shade(ell(0, 16, 5, 20), 'xvut').shade(ell(13, 17, 18, 21), 'xvut')
    return a


def falls():
    """A cliff with a waterfall and a pool."""
    a = Art()
    a.shade(poly((1, 13), (2, 4), (16, 4), (17, 13)), 'cbak').shade(poly((0, 4), (4, 1), (13, 0), (18, 3), (13, 5), (5, 5)), 'xvut')
    a.flat(box(7, 3, 11, 14), '3', line='k').rect('4', 8, 3, 8, 13).rect('4', 10, 5, 10, 13).dots('W', (8, 6), (10, 9), (9, 11), (8, 12))
    a.flat(ell(2, 12, 16, 18), '3', line='k').flat(ell(5, 13, 13, 16), '4').dots('W', (6, 14), (8, 13), (11, 14), (9, 15))
    return a


def volcano():
    a = Art()
    a.shade(poly((1, 20), (5, 13), (8, 6), (14, 6), (17, 13), (22, 20)), 'ponm')
    a.flat(ell(8, 4, 14, 7), 'm', line='k').rect('q', 9, 5, 13, 6).dots('r', (10, 5), (11, 5), (12, 6))
    a.flat(line((10, 7), (9, 11), (11, 14), (8, 20)), 'q').flat(line((13, 7), (14, 12), (17, 19)), 'q').dots('r', (9, 11), (10, 13), (9, 18), (14, 12), (16, 17))
    a.shade(ell(9, 0, 13, 3), 'cbaa')
    return a


# Each drawing goes to the first of these territories with room for it.
PIECES = [
    (bones, ['long-noon', 'sunfall', 'saltgate', 'dry-court']), (oasis, ['sunfall', 'long-noon', 'saltgate', 'dry-court']), (pyramid, ['dry-court', 'saltgate', 'sunfall', 'long-noon']),
    (colossus, ['greywater', 'thornmere', 'rootway', 'high-bough']), (falls, ['high-bough', 'thornmere', 'greywater', 'rootway']), (volcano, ['blackvent', 'ashfall', 'ember-coast']),
]


def piece(fn):
    """The drawing moved to 0, 0, with its size."""
    pixels = fn().pixels()
    x0, y0 = min(x for x, _ in pixels), min(y for _, y in pixels)
    moved = {(x - x0, y - y0): c for (x, y), c in pixels.items()}
    return moved, max(x for x, _ in moved) + 1, max(y for _, y in moved) + 1
