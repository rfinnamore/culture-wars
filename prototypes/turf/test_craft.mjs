// Gathering, brewing, selling and the Great Work, behind rules.craft. Usage: node --test prototypes/turf/test_craft.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import '../war/rules.js'
import './fight.js'
import './engine.js'
import './bot.js'
import './craft-bot.js'

const { createTurf, TurfBot } = globalThis
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'))
const data = { layout: read('../world/layout.json'), manifest: read('../roster/manifest.json') }
const make = (craft = true, home = 'canopy', seed = 3) => createTurf(data, seed, home, 'full', { standing: true, redraw: true, tries: 2, tonics: 1, walls: 2, seats: 6, release: true, craft })
const good = (r) => { assert.ok(r.ok, r.error); return r }
const bad = (g, side, ...a) => { const before = JSON.stringify(g.state), r = g.play(side, ...a); assert.equal(r.ok, false, a.join(' ')); assert.match(r.error, /^[A-Z].{5,}[.!]$/); assert.equal(JSON.stringify(g.state), before); return r.error }
const quietNight = (g) => { const keep = TurfBot.turn; TurfBot.turn = () => {}; try { good(g.act('endDay')) } finally { TurfBot.turn = keep } }
const vault = (g, side = 'me') => g.get.owned(side).filter((c) => c.place === 'vault')

test('switched off, none of it exists', () => {
  const g = createTurf(data, 3, 'canopy', 'full', { seats: 6 }); for (const a of ['gather', 'brew', 'master', 'offer', 'withdraw', 'take', 'explore', 'rest']) assert.equal(g.act(a, 'x').error, 'Unknown action.')
  assert.ok(!('offers' in g.state) && !('bag' in g.state.sides.me) && !('goodsSold' in g.state.books.me))
})
test('a gatherer is busy all day, is never tired and brings its own habitat’s material at night', () => {
  const g = make(), [a, b] = vault(g); good(g.act('gather', a.id))
  for (const step of [['gather', a.id], ['post', a.id, 'greywater'], ['show', a.id], ['list', a.id, 60], ['march', a.id, g.get.targets('me')[0].key, g.get.targets('me')[0].what]]) bad(g, 'me', ...step)
  assert.equal(g.get.trips('me'), 1); good(g.act('gather', b.id)); quietNight(g)
  assert.equal(g.state.sides.me.bag.sap, 4); assert.equal(g.get.tired(a.id), false); assert.equal(g.get.away(a.id), false); good(g.act('gather', a.id))
})
test('a Tonic cannot make one creature gather and march on the same day', () => {
  const g = make(), [a] = vault(g); a.rested = 4; g.state.sides.me.bag.tonic = 1; good(g.act('gather', a.id)); assert.match(bad(g, 'me', 'tonic', a.id), /out gathering/); a.rested = 1; a.marched = false; const t = g.get.targets('me')[0]; assert.match(bad(g, 'me', 'march', a.id, t.key, t.what), /out gathering/)
})
test('one gatherer for each standing guard, and always one', () => {
  const g = make(); for (const c of g.get.owned('me').filter((x) => x.place === 'guard')) good(g.act('recall', c.id))
  const [a, b] = vault(g); good(g.act('gather', a.id)); assert.match(bad(g, 'me', 'gather', b.id), /one gatherer for each guard/)
})
test('a tired creature may gather and stays tired, unless the rule is off; guards and other people’s creatures may not', () => {
  const h = make({ tired: false }), [z] = vault(h); z.rested = 3; bad(h, 'me', 'gather', z.id)
  const g = make(), [a] = vault(g); a.rested = 4; good(g.act('gather', a.id)); assert.equal(g.get.tired(a.id), true); bad(g, 'me', 'gather', g.get.owned('me').find((c) => c.place === 'guard').id); bad(g, 'me', 'gather', vault(g, 'vesper')[0].id) })
test('brewing takes one of each kind; a mastered recipe makes two', () => {
  const g = make(), bag = g.state.sides.me.bag; assert.match(bad(g, 'me', 'brew', 'tonic'), /sap/); bag.sap = 2; bag.salt = 2; good(g.act('brew', 'tonic')); assert.equal(bag.tonic, 1)
  good(g.act('master', 'tonic')); bad(g, 'me', 'master', 'lure'); good(g.act('brew', 'tonic')); assert.deepEqual([bag.sap, bag.salt, bag.tonic], [0, 0, 3]); bad(g, 'me', 'brew', 'gold')
})
test('potions replace the shop: they come out of the bag and cost no Tokens', () => {
  const g = make(), me = g.state.sides.me, [a] = vault(g); a.rested = 3; bad(g, 'me', 'tonic', a.id); bad(g, 'me', 'wall', 'greywater'); bad(g, 'me', 'lure', 'greywater')
  Object.assign(me.bag, { tonic: 2, ward: 1, lure: 1 }); good(g.act('tonic', a.id)); a.rested = 3; bad(g, 'me', 'tonic', a.id); good(g.act('wall', 'greywater')); if (!g.state.land.greywater.visitor) good(g.act('lure', 'greywater'))
  assert.equal(me.tokens, 60); assert.equal(me.bag.tonic, 1); assert.equal(me.bag.ward, 0)
})
test('selling: the good is held, the price has limits, 5% is destroyed and the books balance', () => {
  const g = make(), me = g.state.sides.me, v = g.state.sides.vesper; me.bag.tonic = 2; bad(g, 'me', 'offer', 'tonic', 19); bad(g, 'me', 'offer', 'tonic', 81); bad(g, 'me', 'offer', 'salt', 10); good(g.act('offer', 'tonic', 40)); good(g.act('offer', 'tonic', 41)); assert.equal(me.bag.tonic, 0)
  const [x, y] = g.state.offers; bad(g, 'me', 'take', x.id); bad(g, 'vesper', 'withdraw', x.id); good(g.play('vesper', 'take', x.id)); bad(g, 'marrow', 'take', x.id); bad(g, 'vesper', 'take', y.id); good(g.act('withdraw', y.id))
  assert.equal(me.tokens, 98); assert.equal(v.tokens, 20); assert.equal(v.bag.tonic, 1); assert.equal(me.bag.tonic, 1); for (const s of ['me', 'vesper']) assert.equal(g.state.sides[s].tokens, 60 + Object.values(g.state.books[s]).reduce((n, q) => n + q, 0))
})
test('the Great Work is the score: every unit counts, and full sets count extra', () => {
  const g = make(); quietNight(g); const me = g.state.sides.me; assert.deepEqual(Object.values(me.work).filter((x) => x), [me.points]); assert.ok(me.work.sap >= 2)
  Object.assign(me.work, { quicksilver: 3, sulphur: 2, salt: 5 }); quietNight(g); const w = Object.values(me.work); assert.equal(me.points, w.reduce((a, b) => a + b, 0) + 4 * 2)
})
test('the familiar brings its home’s material once a day, whatever else happens', () => {
  const g = make({ familiar: 2 }, 'geothermal'); good(g.act('send')); assert.match(bad(g, 'me', 'send'), /already out/); quietNight(g); assert.equal(g.state.sides.me.bag.sulphur, 2); good(g.act('send'))
  bad(make(), 'me', 'send')
})
test('everybody starts with six creatures and has room for 25, and three more on display', () => {
  const g = make(); for (const side of Object.keys(g.state.sides)) { const own = g.get.owned(side); assert.equal(own.length, 6); assert.ok(own.every((c) => g.get.land(side).every((k) => g.get.fits(c.id, k)))) }
  g.state.sides.me.tokens = 9000; const stock = () => Object.values(g.state.creatures).filter((c) => c.place === 'stock'); while (g.get.working('me').length < 25 || g.get.shown('me').length < 3) { if (!stock().length) { quietNight(g); continue } good(g.act('buy', stock()[0].id)) }
  while (!stock().length) quietNight(g); assert.match(bad(g, 'me', 'buy', stock()[0].id), /no free place/)
})
test('the forest: any material, and now and then a wild creature comes home too', () => {
  let found = 0, trips = 0; const kinds = new Set()
  for (let seed = 1; seed <= 60; seed++) {
    const g = make(true, 'canopy', seed), [a, b] = vault(g), had = g.get.owned('me').length; good(g.act('explore', a.id)); bad(g, 'me', 'explore', a.id); bad(g, 'me', 'gather', a.id); b.rested = 4; assert.match(bad(g, 'me', 'explore', b.id), /too tired/); quietNight(g)
    const [n] = g.state.sides.me.news; assert.equal(n.where, 'forest'); assert.equal(g.state.sides.me.bag[n.kind], 1); kinds.add(n.kind); trips++
    if (n.found) { found++; assert.equal(g.state.creatures[n.found].owner, 'me'); assert.equal(g.get.owned('me').length, had + 1); assert.equal(g.get.tired(n.found), false) } else assert.equal(g.get.owned('me').length, had)
  }
  assert.equal(kinds.size, 4); assert.ok(found > 8 && found < 36, `${found} of ${trips}`)
})
test('a full tower has no room for what follows home', () => { const g = make({ forest: { material: 1, find: 100 }, room: 6 }), [a] = vault(g); for (const c of g.get.owned('me').slice(0, 0)) void c; for (let i = 0; i < 3; i++) g.state.creatures[`d${i}`] = { ...a, id: `d${i}`, place: 'display' }; good(g.act('explore', a.id)); quietNight(g); assert.equal(g.state.sides.me.news[0].left, true); assert.equal(g.get.owned('me').length, 9) })
test('the lake: two tired creatures a day are rested the next morning, and only when it helps', () => {
  const g = make(), [a, b, c, d] = vault(g); a.rested = b.rested = c.rested = 4; d.rested = 2; assert.match(bad(g, 'me', 'rest', d.id), /tomorrow anyway/); d.rested = 1; assert.match(bad(g, 'me', 'rest', d.id), /not tired/)
  good(g.act('rest', a.id)); assert.equal(g.get.trips('me'), 2, 'the lake takes no trip'); good(g.act('rest', b.id)); assert.match(bad(g, 'me', 'rest', c.id), /room for 2/); quietNight(g); assert.deepEqual([a.rested, b.rested, c.rested], [2, 2, 4]); assert.equal(g.get.tired(a.id), false)
})
test('what tonight promises is what the night adds', () => {
  for (let seed = 1; seed <= 8; seed++) { const g = make(true, 'canopy', seed), S = Object.keys(g.state.sides); for (let n = 0; n < 4; n++) { for (const x of S) globalThis.CraftBot.turn(g, x); const want = S.map((x) => g.state.sides[x].points + g.get.tonight(x)); quietNight(g); assert.deepEqual(S.map((x) => g.state.sides[x].points), want) } }
})
test('with four sides whole seasons run, rivals trade, and the books balance', () => {
  let traded = 0
  for (let seed = 1; seed <= 6; seed++) { const g = createTurf(data, seed, 'geothermal', seed % 2 ? 'full' : 'easy', { standing: true, staggered: true, redraw: true, tries: 2, tonics: 1, walls: 2, release: true, craft: true }); while (!g.state.over) good(g.act('endDay')); traded += g.state.traded.length; for (const [x, v] of Object.entries(g.state.sides)) assert.equal(v.tokens, 60 + Object.values(g.state.books[x]).reduce((n, q) => n + q, 0)) }
  assert.ok(traded >= 12, `${traded} trades`)
})
