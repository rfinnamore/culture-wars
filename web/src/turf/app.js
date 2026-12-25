// The shell: header, tabs, windows, and keeping up with the server. Screens register themselves in App.tabs and App.sheets.
import { createFight, createGame } from './model.ts'
import { seconds, why } from './words.ts'

const { h } = Kit, SEEN = 'cw-turf-tips', NIGHT = 'cw-turf-night', EVERY = 15000
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private window: play on without remembering */ } }
let root, head, main, tabs, veil, toasts, lastTop = null, offset = 0, asked = 0, shown = '', result = null, fight = null, busy = false, fresh = 0

const App = globalThis.App = {
  net: null, where: 'loading', world: null, mine: null, game: null, tabs: {}, sheets: {}, stack: [], ui: { tab: 'map' },
  /** The server's clock, as far as we can tell. */
  now: () => Date.now() + offset,
  seen: (id) => (read(SEEN) || []).includes(id),
  saw(id) { write(SEEN, [...new Set([...(read(SEEN) || []), id])]) },

  /** Asks how things are and redraws if something changed. An answer that was overtaken by a newer question is thrown away. */
  async refresh({ draw = true } = {}) {
    const n = ++asked
    if (!(await App.net.signedIn())) { if (n === asked) { Object.assign(App, { where: 'out', game: null }); result = fight = null; App.render() } return }
    const [world, mine] = await Promise.all([App.net.read('world'), App.net.read('mine')])
    if (n !== asked) return
    if (world.why === 'offline' || mine.why === 'offline' || world.why === 'broken') { if (!App.game) { App.where = 'offline'; App.render() } return }
    const night = world.ok ? `${world.season.id}:${world.season.night}:${world.season.state}` : ''
    if (world.ok && night !== App.ui.resultOf) {
      const r = await App.net.read('season_result', { season: world.season.id })
      if (n !== asked) return
      if (r.ok) { result = r; App.ui.resultOf = night; App.ui.tally = App.ui.whole = null }
    }
    if (world.ok) offset = Date.parse(world.now) - Date.now()
    App.world = world; App.mine = mine; fresh = Date.now()
    const seat = world.ok && mine.ok && world.seats.some((s) => s.player === mine.player), state = world.season?.state
    App.where = world.why ?? (seat ? (state === 'open' ? 'waiting' : 'playing') : state === 'running' || state === 'paused' ? 'watching' : state)
    if (App.where !== 'playing') { App.game = null; fight = null }
    else {
      // A fight that was open somewhere else, or before a reload, is picked up again. A finished one stays until it is put away.
      if (mine.fight && mine.fight.id !== fight?.id) fight = createFight(mine.fight, App.ownerNow(mine.fight.land, mine.fight.what))
      App.game = createGame(world, mine, result, App.now, fight)
    }
    const now = JSON.stringify([App.where, world, mine], (k, v) => (k === 'now' ? undefined : v))
    if (now !== shown) { shown = now; App.news(); if (draw) App.render() }
  },
  ownerNow(key, what) { const o = App.world.lands.find((l) => l.key === key)?.owner ?? null; return what === 'hunt' || o === null ? 'wild' : o === App.mine.player ? 'me' : `p${o}` },
  /** Opens the report of the last night, once, on the first look after it. */
  news() {
    const s = App.game?.state, last = s?.history.at(-1)?.day; if (!last || fight || App.stack.length) return
    const id = `${s.season}:${last}`; if (read(NIGHT) === id) return
    write(NIGHT, id); App.ui.lobby = false; App.stack = [{ name: 'night', args: { night: last }, scroll: 0 }]
  },
  async wholeFeed() {
    if (App.ui.counting) return
    App.ui.counting = true; const rows = App.world.feed.slice()
    for (let more = rows; more.length;) { const r = await App.net.read('feed', { before: rows.at(-1).id }); if (!r.ok) break; more = r.feed; rows.push(...more) }
    App.ui.counting = false; App.ui.whole = rows.map((f) => ({ ...f, side: App.game.get.side(f.player), key: f.land })); App.render()
  },
  async join() {
    if (busy) return; busy = true
    const r = await App.net.read('join'); busy = false
    if (!r.ok) App.toast(why(r.why), true)
    await App.refresh()
  },

  /** Every change goes through here. Shows the reason when the server says no. Does not redraw: call App.render() after. */
  async act(name, ...a) {
    if (busy) return { ok: false }
    busy = true; root.classList.add('busy')
    try {
      const what = (c) => { const x = App.game.state.creatures[c]; return x ? UI.species(x).name : 'It' }, land = (k) => UI.landName(k), most = (p) => App.game.state.dials[`${p}_price`]
      const [fn, args, message] = {
        march: () => ['march', { creature: a[0], land: a[1], what: a[2] }, `You walk into ${land(a[1])}.`],
        move: () => ['play_round', { fight: fight.id, round: fight.s.rounds.length + 1, move: a[0] }],
        peek: () => ['peek', { fight: fight.id }],
        post: () => ['post', { creature: a[0], land: a[1], plan: a[2] }, `${what(a[0])} now guards ${land(a[1])}.`],
        recall: () => ['recall', { creature: a[0] }, `${what(a[0])} is back in the Vault.`],
        setPlan: () => ['set_plan', { creature: a[0], plan: a[1] }, `${what(a[0])} has a new plan.`],
        show: () => ['show', { creature: a[0] }], unshow: () => ['unshow', { creature: a[0] }],
        buy: () => ['buy', { creature: a[0], most: App.game.state.creatures[a[0]].price }],
        tonic: () => ['use_item', { item: 'tonic', creature: a[0], most: most('tonic') }, `${what(a[0])} wakes up.`],
        lure: () => ['use_item', { item: 'lure', land: a[0], most: most('lure') }, `${land(a[0])} is lured for tonight.`],
        wall: () => ['use_item', { item: 'wall', land: a[0], most: most('wall') }, `${land(a[0])} has a wall.`],
      }[name]()
      const from = fn === 'march' ? App.ownerNow(a[1], a[2]) : fight?.from
      const r = await App.net.move(fn, args)
      // A fight's own answer is enough to go on with it. Anything else, and any ending, changes the world.
      if (r.fight) { fight = createFight(r.fight, from); App.game = createGame(App.world, App.mine, result, App.now, fight) }
      if (!r.fight || fight.done || fn === 'march') await App.refresh({ draw: false })
      if (!r.ok && !(r.why === 'clock_ran_out' && r.fight)) App.toast(why(r.why), true)
      return { ...r, message }
    } finally { busy = false; root.classList.remove('busy') }
  },
  finish() { fight = null; App.stack = []; App.game = createGame(App.world, App.mine, result, App.now, null) },

  go(tab) { App.stack = []; App.ui.tab = tab; App.render() },
  open(name, args = {}) { App.stack.push({ name, args, scroll: 0 }); App.render() },
  /** Swap the top window for another, so closing goes back past both. */
  swap(name, args = {}) { App.stack.pop(); App.open(name, args) },
  close() { App.stack.pop(); App.render() },
  toast(text, bad = false) {
    if (!text) return
    const el = h('div', { class: `toast ${bad ? 'bad' : ''}` }, text); toasts.replaceChildren(el); setTimeout(() => el.remove(), 3600)
  },
  /** Moves a fight's clock on. The server allows three seconds more than the clock shows. */
  tick(el) {
    const rest = Number(el.dataset.clock) - App.now() - 3000, bar = el.querySelector('.bt-clock-bar'), part = Math.max(0, Math.min(100, rest / 1800))
    bar.style.background = `linear-gradient(to right, var(--gold) ${part}%, #2a2b5c ${part}%)`; el.lastChild.textContent = seconds(rest); el.classList.toggle('late', rest < 30000)
  },
  async start(net) {
    App.net = net; build(); App.render(); await App.refresh()
    setInterval(() => { if (!document.hidden && !busy && Date.now() - fresh > EVERY && !(fight && !fight.done)) void App.refresh() }, 2000)
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy) void App.refresh() })
    setInterval(App.beat, 250)
  },
  beat() {
    const s = App.game?.state; if (!s) return
    const clock = document.querySelector('[data-clock]'); if (clock) App.tick(clock)
    // Time is up: any move now gets the lost fight back as its answer.
    if (fight && !fight.done && App.now() > fight.deadline + 1000 && !busy) void App.act('move', 'strike').then(() => { App.ui.hit = null; App.render() })
    const night = document.querySelector('[data-night]'); if (night) night.textContent = UI.nightIn()
    if (s.due !== null && App.now() > s.due + 2000 && !busy && !fight && Date.now() - fresh > 4000) void App.refresh() // night has fallen; the server runs it within the minute
  },
  render,
}

const pip = (on) => h('span', { class: on ? 'on' : '' }, UI.icon('strike', 1.5))
function header() {
  const { state: s, get } = App.game, rank = get.standings().indexOf('me') + 1, marches = get.marchesLeft(), points = s.sides.me.points
  const paid = App.ui.paid; App.ui.paid = false
  return [h('div', { class: 'day' }, h('b', {}, `Day ${s.day}`), h('small', {}, `of ${s.days}`)),
    h('button', { type: 'button', class: 'score', 'data-key': 'score', 'aria-label': `${UI.plural(points, 'point')}, ${UI.tonight('me')} more tonight, place ${rank} of ${s.SIDES.length}`, onclick: () => App.go('season') }, UI.flag('me', 1.5), h('b', {}, points), !s.over && h('span', { class: 'plus' }, `+${UI.tonight('me')}`), h('small', {}, ['1st', '2nd', '3rd', '4th', '5th', '6th'][rank - 1])),
    h('div', { class: 'marches', role: 'img', 'aria-label': `${marches} ${marches === 1 ? 'march' : 'marches'} left` }, [0, 1, 2].map((i) => pip(i < marches))), h('span', { class: `purse${paid ? ' exchange-paid' : ''}` }, UI.tok(s.tokens, 20))]
}

function render() {
  const active = document.activeElement, focus = active && active.dataset ? active.dataset.key : null, lobby = !App.game || (App.ui.lobby && App.game.state.over)
  if (lobby && App.where === 'playing') App.where = 'done'
  root.className = `${lobby ? 'title' : 'playing'}${busy ? ' busy' : ''}`
  if (lobby) { head.replaceChildren(); tabs.replaceChildren(); veil.hidden = true; veil.replaceChildren(); lastTop = null; main.replaceChildren(App.tabs.start()); main.className = 'page'; main.inert = false; return }
  const s = App.game.state
  if (s.fight && !App.stack.some((x) => x.name === 'battle')) App.stack = [{ name: 'battle', args: {}, scroll: 0 }]
  if (!s.fight) App.stack = App.stack.filter((x) => x.name !== 'battle')
  head.replaceChildren(...header())
  const node = App.tabs[App.ui.tab](), scroll = main.scrollTop, same = main.dataset.tab === App.ui.tab
  if (main.firstChild !== node || main.childNodes.length !== 1) main.replaceChildren(node)
  main.className = App.ui.tab === 'map' ? 'whole' : 'page'; main.dataset.tab = App.ui.tab; main.scrollTop = same ? scroll : 0
  tabs.replaceChildren(...[['map', 'Map', 'map'], ['creatures', 'Creatures', 'vault'], ['exchange', 'Exchange', 'exchange'], ['season', 'Season', 'ranks']].map(([id, label, icon]) =>
    h('button', { type: 'button', class: 'tab', 'data-key': `tab:${id}`, 'aria-current': App.ui.tab === id ? 'page' : undefined, onclick: () => App.go(id) }, Kit.icon(icon, 24), label)))
  const top = App.stack.at(-1), old = veil.querySelector('.scroll'); if (old && lastTop) lastTop.scroll = old.scrollTop
  veil.hidden = !top; for (const x of [head, main, tabs]) x.inert = !!top
  if (top) {
    const sheet = App.sheets[top.name](top.args), body = h('div', { class: 'scroll' }, sheet.body) // fixed: the player has to press a button inside, so there is no close button
    veil.replaceChildren(h('section', { class: `window ${sheet.wide ? 'wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': sheet.title, style: `--frame:url(${ART.window})` },
      !sheet.fixed && h('button', { type: 'button', class: 'shut', 'data-key': 'close', 'aria-label': 'Close', onclick: () => App.close() }, '×'), body, sheet.foot && h('div', { class: 'foot' }, sheet.foot)))
    body.scrollTop = top.scroll
  } else veil.replaceChildren()
  const want = (focus && root.querySelector(`[data-key="${focus}"]`)) || (top && top !== lastTop ? veil.querySelector('[data-autofocus]') || veil.querySelector('button') : null)
  if (want) want.focus({ preventScroll: true })
  lastTop = top || null
}

function build() {
  head = h('header', { class: 'top' }); main = h('main', {}); tabs = h('nav', { class: 'tabs', 'aria-label': 'Screens' }); veil = h('div', { class: 'veil', hidden: true }); toasts = h('div', { class: 'toasts', role: 'status' })
  root = h('div', { id: 'app' }, head, main, tabs, veil, toasts); document.body.append(root)
  for (const k of ['gold', 'steel', 'stone']) root.style.setProperty(`--b-${k}`, `url(${ART[`button-${k}`]})`)
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && App.stack.length && veil.querySelector('.shut')) App.close() })
}
