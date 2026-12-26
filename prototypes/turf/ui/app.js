/* The shell: header, tabs, windows, saving. Screens register themselves in App.tabs and App.sheets. Classic script; exports one global, App. */
(function () {
  'use strict'
  // MODE: what another page built from these screens changes (prototypes/tower). Absent for the turf war itself.
  const MODE = globalThis.MODE || {}, FIRST = MODE.first || 'map'
  const TABS = MODE.tabs || [['map', 'Map', 'map'], ['creatures', 'Creatures', 'vault'], ['exchange', 'Exchange', 'exchange'], ['season', 'Season', 'ranks']]
  const { h } = Kit, SAVE = MODE.save || 'cw-turf-season', SEEN = 'cw-turf-seen', PLAYED = 'cw-turf-played'
  // Some windows can't save: private ones, previews inside another app, full storage. Then `held` remembers until the page closes, so the game still works.
  const held = new Map()
  // A page with profiles keeps everything once for each: 'key:3' belongs to the third. Without profiles the key stays as it is.
  const own = (k, slot = App.slot) => (slot ? `${k}:${slot}` : k)
  const read = (key, slot) => { const k = own(key, slot); if (held.has(k)) return JSON.parse(held.get(k)); try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
  const write = (key, v, slot) => { const k = own(key, slot); try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); held.delete(k) } catch { held.set(k, JSON.stringify(v)) } }
  const data = { layout: LAYOUT, manifest: MANIFEST }
  let run = null, root, head, main, tabs, veil, toasts, lastTop = null

  const App = globalThis.App = {
    slot: null, game: null, tabs: {}, sheets: {}, stack: [], ui: { tab: FIRST },

    /** A new season. Replaces a saved one. */
    begin({ seed = Math.floor(Math.random() * 1e9) + 1, home, level, rules = MODE.rules }) {
      UI.sit?.(); run = { build: BUILD, seed, home, level, rules, log: [] }
      App.game = createTurf(data, seed, home, level, rules); App.stack = []; App.ui = { tab: FIRST }
      write(SAVE, run); App.render()
    },
    /** A game that is never saved, for the lesson. */
    practise({ seed, home, rules }) { UI.sit?.(); run = { practice: true, log: [] }; App.game = createTurf(data, seed, home, 'easy', rules); App.stack = []; App.ui = { tab: FIRST } },
    /** The saved season, or null: { home, level, day }. A season saved by an older build of the rules can't be replayed. */
    saved(slot) { const s = read(SAVE, slot); return s && s.build === BUILD ? s : null },
    /** The engine is deterministic, so a season is its seed and the list of what the player did. */
    resume() {
      UI.sit?.(); run = App.saved(); App.game = createTurf(data, run.seed, run.home, run.level, run.rules || MODE.rules)
      for (const step of run.log) App.game.act(...step)
      App.stack = []; App.ui = { tab: FIRST }; App.render()
    },
    /** A game somebody else keeps, such as the shared world: act() decides what a move does. */
    attach(game, act) { run = { practice: true, live: act, log: [] }; App.game = game; App.stack = []; App.ui = { tab: FIRST } },
    leave() { App.game = null; App.stack = []; App.render() },
    played: () => read(PLAYED) || 0,
    seen: (id) => (read(SEEN) || []).includes(id),
    saw(id) { write(SEEN, [...new Set([...(read(SEEN) || []), id])]) },

    /** Every change to the game goes through here. Shows the reason when a move isn't allowed. Does not redraw: call App.render() after. */
    act(...step) {
      const r = run.live ? run.live(step) : App.game.act(...step)
      if (r.ok) { run.log.push(step); if (!run.practice) write(SAVE, run) } else App.toast(r.error, true)
      return r
    },
    endDay() {
      const s = App.game.state, before = { day: s.day, points: Object.fromEntries(UI.SIDES.map((x) => [x, s.sides[x].points])), tokens: s.sides.me.tokens, land: App.game.get.land('me'), owned: App.game.get.owned('me').map((c) => ({ ...c })) }
      if (!App.act('endDay').ok) return App.render()
      if (App.game.state.over && !run.practice) { write(PLAYED, App.played() + 1); write(SAVE, null) }
      App.stack = []; App.ui.tab = FIRST; App.open('night', { before })
    },

    go(tab) { App.stack = []; App.ui.tab = tab; App.render() },
    open(name, args = {}) { App.stack.push({ name, args, scroll: 0 }); App.render() },
    /** Swap the top window for another, so closing goes back past both. */
    swap(name, args = {}) { App.stack.pop(); App.open(name, args) },
    close() { App.stack.pop(); App.render() },
    /** Profiles: whose things are read and written, a look at somebody else's, and a clean slate. */
    use(slot) { App.slot = slot }, peek: (k, slot) => read(k, slot), wipe(slot, ...more) { for (const k of [SAVE, SEEN, PLAYED, ...more]) write(k, null, slot) },
    /** Can this window remember anything after it closes? */
    saves() { try { localStorage.setItem('cw-can-save', '1'); localStorage.removeItem('cw-can-save'); return true } catch { return false } },
    /** Small things to remember on this device. */
    note: (k, v, slot) => (v === undefined ? read(k, slot) : write(k, v, slot)),
    toast(text, bad = false) {
      const el = h('div', { class: `toast ${bad ? 'bad' : ''}` }, text); toasts.replaceChildren(el); setTimeout(() => el.remove(), 3600)
    },
    render
  }

  const pip = (on) => h('span', { class: on ? 'on' : '' }, UI.icon('strike', 1.5))
  function header() {
    const { state: s, get } = App.game, me = s.sides.me, rank = get.standings().indexOf('me') + 1
    const paid = App.ui.paid; App.ui.paid = false
    return [h('div', { class: 'day' }, h('b', {}, `Day ${s.day}`), h('small', {}, `of ${s.days}`)),
      h('button', { type: 'button', class: 'score', 'data-key': 'score', 'aria-label': `${UI.plural(me.points, 'point')}, ${UI.tonight('me')} more tonight, place ${rank} of ${UI.SIDES.length}`, onclick: () => App.go('season') }, UI.flag('me', 1.5), h('b', {}, me.points), !s.over && h('span', { class: 'plus' }, `+${UI.tonight('me')}`), h('small', {}, ['1st', '2nd', '3rd', '4th', '5th', '6th'][rank - 1])),
      h('div', { class: 'marches', role: 'img', 'aria-label': `${UI.plural(me.marches, 'march').replace('marchs', 'marches')} left today` }, [0, 1, 2].map((i) => pip(i < me.marches))), h('span', { class: `purse${paid ? ' exchange-paid' : ''}` }, UI.tok(me.tokens, 20))]
  }

  function render() {
    if (!root) build()
    const active = document.activeElement, focus = active && active.dataset ? active.dataset.key : null
    root.className = App.game ? 'playing' : 'title'
    if (!App.game) { head.replaceChildren(); tabs.replaceChildren(); veil.hidden = true; main.replaceChildren(App.tabs.start()); main.className = MODE.door ? 'whole' : 'page'; main.inert = false; App.after?.(); return }
    const s = App.game.state
    if (s.fight && !App.stack.some((x) => x.name === 'battle')) App.stack = [{ name: 'battle', args: {}, scroll: 0 }] // picked up again after a reload
    if (s.over && !App.stack.length && App.ui.tab === FIRST) App.stack = [{ name: 'ending', args: {}, scroll: 0 }]
    head.replaceChildren(...header())
    const node = App.tabs[App.ui.tab](), scroll = main.scrollTop, same = main.dataset.tab === App.ui.tab
    if (main.firstChild !== node || main.childNodes.length !== 1) main.replaceChildren(node)
    main.className = App.ui.tab === 'map' || App.ui.tab === FIRST ? 'whole' : 'page'; main.dataset.tab = App.ui.tab; main.scrollTop = same ? scroll : 0
    tabs.replaceChildren(...TABS.map(([id, label, icon]) =>
      h('button', { type: 'button', class: 'tab', 'data-key': `tab:${id}`, 'aria-current': App.ui.tab === id ? 'page' : undefined, onclick: () => App.go(id) }, (UI.good && UI.good(icon)) || Kit.icon(icon, 24), label)))
    const top = App.stack.at(-1), old = veil.querySelector('.scroll'); if (old && lastTop) lastTop.scroll = old.scrollTop
    veil.hidden = !top; for (const x of [head, main, tabs]) x.inert = !!top
    if (top) {
      const sheet = App.sheets[top.name](top.args), fixed = sheet.fixed // fixed: the player has to press a button inside, so there is no close button
      const body = h('div', { class: 'scroll' }, sheet.body)
      veil.replaceChildren(h('section', { class: `window ${sheet.wide ? 'wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': sheet.title, style: `--frame:url(${ART.window})` },
        !fixed && h('button', { type: 'button', class: 'shut', 'data-key': 'close', 'aria-label': 'Close', onclick: () => App.close() }, '×'), body, sheet.foot && h('div', { class: 'foot' }, sheet.foot)))
      body.scrollTop = top.scroll
    } else veil.replaceChildren()
    const want = (focus && root.querySelector(`[data-key="${focus}"]`)) || (top && top !== lastTop ? veil.querySelector('[data-autofocus]') || veil.querySelector('button') : null)
    if (want) want.focus({ preventScroll: true })
    lastTop = top || null
    App.after?.()
  }

  function build() {
    head = h('header', { class: 'top' }); main = h('main', {}); tabs = h('nav', { class: 'tabs', 'aria-label': 'Screens' }); veil = h('div', { class: 'veil', hidden: true }); toasts = h('div', { class: 'toasts', role: 'status' })
    root = h('div', { id: 'app' }, head, main, tabs, veil, toasts); document.body.append(root)
    for (const k of ['gold', 'steel', 'stone']) root.style.setProperty(`--b-${k}`, `url(${ART[`button-${k}`]})`)
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && App.stack.length && veil.querySelector('.shut')) App.close() })
  }
})()
