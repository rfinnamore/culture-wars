"""Small things that belong to one place, set close round its landmark, and life in the open sea. Drawn pixel by pixel; '.' is empty."""

DRESSING = {
    'signal-hill': [
        ['.kkk..', 'kWddk.', 'kdcbk.', '.kbkk.', '..kck.', '.kkckk', '.kkkkk'],
        ['..P..', '..k..', '..d..', '.kdk.', '..c..', '.kck.', 'kbkbk'],
    ],
    'arclight': [
        ['.kkkk.', 'kOBBOk', 'kiWiik', 'kOBBOk', 'kNOONk', '.kkkk.'],
        ['..i..', '.iWi.', '..k..', '.kdk.', '.kck.', 'kkbkk'],
    ],
    'switchyard': [
        ['.kkkkkkkk.', 'kPPPPPPPPk', 'knknnknnkk', '.kckkkkck.', 'O.O.O.O.O.'],
        ['kkkkkkk.', 'khhhhhfk', 'kgggggfk', '.kckkck.', 'O.O.O.O.'],
        ['.kkk.', 'kPkMk', '.kkk.', '..c..', '..c..', '.kkk.'],
    ],
    'lowtown': [
        ['kkkkkk', 'kjWjjk', 'kkkkkk', '..c...', '..c...', '.kkk..'],
        ['.kkk.', 'klllk', '.kkk.', '..b..', '..b..', '..b..', '.kkk.'],
        ['.kkkkk.', 'kiWiWik', 'khhhhfk', 'kglgjfk', 'kkkkkkk'],
    ],
    'kilnmouth': [
        ['.kkk..', 'kBOOk.', '.kOkkk', 'kBOkBk', 'kOONOk', '.kkkk.'],
        ['...kk..', '.kkbkk.', 'kbkkabk', 'kakqkak', 'kkkkkkk'],
    ],
    'ashfall': [
        ['...k...', '..kpk..', '.kponk.', 'kpoonnk', 'WddddcW', '.cccc..'],
        ['.k...', 'kbk..', 'kakkk', 'kakbk', 'ddddd'],
        ['..k.k', '.kNk.', 'k.Nk.', '.kN..', 'ddddd'],
    ],
    'blackvent': [
        ['..k..', '.kbk.', '.kbak', 'kbaak', 'kaamk', 'kkkkk'],
        ['.b.b.', '..b..', '.kkk.', 'kaqak', 'kkkkk'],
    ],
    'ember-coast': [
        ['.kk.kk.', 'kbkkbak', 'kakkaak', 'kaqkaqk', 'kkkkkkk'],
        ['..k....', '.kpk.k.', '.kokkpk', 'kpoqkok', 'kkkkkkk'],
    ],
    'tidewall': [
        ['..kk..', '.kPPk.', '.kWWk.', '.kPPk.', '8kkkk8', '.8888.'],
        ['.kkkk.k', 'kdccbkd', 'kcbbakc', '8kkkk8k'],
    ],
    'drowned-market': [
        ['.kkkk..', 'kBOBOk.', 'kONONkk', 'kBOBkBk', '88888kk', '.8..88.'],
        ['...k...', '..kWk..', '..kWWk.', 'k.kkkkk', 'kOBBOk.', '.88888.'],
    ],
    'lantern-reef': [
        ['.k.', 'krk', 'kqk', '.k.', '.O.', '.O.', '8O8', '.8.'],
        ['j...j', 'jj.jj', '.jjj.', '..j..', '.888.'],
        ['.kkk.', 'kqqqk', 'krWrk', 'kqqqk', '.kkk.', '..P..', '88888'],
    ],
    'mirrorpan': [
        ['..k..', '.kWk.', 'kWHGk', '.kGk.', '..k..'],
        ['.EEEE.', 'E0W00E', 'E000iE', '.EEEE.'],
    ],
    'shatterline': [
        ['k....k', 'Hk..kH', 'kHkkHk', '.kHGk.', '..kk..'],
        ['..kk', '.kHk', 'kHFk', 'kGk.', 'kk..'],
    ],
    'quiet-furnace': [
        ['..kk..', '..Hk..', '.kHGk.', 'kHWGFk', 'kHqqFk', '.kkkk.'],
        ['.kk.', 'kWHk', 'kHGk', '.kk.'],
    ],
    'the-gate': [
        ['.M..', '.W..', '.k..', 'kLk.', 'kKk.', 'kkk.'],
        ['..kk..', '.kLKk.', '.kKJk.', 'kLKJJk', 'kKKJJk', 'kkkkkk'],
        ['..M..', '.MWM.', 'kkkkk', '.kLk.', '.kKk.', 'kkkkk'],
    ],
    'the-well': [
        ['.kkk.', 'kdcbk', 'kcMbk', 'kcbak', 'kcbak', 'kkkkk'],
        ['.kkk.', 'k...k', 'kOBOk', 'kNONk', '.kkk.'],
    ],
    'rootway': [
        ['.kkkk.', 'kPWPPk', 'kPPPWk', '.kddk.', '.kdck.', '..kk..'],
        ['.kk.', 'klqk', '.kk.', '.O..', '.O..', '.kk.'],
        ['..kk....', '.kPWkkk.', 'kkddkPPk', '..dckkdk', '..kk.kk.'],
    ],
    'greywater': [
        ['v..x.v.', 'v.vx.v.', '.vuvuv.', '.uuuuu.', 'cdddddc', '.ccccc.'],
        ['.kk....', 'kWWk...', 'k.kWk..', '..kWWkk', '..kWddk', '...kkk.', '...r.r.'],
        ['...k..k.', '....kOkk', '.....kBk', '.kkkkBk.', 'kBBOOk..', 'kOOONk..', 'kkkkkk..'],
        ['.kkk.', 'kdddk', '.kck.', '.krk.', 'kdcck', 'kkkkk'],
    ],
    'thornmere': [
        ['.j...', 'jWj.j', '.jujW', 'vuv.j', '.uvu.', 'uuuuu'],
        ['.kkkk.', 'kWWWdk', 'kkWkdk', 'kWWddk', '.kWWk.', '.uu.u.'],
    ],
    'high-bough': [
        ['....kk...', '..kkPPkk.', '.kPPPnnnk', '..kOlONk.', '..kOkONk.', '...kNk...', '...kNk...', '..kkkkk..'],
        ['.kkkkk.', 'kBOkBOk', 'kOkBOkk', 'kkOOkOk', 'kkkkkkk'],
        ['.kkk.', 'kBBOk', 'kOkOk', 'kBBOk', '.kkk.'],
    ],
    'saltgate': [
        ['...k...', '..kWk..', '.kWWdk.', 'kWWWddk', 'kkkkkkk'],
        ['....k....', '...kPk...', '..kWPWk..', '.kPWPWPk.', 'kWPWkWPWk', 'kkkkkkkkk'],
        ['.kk.....', 'kBOk.kk.', '.kOkkOOk', '..kPPOOk', '..kOOOOk', '..kNkkNk', '..kk..kk'],
    ],
    'long-noon': [
        ['...k...', '..krk..', '..kDk..', '.kDCBk.', 'BkkkkkB', '.BBBBB.'],
        ['....k....', '...klk...', '..kiWik..', '.kWiWiWk.', 'kiWikiWik', 'kkkkkkkkk'],
        ['.kkk.', 'kDCBk', '.kBk.', 'kDCBk', 'kCCBk', '.kkk.'],
    ],
    'sunfall': [
        ['...r...', '..kWk..', '.krrqk.', '.krqqk.', 'krqqook', 'BkkkkkB'],
        ['.k......', '.OPP....', '.OPPPll.', '.O...lll', '.O.....', '.O.....', 'kkk....'],
    ],
    'dry-court': [
        ['kkkkk', 'kDCBk', '.kCk.', '.kCk.', '.kBk.', 'kDCBk', 'kkkkk'],
        ['..kk....', '.kDCk...', '.kCBk.kk', '..kkkkDk', 'kDCCCCBk', 'kkkkkkkk'],
        ['.kkk.', 'kDDBk', '.kkk.', 'kDCBk', 'kCCBk', 'kCCBk', '.kkk.'],
        ['..kkk..', '.kDDCk.', '.kDkkk.', '.kCCBk.', 'kDCCBBk', 'kCCCBBk', 'kkkkkkk'],
    ],
}

# Life in open water. Two frames each. Each goes to the roomiest water left, in this order.
SEA = [
    # a whale
    [[
        '........4.4..............', '.......4.4.4.............', '.........4...........k.k.', '.....kkkkkkkkk......k1k1k', '...kk222222222kk.....k2k.', '..k2222222222222kk..k22k.', '.k22W222222222222 2kk22k.'.replace(' ', '2')[:25], '.k2k22222222222222222k...', '.kdddddd222222222222k....', '4.kkdddddd2222222kkk.4...', '.444.kkkkkkkkkkk.4444....',
    ], [
        '.........................', '.........4...............', '........4.4..........k.k.', '.....kkkkkkkkk......k1k1k', '...kk222222222kk.....k2k.', '..k2222222222222kk..k22k.', '.k22W222222222222222k22k.', '.k2k22222222222222222k...', '.kdddddd222222222222k....', '.4kkdddddd2222222kkk4....', '4.44.kkkkkkkkkkk44.44....',
    ]],
    # a ghost ship with torn sails
    [[
        '.......k........', '...kkk.k.kkk....', '..kMLLkkkMLLk...', '..kLL.LkkLLL.k..', '..k.LLLkkL.LLk..', '...kLL.kk.LLk...', '....k..kk..k....', 'k......kk.....kk', 'kKkkkkkkkkkkkKLk', '.kKKJKKJKKJKKJk.', '..kJMJJMJJMJJk..', '4..kkkkkkkkkk..4', '.44.4444444.444.',
    ], [
        '................', '.......k........', '...kkk.k.kkk....', '..kLMLkkkLMLk...', '..kLL.LkkLLL.k..', '..k.LLLkkL.LLk..', '...kLL.kk.LLk...', 'k...k..kk..k..kk', 'kKkkkkkkkkkkkKLk', '.kKKJKKJKKJKKJk.', '..kJJMJJMJJMJk..', '.4.kkkkkkkkkk.4.', '4.444.4444.444..',
    ]],
    # a turtle carrying a garden
    [[
        '......vv........', '....vvuuvv......', '...vuOuuuuv.....', '..kkkkOkkkkk....', '.k6756756756k.kk', 'k675675675675k7k', 'k567567567567677k'[:16], '.kkkkkkkkkkkkkk.', '..k7k....k7k....', '4..4..44..4..44.',
    ], [
        '......vv........', '....vvuuvv......', '...vuOuuuuv.....', '..kkkkOkkkkk....', '.k6756756756k...', 'k675675675675kkk', 'k5675675675676 7k'.replace(' ', '')[:16], '.kkkkkkkkkkkkkk.', '.k7k....k7k.....', '.44..4..4..4.4..',
    ]],
    # a whirlpool
    [[
        '....4444444....', '..44.......44..', '.4...33333...4.', '4..33.....3...4', '4.3...444..3..4', '4.3..4.0.4..3.4', '4..3..400.4.3.4', '.4..3...44..3.4', '..4..33....3..4', '...4...3333..4.', '....44.....44..', '......44444....',
    ], [
        '....4444444....', '..44..333..44..', '.4..33...33..4.', '4..3..44...3..4', '4.3..4..4..3..4', '4.3..4.0..4.3.4', '4..3..4004..3.4', '.4..3.......3.4', '..4..3...33...4', '...4..333....4.', '....44.....44..', '......44444....',
    ]],
    # a compass rose, the one thing here that is a map mark and not a creature
    [[
        '........W........', '.......WWc.......', '.......WWc.......', '....4..WWc..4....', '.....4.WWc.4.....', '......4WWc4......', '.......WWc.......', '.WWWWWWWPnnnnnnn.',
        'WWWWWWWWkccccccc.', '.ccccccccPWWWWWW.', '.......cWW.......', '......4cWW4......', '.....4.cWW.4.....', '....4..cWW..4....', '.......cWW.......', '.......cWW.......', '........W........',
    ]] * 2,
]
