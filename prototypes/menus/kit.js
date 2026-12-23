/* Shared pieces every screen uses. Classic script; exports one global, Kit. */
(function () {
  'use strict'
  const h = (tag, props, ...kids) => {
    const el = document.createElement(tag)
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue
      if (k === 'class') el.className = v
      else if (k === 'style') el.style.cssText = v
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
      else if (k in el && typeof v !== 'string') el[k] = v
      else el.setAttribute(k, v === true ? '' : v)
    }
    el.append(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false).map((x) => (x instanceof Node ? x : String(x))))
    return el
  }

  // 12 px icons: one letter per pixel, coloured by INK.
  const INK = { k: '#0b0714', w: '#f6efdf', g: '#ffc94f', o: '#b86a1e', m: '#63f3e2', t: '#238d96', r: '#ff6b76', d: '#8f2b45', p: '#8f7bd6', v: '#4a3a86', n: '#8be36a', f: '#3f8f45', b: '#4fb8e8', s: '#b9add6' }
  const ART = {
    coin: '....gggg....|..ggwwggoo..|.ggwggggggo.|.gwggkkggoo.|ggwgkggggggo|ggggkggggggo|ggggkggggggo|ggggkggggggo|.ggggkkggoo.|.gggggggggo.|..oggggooo..|....oooo....',
    map: 'ww..ssss..ww|wnnwssssbbbw|wnnnssssbbbw|wnnfsnnsbbbw|wnffsnnsbrbw|wbbbsnfsrrrw|wbbbsffsbrbw|wbnbssssbbnw|wnnnssssbnnw|wnnfssssnnfw|wffwssssffww|ww..ssss..ww',
    exchange: '....pppp....|..ppwwppvv..|..pwppppvv..|.kkkkkkkkkk.|.wrwrwrwrwr.|.wrwrwrwrwr.|..kkkkkkkk..|..gokkkkgo..|..gokkkkgo..|.gggggggggo.|.gwwggggggo.|.oooooooooo.',
    vault: '.oooooooooo.|ogggggggggoo|ogwggggggggo|oggggggggggo|kkkkkkkkkkkk|ogggwkkwgggo|oggggkkggggo|oggggkkggggo|oggggwwggggo|oggggggggggo|ogggggggggoo|.oooooooooo.',
    clan: '.ss.........|.srrrrrrrr..|.srwwrrrrrr.|.srrrrrrrdd.|.srrwwwwrd..|.srrwrrwrdd.|.srrwwwwrrd.|.srrrrrrrrdd|.sddrrddddd.|.ss..dd.....|.ss.........|.ss.........',
    ranks: 'gggggggggggg|gogggwgggogg|g.ogwwggo..g|g.oggwggo..g|.gogggggo.g.|..gogggo.g..|....oggo....|.....oo.....|.....gg.....|....gggg....|...gwgggo...|...oooooo...',
    bell: '.....gg.....|....gggo....|...gwgggo...|..gwggggoo..|..gwggggoo..|..gwggggoo..|..ggggggoo..|.gggggggggo.|gggggggggggo|oooooooooooo|.....ww.....|.....ss.....',
    gear: '....ssss....|.ss.ssss.ss.|.ssssssssss.|..ssskkkss..|ssss....ssss|sssk....ksss|sssk....ksss|ssss....ssss|..sskkkkss..|.ssssssssss.|.ss.ssss.ss.|....ssss....',
    shield: 'bbbbbbbbbbbb|bwwwbbbbbbbb|bwwbbbbbbbbb|bwbbbbbbbbbb|bwbbbbbbbbbb|bbbbbbbbbbbb|.bbbbbbbbbb.|.bbbbbbbbbb.|..bbbbbbbb..|...bbbbbb...|....bbbb....|.....bb.....',
    swords: 'w..........w|ww........ww|.ww......ww.|..ww....ww..|...ww..ww...|....wwww....|.....ww.....|....wwww....|.g.ww..ww.g.|..gw....wg..|..ogg..ggo..|.oo.g..g.oo.',
    'neon-grid': '............|.....bb.....|.....bb..mm.|.bb.bb..mm.|.bb.bbb.mmm.|.bbbbgb.mgm.|bbgbbbbmmmm.|bbbbgbbmgmmm|bgbbbbgmmmmm|bbbbbbbmmgmm|bgbbgbbmmmmm|bbbbbbbmmmmm',
    canopy: '....nnnn....|..nnnnnnff..|.nnwnnnnnff.|.nwnnnnnnff.|nnnnnnnnnfff|nnnnnnnnffff|.nnnnnnffff.|..ffffffff..|.....oo.....|.....oo.....|....oooo....|...oooooo...',
    geothermal: '......s.....|.....s......|......s.....|.....rr.....|....rgrr....|....rggr....|...vrggrv...|...vvrrvv...|..vvvrvvvv..|..vvvrrvvv..|.vvvvvrvvvv.|vvvvvvvvvvvv',
    'solar-dunes': '........gg..|.......gwgg.|.......gggg.|........gg..|...o........|..ogg.......|.ogggg...o..|ogggggg.ogg.|ggggggggoggg|gggggggggggg|oogggggggggg|oooooooooooo'
  }
  const icon = (name, size = 24, label) => {
    const cv = h('canvas', { width: 12, height: 12, style: `width:${size}px;height:${size}px;flex:none`, 'aria-hidden': label ? undefined : 'true', role: label ? 'img' : undefined, 'aria-label': label })
    const c = cv.getContext('2d')
    ART[name].split('|').forEach((r, y) => [...r].forEach((p, x) => { if (INK[p]) { c.fillStyle = INK[p]; c.fillRect(x, y, 1, 1) } }))
    return cv
  }

  // Sprites: unpack once, recolour by mutation, never redraw parts.
  const cache = new Map()
  const unpack = (code) => code.replace(/(\d+)(\D)/g, (_, n, c) => c.repeat(+n))
  const colours = (key, mutation) => {
    const p = { ...MANIFEST.species[key].palette.colours }
    const own = p.a
    if (mutation === 'shiny') Object.assign(p, { a: '#ffca49', d: '#fffcb1', c: '#df7841', b: '#883d4e', h: own })
    if (mutation === 'albino') Object.assign(p, { a: '#ffe6df', d: '#fffdf6', c: '#e996a5', b: '#965273', e: '#ff517a', s: '#ffc8ca', h: own })
    if (mutation === 'glitch') Object.assign(p, { a: '#fc459a', c: '#a32b8c', b: '#4b2170', d: '#15fcff', g: '#15fcff', h: '#fc459a' })
    return p
  }
  const frame = (key, parts, mutation, blink) => {
    const id = [key, parts, mutation, blink].join()
    if (cache.has(id)) return cache.get(id)
    const cells = [...unpack(SPRITES[key].v[parts])]
    if (blink) { const b = SPRITES[key].b[parts]; for (let i = 0; i < b.length; i += 2) cells[b[i]] = b[i + 1] }
    if (mutation === 'glitch') for (const [y, by] of [[11, 2], [12, 2], [19, -3], [27, 3], [28, 3], [36, -2]]) {
      const row = cells.slice(y * 48, y * 48 + 48); for (let x = 0; x < 48; x++) cells[y * 48 + x] = row[x - by] || '.'
    }
    const pal = colours(key, mutation), cv = h('canvas', { width: 48, height: 48 }), c = cv.getContext('2d')
    cells.forEach((p, i) => { if (p !== '.') { c.fillStyle = pal[p]; c.fillRect(i % 48, Math.floor(i / 48), 1, 1) } })
    cache.set(id, cv)
    return cv
  }
  /** who = { species, parts, mutation }. alive adds idle motion and blinking. */
  const sprite = (who, size = 96, alive = false) => {
    const cv = h('canvas', { width: 48, height: 50, style: `width:${size}px;height:${(size * 50) / 48}px`, role: 'img', 'aria-label': MANIFEST.species[who.species].name })
    cv.who = who
    if (alive) cv.dataset.alive = MANIFEST.species[who.species].floats ? 'float' : 'stand'
    pose(cv, 0)
    return cv
  }
  function pose(cv, tick) {
    const { species, parts, mutation } = cv.who, c = cv.getContext('2d'), down = tick % 2 === 1
    const src = frame(species, parts, mutation, tick % 9 === 4)
    c.clearRect(0, 0, 48, 50)
    if (cv.dataset.alive === 'float') c.drawImage(src, 0, down ? 2 : 0)
    else if (down) { c.drawImage(src, 0, 0, 48, 30, 0, 3, 48, 30); c.drawImage(src, 0, 31, 48, 17, 0, 33, 48, 17) } // chest sinks one pixel, feet stay
    else c.drawImage(src, 0, 2)
  }
  const still = () => document.body.classList.contains('still') || matchMedia('(prefers-reduced-motion: reduce)').matches
  let beat = 0
  setInterval(() => { if (still() || document.hidden) return; beat++; document.querySelectorAll('canvas[data-alive]').forEach((cv) => pose(cv, beat)) }, 520)

  // Habitat backdrops, 96 x 64, drawn from a fixed seed so they never flicker.
  const scene = (biome) => {
    const cv = h('canvas', { width: 96, height: 64, class: 'scene', 'aria-hidden': 'true' }), c = cv.getContext('2d')
    let s = 4711; const rnd = (n) => (s = (s * 16807) % 2147483647) % n, box = (x, y, w, hh, col) => { c.fillStyle = col; c.fillRect(x, y, w, hh) }
    const sky = (list) => list.forEach((col, i) => box(0, Math.round((i * 64) / list.length), 96, 64, col))
    if (biome === 'neon-grid') {
      sky(['#10112d', '#181844', '#29245f', '#523174', '#a3537c', '#ff957c'])
      for (const [col, base, lit] of [['#432967', 26, '#955284'], ['#292051', 34, '#e57798'], ['#110f2a', 44, '#53abc0']]) for (let x = 0; x < 96;) { const w = 6 + rnd(9), y = base + rnd(12); box(x, y, w, 64, col); for (let i = 0; i < 7; i++) box(x + 1 + rnd(w - 2), y + 2 + rnd(20), 1, 1, lit); x += w }
    } else if (biome === 'canopy') {
      sky(['#0c2420', '#113229', '#1a4633', '#2a603d', '#4c8447'])
      for (const [col, n, w] of [['#17402f', 9, 4], ['#0f2c25', 6, 6]]) for (let i = 0; i < n; i++) box(rnd(94), 0, w, 64, col)
      for (let i = 0; i < 13; i++) { const x = rnd(96); box(x, 0, 1, 8 + rnd(26), '#6cae54'); box(x - 1, 8 + rnd(12), 3, 2, '#8fd35f') }
      for (let i = 0; i < 30; i++) box(rnd(96), rnd(7), 5 + rnd(9), 3, rnd(2) ? '#0a1f1b' : '#17402f'); for (let i = 0; i < 12; i++) box(rnd(96), 16 + rnd(36), 1, 1, '#f3ffa0')
      box(0, 56, 96, 8, '#0a1f1b')
    } else if (biome === 'geothermal') {
      sky(['#170d1c', '#241226', '#3a1a2e', '#5e2532', '#8d3730'])
      for (let i = 0; i < 9; i++) { const x = rnd(92), t = 24 + rnd(20); for (let y = t; y < 64; y++) box(x - (y - t) / 3, y, 4 + ((y - t) * 2) / 3, 1, i % 2 ? '#1d1220' : '#2c1826') }
      for (let i = 0; i < 6; i++) { const x = rnd(90); box(x, 50 + rnd(8), 6 + rnd(12), 1, '#ff9a3d'); box(x + 2, 58, 9, 2, '#ffd36b') }
      for (let i = 0; i < 5; i++) { let x = 8 + rnd(80); for (let y = 44; y > 6; y -= 3) { x += rnd(3) - 1; box(x, y, 3, 2, '#6d5566') } }
      box(0, 60, 96, 4, '#120a14')
    } else {
      sky(['#1b1440', '#3a1f58', '#74305f', '#b9525a', '#ee8f56', '#ffc874'])
      for (let i = 0; i < 24; i++) box(rnd(96), rnd(24), 1, 1, '#ffe7b0'); box(68, 14, 10, 10, '#fff0c0'); box(70, 12, 6, 14, '#fff0c0'); box(66, 16, 14, 6, '#fff0c0')
      for (const [cx, top, half] of [[22, 30, 16], [40, 37, 10]]) for (let y = top; y < 50; y++) { const w = ((y - top) * half) / (50 - top); box(cx - w, y, w * 2, 1, '#7c3a55'); box(cx, y, w, 1, '#5b2a4c') }
      for (const [col, y0, a, f] of [['#a8584c', 47, 3, 15], ['#7a3b46', 53, 4, 21], ['#4d2538', 59, 2, 12]]) for (let x = 0; x < 96; x++) box(x, y0 + a * Math.sin(x / f + y0), 1, 64, col)
    }
    return cv
  }

  const num = (n) => Math.round(n).toLocaleString('en-US')
  const tok = (n, size = 16) => h('span', { class: 'tok' }, icon('coin', size), num(n), h('span', { class: 'sr' }, ' Tokens'))
  const btn = (label, { kind = '', note, onclick, disabled, key, wide, ...rest } = {}) => h('button', { type: 'button', class: ['btn', kind, wide && 'wide'].filter(Boolean).join(' '), onclick, disabled, 'data-key': key, ...rest }, label, note && h('small', {}, note))
  const win = (title, ...kids) => h('section', { class: 'win stack' }, title && h('h2', {}, title), kids)
  const RARE = { common: 'Common', rare: 'Rare', epic: 'Epic', crown: 'Crown' }, MARK = { common: '●', rare: '◆', epic: '★', crown: '♛' }
  const rarity = (r) => h('span', { class: `tag ${r}` }, h('span', { 'aria-hidden': 'true' }, MARK[r]), RARE[r])
  const habitat = (b) => h('span', { class: 'tag' }, icon(b, 14), MANIFEST.biomes[b])
  const segments = (label, items, value, onpick) => h('div', { class: 'seg', role: 'group', 'aria-label': label }, items.map(([id, text]) => h('button', { type: 'button', 'aria-pressed': String(id === value), 'data-key': `${label}:${id}`, onclick: () => onpick(id) }, text)))
  const stats = (values, natureKey) => {
    const nature = MANIFEST.natures.find((n) => n.key === natureKey), c = ['#ff8a5c', '#7db8f5', '#c79bff', '#8be36a']
    return h('div', { class: 'stack', style: 'gap:9px' }, MANIFEST.stats.map((s, i) => h('div', { class: 'stat', title: s.help }, s.name,
      h('span', { class: 'pips', style: `--c:${c[i]}`, 'aria-hidden': 'true' }, Array.from({ length: 10 }, (_, n) => h('i', { class: n < values[i] ? 'on' : '' }))),
      h('span', {}, values[i], nature && i === nature.up && h('span', { class: 'up' }, '▲', h('span', { class: 'sr' }, ' raised by nature')), nature && i === nature.down && h('span', { class: 'down' }, '▼', h('span', { class: 'sr' }, ' lowered by nature'))))))
  }
  /** Text box that types itself out. Tap to finish. Screen readers get the whole line at once. */
  let said = ''
  const say = (name, line) => {
    const out = h('span', { 'aria-hidden': 'true' }), el = h('div', { class: 'say' }, h('b', {}, name), out, h('span', { class: 'sr' }, line))
    if (still() || said === name + line) { out.textContent = line; return el } // a redraw never retypes the same line
    said = name + line
    let i = 0
    const t = setInterval(() => { out.textContent = line.slice(0, (i += 1)); if (i >= line.length || !el.isConnected && i > 3) { out.textContent = line; clearInterval(t) } }, 28)
    el.addEventListener('click', () => { i = line.length })
    return el
  }
  const ago = (at, now) => { const m = Math.max(0, Math.floor((now - at) / 6e4)); return m < 1 ? 'just now' : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.floor(m / 60)}h ago` : `${Math.floor(m / 1440)}d ago` }
  const left = (at, now) => { const m = Math.max(0, Math.ceil((at - now) / 6e4)); return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m` }

  globalThis.Kit = { h, icon, sprite, scene, tok, num, btn, win, rarity, habitat, segments, stats, say, ago, left, still, RARE }
})()
