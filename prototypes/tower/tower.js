/* The wizard's home: the main view and its places. Farm, forest and lake give creatures work, the lab brews, the Apothecary trades. Classic script, loaded after the turf war's screens. */
(function () {
  'use strict'
  const { h } = UI, homeZoom = () => (innerWidth < 360 || (innerWidth < 392 && innerHeight < 720) ? 2.5 : 3), zoom = () => (innerWidth < 360 ? 2.5 : 3), me = () => App.game.state.sides.me, get = () => App.game.get
  const cap = (w) => w[0].toUpperCase() + w.slice(1), px = (n) => `calc(var(--s)*${n}px)`

  // --- what you own: four materials and three potions ---
  const DRAWN = {
    quicksilver: '.....kk.....|....kwdk....|....kwdk....|...kwddck...|..kwdddcck..|..kwddddck..|.kwwdddddck.|.kwddddddck.|.kwdddddcck.|.kkdddcccbk.|..kkccccbk..|....kkkk....',
    sulphur: '............|....kkkk....|...kwggok...|..kwgggook..|.kwggwggook.|.kggggggook.|.kgggwggook.|.kogggggook.|..koggooOk..|...koooOk...|....kkkk....|............',
    sap: '.....kk.....|....knnk....|...kwnnfk...|..kwnnnnfk..|.kwnnnnnnfk.|.knnnggnnfk.|.knnggggnfk.|.knnggoonfk.|.knnnoonffk.|..knnnnffk..|...kffffk...|....kkkk....',
    salt: '............|.....k......|....kwk.....|...kwwpk....|..kwwdppk...|..kwwdppkk..|.kwwddppkwk.|.kwwddpkwwpk|kwwdddpkwdpk|kwwdddpkwdpk|kkkkkkkkkkkk|............',
    tower: 'kkk.kkkk.kkk|kwkkkwdkkkwk|kwddddddddck|kwdkkddkkdck|kwdggddggdck|kkddddddddkk|..kwddddck..|..kwdkkdck..|..kwdggdck..|..kwddddck..|..kwOOOOck..|..kkOkkOkk..',
    ward: '....kkkk....|..kkiiiikk..|.kiikkkkiik.|.kikwiiBkik.|kikwiiiBBkik|kikiiggiBkik|kikiiggiBkik|kikiiiiBBkik|.kikiiBBkik.|.kiikkkkiik.|..kkiiiikk..|....kkkk....'
  }
  const good = (name, size = 2) => {
    if (!DRAWN[name]) return ['tonic', 'lure'].includes(name) ? UI.icon(name, size) : null
    const cv = h('canvas', { width: 12, height: 12, 'aria-hidden': 'true', style: `width:${12 * size}px;height:${12 * size}px;flex:none` }), c = cv.getContext('2d')
    DRAWN[name].split('|').forEach((r, y) => [...r].forEach((p, x) => { if (UI.INK[p]) { c.fillStyle = UI.INK[p]; c.fillRect(x, y, 1, 1) } }))
    return cv
  }
  const KINDS = ['quicksilver', 'sulphur', 'sap', 'salt'], POTIONS = ['tonic', 'ward', 'lure']
  const POUR = { quicksilver: ['#a0949b', '#ddd2c8'], sulphur: ['#c4603c', '#ff8a2b'], sap: ['#36863f', '#74bb4c'], salt: ['#b9a9df', '#eee6fc'], tonic: ['#36863f', '#c0e070'], ward: ['#2fa3ab', '#50e6f2'], lure: ['#d8404a', '#f4569f'] }
  const DOES = { tonic: 'Wakes a tired creature at once. One a day.', ward: 'Breaks instead of your guard. Two a season.', lure: 'Calls a wild creature to your land tonight.' }
  const recipes = () => App.game.state.rules.craft.recipes, recipeOf = (a, b) => POTIONS.find((p) => a && b && a !== b && recipes()[p].includes(a) && recipes()[p].includes(b))
  const canBrew = (p) => recipes()[p].every((k) => me().bag[k] > 0)
  const where = (place) => get().owned('me').filter((c) => get().away(c.id) && c.where === place)
  const last = () => App.game.state.day >= App.game.state.days

  UI.good = good
  UI.tonight = (side) => App.game.get.tonight(side)
  /** The Great Work: the season's score, made of what guards harvest. */
  UI.work = (side) => {
    const w = App.game.state.sides[side].work, most = Math.max(4, ...Object.values(w)), sets = Math.min(...Object.values(w)), low = KINDS.filter((k) => w[k] === sets)
    return UI.box('Your Great Work', h('div', { class: 'tw-work' }, KINDS.map((k) => h('div', {}, good(k), h('span', {}, cap(k)), h('i', { 'aria-hidden': 'true' }, h('b', { style: `width:${(w[k] / most) * 100}%` })), h('em', {}, w[k])))),
      h('p', {}, `Every unit is a point. Each full set of all four is worth 4 more: you have ${UI.plural(sets, 'set')}.`), h('p', { class: 'muted' }, `Only guards on your land feed it. ${low.length > 2 ? 'Take land in other regions to complete sets.' : `More ${low.join(' and ')} would complete the next one.`}`))
  }
  /** What came home last night, for the night report. */
  UI.homeNews = (s) => {
    const out = [], name = (id) => (s.creatures[id] ? UI.species(s.creatures[id]).name : 'A creature')
    for (const n of s.sides.me.news) {
      if (n.where === 'lake') out.push(h('p', {}, `${name(n.id)} rested at the lake and is ready again.`))
      else out.push(h('p', { class: 'tw-line' }, good(n.kind), `${name(n.id)} brought ${n.n} ${n.kind} from the ${n.where}.`))
      if (n.found) out.push(h('p', { class: 'good' }, `A wild ${name(n.found)} followed it home. It is yours.`))
      if (n.left) out.push(h('p', { class: 'muted' }, 'Something followed it home, but your tower is full.'))
    }
    for (const t of s.traded.filter((x) => x.seller === 'me' && x.day === s.day - (s.over ? 0 : 1))) out.push(h('p', { class: 'tw-line' }, good(t.good), `${UI.who(t.buyer)} bought your ${t.good} for ${t.price} Tokens.`))
    return out
  }

  // --- painted scenes ---
  /** A scene with things standing in it. Positions are in drawn pixels, so they fit at any size. */
  const scene = (name, height, title, ...kids) => {
    const cut = innerHeight < 720 ? 28 : 0 // a short screen loses sky, so the list below stays in view
    return h('div', { class: 'tw-view', style: `height:${px(height - cut)};background-image:url(${ART[`tower-${name}`]});background-position:center ${px(-cut)}` }, h('div', { class: 'sign' }, title), h('div', { class: 'tw-in', style: `top:${px(-cut)}` }, kids))
  }
  const at = (x, foot, node, cls = '') => h('div', { class: `tw-at ${cls}`, style: `left:${px(x)};top:${px(foot)}` }, node)
  const wizard = (small) => UI.img(`tower-wizard${small ? '-small' : ''}`, 'tw-wizard')

  const minis = new Map()
  /** A creature redrawn at half size for the main view: each 2 x 2 block becomes its commonest colour, and the outline is put back round it. */
  function mini(c) {
    const id = [c.species, c.parts, c.mutation].join(), z = homeZoom()
    if (!minis.has(id)) {
      const d = UI.sprite(c, 48).getContext('2d').getImageData(0, 0, 48, 50).data, cells = []
      const dark = (p) => p && p.split(',').reduce((n, v) => n + Number(v), 0) < 110
      for (let y = 0; y < 25; y++) for (let x = 0; x < 24; x++) {
        const n = {}; let full = 0
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const o = 4 * ((2 * y + j) * 48 + 2 * x + i); if (d[o + 3] > 99) { full++; const k = `${d[o]},${d[o + 1]},${d[o + 2]}`; n[k] = (n[k] || 0) + (k && dark(k) ? 0.9 : 1) } }
        cells.push(full >= 2 ? Object.entries(n).sort((a, b) => b[1] - a[1])[0][0] : null)
      }
      minis.set(id, cells)
    }
    const cells = minis.get(id), cv = h('canvas', { width: 26, height: 27, role: 'img', 'aria-label': UI.species(c).name, style: `width:${26 * z}px;height:${27 * z}px` }), g = cv.getContext('2d')
    const has = (x, y) => x >= 0 && y >= 0 && x < 24 && y < 25 && cells[y * 24 + x]
    for (let y = -1; y < 26; y++) for (let x = -1; x < 25; x++) {
      const p = has(x, y), edge = !p && (has(x + 1, y) || has(x - 1, y) || has(x, y + 1) || has(x, y - 1))
      if (p || edge) { g.fillStyle = p ? `rgb(${p})` : '#0d0a1a'; g.fillRect(x + 1, y + 1, 1, 1) }
    }
    return cv
  }

  // --- the main view ---
  // name, label, hit box in drawn pixels (x, y, width, height), what it opens, a word when something waits
  const SPOTS = [
    ['lake', 'Lake', 8, 92, 28, 40, () => (where('lake').length ? where('lake').length : 0)],
    ['forest', 'Forest', 103, 74, 38, 34, () => where('forest').length],
    ['lab', 'Lab', 36, 58, 34, 90, () => (POTIONS.some(canBrew) ? 'ready' : 0)],
    ['apothecary', 'Apothecary', 72, 100, 34, 48, () => 0],
    ['farm', 'Farm', 84, 144, 54, 42, () => where('farm').length],
    ['war', 'To the war', 96, 188, 54, 16, () => 0]
  ]
  const STANDS = { lake: [[27, 126], [27, 152]], forest: [[114, 138], [134, 140]], farm: [[84, 186], [78, 210]], home: [[28, 174], [30, 208], [60, 212]] }

  App.tabs.home = () => {
    const s = App.game.state, g = get(), idle = g.owned('me').filter((c) => c.place === 'vault' && !g.away(c.id)), crowd = []
    for (const [place, list] of [['lake', where('lake')], ['forest', where('forest')], ['farm', where('farm')], ['home', idle]]) list.slice(0, STANDS[place].length).forEach((c, i) => crowd.push({ c, at: STANDS[place][i] }))
    crowd.push({ wizard: true, at: [58, 188] }); crowd.sort((a, b) => a.at[1] - b.at[1])
    const go = (id) => (id === 'war' ? App.go('map') : App.open(id))
    const stage = h('div', { class: 'tw-home', style: `--s:${homeZoom()}` }, h('div', { class: 'tw-land', style: `background-image:url(${ART['tower-home']})` },
      crowd.map((x, i) => at(...x.at, x.wizard ? wizard(true) : mini(x.c), `bob b${i % 3}`)),
      SPOTS.map(([id, label, x, y, w, t, state]) => { const n = state(); return h('button', { type: 'button', class: 'tw-spot', 'data-key': `go:${id}`, style: `left:${px(x)};top:${px(y)};width:${px(w)};height:${px(t)}`, onclick: () => go(id) }, h('span', {}, label, n ? h('b', {}, n === 'ready' ? 'ready' : `${n} here`) : null)) })))
    return h('div', { class: 'tw-main' }, stage, panel(s, g, idle))
  }
  /** One line on what to do next, and the way to end the day. */
  function panel(s, g, idle) {
    const marches = s.sides.me.marches > 0 && g.awake('me').length > 0 && g.targets('me').length > 0, trips = g.trips('me') > 0 && !last(), bare = g.land('me').find((k) => !s.land[k].guard)
    const fit = idle.filter((c) => !g.tired(c.id) && !c.marched), tired = idle.filter((c) => g.tired(c.id) && !c.marched)
    const line = POTIONS.some(canBrew) ? 'You have enough to brew a potion in the Lab.'
      : marches ? `${UI.plural(s.sides.me.marches, 'march').replace('marchs', 'marches')} left today. The road leads to the war.`
        : bare && !last() ? `${UI.landName(bare)} has no guard. Take the road to the map.`
          : trips && fit.length ? `${UI.species(fit[0]).name} is free. Send it to the farm or the forest.`
            : trips && tired.length ? `${UI.species(tired[0]).name} is tired, but it can still work on the farm.`
              : 'Nothing left to do today.'
    const done = !marches, tip = UI.tip('home', 'This is your home. Nobody can raid it. Tap a place to go in.')
    return h('div', { class: 'tw-panel' }, tip || h('p', { 'aria-live': 'polite' }, line), !tip && UI.button(App.ui.arm ? 'Sure? You can still march' : 'End the day', { kind: done ? 'gold' : 'steel', key: 'end-day', onclick: () => { if (done || App.ui.arm) { App.ui.arm = false; App.endDay() } else { App.ui.arm = true; App.render() } } }))
  }

  // --- farm, forest and lake: who goes? ---
  const chosen = (args, list) => { if (!list.some((c) => c.id === args.pick)) args.pick = list[0]?.id; return list.find((c) => c.id === args.pick) }
  const tripsLine = (g) => (last() ? 'It is the last day. What they bring home would come too late.' : g.trips('me') > 0 ? `${UI.plural(g.trips('me'), 'trip')} left today.` : 'No trips left today.')
  const RULE = 'Trips: one a day for each guard that has stood a night, and at least one. Farm and forest share them.'
  function outing(args, { name, title, height, stands, what, list, note, act, verb, line, none, blocked }) {
    const g = get(), out = where(name), c = chosen(args, list)
    const go = () => { const r = App.act(act, c.id); if (r.ok) args.pick = null; App.render() } // it walks into the picture, so no message on top
    return {
      title, body: [scene(name, height, title, out.slice(0, stands.length).map((x, i) => at(...stands[i], UI.sprite(x, 48 * zoom(), true)))),
        h('div', { class: 'pad' }, h('p', {}, what), h('p', { class: 'tw-count' }, line(g)), out.length > 0 && h('p', { role: 'status' }, `Here today: ${out.map((x) => UI.species(x).name).join(', ')}.`),
          h('h3', {}, 'Who goes?'), list.length ? h('div', { class: 'crows' }, list.map((x) => UI.row(x, { key: `pick:${x.id}`, chosen: x.id === args.pick, note: note(x), right: name === 'farm' ? good(g.kind(x.id), 3) : undefined, onclick: () => { args.pick = x.id; App.render() } }))) : h('p', { class: 'muted' }, none), name !== 'lake' && h('p', { class: 'muted' }, RULE))],
      foot: c && UI.button(`${verb} ${UI.species(c).name}`, { kind: 'gold', key: 'send', disabled: !!blocked, note: blocked, onclick: go })
    }
  }
  const home = () => get().owned('me').filter((c) => c.place === 'vault' && !get().away(c.id) && !c.marched)
  const noTrips = () => (last() ? 'Too late this season' : get().trips('me') <= 0 ? 'No trips left today' : null)
  App.sheets.farm = (args) => outing(args, {
    name: 'farm', title: 'Farm', height: 104, stands: [[30, 100], [84, 102]], act: 'gather', verb: 'Send', line: tripsLine, blocked: noTrips(),
    what: `Steady work, even for a tired creature. It brings home ${App.game.state.rules.craft.haul} of its own material tonight.`,
    list: home().sort((a, b) => Number(get().tired(b.id)) - Number(get().tired(a.id)) || Fight.TIERS[a.tier].legend - Fight.TIERS[b.tier].legend),
    note: (c) => `Brings ${App.game.state.rules.craft.haul} ${get().kind(c.id)}${get().tired(c.id) ? `, tired until day ${c.rested} anyway` : ', but can’t march today'}`, none: 'Everybody is on guard, out, or has worked today.'
  })
  App.sheets.forest = (args) => outing(args, {
    name: 'forest', title: 'Forest', height: 114, stands: [[52, 110], [96, 106]], act: 'explore', verb: 'Send', line: tripsLine, blocked: noTrips(),
    what: `A gamble. It brings 1 material of any kind, but about 1 time in 3 a wild creature follows it home, and it is yours. You have ${get().working('me').length} of ${get().room}.`,
    list: home().filter((c) => !get().tired(c.id)).sort((a, b) => Fight.TIERS[a.tier].legend - Fight.TIERS[b.tier].legend), note: (c) => `${Fight.TIERS[c.tier].name}. Can’t march today if it goes`, none: 'Only a creature that is awake can go, and nobody is free.'
  })
  App.sheets.lake = (args) => outing(args, {
    name: 'lake', title: 'Lake', height: 112, stands: [[24, 84], [98, 108]], act: 'rest', verb: 'Rest', line: (g) => (g.pools('me') > 0 ? `Room for ${g.pools('me')} more today.` : 'The lake is full today.'), blocked: get().pools('me') <= 0 ? 'The lake is full today' : null,
    what: 'Still water. A tired creature that spends the day here is ready again tomorrow, but it can’t farm as well.',
    list: home().filter((c) => c.rested > App.game.state.day + 1).sort((a, b) => b.rested - a.rested), note: (c) => `Tired until day ${c.rested}. After this, tomorrow`, none: 'Nobody needs it. Whoever is tired will be rested tomorrow anyway.'
  })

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
  App.sheets.lab = (args) => {
    const s = App.game.state, bag = me().bag, mix = (args.mix ??= [null, null]), master = me().master
    const left = (k) => bag[k] - mix.filter((x) => x === k).length, makes = recipeOf(...mix), n = makes && master === makes ? s.rules.craft.mastered : s.rules.craft.batch
    const add = (k) => { const i = mix.indexOf(null); if (i >= 0) mix[i] = k; args.made = null; App.render() }
    const brew = () => { const r = App.act('brew', makes); if (r.ok) { args.made = makes; args.n = n; args.mix = [null, null] } App.render() }
    const word = args.made ? `You brewed ${args.n > 1 ? `${args.n} ${cap(args.made)}s` : `a ${cap(args.made)}`}.` : makes ? `${cap(mix[0])} and ${mix[1]} make a ${cap(makes)}. ${DOES[makes]}` : mix[0] && mix[1] ? `Nobody has found a use for ${mix[0]} and ${mix[1]} yet.` : mix[0] || mix[1] ? 'Now fill the other flask.' : 'Put a material in each flask.'
    return {
      title: 'Lab',
      body: [scene('lab', 118, 'Lab', pour(h('canvas', { class: 'tw-pour', width: 132, height: 120, 'aria-hidden': 'true' }), [mix[0], mix[1], args.made || makes]), at(48, 118, wizard()),
        [0, 1].map((i) => mix[i] && h('button', { type: 'button', class: 'tw-flask', 'data-key': `flask:${i}`, 'aria-label': `Take the ${mix[i]} back out`, style: `left:${px(FLASKS[i][0] - 14)};top:${px(FLASKS[i][1] - 38)};width:${px(28)};height:${px(40)}`, onclick: () => { mix[i] = null; App.render() } }))),
      h('div', { class: 'pad' }, h('p', { class: 'tw-word', role: 'status' }, word),
        h('div', { class: 'tw-goods' }, KINDS.map((k) => h('button', { type: 'button', class: 'choice', 'data-key': `add:${k}`, disabled: left(k) <= 0 || !mix.includes(null), onclick: () => add(k) }, good(k, 3), h('span', {}, cap(k)), h('small', {}, `${left(k)} left`)))),
        h('h3', {}, 'Recipes'), h('div', { class: 'tw-recipes' }, POTIONS.map((p) => h('button', { type: 'button', class: 'tw-recipe', 'data-key': `recipe:${p}`, disabled: !canBrew(p), onclick: () => { args.mix = recipes()[p].slice(); args.made = null; App.render() } },
          good(p, 3), h('span', { class: 'grow' }, h('b', {}, cap(p), master === p && h('em', {}, 'yours, makes 2')), h('small', {}, DOES[p])), h('span', { class: 'tw-needs' }, recipes()[p].map((k) => h('span', { class: bag[k] ? '' : 'lack' }, good(k), h('small', {}, bag[k] ? 'have' : 'need'))))))),
        h('h3', {}, 'Your potions'), h('div', { class: 'tw-goods three' }, POTIONS.map((p) => h('button', { type: 'button', class: 'choice', 'data-key': `use:${p}`, disabled: !bag[p], onclick: () => App.open('item', { name: p === 'ward' ? 'wall' : p }) }, good(p, 3), h('span', {}, cap(p)), h('small', {}, bag[p] ? `${bag[p]}, tap to use` : 'none')))),
        !master && [h('h3', {}, 'What is your tower known for?'), h('p', { class: 'muted' }, 'Pick one recipe for the season. You brew two of it at a time. Then sell what you don’t need.'),
          h('div', { class: 'tw-goods three' }, POTIONS.map((p) => h('button', { type: 'button', class: 'choice', 'data-key': `master:${p}`, 'aria-pressed': String(args.want === p), onclick: () => { args.want = p; App.render() } }, good(p, 3), h('span', {}, cap(p))))),
          args.want && UI.button(`Known for ${cap(args.want)}s all season`, { kind: 'steel', key: 'master', onclick: () => { App.act('master', args.want); App.render() } })])],
      foot: UI.button(makes ? `Brew ${n > 1 ? `${n} ${cap(makes)}s` : `a ${cap(makes)}`}` : 'Brew', { kind: 'gold', key: 'brew', disabled: !makes, note: makes ? undefined : 'Fill both flasks first', onclick: brew })
    }
  }

  // --- the Apothecary ---
  App.sheets.apothecary = (args) => {
    const s = App.game.state, craft = s.rules.craft, bag = me().bag, tab = (args.tab ??= 'buy'), all = [...POTIONS, ...KINDS]
    const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'What to do' }, [['buy', 'Buy'], ['sell', 'Sell'], ['creatures', 'Creatures']].map(([id, label]) => h('button', { type: 'button', 'data-key': `shop:${id}`, 'aria-pressed': String(tab === id), onclick: () => { args.tab = id; args.pick = null; App.render() } }, label)))
    const line = (key, name, sub, right, onclick, on) => h('button', { type: 'button', class: `crow ${on ? 'chosen' : ''}`, 'data-key': key, 'aria-pressed': String(!!on), onclick }, h('span', { class: 'tw-pic' }, good(name, 3)), h('span', { class: 'grow' }, h('b', {}, cap(name)), h('small', {}, sub)), h('span', { class: 'end' }, right))
    let body, foot = null
    if (tab === 'buy') {
      const offers = s.offers.filter((o) => o.seller !== 'me').sort((a, b) => all.indexOf(a.good) - all.indexOf(b.good) || a.price - b.price), o = offers.find((x) => x.id === args.pick)
      body = [h('p', {}, 'What other wizards have for sale.'), offers.length ? h('div', { class: 'crows' }, offers.map((x) => line(`offer:${x.id}`, x.good, `${UI.who(x.seller)} · you have ${bag[x.good]}`, UI.tok(x.price), () => { args.pick = x.id; App.render() }, x === o))) : h('p', { class: 'muted' }, 'Nobody has anything for sale today. Look again tomorrow.')]
      if (o) { const short = o.price - me().tokens; foot = [UI.button(`Buy ${cap(o.good)} · ${o.price}`, { kind: 'gold', key: 'take', disabled: short > 0, note: short > 0 ? `You need ${short} more Tokens` : undefined, onclick: () => { const r = App.act('take', o.id); if (r.ok) { App.ui.paid = true; App.toast(r.message) } args.pick = null; App.render() } })] }
    } else if (tab === 'sell') {
      const mine = s.offers.filter((o) => o.seller === 'me'), have = all.filter((k) => bag[k] > 0), k = have.includes(args.pick) ? args.pick : null
      body = [h('p', {}, 'Put what you don’t need on your counter. Others buy when they need it.'), have.length ? h('div', { class: 'crows' }, have.map((x) => line(`sell:${x}`, x, `You have ${bag[x]} · usually ${craft.value[x]}`, null, () => { args.pick = x; args.price = craft.value[x]; App.render() }, x === k))) : h('p', { class: 'muted' }, 'You have nothing to sell yet. Send somebody to the farm.')]
      if (mine.length) body.push(h('h3', {}, 'On your counter'), h('div', { class: 'crows' }, mine.map((o) => line(`back:${o.id}`, o.good, 'Tap to take it back', UI.tok(o.price), () => { const r = App.act('withdraw', o.id); if (r.ok) App.toast(r.message); App.render() }))))
      if (k) {
        const low = Math.ceil((craft.value[k] * craft.low) / 100), high = Math.floor((craft.value[k] * craft.high) / 100), step = POTIONS.includes(k) ? 5 : 1, set = (v) => { args.price = Math.max(low, Math.min(high, v)); App.render() }
        foot = [h('div', { class: 'creatures-price' }, h('button', { type: 'button', class: 'choice', 'data-key': 'less', 'aria-label': 'Cheaper', disabled: args.price <= low, onclick: () => set(args.price - step) }, `−${step}`), h('span', { class: 'creatures-price-now' }, `${args.price} Tokens`), h('button', { type: 'button', class: 'choice', 'data-key': 'more', 'aria-label': 'Dearer', disabled: args.price >= high, onclick: () => set(args.price + step) }, `+${step}`)),
          UI.button(`Sell ${cap(k)}`, { kind: 'gold', key: 'offer', note: `You get ${Math.floor((args.price * (100 - craft.fee)) / 100)} when it sells`, onclick: () => { const r = App.act('offer', k, args.price); if (r.ok) App.toast(r.message); App.render() } })]
      }
    } else {
      const stock = Object.values(s.creatures).filter((c) => c.place === 'stock' && c.owner === null)
      body = [h('p', {}, `Your tower has room for ${get().room - get().working('me').length} more.`), h('div', { class: 'cards' }, stock.map((c) => UI.tile(c, { key: `stock:${c.id}`, still: true, state: me().tokens >= c.price ? [`${c.price} Tokens`] : [`${c.price} Tokens`, 'Too dear'], onclick: () => App.open('creature', { id: c.id }) }))), h('p', { class: 'muted' }, 'One leaves every night.')]
    }
    return { title: 'Apothecary', body: [h('div', { class: 'tw-view tw-front', style: `background-image:url(${ART['tower-home']})` }, h('div', { class: 'sign' }, 'Apothecary')), h('div', { class: 'pad' }, h('div', { class: 'tw-shop' }, 'You have ', UI.tok(me().tokens)), seg, body)], foot }
  }
})()
