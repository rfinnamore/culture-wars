/* Domain icons, 12 x 12, same letter-per-pixel format as kit.js. Exports one global, WarIcons. */
(function () {
  'use strict'
  const INK = { k: '#0b0714', w: '#f6efdf', g: '#ffc94f', o: '#e07a2c', r: '#ff5a4f', d: '#8f2b45', b: '#4fb8e8', n: '#8be36a', f: '#3f8f45', t: '#238d96', p: '#b08cff', v: '#5a43a8', s: '#b9add6', u: '#7a5232', m: '#63f3e2' }
  const ART = {
    flame: '.....r......|.....rr.....|....rrr..r..|..r.rorr.rr.|..rrroorrrr.|.rrroogorrr.|.rroggggorr.|.roggwwggor.|.roggwwwgor.|.rroggwggrr.|..rrogggrr..|...rrrrrr...',
    deep: '............|..bb....bb..|.bwwb..bwwb.|bw..bbbb..bb|............|..bb....bb..|.bttb..bttb.|bt..tttt..tt|............|..tt....tt..|.tvvt..tvvt.|tv..vvvv..vv',
    root: '.....nn.....|...n.nn.nn..|..nnnnnnnn..|.nnfnnnnfnn.|..nnnffnnn..|....nuun....|.....uu.....|.....uu.....|...uuuuuu...|..uu.uu.uu..|.uu.uu.u..u.|.u..u..uu..u',
    storm: '...sssss....|..swwwwwss..|.swwwwwwwss.|sswwwwwwwwss|ssssssssssss|....ggg.....|...ggg......|..ggggg.....|....ggg.....|...ggg......|...gg.......|...g........',
    hunger: '.rrrrrrrrrr.|rrddddddddrr|rdwdwwdwwddr|rdw.ww.ww.dr|rd........dr|rd.kkkkkk.dr|rd........dr|rd.w.ww.w.dr|rddwdwwdwddr|rrddddddddrr|.rrrrrrrrrr.|............',
    law: '.....gg.....|.gggggggggg.|.g...gg...g.|.g...gg...g.|g.g..gg..g.g|g.g..gg..g.g|ggg..gg..ggg|.g...gg...g.|.....gg.....|.....gg.....|...gggggg...|..oooooooo..',
    dream: '....ppp.....|..ppp....w..|.ppp....www.|.pp......w..|ppp.........|ppp.........|ppp......w..|pppp........|.pppp....pp.|.vppppppppp.|..vvppppvv..|....vvvv....',
    war: '.w..........|.ww.........|.sww........|..sww.......|...sww......|....sww.....|.....sww.g..|......swgg..|.......ggo..|.....gggoo..|......g..uu.|..........uu'
  }
  const NAMES = { flame: 'Flame', deep: 'Deep', root: 'Root', storm: 'Storm', hunger: 'Hunger', law: 'Law', dream: 'Dream', war: 'War' }
  const COLOUR = { flame: '#ff7a5c', deep: '#4fb8e8', root: '#8be36a', storm: '#ffd86b', hunger: '#ff6b76', law: '#ffc94f', dream: '#b08cff', war: '#d5cfe6' }
  /** Decorative by default: always print the domain's name beside it. */
  const icon = (key, size = 24) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 12; cv.style.cssText = `width:${size}px;height:${size}px;flex:none`; cv.setAttribute('aria-hidden', 'true')
    const c = cv.getContext('2d')
    ART[key].split('|').forEach((row, y) => [...row].forEach((p, x) => { if (INK[p]) { c.fillStyle = INK[p]; c.fillRect(x, y, 1, 1) } }))
    return cv
  }
  globalThis.WarIcons = { icon, ART, INK, NAMES, COLOUR }
})()
