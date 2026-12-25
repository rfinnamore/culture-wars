// The shell: header, tabs, windows, and keeping up with the server. Screens register themselves in App.tabs and App.sheets.
import { createFight, createGame } from './model.ts'
import { seconds, why } from './words.ts'

const { h } = Kit, SEEN = 'cw-turf-tips', NIGHT = 'cw-turf-night', EVERY = 15000
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private window: play on without remembering */ } }
let root, head, main, tabs, veil, toasts, lastTop = null, offset = 0, asked = 0, shown = '', result = null, fight = null, busy = false
let fresh = 0, tried = 0, asking = 0, looked = '' // when we last heard, last asked, how many questions are out, and what only time changes

const App = globalThis.App = {
  net: null, where: 'loading', world: null, mine: null, game: null, tabs: {}, sheets: {}, stack: [], ui: { tab: 'map' },
  /** The server's clock, as far as we can tell. */
  now: () => Date.now() + offset,
  seen: (id) => (read(SEEN) || []).includes(id),
  saw(id) { write(SEEN, [...new Set([...(read(SEEN) || []), id])]) },

  /** Asks how things are and redraws if something changed. An answer that was overtaken by a newer question is thrown away. */
  async refresh(how) { asking++; tried = Date.now(); try { return await App.look(how) } finally { asking-- } },
  /** True when it heard back. */
  async look({ draw = true } = {}) {
    const n = ++asked, lost = () => { if (!App.game) { App.where = 'offline'; App.render() } return false }
    const signed = await App.net.signedIn() // null: can't tell, because the line is down
    if (n !== asked) return false
    if (signed === null) return lost()
    if (!signed) { Object.assign(App, { where: 'out', game: null }); result = fight = null; shown = ''; App.render(); return true }
    const [world, mine] = await Promise.all([App.net.read('world'), App.net.read('mine')])
    if (n !== asked) return false
    if ([world.why, mine.why].some((x) => x === 'offline' || x === 'broken')) return lost()
    const night = world.ok ? `${world.season.id}:${world.season.night}:${world.season.state}` : ''
    if (world.ok && night !== App.ui.resultOf) {
      const r = await App.net.read('season_result', { season: world.season.id })
      if (n !== asked) return false
      if (r.ok) { result = r; App.ui.resultOf = night; App.ui.tally = App.ui.whole = null }
    }
    if (world.ok) offset = Date.parse(world.now) - Date.now()
    App.world = world; App.mine = mine; fresh = Date.now()
    const seat = world.ok && mine.ok && world.seats.some((s) => s.player === mine.player), state = world.season?.state
    App.where = world.why ?? (seat ? (state === 'open' ? 'waiting' : 'playing') : state === 'running' || state === 'paused' ? 'watching' : state)
    if (App.where !== 'playing') { App.game = null; fight = null }
    else {
      // A fight that was open somewhere else, or before a reload, is picked up again, with the server's clock. A finished one stays until it is put away.
      const same = mine.fight && mine.fight.id === fight?.id
      if (mine.fight && (!same || (!fight.done && mine.fight.rounds.length >= fight.s.rounds.length))) fight = createFight(mine.fight, same ? fight.from : App.ownerNow(mine.fight.land, mine.fight.what))
      // Ours is still going but the server's isn't: it ended on another phone, or its last answer got lost. Ask how.
      if (!mine.fight && fight && !fight.done) { const r = await App.askFight(); if (n !== asked) return false; if (!r.fight && r.why !== 'offline') fight = null }
      App.game = createGame(world, mine, result, App.now, fight)
    }
    if (App.ui.stale) { App.ui.stale = false; shown = '' }
    const now = JSON.stringify([App.where, App.ui.resultOf, fight, world, mine], (k, v) => (k === 'now' ? undefined : v))
    if (now !== shown) { shown = now; looked = App.byTime(); App.news(); if (draw) App.render() }
    return true
  },
  /** Round 0 is never on, so this can't play a move: a finished fight comes back as it ended, an open one is refused. */
  async askFight() {
    const r = await App.net.move('play_round', { fight: fight.id, round: 0, move: 'strike' })
    if (r.fight) fight = createFight(r.fight, fight.from)
    return r
  },
  /** What changes on screen just because time passes: who is awake, how many marches are left, whether night is close. */
  byTime() { const g = App.game?.get; return g ? JSON.stringify([g.closing(), g.marchesLeft(), g.awake('me').map((c) => c.id)]) : '' },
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
      if (!r.fight || fight.done || fn !== 'play_round') { const heard = await App.refresh({ draw: false }); if (!heard && fight?.done) App.ui.stale = true }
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
    const put = (node, text) => { if (node.textContent !== text) node.textContent = text }
    const rest = Number(el.dataset.clock) - App.now() - 3000, bar = el.querySelector('.bt-clock-bar'), part = Math.max(0, Math.min(100, rest / 1800))
    bar.style.background = `linear-gradient(to right, var(--gold) ${part}%, #2a2b5c ${part}%)`; put(el.lastChild, seconds(rest)); el.classList.toggle('late', rest < 30000)
  },
  async start(net) {
    App.net = net; build(); App.render(); await App.refresh()
    setInterval(App.poll, 2000)
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy) void App.refresh() })
    setInterval(App.beat, 250)
  },
  poll() {
    if (document.hidden || busy || asking) return
    if (Date.now() - fresh > EVERY && Date.now() - tried > 4000 && !(fight && !fight.done)) return void App.refresh()
    const now = App.byTime(); if (now !== looked && !fight) { looked = now; App.render() }
  },
  beat() {
    const s = App.game?.state; if (!s) return
    const clock = document.querySelector('[data-clock]'); if (clock) App.tick(clock)
    const night = document.querySelector('[data-night]'), text = night && UI.nightIn(); if (night && night.textContent !== text) night.textContent = text
    if (busy || asking || Date.now() - tried < 3000) return
    // Time is up here. The server may see it differently, after a pause for example, so ask instead of assuming.
    if (fight && !fight.done && App.now() > fight.deadline + 1000) return void App.timeUp()
    if (App.ui.stale || (s.due !== null && s.phase === 'running' && App.now() > s.due + 2000 && !fight)) void App.refresh() // night has fallen; the server runs it within the minute
  },
  async timeUp() {
    busy = true; tried = Date.now()
    try { const r = await App.askFight(); App.ui.hit = null; const heard = await App.refresh({ draw: false }); if (!heard && r.fight) App.ui.stale = true; App.render() } finally { busy = false; root.classList.remove('busy') }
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
  if (lobby) { head.replaceChildren(); tabs.replaceChildren(); veil.hidden = true; veil.replaceChildren(); lastTop = null; main.replaceChildren(App.tabs.start()); main.className = 'page'; main.inert = false; if (focus) root.querySelector(`[data-key="${focus}"]`)?.focus({ preventScroll: true }); return }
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
