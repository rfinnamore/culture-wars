/* The shared world: up to five friends on their own phones, one season. The database keeps the list of moves (supabase/wizards/world.sql); every phone replays it with the same rules.
   Two games run here. `base` holds exactly what the list says. `view` is what the player sees: base, plus the clock, plus their own moves that are still on the way.
   Classic script, loaded after tower.js; exports World. */
(function () {
  'use strict'
  const { h } = UI, { SEATS, PALS, ROBES } = People, CODE = 'cw-world-code', SEEN = 'cw-world-seen', hash = globalThis.location?.hash || ''
  const inLink = /^#w=([a-z0-9]{16,40})$/.exec(hash)?.[1]; if (inLink) App.note(CODE, inLink, null)
  const code = hash === '#solo' ? null : inLink || App.note(CODE, undefined, null)
  const sleep = (ms) => new Promise((go) => { setTimeout(go, ms) }), copy = (x) => JSON.parse(JSON.stringify(x))
  let offset = 0, bad = 0, season = null, slot = 0, seat = 0, synced = false, base = null, view = null, seq = 0, pending = [], sending = false, looking = false, told = 0, sold = 0
  const PAGE = 500 // moves in one answer, as in world.sql
  const now = () => Date.now() + offset, active = () => !!view && App.game === view

  const World = globalThis.World = {
    on: !!code, info: null, trouble: null,
    /** One call to the database. Tests put their own here. */
    async api(name, body) {
      const r = await fetch(`${MODE.api.url}/rest/v1/rpc/wizards_${name}`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: MODE.api.key }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) })
      if (!r.ok) throw new Error((await r.text()).slice(0, 200)); return r.json()
    },
    look, enter, join, again, wake, dusk, today, active, waiting: () => pending.length,
    player: (n) => World.info?.players.find((p) => p.slot === n) || null,
    /** How far the latest season is: 1 to 7, 8 when it is over, 0 when there is none. */
    day: () => (World.info?.season ? 1 + World.info.season.nights.filter((n) => n <= now()).length : 0),
    /** The home in this region that nobody has taken yet, or null. */
    free: (region) => SEATS.find((s, i) => s.split(':')[0] === region && !World.info?.players.some((p) => p.seat === i + 1)) || null
  }

  async function call(name, args) {
    const t = Date.now()
    try { const r = await World.api(name, { p_code: code, ...args }), took = Date.now() - t
      if (took < 5000 || !synced) { offset = r.now - t - took / 2; synced = true } // a call that slept with the phone says nothing about the clock
      bad = 0; World.trouble = r.build && r.build !== MODE.build ? 'build' : null; return r } catch (e) { bad++; World.trouble = /no such world/.test(e.message) ? 'code' : 'net'; throw e }
  }

  // --- the list and the two games ---
  const make = () => createTurf({ layout: LAYOUT, manifest: MANIFEST }, season.seed, SEATS[0], 'full', { ...MODE.world, world: { you: seat - 1, nights: season.nights } })
  function put(m) {
    base.tick(m.at)
    const args = m.name === 'arrive' ? [{ name: m.args[0].name, robe: ROBES[m.args[0].slot - 1], pal: PALS[SEATS[m.seat - 1]] }] : m.args
    try { return base.play(base.side(m.seat - 1), m.name, ...args).ok } catch { return false } // rubbish on the list: every phone skips it the same way
  }
  /** Takes in an answer. Moves of somebody else mean the view has to be made again. */
  function take(r) {
    World.info = { players: r.players, season: r.season }
    if (!season) return
    if (r.season?.id !== season.id) { if (active()) { App.toast('A new season has begun'); enter(slot) } else season = null; return }
    let others = false, late = false
    for (const m of r.moves) { if (m.seq !== seq + 1) continue; const ok = put(m); seq = m.seq; if (pending[0]?.tag === m.tag) { pending.shift(); if (!ok) others = late = true } else others = true }
    if (others && view) { const day = view.state.day, over = view.state.over; rebuild(); if (active()) { if (view.state.day !== day || view.state.over !== over) night(); else { gossip(); redraw() } if (late) App.toast('That came too late.', true) } }
  }
  function rebuild() {
    let lost = null
    view.restore(base.save()); view.tick(now())
    for (const p of pending) {
      if (!p.dead && p.day === view.state.day) { let r; try { r = view.act(p.name, ...p.args) } catch { r = { ok: false, error: 'That didn’t work.' } } if (r.ok) continue; lost ??= r.error }
      p.dead = true
    }
    if (!active()) return // a lesson may be on the screen, with other people in it
    flags(); if (lost) App.toast(lost, true)
    const top = App.stack.at(-1); if (top?.name === 'battle' && !view.state.fight) App.stack = [] // the march never counted, so there is nothing to go back to
    if (top?.name === 'night') top.args.before = view.state.eve
  }
  const redraw = () => { if (App.stack.at(-1)?.name === 'battle' && view.state.fight) return; if (document.activeElement?.tagName === 'INPUT') return; App.render() }

  /** What the clock did since last time. True if a night fell. */
  function pass() {
    const s = view.state, day = s.day, over = s.over, fight = s.fight?.done
    view.tick(now())
    if (s.day !== day || s.over !== over) { night(); return true }
    if (s.fight?.done !== fight) App.render()
    return false
  }
  function night() {
    for (const p of pending) p.dead = true
    App.stack = []; App.ui = { tab: 'home' }; flags(); saw(); App.open('night', { before: view.state.eve })
  }

  // --- your own moves: seen at once, sent one by one ---
  function act(step) {
    const no = (error) => ({ ok: false, error })
    if (bad > 2) return no('No connection. Trying again…')
    if (pass()) return no('Night has fallen.')
    const [name, ...rest] = step; while (rest.length && rest.at(-1) === undefined) rest.pop()
    const args = copy(rest); let r; try { r = view.act(name, ...args) } catch { return no('That didn’t work.') }
    if (r.ok) { pending.push({ tag: Array.from({ length: 16 }, () => Math.floor(Math.random() * 36).toString(36)).join(''), name, args, day: view.state.day }); pump() }
    return r
  }
  async function pump() {
    if (sending) return
    sending = true; let dropped = 0
    try {
      while (pending.length) {
        const p = pending[0], at = season.id; if (p.dead) { pending.shift(); dropped++; continue }
        let r; try { r = await call('move', { p_season: at, p_after: seq, p_day: p.day, p_build: MODE.build, p_slot: slot, p_name: p.name, p_args: p.args, p_tag: p.tag }) } catch { clock(); await sleep(Math.min(8000, 500 * 2 ** bad)); continue }
        if (season?.id !== at) break
        take(r)
        if (r.said === 'ok') { if (pending[0] === p) pending.shift() }
        else if (r.said === 'stale') { if (!r.moves.length) { await sleep(600); if (active()) pass(); else rebuild() } }
        else { pending = []; rebuild(); if (r.said === 'build') World.trouble = 'build'; if (active()) { App.toast({ build: 'There’s a newer version. Refresh the page.', over: 'The season is over.', full: 'That’s enough for one day.' }[r.said] || 'That didn’t work.', true); App.render() } }
      }
      if (dropped && view) { rebuild(); if (active()) { App.toast(dropped > 1 ? `${dropped} moves didn’t arrive in time.` : 'A move didn’t arrive in time.', true); redraw() } }
    } finally { sending = false }
  }

  // --- coming and going ---
  async function look() {
    if (looking) return; looking = true
    try { take(await call('look', season ? { p_season: season.id, p_after: seq } : { p_season: World.info?.season?.id ?? null, p_after: 1e6 })) } catch { /* shown by clock() and on the title */ } finally { looking = false }
  }
  async function enter(n) {
    let r; try { r = await call('look', {}) } catch { App.toast('No connection. Try again.', true); return false }
    const me = r.players.find((p) => p.slot === n); if (!me || !r.season) { World.info = r; return false }
    if (r.season.build !== MODE.build) { World.info = r; World.trouble = 'build'; App.leave(); App.toast('There’s a newer version. Refresh the page.', true); return false }
    if (slot !== n) for (let i = 0; i < 30 && pending.length && !bad; i++) await sleep(100) // the last player's moves go first
    if (slot !== n || season?.id !== r.season.id) pending = []
    slot = n; seat = me.seat; season = r.season; seq = 0; view = null; base = make()
    for (;;) { take(r); if (r.moves.length < PAGE) break; r = await call('look', { p_season: season.id, p_after: seq }) }
    view = make(); rebuild(); App.use(`w${n}`); App.attach(view, act); flags()
    const s = view.state, seen = App.note(SEEN), same = seen?.season === season.id; told = same ? seen.at : s.time; sold = s.traded.filter((t) => t.seller === 'me').length
    if (same && s.eve && (s.day > seen.day || (s.over && !seen.over))) App.stack = [{ name: 'night', args: { before: s.eve }, scroll: 0 }]
    else if (same && hits(seen.at).length) App.stack = [{ name: 'news', args: { since: seen.at }, scroll: 0 }]
    told = s.time; saw(); App.render(); return true
  }
  async function join(n, name, home) {
    const r = await call('join', { p_slot: n, p_name: name, p_seat: SEATS.indexOf(home) + 1, p_build: MODE.build }); World.info = { players: r.players, season: r.season }; if (r.said === 'build') World.trouble = 'build'; return r.said
  }
  async function again() { const r = await call('again', { p_season: World.info.season.id, p_build: MODE.build }); World.info = { players: r.players, season: r.season }; return r.said }
  const saw = () => App.note(SEEN, { season: season.id, day: view.state.day, at: view.state.time, over: view.state.over })

  // --- what the others did ---
  const hits = (since) => view.state.report.filter((r) => r.from === 'me' && r.side !== 'me' && r.at > since)
  function gossip() {
    const s = view.state, fresh = s.report.filter((r) => r.at > told && r.side !== 'me'), mine = fresh.filter((r) => r.from === 'me'), sales = s.traded.filter((t) => t.seller === 'me'), r = mine.at(-1), came = fresh.find((x) => x.kind === 'arrive')
    if (r) App.toast(r.kind === 'hold' && !r.won ? `${UI.who(r.side)} tried ${UI.landName(r.key)}. It held!` : r.kind === 'hold' ? `${UI.who(r.side)} broke your Ward at ${UI.landName(r.key)}` : `${UI.who(r.side)} took ${UI.landName(r.key)}!`, r.kind !== 'hold' || r.won)
    else if (sales.length > sold) App.toast(`${UI.who(sales.at(-1).buyer)} paid ${sales.at(-1).price} for your ${sales.at(-1).good}`)
    else if (came) App.toast(came.text)
    told = s.time; sold = sales.length; saw()
  }
  App.sheets.news = (args) => ({ title: 'While you were away', fixed: true, body: [h('h2', { class: 'nt-title pad' }, 'While you were away'), hits(args.since).slice(-4).map(UI.fightPanel)], foot: UI.button('Carry on', { kind: 'gold', key: 'next', onclick: () => App.close() }) })
  /** Today's doings in a few words each, newest first. */
  function today() {
    if (!active()) return null
    const at = (r) => UI.landName(r.key), what = (r) => ({ take: () => `took ${at(r)}`, walk: () => `took ${at(r)}`, hold: () => `lost at ${at(r)}`, hunt: () => 'caught a wild one', buy: () => 'bought a creature', found: () => 'found a new potion', arrive: () => 'came ashore' })[r.kind](), list = view.state.report.filter((r) => (r.key || !['take', 'walk', 'hold'].includes(r.kind)) && ['take', 'walk', 'hold', 'hunt', 'buy', 'found', 'arrive'].includes(r.kind)).slice(-5).reverse()
    return UI.box('Today', list.length ? h('div', { class: 'today' }, list.map((r) => h('p', {}, UI.flag(r.side, 1.5), h('b', {}, UI.who(r.side)), ` ${what(r)}`))) : h('p', { class: 'muted' }, 'Quiet so far.'))
  }

  // --- flags: everybody flies the colour of their robe, on every phone ---
  const COLOURS = { blue: ['#4490d0', '#1d3273'], red: ['#d8404a', '#512029'], green: ['#74bb4c', '#1d5434'], gold: ['#ffd65a', '#87502a'], grey: ['#ddd2c8', '#645a70'], violet: ['#c06bff', '#3f1478'] }, first = WORLD.owners
  function flags() {
    const { people, sides } = view.state, spare = ['violet', ...ROBES.filter((r) => !Object.values(people).some((p) => p.robe === r))], owners = { ...first }
    for (const side of view.get.sides()) { const [colour, dark] = COLOURS[people[side]?.robe || spare.shift()]; owners[side === 'me' ? 'you' : side] = { ...first.you, name: sides[side].name, colour, dark } }
    UI.sit(view.get.sides(), owners)
  }

  // --- the clock ---
  const span = (ms) => { const m = Math.max(0, Math.ceil(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min` }
  const clockText = () => (bad > 1 ? 'No connection' : view.state.over ? 'It’s over' : `in ${span(season.nights[view.state.day - 1] - now())}`)
  /** Stands where a game alone has its "End the day" button. */
  function dusk() {
    if (!active()) return null
    const t = view.state.over ? null : new Date(season.nights[view.state.day - 1])
    return h('div', { class: 'dusk', 'data-key': 'dusk' }, UI.icon('moon', 2), h('span', { 'aria-label': 'Nightfall' }, h('b', {}, t ? `${t.toLocaleTimeString('en-CA', { hour: 'numeric', minute: t.getMinutes() ? '2-digit' : undefined }).replaceAll('.', '')}` : 'Season over'), h('small', { 'data-key': 'clock' }, clockText())))
  }
  UI.fightClock = (f) => (active() && !f.done ? h('small', { class: 'fight-clock', 'data-key': 'fight-clock' }, fightLeft(f)) : null)
  const fightLeft = (f) => { const s = Math.max(0, Math.ceil((f.at + 180000 - now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
  function clock() {
    if (!active()) return
    for (const el of document.querySelectorAll('[data-key="clock"]')) { el.textContent = clockText(); el.classList.toggle('bad', bad > 1) }
    const f = document.querySelector('[data-key="fight-clock"]'); if (f && view.state.fight) f.textContent = fightLeft(view.state.fight)
  }

  /** Starts looking at the clock and the list. Once, from the page. */
  function wake() {
    if (!World.on) return
    let n = 0; const seen = () => JSON.stringify([World.info, World.trouble, World.day()])
    const again = async () => { const was = seen(); await look(); if (!App.game && was !== seen() && document.activeElement?.tagName !== 'INPUT') App.render() }
    again(); document.addEventListener('visibilitychange', () => { if (!document.hidden) again() })
    setInterval(() => { if (document.hidden) return; n++; if (active()) { pass(); clock(); if (n % 5 === 0) saw() } if (n % (active() ? 4 : 6) === 0) again() }, 1000)
  }
})()
