// The real-time rules, each behind a switch. Usage: node --test prototypes/turf/test_live.mjs
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import '../war/rules.js'
import './fight.js'
import './engine.js'
import './bot.js'

const { War, Fight, createTurf, TurfBot } = globalThis
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'))
const data = { layout: read('../world/layout.json'), manifest: read('../roster/manifest.json') }
const SIDES = ['me', 'vesper', 'marrow', 'halloran'], RIVALS = SIDES.slice(1), HOMES = ['neon-grid', 'geothermal', 'canopy', 'solar-dunes']
const OFF = { standing: false, staggered: false, tries: 1, tonics: 0, buys: 0, walls: 0, redraw: false, seats: 4, first: null, pay: 10, release: false, wallStep: 0, perFoe: 0, market: null, homes: null }
const make = (seed, rules, home = 'neon-grid') => createTurf(data, seed, home, 'full', rules)
const good = (r) => { assert.ok(r.ok, r.error); return r }
const bad = (game, side, ...args) => {
  const before = JSON.stringify(game.state), r = game.play(side, ...args)
  assert.equal(r.ok, false, `${side} ${args.join(' ')} should fail`); assert.match(r.error, /^[A-Z].{5,}[.!]$/); assert.equal(JSON.stringify(game.state), before, `${args[0]} changed something while failing`)
  return r.error
}
/** Rivals do nothing while fn runs. */
const quiet = (fn) => { const keep = TurfBot.turn; TurfBot.turn = () => {}; try { fn() } finally { TurfBot.turn = keep } }
function place(game, id, side, key, extra = {}) {
  const { state } = game, l = state.land[key], c = state.creatures[id]
  if (l.guard && l.guard !== id) { const old = state.creatures[l.guard]; Object.assign(old, { place: 'stock', owner: null, at: null, plan: null, price: 60 }) }
  if (c.at && state.land[c.at].guard === id) state.land[c.at].guard = null
  Object.assign(l, { owner: side, guard: id, fought: 0 }); Object.assign(c, { owner: side, place: 'guard', at: key, plan: ['strike', 'block', 'trick'], rested: 0, stood: 0, ...extra })
}
const WEAK = [1, 1, 1, 0], STRONG = [12, 12, 12, 40]
/** A creature whose resting is the plain rule: no myth that changes it. */
const plain = (game, side) => game.get.owned(side).find((c) => !['talaria', 'mandrake'].includes(c.species))
const fightOut = (game, side) => { for (const m of ['strike', 'block', 'trick']) good(game.play(side, 'move', m)); const f = game.state.fight; assert.ok(f.done); good(game.play(side, 'finish')); return f }

test('with the switches off, seeded seasons play out exactly as they did before', () => {
  const h = createHash('sha256')
  for (let seed = 1; seed <= 30; seed++) {
    const g = createTurf(data, seed, HOMES[seed % 4], seed % 3 ? 'full' : 'easy')
    while (!g.state.over) { TurfBot.turn(g, 'me'); g.act('endDay'); h.update(JSON.stringify([g.state.day, g.state.sides.me.tokens, Object.values(g.state.sides).map((s) => [s.points, s.tokens]), Object.values(g.state.land).map((l) => [l.owner, l.guard, l.visitor]), g.state.report.map((r) => r.text)])) }
  }
  assert.equal(h.digest('hex').slice(0, 16), '1f50b4e05ff33723')
  assert.deepEqual(make(3).state.rules, OFF); assert.deepEqual(make(3, {}).state.rules, OFF)
  assert.equal(make(3).get.land('me').filter((k) => make(3).state.land[k].guard).length, 0)
})

test('standing: every side opens with two guards already standing', () => {
  for (const home of HOMES) {
    const game = make(3, { standing: true }, home)
    for (const side of SIDES) {
      const guards = game.get.owned(side).filter((c) => c.place === 'guard')
      assert.equal(guards.length, 2, side); assert.ok(guards.every((c) => c.stood === 0 && War.goodPlan(c.plan) && game.get.standing(c.id)))
    }
  }
})

test('standing: a guard scores only if it has stood there since the last night', () => quiet(() => {
  const game = make(14, { standing: true }), { state, get } = game, [x, y] = get.land('me')
  for (const k of [x, y]) if (state.land[k].guard) good(game.act('recall', state.land[k].guard))
  const [a, b] = get.owned('me').filter((c) => get.fits(c.id, x)), start = { a: a.legend, b: b.legend }
  good(game.act('post', a.id, x)); assert.equal(a.stood, 1); assert.equal(get.standing(a.id), false)
  good(game.act('endDay')); assert.equal(state.sides.me.points, 0, 'posted today scores nothing tonight'); assert.equal(a.legend, start.a, 'and does not grow')
  assert.equal(get.standing(a.id), true)
  good(game.act('post', a.id, x, ['trick', 'trick', 'block'])); assert.equal(a.stood, 1, 'a new plan on the same land keeps it standing')
  good(game.act('post', b.id, y)); good(game.act('endDay')); assert.equal(state.sides.me.points, start.a, 'only the one that stood'); assert.equal(a.legend, start.a + 1)
  good(game.act('recall', a.id)); good(game.act('post', a.id, x)); assert.equal(a.stood, state.day, 'leaving starts it again')
  good(game.act('post', b.id, x)); assert.equal(b.stood, state.day, 'so does moving to other land')
  const before = state.sides.me.points; good(game.act('endDay')); assert.equal(state.sides.me.points, before)
}))

test('a fight whose clock runs out is lost, whatever the score', () => quiet(() => {
  for (const rules of [{}, { standing: true, tries: 2 }]) {
    const game = make(6, rules), { state, get } = game, key = get.reach('me')[0], mine = plain(game, 'me'), foe = plain(game, 'marrow')
    bad(game, 'me', 'lapse')
    place(game, foe.id, 'marrow', key, { stats: WEAK }); mine.stats = STRONG
    good(game.act('march', mine.id, key, 'attack')); bad(game, 'vesper', 'lapse'); good(game.act('move', 'strike'))
    good(game.act('lapse')); const f = state.fight
    assert.equal(f.done, true); assert.equal(f.won, false); assert.equal(f.why.decided, 'The clock ran out.'); assert.equal(f.why.instead, null)
    assert.equal(state.land[key].owner, 'marrow'); assert.equal(state.land[key].guard, foe.id)
    assert.equal(mine.rested, state.day + 1 + Fight.TIERS[mine.tier].rest + 1, 'rests as after any loss'); assert.ok(!get.tired(foe.id))
    bad(game, 'me', 'lapse'); bad(game, 'me', 'move', 'strike'); good(game.act('finish'))
  }
}))

/** Three rivals of the holder can all reach one land held by marrow with a guard nobody beats. */
function siege(tries) {
  // Three sides need a neighbour each, so the land under siege needs at least three links.
  const game = make(6, { tries }), { state, get } = game, key = get.reach('me').find((k) => get.next(k).length >= 3), foe = plain(game, 'marrow')
  for (const l of Object.values(state.land)) if (l.owner) l.owner = null
  place(game, foe.id, 'marrow', key, { stats: STRONG })
  const near = get.next(key)
  near.slice(0, 3).forEach((k, i) => { state.land[k].owner = ['me', 'vesper', 'halloran'][i] })
  const can = (side) => get.targets(side).some((t) => t.key === key && t.what === 'attack')
  const attack = (side, lapse = false) => {
    const c = get.awake(side).find((x) => !['talaria', 'mandrake'].includes(x.species)); c.stats = WEAK
    good(game.play(side, 'march', c.id, key, 'attack'))
    if (lapse) { good(game.play(side, 'lapse')); good(game.play(side, 'finish')) } else assert.equal(fightOut(game, side).won, false)
    return c
  }
  return { game, key, can, attack }
}

test('one try: a hold closes the land to everybody', () => quiet(() => {
  const { can, attack } = siege(1)
  assert.ok(can('me') && can('vesper') && can('halloran')); attack('me'); assert.ok(!can('me') && !can('vesper') && !can('halloran'))
}))

test('two tries: a second side may try after a hold, nobody gets two, and a lost clock does not count', () => quiet(() => {
  let s = siege(2)
  s.attack('me'); assert.ok(!s.can('me')); assert.ok(s.can('vesper')); bad(s.game, 'me', 'march', s.game.get.awake('me')[0].id, s.key, 'attack')
  s.attack('vesper'); assert.ok(!s.can('halloran'), 'two tries and it is closed')
  s = siege(2); s.attack('me', true); assert.ok(!s.can('me')); s.attack('vesper'); assert.ok(s.can('halloran'), 'the timeout used no try'); s.attack('halloran')
  s = siege(1); s.attack('me', true); assert.ok(!s.can('me')); assert.ok(s.can('vesper'), 'a timeout never closes the land')
  good(s.game.act('endDay')); assert.ok(s.can('me'), 'a new day')
}))

test('two tries: land that changed hands is closed', () => quiet(() => {
  const { game, key, can } = siege(2), { get, state } = game, c = get.awake('me')[0]
  c.stats = STRONG; state.creatures[state.land[key].guard].stats = WEAK
  good(game.act('march', c.id, key, 'attack')); assert.equal(fightOut(game, 'me').won, true); assert.equal(state.land[key].owner, 'me')
  assert.ok(!can('vesper') && !can('halloran'))
}))

test('two tries: a fallen wall closes the land for the day', () => quiet(() => {
  const { game, key, can } = siege(2), { get, state } = game, c = get.awake('me')[0]
  state.land[key].wall = true; c.stats = STRONG; state.creatures[state.land[key].guard].stats = WEAK
  good(game.act('march', c.id, key, 'attack')); assert.equal(fightOut(game, 'me').won, true); assert.equal(state.land[key].wall, false)
  assert.ok(!can('vesper') && !can('halloran'))
}))

test('two tries: a Mandrake that loses on purpose cannot tire the guard for the next attacker', () => quiet(() => {
  for (const tries of [1, 2]) {
    const { game, key } = siege(tries), { get, state } = game, c = get.awake('me')[0], guard = state.creatures[state.land[key].guard]
    c.species = 'mandrake'; c.stats = WEAK; good(game.act('march', c.id, key, 'attack')); assert.equal(fightOut(game, 'me').won, false)
    assert.equal(get.tired(guard.id), tries === 1)
  }
}))

test('redraw: a survivor draws a new plan that owes nothing to the old one', () => quiet(() => {
  const N = 200, run = (redraw, how) => {
    let same = 0
    for (let seed = 1; seed <= N; seed++) {
      const game = make(seed, { redraw }), { state, get } = game, key = get.reach('me')[0], mine = plain(game, 'me'), foe = plain(game, 'marrow')
      place(game, foe.id, 'marrow', key, { stats: how === 'taken' ? WEAK : STRONG }); mine.stats = how === 'taken' ? STRONG : WEAK
      if (how === 'wall') { state.land[key].wall = true; foe.stats = WEAK; mine.stats = STRONG }
      good(game.act('march', mine.id, key, 'attack'))
      if (how === 'lapse') good(game.act('lapse')); else for (const m of ['strike', 'block', 'trick']) good(game.act('move', m))
      if (how === 'taken') { assert.equal(foe.plan, null); continue }
      assert.equal(foe.at, key); assert.ok(War.goodPlan(foe.plan))
      if (foe.plan.join() === 'strike,block,trick') same++
    }
    return same
  }
  assert.equal(run(false, 'hold'), N, 'switched off, the plan stays')
  for (const how of ['hold', 'wall', 'lapse']) assert.ok(run(true, how) < N / 4, `${how}: the old plan came back too often`)
  run(true, 'taken')
}))

test('redraw: a visitor that gets away draws a new plan too', () => quiet(() => {
  let same = 0
  for (let seed = 1; seed <= 100; seed++) {
    const game = make(seed, { redraw: true }), { state, get } = game, mine = plain(game, 'me'), key = get.reach('me')[0]
    const v = Object.values(state.creatures).find((c) => c.place === 'visit'); state.land[v.at].visitor = null; state.land[key].visitor = v.id; v.at = key; v.stats = STRONG; v.plan = ['strike', 'block', 'trick']; mine.stats = WEAK
    good(game.act('march', mine.id, key, 'hunt')); assert.equal(fightOut(game, 'me').won, false); if (v.plan.join() === 'strike,block,trick') same++
  }
  assert.ok(same < 25, `${same} of 100 kept the old plan`)
}))

test('staggered: each rival moves once a day, some of them before you', () => {
  const keep = TurfBot.turn, calls = []
  TurfBot.turn = (g, side, style) => { calls.push(`${g.state.day}:${side}`); return keep(g, side, style) }
  try {
    let early = 0
    for (let seed = 1; seed <= 20; seed++) {
      calls.length = 0
      const game = make(seed, { staggered: true })
      while (!game.state.over) {
        const day = game.state.day, before = calls.filter((c) => c.startsWith(`${day}:`))
        early += before.length; assert.deepEqual([...game.state.acted].sort(), before.map((c) => c.split(':')[1]).sort())
        good(game.act('endDay'))
      }
      assert.equal(calls.length, 21, 'three rivals, seven days'); assert.equal(new Set(calls).size, 21)
    }
    assert.ok(early > 140 && early < 280, `${early} of 420 rival turns came first`)
  } finally { TurfBot.turn = keep }
})

test('daily limits on tonics and purchases', () => quiet(() => {
  const game = make(13, { tonics: 1, buys: 1 }), { state, get } = game, [a, b] = get.owned('me')
  state.sides.me.tokens = 5000; a.rested = b.rested = 9
  good(game.act('tonic', a.id)); assert.match(bad(game, 'me', 'tonic', b.id), /tonic/i)
  const stock = () => Object.values(state.creatures).filter((c) => c.place === 'stock')
  good(game.act('buy', stock()[0].id)); assert.match(bad(game, 'me', 'buy', stock()[0].id), /today|tonight|a day/i)
  good(game.act('endDay')); good(game.act('tonic', b.id)); good(game.act('buy', stock()[0].id))
  const open = make(13), [c, d] = open.get.owned('me'); open.state.sides.me.tokens = 5000; c.rested = d.rested = 9; good(open.act('tonic', c.id)); good(open.act('tonic', d.id))
}))

test('a season limit on walls', () => quiet(() => {
  const game = make(13, { walls: 2 }), { state, get } = game
  for (const k of get.reach('me').slice(0, 1)) state.land[k].owner = 'me'
  const [a, b, c] = get.land('me'); state.sides.me.tokens = 5000
  good(game.act('wall', a)); good(game.act('wall', b)); assert.match(bad(game, 'me', 'wall', c), /season/); good(game.act('endDay')); assert.match(bad(game, 'me', 'wall', c), /season/)
}))

test('endDay can run a step just before the night is scored and just after', () => {
  const game = make(4, { standing: true, staggered: true }), { state } = game, seen = []
  const points = () => SIDES.reduce((n, s) => n + state.sides[s].points, 0)
  good(game.act('endDay', (g) => seen.push(['before', g.state.day, points()]), (g) => seen.push(['after', g.state.day, points(), g.state.acted.length])))
  assert.equal(seen.length, 2); assert.deepEqual(seen[0], ['before', 1, 0]); assert.equal(seen[1][1], 2); assert.ok(seen[1][2] > 0); assert.equal(seen[1][3], 0, 'no rival has moved yet')
})

test('bots keep their guards standing, and post nothing on the last day', () => {
  let posted = 0, standing = 0, late = 0
  for (let seed = 1; seed <= 40; seed++) {
    const game = make(seed, { standing: true, staggered: true, tries: 2, redraw: true }, HOMES[seed % 4]), { state, get } = game
    while (!state.over) {
      TurfBot.turn(game, 'me'); assert.equal(state.fight, null)
      good(game.act('endDay', () => {
        for (const c of Object.values(state.creatures)) {
          if (c.place !== 'guard' || !SIDES.includes(c.owner)) continue
          assert.equal(state.land[c.at].guard, c.id); assert.ok(Number.isInteger(c.stood) && c.stood <= state.day)
          posted++; if (get.standing(c.id)) standing++
          if (state.day === state.days && c.stood === state.days) late++
        }
      }))
    }
  }
  assert.ok(standing / posted > 0.65, `only ${Math.round((100 * standing) / posted)}% of guards were standing at night`)
  assert.equal(late, 0, 'a guard posted on the last day can never score')
})

test('the same seed gives the same season with every switch on', () => {
  const run = () => { const g = make(12, { standing: true, staggered: true, tries: 2, tonics: 1, buys: 1, redraw: true }); while (!g.state.over) { TurfBot.turn(g, 'me'); g.act('endDay') } return JSON.stringify(g.state) }
  assert.equal(run(), run())
})

test('bots never read a rival’s plan with every switch on', () => {
  for (const side of RIVALS) {
    const game = make(21, { standing: true, tries: 2 }); let inside = false
    for (const c of Object.values(game.state.creatures)) if (c.owner !== side && c.plan) { let plan = c.plan; Object.defineProperty(c, 'plan', { enumerable: true, configurable: true, get() { assert.ok(inside, 'the bot read a plan it cannot know'); return plan }, set(v) { plan = v } }) }
    TurfBot.turn({ ...game, play: (...args) => { inside = true; try { return game.play(...args) } finally { inside = false } } }, side)
  }
})
