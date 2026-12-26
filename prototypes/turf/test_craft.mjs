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

// --- discoveries and touches ---
const KINDS = ['quicksilver', 'sulphur', 'sap', 'salt'], rich = (g, n = 60) => { for (const k of KINDS) g.state.sides.me.bag[k] = n; return g }
const MIXES = KINDS.flatMap((a, i) => KINDS.slice(i).flatMap((b, j) => [[a, b], ...KINDS.slice(i + j).map((c) => [a, b, c])]))
const found = (g) => { rich(g, 99); const out = {}; for (const m of MIXES) { const n = g.state.sides.me.flasks.length; good(g.act('mix', m)); const f = g.state.sides.me.flasks[n]; if (f) (out[f.what] ??= []).push(m) } return out }
test('six secret potions, two mixtures each, drawn anew every season and never written down', () => {
  assert.equal(MIXES.length, 30); const a = found(make(true, 'canopy', 1)), b = found(make(true, 'canopy', 2)); for (const x of [a, b]) { assert.equal(Object.keys(x).length, 6); for (const l of Object.values(x)) assert.equal(l.length, 2) } assert.notDeepEqual(a, b); assert.deepEqual(found(make(true, 'canopy', 1)), a)
  const g = make(), blank = JSON.stringify(g.state); assert.ok(!/\+(salt|sap|sulphur)/.test(blank)); assert.deepEqual(g.state.sides.me.book, {})
})
test('a mixture uses its materials whatever happens, and only my own book remembers', () => {
  const g = rich(make(), 3), me = g.state.sides.me; bad(g, 'me', 'mix', ['sap']); bad(g, 'me', 'mix', ['sap', 'gold']); bad(g, 'me', 'mix', ['sap', 'sap', 'sap', 'sap']); good(g.act('mix', ['sap', 'sap', 'sap'])); assert.equal(me.bag.sap, 0); assert.ok('sap+sap+sap' in me.book); assert.deepEqual(g.state.sides.vesper.book, {}); assert.match(bad(g, 'me', 'mix', ['sap', 'salt', 'salt']), /more sap/)
  me.bag.sap = 1; good(g.act('mix', ['salt', 'sap'])); assert.equal(me.bag.tonic, 1, 'a known recipe is still that recipe')
})
test('whoever finds it first names it, once, and rivals’ finds are news', () => {
  const g = make(), all = found(g), what = Object.keys(all)[0]; assert.equal(g.get.namesFor(what).length, 3); for (const n of g.get.namesFor(what)) assert.ok(n.length <= 18); bad(g, 'vesper', 'name', what, 'Mine'); for (const n of ['x', '<b>hi</b>', 'a'.repeat(19)]) bad(g, 'me', 'name', what, n); good(g.act('name', what, 'Black Mercy')); bad(g, 'me', 'name', what, 'Other'); assert.equal(g.state.names[what].name, 'Black Mercy')
})
test('one discovered potion a day, and each does what it says', () => {
  for (const what of ['bloom', 'scent', 'brave', 'stone', 'renown', 'wind']) {
    const g = make(), [a, b] = vault(g), guard = g.get.owned('me').find((c) => c.place === 'guard'), f = (id) => { g.state.sides.me.flasks.push({ id, what, by: null }) }; f('A'); f('B'); a.rested = what === 'wind' ? 4 : 1
    if (what === 'stone') { const e = g.get.edge(guard.at, 'attack'); good(g.act('sip', guard.id, 'A')); assert.equal(g.get.edge(guard.at, 'attack'), e + 6) } else if (what === 'brave') { const t = g.get.targets('me').find((x) => x.foe), p = g.get.odds(a.id, t.key, t.what), e = g.get.edge(t.key, t.what); good(g.act('sip', a.id, 'A')); assert.ok(g.get.odds(a.id, t.key, t.what) > p); assert.equal(g.get.edgeFor(a.id, t.key, t.what), Math.max(0, e - 6)); good(g.act('march', a.id, t.key, t.what)); for (const m of ['strike', 'block', 'trick']) good(g.act('move', m)); assert.ok(!a.boost?.attack); good(g.act('finish')) }
    else { const l = a.legend; good(g.act('sip', a.id, 'A')); if (what === 'renown') assert.equal(a.legend, l + 1); if (what === 'wind') assert.equal(a.rested, 3); if (what === 'bloom') { good(g.act('gather', a.id)); quietNight(g); assert.equal(g.state.sides.me.bag.sap, 5) } if (what === 'scent') { good(g.act('explore', a.id)); quietNight(g); assert.ok(g.state.sides.me.news[0].found) } }
    if (!['bloom', 'scent'].includes(what)) assert.match(bad(g, 'me', 'sip', b.id, 'B'), /One discovered potion a day|do not have/)
  }
})
test('a helper signs what is brewed, and its touch goes to whoever uses it', () => {
  const g = rich(make()), [a, b] = vault(g), me = g.state.sides.me; good(g.act('help', a.id)); assert.match(bad(g, 'me', 'help', b.id), /already helping/); bad(g, 'me', 'gather', a.id); assert.equal(g.get.trips('me'), 2, 'the lab takes no trip'); good(g.act('brew', 'tonic')); assert.equal(me.bag.tonic, 0); const [f] = me.flasks; assert.equal(f.by.name, a.name); assert.deepEqual(f.by.touch, g.get.touch(a.id)); assert.equal(g.get.have('me', 'tonic'), 1)
  f.by.touch = { attack: 3, farm: 1, back: 1 }; const sap = me.bag.sap; f.by.kind = 'sap'; b.rested = 5; good(g.act('tonic', b.id, f.id)); assert.deepEqual(b.boost, { attack: 3, farm: 1 }); assert.equal(me.bag.sap, sap + 1); assert.equal(me.flasks.length, 0)
})
test('every kind of creature has a touch, stronger when it is rarer, and temperament changes it', () => {
  const g = make(), [a] = vault(g), seen = new Set(); for (const species of Object.keys(data.manifest.species)) for (const n of data.manifest.natures) for (const tier of ['common', 'crown']) { Object.assign(a, { species, nature: n.key, tier }); const t = g.get.touch(a.id); assert.ok(Object.values(t).every((x) => x > 0)); seen.add(JSON.stringify([species, n.key, tier, t])); if (t.attack) assert.ok(t.attack <= 6) } assert.equal(seen.size, 384)
})
test('signed and discovered flasks are sold, bought and taken back whole', () => {
  const g = make(), me = g.state.sides.me, v = g.state.sides.vesper, by = { name: 'X', species: 'hart', tier: 'rare', kind: 'sap', touch: { farm: 1 } }; me.flasks.push({ id: 'A', what: 'brave', by }, { id: 'B', what: 'tonic', by }); bad(g, 'me', 'offer', 'A', 91); good(g.act('offer', 'A', 45)); good(g.act('offer', 'B', 40)); assert.equal(me.flasks.length, 0); good(g.act('withdraw', g.state.offers[1].id)); assert.equal(me.flasks[0].id, 'B'); good(g.play('vesper', 'take', g.state.offers[0].id)); assert.deepEqual(v.flasks[0].by, by); assert.equal(me.tokens, 60 + 42); bad(g, 'me', 'offer', 'brave', 45)
})

test('the names on offer are always two real words', () => { for (let seed = 1; seed <= 400; seed++) { const g = make(true, 'canopy', seed); for (const what of ['bloom', 'scent', 'brave', 'stone', 'renown', 'wind']) for (const n of g.get.namesFor(what)) assert.match(n, /^[A-Z][a-z]+ [A-Z][a-z]+$/); assert.ok(g) } })
test('a companion takes the place of one of the six, and nobody else’s start changes', () => {
  const pal = { species: 'hart', name: 'Moss', nature: 'loyal', parts: '0000' }, g = make({ pal }), plain = make(), own = g.get.owned('me').filter((c) => c.pal); assert.equal(g.get.owned('me').length, 6); assert.equal(own.length, 1); assert.deepEqual([own[0].name, own[0].nature, own[0].tier, own[0].place], ['Moss', 'loyal', 'common', 'vault']); assert.equal(plain.get.owned('me').filter((c) => c.pal).length, 0)
  for (const s of Object.keys(g.state.sides)) assert.equal(g.get.owned(s).length, plain.get.owned(s).length)
})
