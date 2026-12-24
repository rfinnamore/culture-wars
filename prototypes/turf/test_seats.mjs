// Six seats, the drains and the trade limits, each behind a switch. Usage: node --test prototypes/turf/test_seats.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import '../war/rules.js'
import './fight.js'
import './engine.js'
import './bot.js'

const { War, Fight, createTurf, TurfBot } = globalThis
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'))
const data = { layout: read('../world/layout.json'), manifest: read('../roster/manifest.json') }
const SIX = ['me', 'vesper', 'marrow', 'halloran', 'sable', 'corrigan']
const HOMES = ['neon-grid', 'neon-grid:b', 'geothermal', 'canopy', 'canopy:b', 'solar-dunes'], MIXED = ['neon-grid', 'geothermal', 'canopy', 'solar-dunes', 'shallows', 'glass-fields']
const LIVE = { standing: true, staggered: true, redraw: true, tries: 2, tonics: 1, walls: 2 }
const make = (seed, rules = {}, home = 'neon-grid') => createTurf(data, seed, home, 'full', rules)
const good = (r) => { assert.ok(r.ok, r.error); return r }
const bad = (game, side, ...args) => {
  const before = JSON.stringify(game.state), r = game.play(side, ...args)
  assert.equal(r.ok, false, `${side} ${args.join(' ')} should fail`); assert.match(r.error, /^[A-Z].{5,}[.!]$/); assert.equal(JSON.stringify(game.state), before, `${args[0]} changed something while failing`)
  return r.error
}
const quiet = (fn) => { const keep = TurfBot.turn; TurfBot.turn = () => {}; try { fn() } finally { TurfBot.turn = keep } }
const balanced = (game) => { for (const [side, s] of Object.entries(game.state.sides)) assert.equal(s.tokens, 60 + Object.values(game.state.books[side]).reduce((n, x) => n + x, 0), `${side}'s books`) }
const biome = (c) => data.manifest.species[c.species].biome
const inStock = (g) => Object.values(g.state.creatures).filter((c) => c.place === 'stock')
const visitors = (g) => Object.values(g.state.land).filter((l) => l.visitor).length

test('six seats: everybody starts with two lands, four fitting creatures and one Rare', () => {
  for (const [list, rules] of [[HOMES, {}], [MIXED, { homes: MIXED }]]) for (const home of list) for (const seed of [1, 2, 3]) {
    const g = make(seed, { seats: 6, standing: true, ...rules }, home), { state, get } = g
    assert.deepEqual(Object.keys(state.sides), SIX); assert.equal(state.sides.me.home, home)
    assert.deepEqual(SIX.map((s) => state.sides[s].home).sort(), list.slice().sort())
    for (const side of SIX) {
      const lands = get.land(side), own = get.owned(side), h = state.sides[side].home, region = data.layout.regions[h.split(':')[0]]
      assert.equal(lands.length, 2); assert.equal(own.length, 4); assert.equal(own.filter((c) => c.tier === 'rare').length, 1); assert.equal(new Set(own.map((c) => c.species)).size, 4)
      for (const c of own) assert.ok(lands.every((k) => get.fits(c.id, k)))
      if (region.mix) for (const m of region.mix) assert.equal(own.filter((c) => biome(c) === m).length, 2, `${h} has two from ${m}`)
      assert.equal(own.filter((c) => c.place === 'guard').length, 2)
    }
    const first = (h) => get.land(SIX.find((s) => state.sides[s].home === h)).sort().join()
    if (list === MIXED) assert.equal(first('shallows') + '|' + first('glass-fields'), 'drowned-market,tidewall|mirrorpan,shatterline')
    else assert.equal(HOMES.map(first).join('|'), 'signal-hill,switchyard|arclight,lowtown|blackvent,ember-coast|greywater,high-bough|rootway,thornmere|long-noon,saltgate')
    assert.equal(Object.values(state.land).filter((l) => !l.owner).length, 12); assert.equal(inStock(g).length, 6); assert.equal(visitors(g), 5)
  }
})

test('first: replaces the first land of the homes it names and no other', () => {
  const g = make(4, { first: { geothermal: ['ashfall', 'blackvent'] } })
  assert.deepEqual(g.get.land('vesper').sort(), ['ashfall', 'blackvent']); assert.deepEqual(g.get.land('me').sort(), ['signal-hill', 'switchyard'])
})

test('six seats: whole seasons run, everybody moves once a day, counts stay in bounds and the books balance', () => {
  const keep = TurfBot.turn, calls = []; let marches = 0
  TurfBot.turn = (g, side, style) => { calls.push(`${g.state.day}:${side}`); const n = g.state.sides[side].marches; const r = keep(g, side, style); marches += n - g.state.sides[side].marches; return r }
  try {
    for (let seed = 1; seed <= 12; seed++) {
      calls.length = 0
      const g = make(seed, { ...LIVE, seats: 6, wallStep: 10, release: true, perFoe: 1, market: { low: 50, high: 150, buys: 1 } }, HOMES[seed % 6])
      while (!g.state.over) { TurfBot.turn(g, 'me'); good(g.act('endDay')); balanced(g); assert.ok(inStock(g).length <= 8); assert.ok(visitors(g) <= 6 + 6) }
      assert.equal(calls.length, 42); assert.equal(new Set(calls).size, 42)
      assert.deepEqual(Object.keys(g.state.history[6].points), SIX); assert.equal(g.get.standings().length, 6); assert.ok(SIX.includes(g.state.winner))
    }
    assert.ok(marches > 12 * 42, `only ${marches} marches: the bots did nothing`)
  } finally { TurfBot.turn = keep }
})

test('the new sides have styles, and bots see all five others as rivals', () => {
  for (const s of SIX) assert.ok(TurfBot.STYLES[s], s)
  let hit = 0
  for (let seed = 1; seed <= 15; seed++) {
    const g = make(seed, { ...LIVE, seats: 6 }, HOMES[seed % 6])
    while (!g.state.over) { TurfBot.turn(g, 'me'); g.act('endDay'); hit += g.state.report.filter((r) => r.kind === 'take' && ['sable', 'corrigan'].includes(r.from)).length }
  }
  assert.ok(hit > 10, `the two new sides lost only ${hit} lands in 15 seasons`)
})

test('books: 60 plus the books is always what a side holds, with four seats too', () => {
  for (let seed = 1; seed <= 10; seed++) { const g = make(seed, seed % 2 ? LIVE : {}); balanced(g); while (!g.state.over) { TurfBot.turn(g, 'me'); g.act('endDay'); balanced(g) } }
})

test('pay: Tokens per territory', () => quiet(() => {
  for (const [rules, pay] of [[{}, 10], [{ pay: 6 }, 6]]) { const g = make(5, rules); good(g.act('endDay')); assert.equal(g.state.sides.me.tokens, 60 + 2 * pay); assert.equal(g.state.books.me.pay, 2 * pay) }
}))

/** me wins a visitor with every place full. */
function overflow(rules) {
  const g = make(6, rules), { state, get } = g, mine = get.owned('me')
  const spare = Object.values(state.creatures).filter((c) => c.owner === 'wild' && c.place === 'guard').slice(0, 5)
  spare.forEach((c, i) => { state.land[c.at].guard = null; Object.assign(c, { owner: 'me', at: null, plan: null, place: i < 2 ? 'vault' : 'display' }) })
  const v = Object.values(state.creatures).find((c) => c.place === 'visit'), key = get.reach('me')[0]
  state.land[v.at].visitor = null; state.land[key].visitor = v.id; v.at = key; v.stats = [1, 1, 1, 0]; mine[0].stats = [12, 12, 12, 40]
  good(g.act('march', mine[0].id, key, 'hunt')); for (const m of War.MOVES) good(g.act('move', m))
  assert.equal(state.fight.won, true); assert.equal(v.place, 'stock'); assert.equal(v.owner, null)
  balanced(g); return [state.sides.me.tokens - 60, Math.floor(Fight.TIERS[v.tier].price / 2), state.books.me.release]
}
test('release: no room pays half by default and nothing with the switch', () => quiet(() => {
  const [got, half, book] = overflow({}); assert.equal(got, half); assert.equal(book, half)
  assert.deepEqual(overflow({ release: true }).filter((x, i) => i !== 1), [0, 0])
}))

test('wallStep: a wall costs more the more land you hold', () => quiet(() => {
  const g = make(7, { wallStep: 15 }), { state, get } = g
  state.sides.me.tokens = 1000; state.books.me.pay = 940
  assert.equal(get.wallPrice('me'), 50); good(g.act('wall', get.land('me')[0])); assert.equal(state.sides.me.tokens, 950)
  for (const k of get.reach('me').slice(0, 2)) state.land[k].owner = 'me'
  assert.equal(get.wallPrice('me'), 80); good(g.act('wall', get.land('me').find((k) => !state.land[k].walled))); assert.equal(state.sides.me.tokens, 870); balanced(g)
  state.sides.me.tokens = 79; assert.match(bad(g, 'me', 'wall', get.land('me').find((k) => !state.land[k].walled)), /1 more Token/)
  assert.equal(make(7).get.wallPrice('me'), 50)
}))

test('perFoe: a side can be attacked by the same side only so often in a day', () => quiet(() => {
  const g = make(8, { perFoe: 1 }), { state, get } = g, [a, b, c] = get.reach('me')
  for (const k of [a, b, c]) if (k) { const w = state.creatures[state.land[k].guard]; if (w) { w.place = 'stock'; w.owner = null; w.at = null; w.plan = null; w.price = 60 } state.land[k].owner = 'marrow'; state.land[k].guard = null }
  const can = (side, k) => get.targets(side).some((t) => t.key === k && t.what === 'attack')
  assert.ok(can('me', a) && can('me', b)); good(g.act('march', get.awake('me')[0].id, a, 'attack')); assert.equal(state.land[a].owner, 'me')
  assert.ok(!can('me', b), 'one a day against marrow'); assert.match(bad(g, 'me', 'march', get.awake('me')[0].id, b, 'attack'), /Marrow/)
  const wild = get.reach('me').find((k) => !state.land[k].owner); if (wild) assert.ok(can('me', wild), 'wild land is not limited')
  state.land[b].owner = 'vesper'; assert.ok(can('me', b), 'another side is another count')
  state.land[b].owner = 'marrow'; good(g.act('endDay')); assert.ok(can('me', b), 'a new day')
  const open = make(8), o = open.get.reach('me').slice(0, 2); for (const k of o) { open.state.land[k].owner = 'marrow'; const w = open.state.land[k].guard; if (w) { delete open.state.creatures[w]; open.state.land[k].guard = null } }
  good(open.act('march', open.get.awake('me')[0].id, o[0], 'attack')); good(open.act('march', open.get.awake('me')[0].id, o[1], 'attack'))
}))

test('market: a price range, and buying from another player', () => quiet(() => {
  const g = make(9, { market: { low: 55, high: 125, buys: 1 } }), { state, get } = g, mine = get.owned('me').find((c) => c.tier === 'rare'), other = get.owned('me').find((c) => c.tier === 'common')
  assert.match(bad(g, 'me', 'list', mine.id, 60), /61/); assert.match(bad(g, 'me', 'list', mine.id, 138), /137/) // 110 x 55% = 60.5, x 125% = 137.5
  good(g.act('list', mine.id, 61)); good(g.act('list', other.id, 33)); mine.legend = 5
  bad(g, 'me', 'buy', mine.id)
  assert.match(bad(g, 'marrow', 'buy', mine.id), /more Token/); state.sides.marrow.tokens += 100; state.books.marrow.pay += 100
  good(g.play('marrow', 'buy', mine.id)); assert.equal(mine.owner, 'marrow'); assert.equal(mine.place, 'vault'); assert.equal(mine.marched, true); assert.equal(mine.legend, Fight.TIERS.rare.legend); assert.equal(mine.price, null)
  assert.equal(state.sides.me.tokens, 60 + 57); assert.equal(state.books.me.sold, 57); assert.equal(state.books.marrow.players, -61); balanced(g)
  assert.ok(state.report.some((r) => r.kind === 'sold' && r.buyer === 'marrow' && r.price === 61))
  assert.match(bad(g, 'marrow', 'buy', other.id), /season/)
  good(g.play('marrow', 'buy', inStock(g).sort((x, y) => x.price - y.price)[0].id))
  const none = make(9, { market: { low: 50, high: 150, buys: 0 } }), c = none.get.owned('me')[0]; good(none.act('list', c.id, Fight.TIERS[c.tier].price)); bad(none, 'marrow', 'buy', c.id)
  for (let i = 0; i < 6; i++) none.act('endDay'); assert.equal(c.owner, 'me', 'nobody may buy from a player, at night either')
  const off = make(9), d = off.get.owned('me')[0]; good(off.act('list', d.id, 10)); bad(off, 'marrow', 'buy', d.id)
}))
