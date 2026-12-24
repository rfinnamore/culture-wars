// Rules the engine and the bots must follow. Usage: node --test prototypes/turf/test_engine.mjs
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
const SIDES = ['me', 'vesper', 'marrow', 'halloran'], START = { common: 1, rare: 2, epic: 3, crown: 4 }
const fresh = (seed = 1, home) => createTurf(data, seed, home)
const good = (r) => { assert.ok(r.ok, r.error); assert.equal(typeof r.message, 'string'); return r }
const bad = (game, ...args) => {
  const before = JSON.stringify(game.state), r = game.act(...args)
  assert.equal(r.ok, false, `${args.join(' ')} should fail`); assert.match(r.error, /^[A-Z].{5,}[.!]$/); assert.equal(JSON.stringify(game.state), before, `${args[0]} changed something while failing`)
  return r.error
}
const habitats = (key) => { const r = data.layout.regions[data.layout.territories.find((t) => t.key === key).region]; return r.home ? [r.home] : r.mix }
const biome = (c) => data.manifest.species[c.species].biome

/** Everything that must be true at any moment. */
function sane(game) {
  const { state, get } = game, all = Object.values(state.creatures)
  assert.equal(Object.keys(state.land).length, 24)
  for (const l of Object.values(state.land)) {
    if (l.guard) { const g = state.creatures[l.guard]; assert.equal(g.place, 'guard'); assert.equal(g.at, l.key); assert.equal(g.owner, l.owner ?? 'wild'); assert.ok(War.goodPlan(g.plan)) }
    if (l.visitor) { const v = state.creatures[l.visitor]; assert.equal(v.place, 'visit'); assert.equal(v.at, l.key); assert.equal(v.owner, 'wild'); assert.ok(War.goodPlan(v.plan)); assert.ok(habitats(l.key).includes(biome(v))) }
  }
  for (const c of all) {
    if (c.place === 'guard') assert.equal(state.land[c.at].guard, c.id); else if (c.place === 'visit') assert.equal(state.land[c.at].visitor, c.id); else assert.equal(c.at, null)
    if (c.place === 'stock') assert.equal(c.owner, null)
    const from = START[c.tier]; assert.ok(c.legend >= from && c.legend <= from + 3, `${c.tier} legend ${c.legend}`)
    assert.equal(c.stats.length, 4); assert.ok(c.stats.every(Number.isInteger))
  }
  for (const side of SIDES) {
    const s = state.sides[side]
    assert.ok(Number.isInteger(s.tokens) && s.tokens >= 0); assert.ok(Number.isInteger(s.points)); assert.ok(s.marches >= 0 && s.marches <= 3)
    assert.ok(get.working(side).length <= 6, 'six working'); assert.ok(get.shown(side).length <= 3, 'three on display')
  }
  assert.ok(all.filter((c) => c.place === 'stock').length <= 6)
}
const fightOut = (game, side, moves = ['strike', 'block', 'trick']) => { for (const m of moves) good(game.play(side, 'move', m)); const f = game.state.fight; assert.ok(f.done); good(game.play(side, 'finish')); return f }
/** Puts a creature on guard for a side, whatever was there, so a rule can be tested on its own. */
function place(game, id, side, key, extra = {}) {
  const { state } = game, l = state.land[key], c = state.creatures[id]
  if (l.guard && l.guard !== id) { const old = state.creatures[l.guard]; Object.assign(old, { place: 'stock', owner: null, at: null, plan: null, price: 60 }) }
  if (c.at && state.land[c.at].guard === id) state.land[c.at].guard = null
  Object.assign(l, { owner: side, guard: id, fought: 0 }); Object.assign(c, { owner: side ?? 'wild', place: 'guard', at: key, plan: ['strike', 'block', 'trick'], rested: 0, ...extra })
}

test('a season starts as the rules say', () => {
  for (const home of ['neon-grid', 'geothermal', 'canopy', 'solar-dunes']) {
    const game = fresh(3, home), { state, get } = game
    sane(game)
    assert.equal(state.sides.me.home, home); assert.equal(new Set(SIDES.map((s) => state.sides[s].home)).size, 4)
    for (const side of SIDES) {
      assert.equal(get.land(side).length, 2); const own = get.owned(side); assert.equal(own.length, 4)
      assert.equal(own.filter((c) => c.tier === 'common').length, 3); assert.equal(own.filter((c) => c.tier === 'rare').length, 1)
      assert.equal(new Set(own.map((c) => c.species)).size, 4); assert.ok(own.every((c) => biome(c) === state.sides[side].home))
      assert.equal(own.filter((c) => c.place === 'guard').length, side === 'me' ? 0 : 2)
    }
    const wild = Object.values(state.land).filter((l) => !l.owner)
    assert.equal(wild.length, 16); assert.ok(wild.every((l) => habitats(l.key).includes(biome(state.creatures[l.guard]))))
    assert.notEqual(state.creatures[state.land['the-gate'].guard].tier, 'common')
    assert.equal(Object.values(state.creatures).filter((c) => c.place === 'stock').length, 4); assert.equal(Object.values(state.land).filter((l) => l.visitor).length, 3)
    assert.equal(new Set(Object.values(state.creatures).map((c) => c.name)).size, Object.keys(state.creatures).length, 'names repeat')
  }
})

test('the same seed gives the same season', () => {
  const run = () => { const g = fresh(12); for (let d = 0; d < 7; d++) { TurfBot.turn(g, 'me'); good(g.act('endDay')) } return JSON.stringify(g.state) }
  assert.equal(run(), run()); assert.notEqual(JSON.stringify(fresh(1).state), JSON.stringify(fresh(2).state))
})

test('links are ways, bridges and ferries, both ways, and never walls', () => {
  const { get } = fresh()
  for (const kind of ['ways', 'bridges', 'ferries']) for (const [a, b] of data.layout[kind]) { assert.ok(get.next(a).includes(b)); assert.ok(get.next(b).includes(a)) }
  for (const [a, b] of data.layout.walls) assert.ok(!get.next(a).includes(b))
})

test('marching: one target, one march, one job a day', () => {
  const game = fresh(4), { state, get } = game, [a, b] = get.owned('me'), t = get.targets('me').find((x) => x.what === 'attack')
  assert.ok(t && t.foe); bad(game, 'march', a.id, 'dry-court', 'attack'); bad(game, 'march', a.id, get.land('me')[0], 'attack'); bad(game, 'march', get.owned('vesper')[0].id, t.key, 'attack'); bad(game, 'move', 'strike')
  good(game.act('march', a.id, t.key, 'attack')); assert.equal(state.sides.me.marches, 2); assert.equal(state.fight.edge, Fight.EDGE.wild)
  bad(game, 'endDay'); bad(game, 'post', b.id, get.land('me')[0]); bad(game, 'move', 'kick'); assert.equal(state.fight.tell, null)
  const plan = state.creatures[t.foe].plan.slice()
  good(game.act('move', 'strike')); assert.equal(state.fight.tell, null); good(game.act('move', 'strike'))
  assert.ok(War.MOVES.includes(state.fight.tell)); assert.notEqual(state.fight.tell, plan[2], 'the tell lied')
  bad(game, 'finish'); good(game.act('move', 'strike')); assert.ok(state.fight.done && typeof state.fight.won === 'boolean' && state.fight.why.decided); good(game.act('finish')); sane(game)
  assert.ok(get.tired(a.id) || a.species === 'talaria'); assert.match(bad(game, 'march', a.id, get.targets('me')[0].key, get.targets('me')[0].what), /tired|already/i)
  assert.ok(!get.targets('me').some((x) => x.key === t.key && x.what === 'attack'), 'one attack a day per territory')
})

test('winning takes the land and the guard, and its legend starts over', () => {
  const game = fresh(5), { state, get } = game, mine = get.owned('me')[0], foe = get.owned('vesper')[0], key = get.reach('me')[0]
  place(game, foe.id, 'vesper', key, { legend: START[foe.tier] + 3, stats: [1, 1, 1, 0], rested: 99 }); mine.stats = [12, 12, 12, 40]
  assert.equal(get.edge(key, 'attack'), Fight.EDGE.tired)
  good(game.act('march', mine.id, key, 'attack')); assert.equal(state.sides.vesper.marches, 3); const f = fightOut(game, 'me')
  assert.equal(f.won, true); assert.equal(state.land[key].owner, 'me'); assert.equal(state.land[key].guard, null); assert.equal(foe.owner, 'me'); assert.equal(foe.place, 'vault'); assert.equal(foe.plan, null)
  assert.equal(foe.legend, START[foe.tier]); assert.equal(state.tally.captured, 1); assert.equal(state.tally.won, 1); sane(game)
})

test('losing costs a day more, and a guard that holds stays awake', () => {
  const game = fresh(6), { state, get } = game, mine = get.owned('me').find((c) => c.tier === 'common' && c.species !== 'talaria'), foe = get.owned('marrow').find((c) => !['mandrake', 'talaria'].includes(c.species)), key = get.reach('me')[0]
  place(game, foe.id, 'marrow', key, { stats: [12, 12, 12, 40] }); mine.stats = [1, 1, 1, 0]
  good(game.act('march', mine.id, key, 'attack')); const f = fightOut(game, 'me')
  assert.equal(f.won, false); assert.equal(state.land[key].owner, 'marrow'); assert.equal(mine.rested, state.day + 2); assert.ok(!get.tired(foe.id)); assert.equal(mine.owner, 'me'); sane(game)
})

test('a wall falls instead of the land, and only one a season', () => {
  const game = fresh(7), { state, get } = game, mine = get.owned('me')[0], foe = get.owned('vesper')[0], key = get.reach('me')[0], own = get.land('me')[0]
  bad(game, 'wall', key); state.sides.me.tokens = 49; assert.match(bad(game, 'wall', own), /1 more Token/); state.sides.me.tokens = 200
  good(game.act('wall', own)); assert.equal(state.sides.me.tokens, 150); bad(game, 'wall', own); state.land[own].wall = false; bad(game, 'wall', own)
  place(game, foe.id, 'vesper', key, { stats: [1, 1, 1, 0], rested: 99 }); state.land[key].wall = true; mine.stats = [12, 12, 12, 40]
  good(game.act('march', mine.id, key, 'attack')); assert.equal(fightOut(game, 'me').won, true)
  assert.equal(state.land[key].wall, false); assert.equal(state.land[key].owner, 'vesper'); assert.equal(foe.at, key); sane(game)
})

test('empty land is walked into without a fight', () => {
  const game = fresh(8), { state, get } = game, mine = get.owned('me')[0], key = get.reach('me')[0], old = state.creatures[state.land[key].guard]
  state.land[key].guard = null; Object.assign(old, { place: 'stock', owner: null, at: null, plan: null, price: 60 })
  assert.equal(get.odds(mine.id, key, 'attack'), 1); good(game.act('march', mine.id, key, 'attack'))
  assert.equal(state.fight, null); assert.equal(state.land[key].owner, 'me'); assert.ok(!get.tired(mine.id)); assert.ok(!get.awake('me').includes(mine)); sane(game)
})

test('hunting a visitor wins the creature and never the land', () => {
  const game = fresh(9), { state, get } = game, mine = get.owned('me')[0], key = get.reach('me')[0], l = state.land[key], v = Object.values(state.creatures).find((c) => c.place === 'visit')
  state.land[v.at].visitor = null; l.visitor = v.id; v.at = key; v.stats = [1, 1, 1, 0]; mine.stats = [12, 12, 12, 40]; const owner = l.owner, guard = l.guard
  assert.ok(get.targets('me').some((t) => t.key === key && t.what === 'hunt' && t.foe === v.id)); good(game.act('march', mine.id, key, 'hunt')); assert.equal(fightOut(game, 'me').won, true)
  assert.equal(v.owner, 'me'); assert.equal(l.visitor, null); assert.equal(l.owner, owner); assert.equal(l.guard, guard); assert.equal(state.tally.hunted, 1)
})

test('six work, three are shown, and the rest are sold for half', () => {
  const game = fresh(10), { state, get } = game, stock = Object.values(state.creatures).filter((c) => c.place === 'stock')
  state.sides.me.tokens = 5000
  for (const c of stock.slice(0, 2)) { const cost = c.price, had = state.sides.me.tokens; good(game.act('buy', c.id)); assert.equal(state.sides.me.tokens, had - cost); assert.ok(!get.awake('me').includes(c)) }
  assert.equal(get.working('me').length, 6); good(game.act('buy', stock[2].id)); assert.equal(stock[2].place, 'display'); bad(game, 'unshow', stock[2].id); good(game.act('buy', stock[3].id))
  good(game.act('show', get.working('me')[0].id)); assert.equal(get.shown('me').length, 3); bad(game, 'show', get.working('me')[0].id); good(game.act('unshow', stock[3].id)); good(game.act('show', get.working('me')[0].id))
  const more = Object.values(state.creatures).filter((c) => c.owner === 'wild' && c.place === 'guard')[0], mine = get.awake('me')[0], key = get.reach('me')[0]
  while (get.working('me').length < 6) { const c = Object.values(state.creatures).find((x) => x.place === 'guard' && x.owner === 'wild' && x !== more && x.at !== key); state.land[c.at].guard = null; Object.assign(c, { owner: 'me', place: 'vault', at: null, plan: null }) }
  place(game, more.id, null, key, { stats: [1, 1, 1, 0] }); mine.stats = [12, 12, 12, 40]; const had = state.sides.me.tokens
  good(game.act('march', mine.id, key, 'attack')); assert.equal(fightOut(game, 'me').won, true)
  assert.equal(more.owner, null); assert.equal(more.place, 'stock'); assert.equal(state.sides.me.tokens, had + Fight.TIERS[more.tier].price / 2); sane(game)
})

test('posting, plans and moving about', () => {
  const game = fresh(11), { state, get } = game, [a, b] = get.owned('me'), [x, y] = get.land('me')
  bad(game, 'post', a.id, get.reach('me')[0]); good(game.act('post', a.id, x)); assert.ok(War.goodPlan(a.plan)); good(game.act('post', b.id, x, ['trick', 'trick', 'block'])); assert.equal(a.place, 'vault'); assert.equal(a.plan, null)
  bad(game, 'setPlan', b.id, ['block', 'block', 'block']); bad(game, 'setPlan', a.id, ['block', 'strike', 'block']); good(game.act('setPlan', b.id, ['block', 'strike', 'block'])); assert.deepEqual(b.plan, ['block', 'strike', 'block'])
  good(game.act('post', b.id, y)); assert.equal(state.land[x].guard, null); a.rested = 99; good(game.act('post', a.id, x)); good(game.act('recall', a.id)); assert.equal(a.place, 'vault'); sane(game)
  assert.equal(get.view(get.owned('vesper').find((c) => c.plan).id).plan, null); assert.ok(get.view(b.id).plan)
})

test('listings and items', () => {
  const game = fresh(13), { state, get } = game, [a, b, c] = get.owned('me'), key = get.land('me')[0]
  bad(game, 'list', a.id, 5); bad(game, 'list', a.id, 60.5); good(game.act('list', a.id, 60)); assert.equal(a.place, 'listed'); assert.ok(!get.awake('me').includes(a)); bad(game, 'post', a.id, key); good(game.act('unlist', a.id)); assert.equal(a.price, null)
  bad(game, 'tonic', b.id); b.rested = 9; good(game.act('tonic', b.id)); assert.ok(get.awake('me').includes(b)); assert.equal(state.sides.me.tokens, 20); bad(game, 'lure', key); state.sides.me.tokens = 100
  if (state.land[key].visitor) { delete state.creatures[state.land[key].visitor]; state.land[key].visitor = null }
  good(game.act('lure', key)); bad(game, 'lure', get.land('me')[1]); good(game.act('endDay')); assert.ok(state.land[key].visitor, 'the lure works'); assert.equal(c.owner, 'me')
  let sold = 0
  for (let seed = 1; seed <= 60; seed++) { const g = fresh(seed), m = g.get.owned('me').find((x) => x.tier === 'common'); for (const s of SIDES.slice(1)) g.state.sides[s].tokens = 1000; good(g.act('list', m.id, 60)); g.act('endDay'); if (m.owner !== 'me') { sold++; assert.ok(g.state.sides.me.tokens >= 60 + 57 + 0) } }
  assert.ok(sold > 25 && sold < 55, `${sold} of 60 sold`)
  for (let seed = 1; seed <= 20; seed++) { const g = fresh(seed), m = g.get.owned('me').find((x) => x.tier === 'common'); good(g.act('list', m.id, 200)); g.act('endDay'); assert.equal(m.owner, 'me', 'nobody overpays') }
})

test('nobody pays for a lure on land that is already lured', () => {
  const game = fresh(13), { state, get } = game, key = get.land('me').find((k) => !state.land[k].visitor)
  for (const s of ['me', 'vesper']) state.sides[s].tokens = 100
  good(game.act('lure', key)); state.land[key].owner = 'vesper'
  assert.equal(game.play('vesper', 'lure', key).ok, false); assert.equal(state.sides.vesper.tokens, 100)
})

test('a fight between two of a kind says which one it means', () => {
  const game = fresh(5), { state, get } = game, mine = get.owned('me')[0], key = get.reach('me')[0], foe = state.creatures[state.land[key].guard]
  foe.species = mine.species; good(game.act('march', mine.id, key, 'attack')); const f = fightOut(game, 'me'), text = f.why.decided
  assert.ok(text.includes(mine.name) || text.includes(foe.name), text)
})

test('the night scores legends at home, one elsewhere, nothing unguarded', () => {
  const game = fresh(14), { state, get } = game, [a, b, c] = get.owned('me'), keep = globalThis.TurfBot.turn
  globalThis.TurfBot.turn = () => {}
  try {
    const [x, y] = get.land('me'), away = Object.keys(state.land).find((k) => !habitats(k).includes(biome(c)))
    place(game, a.id, 'me', x, { legend: START[a.tier] }); place(game, b.id, 'me', y, { legend: START[b.tier] + 1, rested: 99 }); place(game, c.id, 'me', away)
    const spare = Object.values(state.land).find((l) => !l.owner); state.creatures[spare.guard].place = 'stock'; Object.assign(state.creatures[spare.guard], { owner: null, at: null, plan: null, price: 60 }); spare.guard = null; spare.owner = 'me'
    const tokens = state.sides.me.tokens, want = START[a.tier] + START[b.tier] + 1 + 1
    good(game.act('endDay')); assert.equal(state.sides.me.points, want); assert.equal(state.sides.me.tokens, tokens + 40)
    assert.equal(a.legend, START[a.tier] + 1, 'grows awake'); assert.equal(b.legend, START[b.tier] + 1, 'tired guards do not grow'); assert.equal(c.legend, START[c.tier])
    assert.equal(state.day, 2); assert.deepEqual(state.history[0], { day: 1, points: Object.fromEntries(SIDES.map((s) => [s, state.sides[s].points])) })
    for (let i = 0; i < 6; i++) good(game.act('endDay'))
    assert.equal(a.legend, START[a.tier] + 3); assert.ok(state.over); assert.equal(state.winner, get.standings()[0]); assert.equal(state.history.length, 7); bad(game, 'endDay')
  } finally { globalThis.TurfBot.turn = keep }
})

test('Signal Hill shows one true move a day', () => {
  const game = fresh(15, 'neon-grid'), { state, get } = game, [a, b] = get.owned('me'), ts = get.targets('me').filter((t) => t.what === 'attack')
  good(game.act('march', a.id, ts[0].key, 'attack')); good(game.act('peek')); assert.deepEqual(state.fight.peek, { round: 0, move: state.creatures[ts[0].foe].plan[0] }); bad(game, 'peek'); fightOut(game, 'me')
  good(game.act('march', b.id, ts[1].key, 'attack')); bad(game, 'peek'); fightOut(game, 'me')
  const far = fresh(15, 'canopy'), t = far.get.targets('me').find((x) => x.what === 'attack'); good(far.act('march', far.get.awake('me')[0].id, t.key, 'attack')); bad(far, 'peek')
})

test('a side with no land can march anywhere', () => {
  const game = fresh(16), { state, get } = game
  for (const k of get.land('me')) { state.land[k].owner = 'vesper' }
  assert.equal(get.reach('me').length, 24)
})

test('bots play legal, whole seasons and never look at a rival’s plan', () => {
  let fights = 0, taken = 0, hunts = 0
  for (let seed = 1; seed <= 40; seed++) {
    const game = fresh(seed, ['neon-grid', 'geothermal', 'canopy', 'solar-dunes'][seed % 4])
    for (let d = 0; d < 7; d++) {
      TurfBot.turn(game, 'me'); sane(game); assert.equal(game.state.fight, null); good(game.act('endDay')); sane(game)
      for (const r of game.state.report) { assert.ok(r.text && !/undefined|NaN|null/.test(r.text), r.text); if (r.rounds) fights++; if (r.kind === 'take') taken++; if (r.kind === 'hunt') hunts++ }
    }
    assert.ok(game.state.over && SIDES.includes(game.state.winner))
  }
  assert.ok(fights > 1000, `${fights} fights`); assert.ok(taken > 250, `${taken} taken`); assert.ok(hunts > 40, `${hunts} hunts`)

  const game = fresh(21), side = 'vesper'; let inside = false
  for (const c of Object.values(game.state.creatures)) if (c.owner !== side && c.plan) { let plan = c.plan; Object.defineProperty(c, 'plan', { enumerable: true, configurable: true, get() { assert.ok(inside, 'the bot read a plan it cannot know'); return plan }, set(v) { plan = v } }) }
  TurfBot.turn({ ...game, play: (...args) => { inside = true; try { return game.play(...args) } finally { inside = false } } }, side)
})

test('easy rivals march at most once a day, and only when the season is easy', () => {
  const most = (level) => { let top = 0; for (let seed = 1; seed <= 15; seed++) { const g = createTurf(data, seed, 'canopy', level); while (!g.state.over) { g.act('endDay'); for (const s of SIDES.slice(1)) top = Math.max(top, g.state.report.filter((r) => r.side === s && (r.kind === 'walk' || r.rounds)).length) } } return top }
  assert.equal(most('easy'), 1); assert.ok(most('full') > 1); assert.equal(fresh(1).state.level, 'full')
})

test('fight reports carry a picture of both fighters, even after one has left', () => {
  const g = fresh(3); for (let d = 0; d < 4; d++) { g.act('endDay'); for (const r of g.state.report) if (r.rounds) { assert.equal(r.cast.length, 2); assert.ok(r.cast.every((c) => c.species && c.name && c.tier && c.parts)) } }
})

test('a season of bots takes well under a second', () => {
  const start = performance.now(); for (let seed = 50; seed < 60; seed++) { const g = fresh(seed); for (let d = 0; d < 7; d++) { TurfBot.turn(g, 'me'); g.act('endDay') } }
  assert.ok((performance.now() - start) / 10 < 700, `${Math.round((performance.now() - start) / 10)} ms a season`)
})
