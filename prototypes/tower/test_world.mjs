// One season, several phones. Usage: node --test prototypes/tower/test_world.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import '../war/rules.js'
import '../turf/fight.js'
import '../turf/engine.js'
import '../turf/bot.js'
import '../turf/craft-bot.js'
import { WORLD_RULES } from './build.mjs'

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'))
const data = { layout: read('../world/layout.json'), manifest: read('../roster/manifest.json') }, { createTurf, CraftBot, War } = globalThis
const HOUR = 3600000, T0 = Date.UTC(2026, 11, 27, 15), NIGHTS = [0, 1, 2, 3, 4, 5, 6].map((d) => T0 + 11 * HOUR + d * 24 * HOUR)
const PAL = { species: 'hart', name: 'Moss', nature: 'loyal', parts: '0000' }, who = (i) => ({ name: `Friend ${i + 1}`, robe: 'blue', pal: PAL })
const open = (seed, you) => createTurf(data, seed, 'canopy', 'full', { ...WORLD_RULES, world: { you, nights: NIGHTS } })
const dice = (seed) => { let n = seed * 7919 + 1; return () => (n = (n * 48271) % 2147483647) / 2147483647 }
/** The state as nobody in particular sees it: seats by number, and no words. */
const plain = (g, you) => {
  const { tally, eve, rules, sides, ...s } = JSON.parse(JSON.stringify(g.state)), bare = (list) => list.map(({ text, ...r }) => r)
  return JSON.stringify({ ...s, report: bare(s.report), past: bare(s.past), sides: Object.fromEntries(Object.entries(sides).map(([k, { name, ...v }]) => [k, v])) }).replaceAll('"me"', `"p${you + 1}"`)
}
const put = (g, m) => { g.tick(m.at); return g.play(g.side(m.seat), m.name, ...m.args) }
/** Nobody owns a creature twice, guards stand where they say, and Tokens only come from the books. */
function sound(g) {
  const s = g.state
  for (const [key, l] of Object.entries(s.land)) if (l.guard) { const c = s.creatures[l.guard]; assert.ok(c, `${key} is guarded by nobody`); assert.equal(c.at, key); assert.equal(c.place, 'guard'); assert.equal(c.owner, l.owner || 'wild') }
  for (const c of Object.values(s.creatures)) if (c.place === 'guard') assert.equal(s.land[c.at].guard, c.id, `${c.id} guards a place that doesn't know it`)
  for (const [side, x] of Object.entries(s.sides)) { assert.ok(x.tokens >= 0); assert.equal(x.tokens, 60 + Object.values(s.books[side]).reduce((a, b) => a + b, 0), side); for (const n of Object.values(x.bag)) assert.ok(n >= 0) }
  const flasks = Object.values(s.sides).flatMap((x) => x.flasks).concat(s.offers.filter((o) => o.flask).map((o) => o.flask)).map((f) => f.id); assert.equal(new Set(flasks).size, flasks.length, 'the same flask twice')
}
/** What a person does with a day, decided on their own phone without seeing the others. */
function plans(g, seat) {
  const back = g.save(), out = [], real = g.play
  g.play = (side, name, ...args) => { const r = real(side, name, ...args); if (r.ok) out.push({ seat, name, args: JSON.parse(JSON.stringify(args)) }); return r }
  try { CraftBot.turn(g, 'me') } finally { g.play = real; g.restore(back) }
  return out
}
/** A whole season: people arrive on some day, and everybody's moves are shuffled into each other. */
function season(seed, people, { arrive = () => 0 } = {}) {
  const rnd = dice(seed), views = [0, 1, 2, 3, 4, 5, -1].map((you) => [you, open(seed, you)]), log = []; let refused = 0, clashes = 0, at = T0
  const send = (m) => { log.push(m); const got = views.map(([, g]) => put(g, m)); assert.equal(new Set(got.map((r) => r.ok)).size, 1, `phones disagree about ${m.name}`); if (!got[0].ok) { refused++; if (/fighting|middle of a fight/.test(got[0].error)) clashes++ } }
  for (let day = 0; day < 7; day++) {
    at = Math.max(at, T0 + day * 24 * HOUR)
    for (const p of people) if (arrive(p) === day) send({ at: (at += 1000), seat: p, name: 'arrive', args: [who(p)] })
    for (const [, g] of views) g.tick(at)
    const hands = people.filter((p) => arrive(p) <= day).map((p) => plans(views[p][1], p))
    while (hands.some((h) => h.length)) { const h = hands.filter((x) => x.length)[Math.floor(rnd() * hands.filter((x) => x.length).length)]; send({ at: (at += Math.floor(rnd() * 9000)), ...h.shift() }) }
    const first = plain(views[0][1], 0); for (const [you, g] of views) assert.equal(plain(g, you), first, `day ${day + 1}: phone ${you} sees something else`)
    sound(views[0][1])
  }
  for (const [you, g] of views) { g.tick(NIGHTS[6]); assert.ok(g.state.over); assert.equal(plain(g, you), plain(views[0][1], 0)) }
  sound(views[0][1]); return { log, views, refused, clashes }
}

test('five phones, shuffled moves: every phone sees the same season', () => {
  let moves = 0, refused = 0, clashes = 0
  for (let seed = 1; seed <= 10; seed++) { const r = season(seed, [0, 1, 2, 3, 4]); moves += r.log.length; refused += r.refused; clashes += r.clashes }
  assert.ok(moves > 1500, `only ${moves} moves`); assert.ok(refused > 20, `only ${refused} refused: nothing collided`); assert.ok(clashes > 3, `only ${clashes} ran into a fight`)
})
test('friends who come late take over a seat, and two people alone work too', () => {
  for (let seed = 21; seed <= 24; seed++) { const { views } = season(seed, [1, 3, 5], { arrive: (p) => ({ 1: 0, 3: 2, 5: 5 })[p] }); assert.equal(Object.keys(views[6][1].state.people).length, 3) }
  season(31, [4])
})
test('replaying the whole list, or carrying on from a saved copy, gives the same season', () => {
  const { log, views } = season(5, [0, 2, 4]), again = open(5, 2); for (const m of log) put(again, m); again.tick(NIGHTS[6]); assert.equal(plain(again, 2), plain(views[0][1], 0))
  const half = open(5, 2), rest = open(5, 2), n = log.length >> 1; for (const m of log.slice(0, n)) put(half, m)
  rest.restore(half.save()); for (const m of log.slice(n)) put(rest, m); rest.tick(NIGHTS[6]); assert.equal(plain(rest, 2), plain(views[0][1], 0))
})
test('a move by somebody else first changes nothing in your fight', () => {
  const run = (between) => {
    const g = open(9, 0); for (const p of [0, 1]) put(g, { at: T0 + p, seat: p, name: 'arrive', args: [who(p)] })
    const t = g.get.targets('me').find((x) => x.foe), c = g.get.awake('me')[0]; assert.ok(put(g, { at: T0 + 10, seat: 0, name: 'march', args: [c.id, t.key, t.what] }).ok); const tells = []
    for (let i = 0; i < 3; i++) { if (between) assert.ok(put(g, { at: T0 + 20 + i, seat: 1, name: ['gather', 'master', 'show'][i], args: [i === 1 ? 'tonic' : g.get.owned('p2').filter((x) => x.place === 'vault' && !g.get.away(x.id))[0].id] }).ok); assert.ok(put(g, { at: T0 + 30 + i, seat: 0, name: 'move', args: [War.MOVES[i]] }).ok); tells.push(g.state.fight.tell) }
    return JSON.stringify([tells, g.state.fight.s.score, g.state.fight.won])
  }
  assert.equal(run(true), run(false))
})
test('a fight locks its land and its guard, and gives up after three minutes', () => {
  const g = open(9, 0); for (const p of [0, 1]) put(g, { at: T0 + p, seat: p, name: 'arrive', args: [who(p)] })
  const key = g.get.land('p2')[0], foe = g.state.land[key].guard, c = g.get.awake('me')[0]; g.get.targets = ((real) => (side) => real(side))(g.get.targets)
  for (const k of g.get.land('me')) if (!g.get.next(k).includes(key)) { /* reach is made below */ }
  const near = g.get.next(key).find((k) => g.state.land[k].owner !== 'p2'), old = g.state.land[near]; if (old.owner !== 'me') { if (old.guard) { const w = g.state.creatures[old.guard]; Object.assign(w, { place: 'stock', owner: null, at: null, plan: null, price: 60 }) } Object.assign(old, { owner: 'me', guard: null }) }
  assert.ok(put(g, { at: T0 + 1000, seat: 0, name: 'march', args: [c.id, key, 'attack'] }).ok)
  for (const [name, ...args] of [['recall', foe], ['setPlan', foe, ['strike', 'block', 'trick']], ['post', foe, key], ['wall', key]]) { const r = put(g, { at: T0 + 2000, seat: 1, name, args }); assert.equal(r.ok, false, name); assert.match(r.error, /fight/) }
  assert.ok(g.get.shut(key)); assert.ok(!g.get.targets('p2').some((t) => t.key === key)); assert.equal(g.state.fight.done, false)
  g.tick(T0 + 1000 + 179999); assert.equal(g.state.fight.done, false); g.tick(T0 + 1000 + 180000); assert.equal(g.state.fight.done, true); assert.equal(g.state.fight.won, false); assert.ok(!g.get.shut(key))
  assert.ok(put(g, { at: T0 + 400000, seat: 1, name: 'recall', args: [foe] }).ok); assert.ok(put(g, { at: T0 + 400001, seat: 0, name: 'finish', args: [] }).ok); assert.equal(g.state.fight, null)
})
test('a fight that runs out leaves the same guard behind on a copy picked up later', () => {
  let drawn = 0
  for (let seed = 1; seed <= 60; seed++) {
    const list = open(seed, 0); put(list, { at: T0, seat: 0, name: 'arrive', args: [who(0)] }); put(list, { at: T0 + 1, seat: 1, name: 'arrive', args: [who(1)] })
    const t = list.get.targets('p2').find((x) => x.what === 'attack' && x.foe), was = list.state.creatures[t.foe].plan.join(); assert.ok(put(list, { at: T0 + 10, seat: 1, name: 'march', args: [list.get.awake('p2')[0].id, t.key, 'attack'] }).ok)
    const copy = open(seed, 0); copy.restore(list.save()); copy.random(); copy.random(); for (const g of [list, copy]) g.tick(T0 + 400000)
    assert.equal(plain(copy, 0), plain(list, 0)); if (list.state.creatures[t.foe].plan.join() !== was) drawn++
  }
  assert.ok(drawn > 20, `only ${drawn} new plans`)
})
test('night falls on time, ends open fights, and never spends a sleeping friend’s Tokens', () => {
  const g = open(12, 0); put(g, { at: T0, seat: 0, name: 'arrive', args: [who(0)] }); put(g, { at: T0, seat: 3, name: 'arrive', args: [who(3)] })
  const t = g.get.targets('me').find((x) => x.foe); assert.ok(put(g, { at: NIGHTS[0] - 60000, seat: 0, name: 'march', args: [g.get.awake('me')[0].id, t.key, t.what] }).ok)
  g.tick(NIGHTS[0] - 1); assert.equal(g.state.day, 1); assert.ok(g.state.fight); g.tick(NIGHTS[0]); assert.equal(g.state.day, 2); assert.equal(g.state.fight, null); assert.equal(g.state.eve.day, 1)
  const lands = g.get.land('p4').length, was = g.state.sides.p4.tokens; g.tick(NIGHTS[1]); assert.ok(g.state.sides.p4.tokens >= was); assert.ok(lands >= 0); assert.equal(g.act('endDay').ok, false)
  g.tick(NIGHTS[6] + 99 * HOUR); assert.ok(g.state.over); assert.equal(g.state.history.length, 7)
})
test('rubbish in the list is refused and never stops the others', () => {
  const g = open(3, 0); put(g, { at: T0, seat: 0, name: 'arrive', args: [who(0)] }); const was = plain(g, 0)
  for (const [name, ...args] of [['march', '__proto__', '__proto__', 'attack'], ['brew', 'constructor'], ['mix', [null, {}]], ['offer', 'toString', 1e99], ['post', 'c1', 'nowhere', 'x'], ['constructor'], ['endDay'], ['buy'], ['list', 'c1', -5], ['name', '__proto__', 'x'], ['wall', 'constructor']]) { let r; try { r = put(g, { at: T0 + 1, seat: 0, name, args }) } catch { r = { ok: false } } assert.ok(!r?.ok, name) }
  assert.equal(plain(g, 0).replace(/"time":\d+/, ''), was.replace(/"time":\d+/, ''))
})
