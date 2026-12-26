/* The lesson: a practice game on the real rules, led by the player's companion. It gives nothing, saves nothing but how far you got, and can be skipped at any time.
   One idea at a time, always by doing it. A step points at one thing on the real screen (key or sel) and says one short line. */
(function () {
  'use strict'
  const { h } = UI, S = () => App.game.state, G = () => App.game.get, me = () => S().sides.me, KINDS = ['quicksilver', 'sulphur', 'sap', 'salt']
  const pal = () => Object.values(S().creatures).find((c) => c.pal), top = () => App.stack.at(-1)?.name, fight = () => S().fight
  const SECRETS = ['bloom', 'scent', 'brave', 'stone', 'renown', 'wind'], found = () => me().flasks.find((f) => SECRETS.includes(f.what))
  const Lesson = globalThis.Lesson = { on: false, ch: 0, i: 0, memo: {} }
  let ui = null, shownAt = 0, spot = null, busy = false

  function fresh() {
    const p = Door.player(); Lesson.memo = {}
    App.practise({ seed: 77, home: p.home.split(':')[0], rules: { ...MODE.rules, staggered: false, craft: { pal: p.pal, sure: true } } })
    for (const c of G().owned('me')) if (c.place === 'vault' && !c.pal) delete S().creatures[c.id] // only the companion is at home, so there is one name to learn
    for (const c of G().owned('me')) if (c.place === 'guard') c.stood = 0
    me().tokens = 60
  }
  /** Somebody my companion is no worse against, so the lesson can't turn on types nobody has explained. */
  const easyFoe = (not) => {
    const mine = pal().species, all = Object.keys(MANIFEST.species), good = (x) => War.MOVES.every((m) => War.edge(mine, m, x).times >= 1 && War.edge(x, m, mine).times <= 1)
    return all.filter((x) => x !== mine && !not.includes(x)).sort((a, b) => Number(good(b)) - Number(good(a)) || Number(MANIFEST.species[b].biome === me().home) - Number(MANIFEST.species[a].biome === me().home))[0]
  }
  const dress = (c, species, nature) => Object.assign(c, { species, nature, tier: 'common', parts: '0000', mutation: 'none', stats: [3, 3, 3, 3], legend: 1, plan: MANIFEST.natures.find((n) => n.key === nature).instinct.slice() })
  const mine = () => G().owned('me').map((c) => c.species) // nobody meets a second one of what they already have
  const beats = (m) => ({ strike: 'block', block: 'trick', trick: 'strike' })[m]
  const word = (m) => UI.MOVE[m]
  /** Answers the coming round out loud. */
  const coach = (round, say) => ({ wait: round ? 1000 : 500, key: () => `move:${beats(S().creatures[fight().foe].plan[round])}`, say, done: () => !fight() || fight().s.rounds.length > round })
  /** Losing is allowed: the chapter's fight starts again. */
  const again = (at) => { if (fight()?.done && !fight().won) { App.toast('So close. Again!'); App.act('finish'); App.stack = []; Lesson.i = at; Lesson.memo.again?.(); return true } return false }

  /** On the first night somebody tries your new land, and your guard holds. */
  function raid(g, side) {
    if (Lesson.memo.raided) return
    const plan = (id) => S().creatures[id].plan
    for (const t of g.get.targets(side).filter((x) => x.what === 'attack' && S().land[x.key].owner === 'me' && S().land[x.key].guard)) for (const c of g.get.awake(side)) {
      if (!g.play(side, 'march', c.id, t.key, 'attack').ok) continue
      const foe = fight().foe; for (let i = 0; i < 3; i++) g.play(side, 'move', UI.LOSES[plan(foe)[i]])
      g.play(side, 'finish'); Lesson.memo.raided = true; return
    }
  }

  const CHAPTERS = [
    { // a fight
      enter() {
        const key = G().land('me')[0], from = Object.keys(S().land).find((k) => S().land[k].visitor), c = S().creatures[S().land[from].visitor]
        S().land[from].visitor = null; S().land[key].visitor = c.id; c.at = key; dress(c, easyFoe(mine()), 'dramatic'); UI.guest = { c, at: [36, 192] }; Lesson.memo.guest = key
        Lesson.memo.start = () => { UI.guest = null; App.act('march', pal().id, key, 'hunt'); App.open('battle') }; Lesson.memo.again = () => { const l = S().land[key]; l.hunted = null; l.tried = { day: 1, sides: [], lapsed: 0 }; pal().rested = 1; pal().marched = false; me().marches = 3; Lesson.memo.start() }
      },
      steps: [
        { say: () => `I’m ${pal().name}. This isle is ours now.` },
        { key: 'go:guest', say: 'Uh, who’s that?', tap: () => Lesson.memo.start(), done: () => !!fight() },
        coach(0, () => `It’s going to ${word('strike')}. ${word('block')} it!`),
        coach(1, () => 'It’s hiding. Trick it!'),
        { wait: 1000, sel: '.bt-habit', look: true, say: 'Last round. Look what it usually does.', done: () => !fight() || fight().done },
        { hide: true, done: () => !fight() || again(2) }
      ]
    },
    { // land and a guard
      enter() {
        const t = G().targets('me').find((x) => x.what === 'attack' && x.foe) || G().targets('me').find((x) => x.what === 'attack'), l = S().land[t.key], c = S().creatures[l.guard]
        dress(c, easyFoe(mine()), 'smug'); c.rested = 9; pal().rested = 1; pal().marched = false; me().marches = 3
        Lesson.memo.land = t.key; Lesson.memo.foe = c.id; Lesson.memo.again = () => { l.fought = null; l.tried = { day: S().day, sides: [], lapsed: 0 }; pal().rested = 1; pal().marched = false; me().marches = 3; App.act('march', pal().id, t.key, 'attack'); App.open('battle') }
        App.go('home')
      },
      steps: [
        { key: 'go:war', say: 'Beat it, keep it. Works for land, too.', done: () => App.ui.tab === 'map' },
        { key: () => `terr:${Lesson.memo.land}`, say: 'Gold edges are ours to try.', done: () => App.ui.sel === Lesson.memo.land },
        { key: () => `open:${Lesson.memo.land}`, done: () => top() === 'place' },
        { sel: '.place-foe .plan', say: 'That’s its habit. Remember it.' },
        { key: 'march', say: 'Send me!', done: () => !!fight() },
        { wait: 500, sel: '.bt-habit', look: true, say: 'You’ve got this.', done: () => !fight() || fight().s.rounds.length > 0 },
        { hide: true, done: () => !fight() || again(5) },
        { wait: 400, key: () => `guard:${Lesson.memo.foe}`, say: 'Somebody has to hold it.', done: () => !!S().land[Lesson.memo.land].guard || App.stack.at(-1)?.args.guard === Lesson.memo.foe && !!Lesson.memo.picked, tap: () => { Lesson.memo.picked = true; App.stack.at(-1).args.guard = Lesson.memo.foe; delete App.stack.at(-1).args.plan } },
        { sel: '.place-plan', say: 'Its three moves. Only you see them.' },
        { key: 'post', tap: () => { document.querySelector('[data-key="post"]').click(); App.stack = [] }, done: () => !!S().land[Lesson.memo.land].guard },
        { say: 'Guards earn every night. But a guard can be stolen.' }
      ]
    },
    { // work and the night
      enter() { const c = pal(); c.rested = S().day + 2; c.marched = false; for (const x of G().owned('me')) if (x.place === 'guard') { x.stood = 0; x.rested = 1 } App.go('home') },
      steps: [
        { key: 'go:farm', say: 'I’m worn out. Farming’s fine, though.', done: () => top() === 'farm' },
        { key: 'send', done: () => G().away(pal().id) },
        { wait: 700, sel: '.tw-view', say: 'Back tonight!', next: () => App.close() },
        { key: 'end-day', say: 'Now sleep. That’s when it all happens.', tap: () => { const keep = TurfBot.turn; TurfBot.turn = raid; try { App.endDay() } finally { TurfBot.turn = keep } }, done: () => S().day > 1 && top() === 'night' },
        { wait: 700, sel: '.nt-fight', say: 'Somebody tried us. Our guard held!', maybe: () => !!document.querySelector('.nt-fight') },
        { sel: '.nt-ranks', say: 'Seven nights. Most points wins.' },
        { key: 'next', done: () => top() !== 'night' }
      ]
    },
    { // potions
      enter() { for (const k of KINDS) me().bag[k] = Math.max(3, me().bag[k]); App.go('home') },
      steps: [
        { key: 'go:lab', say: 'Look what we brought home!', done: () => top() === 'lab' },
        { key: 'add:sap', say: 'Sap…', done: () => mix().includes('sap') || me().bag.tonic > 0 },
        { key: 'add:salt', say: '…and salt.', done: () => mix().includes('salt') || me().bag.tonic > 0 },
        { key: 'brew', done: () => me().bag.tonic > 0 },
        { wait: 700, say: 'Everybody knows that one. Now invent one.' },
        { free: true, say: 'Mix anything!', done: () => { for (const k of KINDS) if (me().bag[k] < 3) me().bag[k] = 3; return !!found() } },
        { wait: 500, free: true, say: 'We found it, so we name it!', done: () => !!S().names[found().what]?.name }
      ]
    },
    { // selling
      enter() { if (!found()) { me().flasks.push({ id: 'lesson', what: 'brave', by: null }); S().names.brave = { by: 'me', name: 'Old Mercy', day: S().day } } S().sides.vesper.tokens = 500; App.go('home') },
      steps: [
        { key: 'go:apothecary', say: 'Somebody will pay for that.', done: () => top() === 'apothecary' },
        { key: 'shop:sell', done: () => App.stack.at(-1)?.args.tab === 'sell' },
        { key: () => `sell:${found()?.id}`, done: () => !found() || App.stack.at(-1)?.args.pick === found().id },
        { key: 'offer', say: 'Name your price.', done: () => !found(), tap: () => { App.act('offer', found().id, App.stack.at(-1).args.price); const o = S().offers.at(-1); App.game.play('vesper', 'take', o.id); App.ui.paid = true; App.toast(`Vesper paid ${o.price}!`); App.render() } },
        { wait: 900, sel: '.purse', say: 'Sold! Everything here has a buyer.' }
      ]
    },
    { enter() { App.go('home'); App.open('graduate') }, steps: [{ hide: true, done: () => false }] }
  ]
  const mix = () => App.stack.at(-1)?.args.mix || []

  App.sheets.graduate = () => ({
    title: 'Ready', fixed: true,
    body: h('div', { class: 'pad grad' }, h('h2', {}, 'You’re ready'), h('div', { class: 'grad-who' }, UI.sprite(pal(), 144, true), UI.img(`wizard-${Door.player().robe}`, 'door-wizard')),
      h('ul', { class: 'facts' }, [['moon', 'Seven nights'], ['strike', globalThis.World?.on ? 'Five rivals' : 'Three rivals'], ['tower', 'One Great Work']].map(([i, t]) => h('li', {}, UI.good(i) || UI.icon(i, 2), t)))),
    foot: UI.button(globalThis.World?.on ? 'Join the others' : App.saved() ? 'Back to my season' : 'Start my season', { kind: 'gold', key: 'graduate', onclick: finish })
  })
  function finish() { Lesson.on = false; document.querySelector('.toasts')?.replaceChildren(); UI.guest = null; Door.save({ lesson: 'done' }); if (globalThis.World?.on) return Door.toWorld(); if (App.saved()) App.resume(); else Door.season() }
  Lesson.finish = finish
  Lesson.now = () => current
  Lesson.start = (ch = 0) => { fresh(); Lesson.on = true; enter(Math.min(ch, CHAPTERS.length - 1)); App.render() }
  function enter(ch) { Lesson.ch = ch; Lesson.i = 0; if (Door.player().lesson !== 'done') Door.save({ lesson: ch }); busy = true; try { CHAPTERS[ch].enter() } finally { busy = false } }
  const step = () => CHAPTERS[Lesson.ch].steps[Lesson.i]
  function advance() { Lesson.i++; shownAt = 0; if (Lesson.i >= CHAPTERS[Lesson.ch].steps.length) enter(Lesson.ch + 1) }

  // After every redraw: move on if the player has done it, then point at the next thing.
  let current = null
  App.after = () => {
    if (busy) return
    document.body.classList.toggle('learning', Lesson.on && !!App.game); document.body.classList.toggle('first', Lesson.on && Lesson.ch === 0)
    if (!App.game) Lesson.on = false
    if (!Lesson.on) { if (ui) ui.box.hidden = true; current = null; return }
    const from = `${Lesson.ch}.${Lesson.i}`
    for (let n = 0; n < 40; n++) { const s = step(); if (s.done?.() || (s.maybe && !s.maybe())) advance(); else break }
    if (from !== `${Lesson.ch}.${Lesson.i}`) { shownAt = 0; busy = true; try { App.render() } finally { busy = false } }
    if (current !== step()) { current = step(); shownAt = Kit.still() ? 0 : Date.now() + (current.wait || 0) }
    show()
  }
  const value = (x) => (typeof x === 'function' ? x() : x)
  const target = (s) => { const k = value(s.key); return k ? document.querySelector(`[data-key="${k}"]`) : s.sel ? document.querySelector(s.sel) : null }
  function build() {
    const text = h('p', { 'aria-live': 'polite' }), face = h('span', { class: 'lesson-face' })
    const talk = h('button', { type: 'button', class: 'lesson-say', 'data-key': 'lesson:next', onclick: () => next() }, face, text, h('b', { 'aria-hidden': 'true' }, '▸')), hole = h('button', { type: 'button', class: 'lesson-hole', 'data-key': 'lesson:go', 'aria-label': 'Go on', onclick: () => press() }), shade = h('div', { class: 'lesson-shade', onclick: () => { if (current && !current.key) next() } })
    const skip = h('button', { type: 'button', class: 'lesson-skip', 'data-key': 'lesson:skip', onclick: finish }, 'Skip')
    ui = { box: h('div', { class: 'lesson', hidden: true }, shade, hole, talk, skip), text, face, talk, hole, shade, skip }
    document.body.append(ui.box); const again = () => { if (Lesson.on) place(); requestAnimationFrame(again) }; requestAnimationFrame(again)
  }
  /** A step that only says something moves on when it is tapped. */
  function next() { const s = current; if (!s || s.key || s.free || s.look) return; s.next?.(); advance(); App.render() }
  function press() { const s = current, el = s && target(s); if (!s) return; if (!s.key) return next(); if (s.tap) { s.tap(); App.render() } else el?.click() }
  function show() {
    if (!ui) build()
    const s = current, open = s.free || s.look, line = value(s.say) || ''
    ui.text.textContent = line; ui.talk.className = `lesson-say ${line ? '' : 'none'} ${s.key || open ? 'plain' : ''}`; ui.box.className = `lesson ${open ? 'open' : ''} ${s.free ? 'free' : ''}`
    if (ui.who !== pal()?.species) { ui.who = pal()?.species; ui.face.replaceChildren(UI.mini(pal(), 2, 2)) }
    spot = null; place()
  }
  /** Keeps the light on the thing, wherever the page puts it. If the thing isn't there, nothing is in the way: the player is never stuck. */
  function place() {
    const s = current; if (!s || !ui) return
    const el = target(s), wants = s.key || s.sel, off = s.hide || Date.now() < shownAt || (wants && !el)
    ui.box.hidden = false; ui.shade.hidden = ui.hole.hidden = ui.talk.hidden = !!off
    if (off) return
    if (el && spot !== el) { spot = el; el.scrollIntoView?.({ block: 'center' }); ui.hole.setAttribute('aria-label', el.getAttribute('aria-label') || el.textContent.trim() || 'This') }
    const r = el?.getBoundingClientRect(), H = innerHeight
    ui.hole.hidden = !el; ui.shade.hidden = !!el || !!s.free
    if (el) ui.hole.style.cssText = `left:${r.left - 4}px;top:${r.top - 4}px;width:${r.width + 8}px;height:${r.height + 8}px`
    const low = el && r.top + r.height / 2 < H / 2, t = ui.talk.getBoundingClientRect().height || 70
    ui.talk.style.top = `${s.free ? 8 : el ? Math.max(52, Math.min(H - t - 12, low ? r.bottom + 18 : r.top - t - 18)) : H * 0.62}px`
  }
  document.addEventListener('keydown', (e) => { if (Lesson.on && (e.key === 'Enter' || e.key === ' ') && current && !current.key && !current.free && !current.look && !document.activeElement?.closest?.('button,input')) next() })
})()
