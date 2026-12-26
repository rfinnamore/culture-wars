/* Home: the isle and its places. Farm, forest and lake give creatures work, the lab brews, the Apothecary trades. Classic script, loaded after the turf war's screens. */
(function () {
  'use strict'
  const { h } = UI, zoom = () => (innerWidth < 360 ? 2.5 : 3), me = () => App.game.state.sides.me, get = () => App.game.get
  const cap = (w) => w[0].toUpperCase() + w.slice(1), px = (n) => `calc(var(--s)*${n}px)`
  const robe = () => globalThis.Door?.player()?.robe || 'blue'

  // --- what you own: four materials and three potions ---
  const DRAWN = {
    quicksilver: '.....kk.....|....kwdk....|....kwdk....|...kwddck...|..kwdddcck..|..kwddddck..|.kwwdddddck.|.kwddddddck.|.kwdddddcck.|.kkdddcccbk.|..kkccccbk..|....kkkk....',
    sulphur: '............|....kkkk....|...kwggok...|..kwgggook..|.kwggwggook.|.kggggggook.|.kgggwggook.|.kogggggook.|..koggooOk..|...koooOk...|....kkkk....|............',
    sap: '.....kk.....|....knnk....|...kwnnfk...|..kwnnnnfk..|.kwnnnnnnfk.|.knnnggnnfk.|.knnggggnfk.|.knnggoonfk.|.knnnoonffk.|..knnnnffk..|...kffffk...|....kkkk....',
    salt: '............|.....k......|....kwk.....|...kwwpk....|..kwwdppk...|..kwwdppkk..|.kwwddppkwk.|.kwwddpkwwpk|kwwdddpkwdpk|kwwdddpkwdpk|kkkkkkkkkkkk|............',
    tower: 'kkk.kkkk.kkk|kwkkkwdkkkwk|kwddddddddck|kwdkkddkkdck|kwdggddggdck|kkddddddddkk|..kwddddck..|..kwdkkdck..|..kwdggdck..|..kwddddck..|..kwOOOOck..|..kkOkkOkk..',
    ward: '....kkkk....|..kkiiiikk..|.kiikkkkiik.|.kikwiiBkik.|kikwiiiBBkik|kikiiggiBkik|kikiiggiBkik|kikiiiiBBkik|.kikiiBBkik.|.kiikkkkiik.|..kkiiiikk..|....kkkk....',
    what: '...kkkkkk...|..kiiiiiik..|.kiikkkkiik.|.kiik..kiik.|..kk..kiiik.|.....kiiik..|....kiiik...|....kiik....|....kkkk....|....kiik....|....kiik....|....kkkk....'
  }
  /** Discovered potions share the flask and differ in colour: [light, dark, what it does]. The effect is no secret, only the recipe. */
  const SECRET = {
    bloom: ['#ffd65a', '#c58038', '+3 on its next farm day'], scent: ['#f4569f', '#512029', 'A sure find on its next forest day'], brave: ['#ff8a2b', '#8a3630', 'Next attack starts 6 closer'],
    stone: ['#a0949b', '#38304a', 'Next defence starts 6 further ahead'], renown: ['#8488e2', '#2c2a6e', '+1 legend, for good'], wind: ['#50e6f2', '#1d6f86', 'Everybody rests a day less']
  }
  const DOES = { tonic: 'Wakes a tired creature', ward: 'Breaks instead of your guard', lure: 'Calls a wild creature tonight' }
  const title = (what) => (SECRET[what] ? App.game.state.names[what]?.name || 'Unnamed potion' : cap(what)), does = (what) => (SECRET[what] ? SECRET[what][2] : DOES[what])
  const good = (name, size = 2) => {
    const rows = SECRET[name] ? UI.rows('tonic') : DRAWN[name] ? DRAWN[name].split('|') : null
    if (!rows) return ['tonic', 'lure'].includes(name) ? UI.icon(name, size) : null
    const cv = h('canvas', { width: 12, height: 12, 'aria-hidden': 'true', style: `width:${12 * size}px;height:${12 * size}px;flex:none` }), c = cv.getContext('2d')
    rows.forEach((r, y) => [...r].forEach((p, x) => { const col = SECRET[name] && p === 'n' ? SECRET[name][0] : SECRET[name] && p === 'f' ? SECRET[name][1] : UI.INK[p]; if (col) { c.fillStyle = col; c.fillRect(x, y, 1, 1) } }))
    return cv
  }
  const KINDS = ['quicksilver', 'sulphur', 'sap', 'salt'], POTIONS = ['tonic', 'ward', 'lure']
  const POUR = { quicksilver: ['#a0949b', '#ddd2c8'], sulphur: ['#c4603c', '#ff8a2b'], sap: ['#36863f', '#74bb4c'], salt: ['#b9a9df', '#eee6fc'], tonic: ['#36863f', '#c0e070'], ward: ['#2fa3ab', '#50e6f2'], lure: ['#d8404a', '#f4569f'] }
  for (const [k, [light, dark]] of Object.entries(SECRET)) POUR[k] = [dark, light]
  /** A creature's touch in words. */
  const touch = (t) => [t.attack && `attack +${t.attack}`, t.guard && `defence +${t.guard}`, t.farm && `farm +${t.farm}`, t.finds && `forest +${t.finds}`, t.forest && (t.forest >= 65 ? 'a sure find' : `luck +${t.forest}%`), t.rest && 'rest −1 day', t.legend && '+1 legend on a win', t.back && `${t.back} material back`].filter(Boolean).join(', ')
  const signed = (by) => (by ? `“${by.name}”: ${touch(by.touch)}` : '')
  const recipes = () => App.game.state.rules.craft.recipes, recipeOf = (a, b) => POTIONS.find((p) => a && b && a !== b && recipes()[p].includes(a) && recipes()[p].includes(b))
  const canBrew = (p) => recipes()[p].every((k) => me().bag[k] > 0)
  const where = (place) => get().owned('me').filter((c) => get().away(c.id) && c.where === place)
  const last = () => App.game.state.day >= App.game.state.days

  UI.good = good
  UI.boosts = (c) => (c.owner === 'me' && c.boost && touch(c.boost) ? h('p', { class: 'good' }, `Next: ${touch(c.boost)}`) : null)
  UI.tonight = (side) => App.game.get.tonight(side)
  /** The Great Work: the season's score, made of what guards harvest. */
  UI.work = (side) => {
    const w = App.game.state.sides[side].work, most = Math.max(4, ...Object.values(w)), sets = Math.min(...Object.values(w))
    return UI.box('Your Great Work', h('div', { class: 'tw-work' }, KINDS.map((k) => h('div', {}, good(k), h('span', {}, cap(k)), h('i', { 'aria-hidden': 'true' }, h('b', { style: `width:${(w[k] / most) * 100}%` })), h('em', {}, w[k])))),
      h('p', { class: 'tw-line' }, KINDS.map((k) => good(k, 1.5)), `= +4, you have ${sets}`))
  }
  UI.again = () => (globalThis.Lesson && Door.player()?.pal ? UI.button('How to play', { kind: 'steel', key: 'lesson:again', onclick: () => Lesson.start(0) }) : null)
  /** What came home last night, for the night report. */
  UI.homeNews = (s) => {
    const out = [], name = (id) => (s.creatures[id] ? UI.call(s.creatures[id]) : 'A creature')
    for (const n of s.sides.me.news) {
      out.push(n.where === 'lake' ? h('p', {}, `${name(n.id)} is rested`) : h('p', { class: 'tw-line' }, good(n.kind), `+${n.n} from ${name(n.id)}`))
      if (n.found) out.push(h('p', { class: 'good tw-line' }, UI.icon('visitor', 2), `A wild ${name(n.found)} came home too!`))
      if (n.left) out.push(h('p', { class: 'muted' }, 'Your tower is full. A wild one left.'))
    }
    const lately = s.day - (s.over ? 0 : 1)
    for (const [k, n] of Object.entries(s.names)) if (n.by !== 'me' && n.day === lately) out.push(h('p', { class: 'tw-line' }, good(k), `${UI.who(n.by)} discovered ${n.name}`))
    for (const t of s.traded.filter((x) => x.seller === 'me' && x.day === lately)) out.push(h('p', { class: 'tw-line' }, good(t.good), `${UI.who(t.buyer)} paid ${t.price} for your ${SECRET[t.good] ? title(t.good) : t.good}`))
    return out
  }

  // --- creatures in a landscape ---
  // PROPORTIONS (docs/state/VISUAL-STYLE.md): a creature stands about seven tenths as tall as a wizard. Isle: 16 and 23 drawn pixels. Inside a place: 24 and 35.
  // Portraits (card, list, fight, companion) are not landscapes: there the creature fills the frame.
  const minis = new Map()
  /** A creature redrawn smaller: each block of step x step pixels becomes its commonest colour, and the outline is put back round it. 2 makes 24 pixels, 3 makes 16. */
  function mini(c, step) {
    const id = [c.species, c.parts, c.mutation, step].join()
    if (minis.has(id)) return minis.get(id)
    const n = 48 / step, d = UI.sprite(c, 48).getContext('2d').getImageData(0, 2, 48, 48).data, cells = [], dark = (r, g, b) => r + g + b < 110
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const count = {}; let full = 0
      for (let j = 0; j < step; j++) for (let i = 0; i < step; i++) { const o = 4 * ((step * y + j) * 48 + step * x + i); if (d[o + 3] > 99) { full++; const k = `${d[o]},${d[o + 1]},${d[o + 2]}`; count[k] = (count[k] || 0) + (dark(d[o], d[o + 1], d[o + 2]) ? (step > 2 ? 0.45 : 0.9) : 1) } }
      cells.push(full * 2 >= step * step ? Object.entries(count).sort((a, b) => b[1] - a[1])[0][0] : null)
    }
    const cv = h('canvas', { width: n + 2, height: n + 2 }), g = cv.getContext('2d'), has = (x, y) => x >= 0 && y >= 0 && x < n && y < n && cells[y * n + x]
    for (let y = -1; y <= n; y++) for (let x = -1; x <= n; x++) {
      const p = has(x, y), edge = !p && (has(x + 1, y) || has(x - 1, y) || has(x, y + 1) || has(x, y - 1))
      if (p || edge) { g.fillStyle = p ? `rgb(${p})` : '#0d0a1a'; g.fillRect(x + 1, y + 1, 1, 1) }
    }
    minis.set(id, cv); return cv
  }
  /** The same, as something to put on the page. z: screen pixels to a drawn one. */
  const small = (c, step = 2, z = zoom()) => {
    const src = mini(c, step), cv = h('canvas', { width: src.width, height: src.height, role: 'img', 'aria-label': UI.species(c).name, style: `width:${src.width * z}px;height:${src.height * z}px` })
    cv.getContext('2d').drawImage(src, 0, 0); return cv
  }
  UI.mini = small

  // --- painted places ---
  /** Your companion says what a place is for: the first time, and whenever you press the question mark. */
  const pal = () => get().owned('me').find((c) => c.pal) || get().owned('me')[0]
  const asked = (id) => !globalThis.Lesson?.on && (App.ui.hint === id || !App.seen(id))
  const hint = (id, text) => (asked(id) ? h('div', { class: 'hint', role: 'note' }, pal() && small(pal(), 2, 2), h('p', {}, text), h('button', { type: 'button', class: 'x', 'data-key': `hint:${id}`, onclick: () => { App.saw(id); App.ui.hint = null; App.render() } }, 'OK')) : null)
  const ask = (id) => h('button', { type: 'button', class: 'ask', 'data-key': `ask:${id}`, 'aria-label': 'What is this place for?', onclick: () => { App.ui.hint = App.ui.hint === id ? null : id; App.render() } }, good('what'))
  /** A scene with things standing in it. Positions are in drawn pixels, so they fit at any size. */
  const scene = (name, height, label, ...kids) => {
    const cut = innerHeight < 720 ? 28 : 0 // a short screen loses sky, so the list below stays in view
    return h('div', { class: 'tw-view', style: `height:${px(height - cut)};background-image:url(${ART[`tower-${name}`]});background-position:center ${px(-cut)}` }, h('div', { class: 'sign' }, label, ask(name)), h('div', { class: 'tw-in', style: `top:${px(-cut)}` }, kids))
  }
  const at = (x, foot, node) => h('div', { class: 'tw-at bob', style: `left:${px(x)};top:${px(foot)}` }, node)
  const wizard = () => UI.img(`wizard-${robe()}-mid`, 'tw-wizard')

  // --- the isle ---
  const W = 188, H = 236, B = 60, FW = W + 2 * B, FH = H + 2 * B, MID = 121
  // id, label, middle of the label, button (x, y, width, height), in drawn pixels of the isle
  const SPOTS = [
    ['lake', 'Lake', 29, 75, 14, 30, 28, 50], ['forest', 'Forest', 134, 104, 98, 16, 74, 82], ['lab', 'Lab', 50, 148, 36, 42, 34, 112],
    ['apothecary', 'Apothecary', 86, 148, 71, 100, 32, 54], ['farm', 'Farm', 124, 208, 96, 124, 54, 80], ['war', 'Set sail', 81, 247, 54, 204, 50, 48]
  ]
  const STANDS = { lake: [[30, 88], [18, 94]], forest: [[116, 118], [142, 118]], farm: [[112, 194], [132, 196]], home: [[88, 180], [36, 176], [74, 196]] }
  const ARROW = ['.kkkkk.', '.kgggk.', '.kgggk.', 'kkgggkk', 'kgggggk', '.kgggk.', '..kgk..', '...k...']
  const POINT = { lab: [50, 36], farm: [124, 118], forest: [134, 6], war: [87, 196], apothecary: [84, 92] }
  const sheets = {}, wizards = {}, picture = (store, name) => { if (!store[name]) { store[name] = new Image(); store[name].src = ART[name] } return store[name] }
  let root = null, stage, canvas, native, overlay, panelEl, buttons, scale = 2, cast = [], arrow = null, drawn = '', version = 0, was = false
  const still = () => Kit.still()

  function layout() {
    const r = stage.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return
    const dpr = globalThis.devicePixelRatio || 1; scale = WorldMap.fit(r.width, r.height, dpr, W, H + 20)
    const snap = (v) => Math.round(v * dpr) / dpr, left = snap((r.width - FW * scale) / 2), top = snap(r.height / 2 - (B + MID) * scale), z = Math.max(1, Math.ceil(scale * dpr - 0.001)), whole = Math.abs(scale * dpr - z) < 0.001
    if (canvas.width !== FW * z) { canvas.width = FW * z; canvas.height = FH * z; version++ }
    const box = `left:${left}px;top:${top}px;width:${FW * scale}px;height:${FH * scale}px`
    canvas.style.cssText = `${box};image-rendering:${whole ? 'pixelated' : 'auto'}`; overlay.style.cssText = box
    const font = Math.max(17, Math.round(9.6 * scale)), edge = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].map(([x, y]) => `${x * 2}px ${y * 2}px 0 #0d0a1a`).join(',')
    for (const [id, , lx, ly, x, y, w, t] of spots()) {
      const b = buttons[id]; if (!b) continue
      b.style.cssText = `left:${(x + B) * scale}px;top:${(y + B) * scale}px;width:${w * scale}px;height:${t * scale}px`
      b.firstChild.style.cssText = `left:${(lx - x) * scale}px;top:${(ly - y) * scale}px;font-size:${font}px;text-shadow:${edge}`
    }
  }
  /** UI.guest: something that has come ashore, for the lesson. { c, at: [x, foot] } */
  const spots = () => (UI.guest ? [...SPOTS, ['guest', '', 0, 0, UI.guest.at[0] - 14, UI.guest.at[1] - 24, 28, 28]] : SPOTS)
  function make() {
    canvas = h('canvas', { class: 'tmap-map', width: FW, height: FH }); native = h('canvas', { width: FW, height: FH }); overlay = h('div', { class: 'tmap-labels' })
    stage = h('div', { class: 'tmap-stage', style: `background:${WORLD.sea}` }); stage.append(canvas, overlay)
    panelEl = h('section', { class: 'tmap-panel', 'aria-live': 'polite' }); root = h('div', { class: 'tmap isle' }, stage, panelEl)
    new ResizeObserver(layout).observe(stage); requestAnimationFrame(loop)
  }
  function paint(beat) {
    const g = native.getContext('2d'), img = picture(sheets, `isle-${App.game.state.sides.me.home.split(':')[0]}`), bob = Math.floor(beat / 2)
    g.imageSmoothingEnabled = false
    if (img.complete && img.naturalWidth) g.drawImage(img, (beat % 4) * FW, 0, FW, FH, 0, 0, FW, FH); else { g.fillStyle = WORLD.sea; g.fillRect(0, 0, FW, FH) }
    cast.forEach((x, i) => {
      const [cx, foot] = x.at, src = x.c ? mini(x.c, 3) : picture(wizards, `wizard-${robe()}-small`), w = src.width || 19, t = src.height || 23
      g.fillStyle = 'rgba(13,10,26,.45)'; g.fillRect(B + cx - 6, B + foot - 1, 13, 2)
      if (x.c || src.complete) g.drawImage(src, B + Math.round(cx - w / 2), B + foot - t - (still() ? 0 : (bob + i) % 3 === 0 ? 1 : 0))
    })
    if (arrow) { const up = still() ? 0 : bob % 2; ARROW.forEach((r, y) => [...r].forEach((p, x) => { if (UI.INK[p]) { g.fillStyle = UI.INK[p]; g.fillRect(B + arrow[0] - 3 + x, B + arrow[1] - 4 + y - up, 1, 1) } })) }
  }
  function loop(now) {
    const on = root.isConnected && !!App.game
    if (on && !was) layout()
    was = on
    if (on) {
      const beat = still() ? 0 : Math.floor(now / 260), key = [beat, version, canvas.width, Object.values(sheets).some((i) => i.complete)].join()
      if (key !== drawn) { drawn = key; paint(beat); const c = canvas.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(native, 0, 0, canvas.width, canvas.height) }
    }
    requestAnimationFrame(loop)
  }
  App.tabs.home = () => {
    if (!root) make()
    const s = App.game.state, g = get(), idle = g.owned('me').filter((c) => c.place === 'vault' && !g.away(c.id)).sort((a, b) => Number(!!b.pal) - Number(!!a.pal))
    cast = [{ at: [60, 178] }]
    for (const [place, list] of [['lake', where('lake')], ['forest', where('forest')], ['farm', where('farm')], ['home', idle]]) list.slice(0, STANDS[place].length).forEach((c, i) => cast.push({ c, at: STANDS[place][i] }))
    if (UI.guest) cast.push({ c: UI.guest.c, at: UI.guest.at })
    cast.sort((a, b) => a.at[1] - b.at[1])
    const next = advice(s, g, idle); arrow = UI.guest ? [UI.guest.at[0], UI.guest.at[1] - 28] : globalThis.Lesson?.on ? null : POINT[next.go] || null
    buttons = {}
    overlay.replaceChildren(...spots().map(([id, label]) => (buttons[id] = h('button', { type: 'button', class: 'tmap-terr', 'data-key': `go:${id}`, 'aria-label': label || 'Look who is here', onclick: () => (id === 'war' ? App.go('map') : id === 'guest' ? null : App.open(id)) }, h('span', {}, label)))))
    const done = !next.march
    panelEl.replaceChildren(h('div', { class: 'tmap-info' }, h('p', { class: 'tmap-line' }, next.say), h('div', { class: 'tmap-race', role: 'img', 'aria-label': UI.SIDES.map((x) => `${UI.who(x)} ${UI.tonight(x)} tonight`).join(', ') }, UI.SIDES.map((x) => h('span', { class: x === 'me' ? 'mine' : '' }, UI.flag(x, 1.5), `+${UI.tonight(x)}`)))),
      h('div', { class: 'tmap-end' }, globalThis.World?.dusk() || UI.button(App.ui.arm ? 'Sure?' : 'End the day', { kind: done ? 'gold' : 'steel', key: 'end-day', onclick: () => { if (done || App.ui.arm) { App.ui.arm = false; App.endDay() } else { App.ui.arm = true; App.render() } } })))
    version++; if (root.isConnected) layout()
    return root
  }
  /** The one thing to do next. The arrow on the isle points at it. */
  function advice(s, g, idle) {
    const march = s.sides.me.marches > 0 && g.awake('me').length > 0 && g.targets('me').length > 0, trip = g.trips('me') > 0 && !last(), bare = g.land('me').find((k) => !s.land[k].guard), free = idle.find((c) => !c.marched)
    if (bare && !last()) return { march, go: 'war', say: `${UI.landName(bare)} has no guard` }
    if (POTIONS.some(canBrew)) return { march, go: 'lab', say: 'You can brew a potion' }
    if (march) return { march, go: 'war', say: 'There’s land to take' }
    if (trip && free) return { march, go: g.tired(free.id) ? 'farm' : 'forest', say: `${UI.call(free)} is free` }
    return { march, say: 'All done today' }
  }

  // --- farm, forest and lake: who goes? ---
  const chosen = (args, list) => { if (!list.some((c) => c.id === args.pick)) args.pick = list[0]?.id; return list.find((c) => c.id === args.pick) }
  const trips = () => (last() ? null : h('span', { class: 'tw-trips' }, 'Trips', h('b', {}, get().trips('me'))))
  function outing(args, { name, label, height, stands, help, gives, list, row, act, verb, none, blocked }) {
    const out = where(name), c = chosen(args, list)
    const go = () => { const r = App.act(act, c.id); if (r.ok) args.pick = null; App.render() } // it walks into the picture, so no message on top
    return {
      title: label, body: [scene(name, height, label, out.slice(0, stands.length).map((x, i) => at(...stands[i], small(x)))),
        h('div', { class: 'pad' }, hint(name, help), h('div', { class: 'tw-gives' }, gives),
          list.length ? h('div', { class: 'crows' }, list.map((x) => UI.row(x, { key: `pick:${x.id}`, chosen: x.id === args.pick, ...row(x), onclick: () => { args.pick = x.id; App.render() } }))) : h('p', { class: 'muted' }, none))],
      foot: c && UI.button(`${verb} ${UI.call(c)}`, { kind: 'gold', key: 'send', disabled: !!blocked, note: blocked, onclick: go })
    }
  }
  const home = () => get().owned('me').filter((c) => c.place === 'vault' && !get().away(c.id) && !c.marched)
  const noTrips = () => (last() ? 'Too late this season' : get().trips('me') <= 0 ? 'No trips left today' : null)
  const state = (c) => (get().tired(c.id) ? 'Tired' : Fight.TIERS[c.tier].name)
  App.sheets.farm = (args) => {
    const n = App.game.state.rules.craft.haul
    return outing(args, { name: 'farm', label: 'Farm', height: 104, stands: [[34, 100], [84, 102]], act: 'gather', verb: 'Send', blocked: noTrips(), help: 'Steady work. Even the tired can do it.', gives: trips(), none: 'Nobody is free.',
      list: home().sort((a, b) => Number(get().tired(b.id)) - Number(get().tired(a.id)) || Fight.TIERS[a.tier].legend - Fight.TIERS[b.tier].legend), row: (c) => ({ note: state(c), right: h('span', { class: 'gain' }, `+${n}`, good(get().kind(c.id))) }) })
  }
  App.sheets.forest = (args) => outing(args, { name: 'forest', label: 'Forest', height: 114, stands: [[58, 108], [92, 104]], act: 'explore', verb: 'Send', blocked: noTrips(), help: 'Pure luck out here. Some come back with a friend.', none: 'Nobody is awake and free.',
    gives: [trips(), h('span', { class: 'gain' }, '+1', good('what')), h('span', { class: 'gain' }, '1 in 3', UI.icon('visitor', 2))], list: home().filter((c) => !get().tired(c.id)).sort((a, b) => Fight.TIERS[a.tier].legend - Fight.TIERS[b.tier].legend), row: (c) => ({ note: state(c) }) })
  App.sheets.lake = (args) => outing(args, { name: 'lake', label: 'Lake', height: 112, stands: [[24, 83], [98, 108]], act: 'rest', verb: 'Rest', blocked: get().pools('me') <= 0 ? 'The lake is full today' : null, help: 'A day in the water, and the tired are ready tomorrow.', none: 'Nobody needs it today.',
    gives: h('span', { class: 'tw-trips' }, 'Room', h('b', {}, get().pools('me'))), list: home().filter((c) => c.rested > App.game.state.day + 1).sort((a, b) => b.rested - a.rested), row: (c) => ({ note: 'Tired', right: h('span', { class: 'gain' }, `Day ${c.rested} → ${App.game.state.day + 1}`) }) })

  // --- the lab ---
  const FLASKS = [[26, 88, 13], [70, 84, 13], [111, 90, 10]] // the same numbers as in scenes.py
  function pour(cv, fill) {
    const c = cv.getContext('2d')
    FLASKS.forEach(([x, foot, r], i) => {
      if (!fill[i]) return
      const [deep, light] = POUR[fill[i]], cy = foot - r
      for (let y = cy - 1; y <= foot - 1; y++) for (let k = x - r + 1; k <= x + r - 1; k++) if (((k - x) / (r - 0.5)) ** 2 + ((y - cy) / (r - 0.5)) ** 2 <= 0.92) {
        const wave = cy - 1 + (Math.floor((k + 1) / 4) % 2); if (y < wave) continue
        c.fillStyle = y === wave ? '#fffdf0' : y < cy + r * 0.45 ? light : deep; c.fillRect(k, y, 1, 1)
      }
      for (const [dx, dy] of [[-4, 4], [3, 7], [1, 2]]) { c.fillStyle = '#fffdf0'; c.fillRect(x + dx, cy + dy, 1, 1) }
    })
    return cv
  }
  const mixKey = (l) => l.slice().sort().join('+'), kinds = (k) => k.split('+').map((x) => good(x))
  const seg = (args, prefix, list) => h('div', { class: 'seg', role: 'group', 'aria-label': 'Show' }, list.map(([id, label]) => h('button', { type: 'button', 'data-key': `${prefix}:${id}`, 'aria-pressed': String(args.tab === id), onclick: () => { args.tab = id; args.pick = null; App.render() } }, label)))
  App.sheets.lab = (args) => {
    args.tab ??= 'mix'
    const s = App.game.state, bag = me().bag, mix = (args.mix ??= []), master = me().master, book = me().book, n = mix.length
    const left = (k) => bag[k] - mix.filter((x) => x === k).length, makes = n === 2 ? recipeOf(...mix) : null, many = makes && master === makes ? s.rules.craft.mastered : s.rules.craft.batch
    const tried = n > 1 && !makes && mixKey(mix) in book, known = tried ? book[mixKey(mix)] : null, helper = get().helper('me'), done = args.made
    const load = (list) => { args.mix = list.slice(); args.made = null; args.tab = 'mix'; App.render() }
    let body, foot = null
    if (args.tab === 'mix') {
      const add = (k) => { if (args.mix.length < 3) args.mix.push(k); args.made = null; App.render() }
      const go = () => {
        const had = new Set(me().flasks.map((f) => f.id)), r = App.act('mix', mix.slice())
        if (r.ok) { const f = me().flasks.find((x) => !had.has(x.id)); args.made = makes ? { what: makes, n: many, by: f?.by } : f ? { what: f.what, by: f.by, first: s.names[f.what].by === 'me' && !s.names[f.what].name } : { flat: true }; args.mix = []; args.word = '' }
        App.render()
      }
      const word = done ? (done.flat ? 'Flat. Not that one.' : done.first ? 'It glows! Nobody has ever made this.' : `You made ${done.n > 1 ? `${done.n} ${title(done.what)}s` : `${SECRET[done.what] ? '' : 'a '}${title(done.what)}`}!`)
        : makes || known ? `${title(makes || known)}. ${does(makes || known)}.` : tried ? 'That one goes flat.' : n > 1 ? 'Never tried. Could be anything.' : n ? 'One more.' : 'Pick two or three.'
      const call = (name) => { const r = App.act('name', done.what, name); if (r.ok) done.first = false; App.render() }
      const naming = done?.first && h('section', { class: 'box tw-found' }, h('h3', { class: 'tw-line' }, good(done.what, 3), 'Name it'), h('p', {}, `${does(done.what)}.`),
        h('div', { class: 'tw-names' }, get().namesFor(done.what).map((x, i) => h('button', { type: 'button', class: 'choice', 'data-key': `name:${i}`, onclick: () => call(x) }, x))),
        h('div', { class: 'tw-own' }, h('input', { type: 'text', maxlength: '18', placeholder: 'Your own', 'aria-label': 'Your own name for it', 'data-key': 'name-text', value: args.word || '', oninput: (e) => { args.word = e.target.value } }), UI.button('Name it', { kind: 'steel', key: 'name-own', onclick: () => call(args.word) })))
      const spare = home(), c = spare.find((x) => x.id === args.help)
      const help = helper ? UI.row(helper, { note: touch(get().touch(helper.id)), right: 'Helping' }) : last() || !spare.length ? null : [
        UI.button(args.ask ? 'Nobody' : 'Add a helper', { kind: 'steel', key: 'helper', onclick: () => { args.ask = !args.ask; args.help = null; App.render() } }),
        args.ask && [hint('helper', 'Whoever helps signs the potion, and leaves a touch of their own.'), h('div', { class: 'crows' }, spare.map((x) => UI.row(x, { key: `help:${x.id}`, chosen: x.id === args.help, note: cap(touch(get().touch(x.id))), onclick: () => { args.help = x.id; App.render() } }))), c && UI.button(`Let ${UI.call(c)} help`, { kind: 'gold', key: 'help', onclick: () => { App.act('help', c.id); args.ask = false; App.render() } })]]
      body = [h('p', { class: 'tw-word', role: 'status' }, word), naming, !naming && h('div', { class: 'tw-goods' }, KINDS.map((k) => h('button', { type: 'button', class: 'choice', 'data-key': `add:${k}`, disabled: left(k) <= 0 || n > 2, onclick: () => add(k) }, good(k, 3), h('span', {}, cap(k)), h('b', {}, left(k))))), !naming && help]
      foot = !naming && UI.button(makes ? `Brew ${many > 1 ? `${many} ${cap(makes)}s` : `a ${cap(makes)}`}` : known ? `Brew ${title(known)}` : 'Mix it and see', { kind: 'gold', key: 'brew', disabled: n < 2 || (tried && !known), onclick: go })
    } else if (args.tab === 'book') {
      const mine = Object.entries(book).filter(([, v]) => v), flat = Object.entries(book).filter(([, v]) => !v), line = (key, what, need, can, extra) => h('button', { type: 'button', class: 'tw-recipe', 'data-key': key, disabled: !can, onclick: () => load(need) }, good(what, 3), h('span', { class: 'grow' }, h('b', {}, title(what), extra), h('small', {}, does(what))), h('span', { class: 'tw-needs' }, need.map((k) => h('span', { class: bag[k] ? '' : 'lack' }, good(k)))))
      body = [hint('book', 'These three everybody knows. The rest is out there.'), h('div', { class: 'tw-recipes' }, POTIONS.map((p) => line(`recipe:${p}`, p, recipes()[p], canBrew(p), master === p && h('em', {}, 'x2'))), mine.map(([k, what]) => { const need = k.split('+'); return line(`secret:${k}`, what, need, need.every((x) => need.filter((y) => y === x).length <= bag[x])) })),
        flat.length > 0 && [h('h3', {}, 'Goes flat'), h('div', { class: 'tw-flat' }, flat.map(([k]) => h('span', { role: 'img', 'aria-label': k.replaceAll('+', ', ') }, kinds(k))))]]
    } else {
      body = [h('div', { class: 'tw-goods three' }, POTIONS.map((p) => h('button', { type: 'button', class: 'choice', 'data-key': `use:${p}`, disabled: !bag[p], onclick: () => App.open('item', { name: p === 'ward' ? 'wall' : p }) }, good(p, 3), h('span', {}, cap(p)), h('b', {}, bag[p])))),
        me().flasks.length > 0 && h('div', { class: 'tw-recipes' }, me().flasks.map((f) => h('button', { type: 'button', class: 'tw-recipe', 'data-key': `bottle:${f.id}`, onclick: () => App.open('bottle', { id: f.id }) }, good(f.what, 3), h('span', { class: 'grow' }, h('b', {}, title(f.what)), h('small', {}, signed(f.by) || does(f.what)))))),
        !master && [h('h3', {}, 'Your speciality'), h('p', { class: 'muted' }, 'Brews two at a time, all season.'), h('div', { class: 'tw-goods three' }, POTIONS.map((p) => h('button', { type: 'button', class: 'choice', 'data-key': `master:${p}`, 'aria-pressed': String(args.want === p), onclick: () => { args.want = p; App.render() } }, good(p, 3), h('span', {}, cap(p))))),
          args.want && UI.button(`${cap(args.want)}s it is`, { kind: 'steel', key: 'master', onclick: () => { App.act('master', args.want); App.render() } })]]
    }
    return {
      title: 'Lab',
      body: [scene('lab', 118, 'Lab', pour(h('canvas', { class: 'tw-pour', width: 132, height: 120, 'aria-hidden': 'true' }), [mix[0], mix[1], done && !done.flat ? done.what : mix[2] || makes || known]), at(48, 118, wizard()), helper && at(90, 118, small(helper)),
        args.tab === 'mix' && mix.map((k, i) => h('button', { type: 'button', class: 'tw-flask', 'data-key': `flask:${i}`, 'aria-label': `Take the ${k} back out`, style: `left:${px(FLASKS[i][0] - 14)};top:${px(FLASKS[i][1] - 38)};width:${px(28)};height:${px(40)}`, onclick: () => { mix.splice(i, 1); App.render() } }))),
      h('div', { class: 'pad' }, hint('lab', 'Two or three materials make a potion. Usually.'), seg(args, 'lab', [['mix', 'Mix'], ['book', 'Recipes'], ['shelf', 'Potions']]), body)],
      foot
    }
  }

  /** One signed or discovered flask: who or where gets it? */
  App.sheets.bottle = (args) => {
    const s = App.game.state, g = get(), f = me().flasks.find((x) => x.id === args.id); if (!f) return { title: 'Potion', body: h('div', { class: 'pad' }, h('p', {}, 'That potion is gone.')) }
    const near = g.owned('me').filter((c) => (c.place === 'vault' || c.place === 'guard') && !g.away(c.id)), lands = g.land('me'), secret = !!SECRET[f.what]
    const list = f.what === 'tonic' ? near.filter((c) => g.tired(c.id)) : f.what === 'ward' ? lands.filter((k) => !s.land[k].walled) : f.what === 'lure' ? lands.filter((k) => !s.land[k].visitor) : f.what === 'stone' ? near.filter((c) => c.place === 'guard') : near
    const act = (id) => { const r = secret ? App.act('sip', id, f.id) : App.act(f.what === 'ward' ? 'wall' : f.what, id, f.id); if (r.ok) { App.toast(r.message); App.stack.pop() } App.render() }
    return { title: title(f.what), body: h('div', { class: 'pad tw-bottle' }, h('div', { class: 'exchange-item-icon' }, good(f.what, 6)), h('h2', {}, title(f.what)), h('p', {}, does(f.what)), f.by && h('p', { class: 'good' }, signed(f.by)),
      secret && me().sipped === s.day ? h('p', { class: 'muted' }, 'One of these a day. Try tomorrow.') : list.length ? h('div', { class: 'crows' }, list.map((x) => (typeof x === 'string' ? UI.button(UI.landName(x), { kind: 'steel', key: `give:${x}`, onclick: () => act(x) }) : UI.row(x, { key: `give:${x.id}`, note: UI.doing(x).join(' '), onclick: () => act(x.id) })))) : h('p', { class: 'muted' }, 'Nobody needs it right now.')) }
  }

  // --- the Apothecary ---
  App.sheets.apothecary = (args) => {
    const s = App.game.state, craft = s.rules.craft, bag = me().bag, tab = (args.tab ??= 'buy'), all = [...POTIONS, ...KINDS], rank = (x) => (SECRET[x] ? -1 : all.indexOf(x)), flasks = me().flasks
    const line = (key, name, sub, right, onclick, on) => h('button', { type: 'button', class: `crow ${on ? 'chosen' : ''}`, 'data-key': key, 'aria-pressed': String(!!on), onclick }, h('span', { class: 'tw-pic' }, good(name, 3)), h('span', { class: 'grow' }, h('b', {}, title(name)), sub && h('small', {}, sub)), h('span', { class: 'end' }, right))
    let body, foot = null
    if (tab === 'buy') {
      const offers = s.offers.filter((o) => o.seller !== 'me').sort((a, b) => rank(a.good) - rank(b.good) || a.price - b.price), o = offers.find((x) => x.id === args.pick)
      body = offers.length ? h('div', { class: 'crows' }, offers.map((x) => line(`offer:${x.id}`, x.good, x.flask?.by ? signed(x.flask.by) : KINDS.includes(x.good) ? UI.who(x.seller) : does(x.good), UI.tok(x.price), () => { args.pick = x.id; App.render() }, x === o))) : h('p', { class: 'muted' }, 'Nothing today.')
      if (o) { const short = o.price - me().tokens; foot = UI.button(`Buy ${title(o.good)} · ${o.price}`, { kind: 'gold', key: 'take', disabled: short > 0, note: short > 0 ? `${short} Tokens short` : undefined, onclick: () => { const r = App.act('take', o.id); if (r.ok) { App.ui.paid = true; App.toast(r.message) } args.pick = null; App.render() } }) }
    } else if (tab === 'sell') {
      const mine = s.offers.filter((o) => o.seller === 'me'), have = all.filter((k) => bag[k] > 0), fl = flasks.find((f) => f.id === args.pick), k = fl ? fl.what : have.includes(args.pick) ? args.pick : null
      body = [have.length || flasks.length ? h('div', { class: 'crows' }, flasks.map((f) => line(`sell:${f.id}`, f.what, signed(f.by), UI.tok(craft.value[f.what]), () => { args.pick = f.id; args.price = craft.value[f.what]; App.render() }, f === fl)), have.map((x) => line(`sell:${x}`, x, `x${bag[x]}`, UI.tok(craft.value[x]), () => { args.pick = x; args.price = craft.value[x]; App.render() }, !fl && x === k))) : h('p', { class: 'muted' }, 'Nothing to sell yet.'),
        mine.length > 0 && [h('h3', {}, 'On your counter'), h('div', { class: 'crows' }, mine.map((o) => line(`back:${o.id}`, o.good, 'Take back', UI.tok(o.price), () => { const r = App.act('withdraw', o.id); if (r.ok) App.toast(r.message); App.render() })))]]
      if (k) {
        const low = Math.ceil((craft.value[k] * craft.low) / 100), high = Math.floor((craft.value[k] * craft.high) / 100), step = KINDS.includes(k) ? 1 : 5, set = (v) => { args.price = Math.max(low, Math.min(high, v)); App.render() }
        foot = [h('div', { class: 'creatures-price' }, h('button', { type: 'button', class: 'choice', 'data-key': 'less', 'aria-label': 'Cheaper', disabled: args.price <= low, onclick: () => set(args.price - step) }, `−${step}`), h('span', { class: 'creatures-price-now' }, `${args.price} Tokens`), h('button', { type: 'button', class: 'choice', 'data-key': 'more', 'aria-label': 'Dearer', disabled: args.price >= high, onclick: () => set(args.price + step) }, `+${step}`)),
          UI.button(`Sell ${title(k)}`, { kind: 'gold', key: 'offer', note: `You get ${Math.floor((args.price * (100 - craft.fee)) / 100)}`, onclick: () => { const r = App.act('offer', fl ? fl.id : k, args.price); if (r.ok) App.toast('On your counter'); App.render() } })]
      }
    } else {
      const stock = Object.values(s.creatures).filter((c) => (c.place === 'stock' && c.owner === null) || (s.rules.market && c.place === 'listed' && c.owner && c.owner !== 'me')).sort((a, b) => Number(!!b.owner) - Number(!!a.owner)) // friends first
      body = [h('p', { class: 'muted' }, `Room for ${get().room - get().working('me').length} more`), h('div', { class: 'cards' }, stock.map((c) => UI.tile(c, { key: `stock:${c.id}`, still: true, state: c.owner ? [`${c.price} Tokens`, UI.who(c.owner)] : me().tokens >= c.price ? [`${c.price} Tokens`] : [`${c.price} Tokens`, 'Too dear'], onclick: () => App.open('creature', { id: c.id }) })))]
    }
    return { title: 'Apothecary', body: [scene('shop', 100, 'Apothecary', at(34, 102, wizard())), h('div', { class: 'pad' }, hint('shop', 'Nobody can make everything. That’s what this is for.'), h('div', { class: 'tw-shop' }, UI.tok(me().tokens), seg(args, 'shop', [['buy', 'Buy'], ['sell', 'Sell'], ['creatures', 'Creatures']])), body)], foot }
  }
})()
