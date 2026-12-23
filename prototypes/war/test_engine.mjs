// Acceptance tests for the war prototype's rules and engine.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import './rules.js'
import './engine.js'

const { War, createWar, WarBot } = globalThis
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'))
const founders = read('../roster/founders.json').founders, manifest = read('../roster/manifest.json')
const make = (seed = 1) => createWar(founders, manifest, seed)
const copy = (x) => JSON.parse(JSON.stringify(x))
const ok = (r) => { assert.equal(r.ok, true, r.error); return r }
const no = (war, ...args) => { const was = copy(war.state), r = war.act(...args); assert.equal(r.ok, false, `${args} should fail`); assert.ok(r.error.length > 5); assert.deepEqual(copy(war.state), was, `${args} changed something`); return r }
const side = (species, stats = manifest.species[species].stats) => ({ species, stats })
const play = (a, g, x, y, home) => x.reduce((s, m, i) => War.step(s, m, y[i]), War.begin(side(a), side(g), home))

// --- rules
for (const [k, d] of Object.entries(War.DOMAINS)) {
  assert.equal(Object.keys(d.beats).length, 2, k)
  assert.equal(Object.values(War.DOMAINS).filter((o) => o.beats[k]).length, 2, `${k} is beaten by two`)
  for (const b of Object.keys(d.beats)) assert.ok(!War.DOMAINS[b].beats[k], `${k} and ${b} beat each other`)
}
assert.deepEqual(Object.keys(War.SPECIES).sort(), Object.keys(manifest.species).sort())
assert.equal(new Set(Object.values(War.SPECIES).map((s) => [...s.domains].sort().join())).size, 16, 'every pair is unique')
assert.equal(War.PLANS.length, 24); assert.equal(War.goodPlan(['block', 'block', 'block']), false)
const s0 = War.begin(side('kraken'), side('mandrake')); assert.deepEqual(s0.score, [4, 8 + War.HOME])
assert.deepEqual(War.begin(side('kraken'), side('mandrake'), false).score, [4, 8], 'a tired guard has no home edge')
const frozen = copy(s0); War.step(s0, 'strike', 'trick'); assert.deepEqual(copy(s0), frozen, 'step never changes its input')
assert.equal(War.result(play('ares', 'ophan', ['strike', 'strike', 'strike'], ['block', 'block', 'strike'])).winner, 1)
assert.throws(() => War.step(play('ares', 'hart', ['strike', 'block', 'trick'], ['strike', 'block', 'trick']), 'strike', 'block'))
assert.deepEqual(War.result({ sides: [side('hart'), side('talaria')], score: [9, 5], rounds: [1, 1, 1] }).tired, [false, false], 'Talaria never tires')
assert.deepEqual(War.result({ sides: [side('hart'), side('mandrake')], score: [9, 5], rounds: [1, 1, 1] }).tired, [true, true], 'the scream')
assert.equal(War.result({ sides: [side('hart'), side('ares')], score: [9, 9], rounds: [1, 1, 1] }).winner, 1, 'a tie holds')
for (const a of Object.keys(War.SPECIES)) for (const g of Object.keys(War.SPECIES)) for (const p of War.PLANS) { const s = play(a, g, ['strike', 'trick', 'block'], p); assert.ok(s.score.every((n) => Number.isInteger(n) && n >= 0)); if (g === 'hart') assert.ok(s.rounds.every((r) => r.winner !== 0 || r.points <= 12)) }

// --- set-up
{
  const w = make(), s = w.state, all = Object.values(s.creatures), count = (o) => all.filter((c) => c.owner === o).length
  assert.deepEqual([count('me'), count('red'), count('wild'), count(null)], [4, 4, 2, 6])
  assert.equal(new Set(all.map((c) => c.species)).size, 16)
  assert.deepEqual(copy(make(7).state), copy(make(7).state)); assert.notDeepEqual(copy(make(7).state), copy(make(8).state))
  for (const h of Object.values(s.hubs)) { assert.equal(h.walls, h.owner ? 2 : 1); if (h.owner !== 'me') { const c = s.creatures[h.guard]; assert.ok(War.goodPlan(c.plan)); assert.equal(c.post, h.slug); assert.equal(w.get.view(c.id).plan, null, 'plans stay hidden') } }
  assert.deepEqual(w.get.reach('me').sort(), ['berlin', 'rome'])
}

// --- one job a day, walls, posts
{
  const w = make(), [a, b] = w.get.ready('me'), plan = ['strike', 'block', 'trick']
  no(w, 'post', a.id, 'london', ['block', 'block', 'block']); no(w, 'post', a.id, 'cairo', plan); no(w, 'attack', a.id, 'moscow'); no(w, 'move', 'strike'); no(w, 'nonsense')
  ok(w.act('post', a.id, 'london', plan)); assert.equal(w.state.hubs.london.guard, a.id); no(w, 'post', a.id, 'london', plan)
  ok(w.act('post', a.id, 'paris', plan)); assert.equal(w.state.hubs.london.guard, null, 'moving leaves the old hub empty'); ok(w.act('post', a.id, 'london', plan))
  ok(w.act('post', b.id, 'london', plan)); assert.equal(w.state.creatures[a.id].post, null, 'the old guard steps down')
  ok(w.act('wall', 'london')); assert.equal(w.state.hubs.london.walls, 3); assert.equal(w.state.tokens.me, 95); no(w, 'wall', 'london'); no(w, 'wall', 'berlin')
  const g = w.state.hubs.berlin.guard, real = [...w.state.creatures[g].plan]
  assert.equal(w.get.candidates(g).length, 24); ok(w.act('scout', a.id, 'berlin'))
  const known = w.state.creatures[g].known; assert.equal(known.filter(Boolean).length, 2); known.forEach((m, i) => m && assert.equal(m, real[i]))
  assert.ok(w.get.candidates(g).length < 24); no(w, 'attack', a.id, 'berlin')
}

// --- a guard may attack, and keeps its post; if it loses it is tired there
{
  let held = 0, lost = 0
  for (let seed = 1; seed <= 40; seed++) {
    const w = make(seed), c = w.get.ready('me')[0]; ok(w.act('post', c.id, 'paris', ['strike', 'block', 'trick'])); ok(w.act('attack', c.id, 'berlin'))
    for (const m of War.PLANS[seed % 24]) ok(w.act('move', m)); const won = War.result(w.state.fight.s).winner === 0; ok(w.act('finish'))
    assert.equal(c.post, 'paris'); assert.equal(w.state.hubs.paris.guard, c.id); no(w, 'attack', c.id, 'rome')
    if (won) held++; else if (c.species !== 'talaria') { lost++; assert.equal(w.get.tired(c.id), true) }
  }
  assert.ok(held > 5 && lost > 5)
}

// --- fights, for many seeds and moves
let wins = 0, losses = 0
for (let seed = 1; seed <= 60; seed++) {
  const w = make(seed), me = w.get.ready('me')[0], hub = seed % 2 ? 'berlin' : 'rome', gid = w.state.hubs[hub].guard, guard = w.state.creatures[gid], plan = [...guard.plan]
  ok(w.act('attack', me.id, hub)); no(w, 'endDay'); no(w, 'finish')
  const moves = War.PLANS[seed % 24]; moves.forEach((m) => ok(w.act('move', m)))
  assert.equal(w.state.fight.done, true); assert.deepEqual(w.state.fight.s.rounds.map((r) => r.moves[1]), plan, 'the guard keeps to its plan')
  const { winner, tired } = War.result(w.state.fight.s), tire = (c, t) => assert.equal(c.rested > 1, t, c.species)
  tire(me, tired[0]); tire(guard, tired[1]); assert.equal(w.state.points.me, winner === 0 ? 1 : 0); no(w, 'move', 'strike'); ok(w.act('finish'))
  if (winner === 0) {
    wins++; assert.equal(w.state.hubs[hub].walls, 0); assert.equal(w.state.hubs[hub].open, 'me'); assert.equal(guard.post, null); assert.equal(guard.owner, null)
    ok(w.act('claim', hub)); assert.equal(w.state.hubs[hub].owner, 'me'); assert.equal(w.state.tokens.me, 60); assert.equal(w.state.hubs[hub].walls, 1); assert.equal(w.state.hubs[hub].guard, null); assert.equal(w.state.hubs[hub].settled, 1, 'safe until tomorrow')
  } else {
    losses++; assert.deepEqual([...guard.plan].sort(), [...plan].sort(), 'same moves, new order'); assert.deepEqual(guard.hand, [...plan].sort()); assert.ok(w.get.candidates(gid).length <= 6); no(w, 'claim', hub)
  }
}
assert.ok(wins > 8 && losses > 8, `${wins} wins, ${losses} losses`)

// --- buying a guard
{
  const w = make(3), free = Object.values(w.state.creatures).find((c) => c.owner === null && c.price <= 90), wild = w.state.hubs.berlin.guard
  no(w, 'buy', wild); no(w, 'buy', w.get.ready('me')[0].id)
  const price = free.price; ok(w.act('buy', free.id)); assert.equal(w.state.tokens.me, 120 - price); assert.equal(free.price, Math.ceil(price * 1.25)); no(w, 'attack', free.id, 'berlin')
  const r = make(4), g = Object.values(r.state.creatures).filter((c) => c.owner === 'red' && c.post).sort((x, y) => x.price - y.price)[0], post = g.post, red = r.state.tokens.red, cost = g.price
  r.state.tokens.me = 500; ok(r.act('buy', g.id)); assert.equal(r.state.hubs[post].guard, null); assert.equal(g.owner, 'me'); assert.equal(g.plan, null); assert.equal(r.state.tokens.red, red + Math.floor(cost * 0.95)); assert.equal(r.state.tally.guardsBought, 1)
}

// --- whole seasons, both sides played by the bot
const tally = { me: 0, red: 0, draw: 0 }; let nights = 0, fights = 0, held = 0, bought = 0, hubs = 0
for (let seed = 1; seed <= 120; seed++) {
  const w = make(seed)
  for (let d = 1; d <= 7; d++) {
    WarBot.night(w, 'me'); ok(w.act('endDay')); nights++
    for (const e of w.state.report) { assert.ok(e.text.length > 5); if (e.kind === 'fight') { fights++; if (e.winner === 1) held++; assert.equal(e.rounds.length, 3) } if (e.kind === 'buy') bought++ }
    for (const h of Object.values(w.state.hubs)) { assert.ok(h.walls >= 0 && h.walls <= 3); if (h.guard) { const c = w.state.creatures[h.guard]; assert.equal(c.post, h.slug); assert.equal(c.owner, h.owner ?? 'wild'); assert.ok(War.goodPlan(c.plan)) } }
    for (const c of Object.values(w.state.creatures)) if (c.post) assert.equal(w.state.hubs[c.post].guard, c.id)
    assert.ok(w.state.tokens.me >= 0 && w.state.tokens.red >= 0 && Number.isInteger(w.state.tokens.me))
  }
  const y = w.state.tally; assert.ok(y.attacksWon <= y.attacks && y.defencesWon <= y.defences && y.defences <= 7 * 2, 'the tally is only my side')
  assert.equal(w.state.over, true); no(w, 'endDay'); tally[w.state.winner]++; hubs += Object.values(w.state.hubs).filter((h) => h.owner === 'me').length
}
console.log(`engine ok · ${JSON.stringify(tally)} over 120 seasons · RED fights ${(fights / nights).toFixed(1)} a night, guards hold ${Math.round((100 * held) / fights)}% · RED buys ${(bought / 120).toFixed(1)} a season · ${(hubs / 120).toFixed(1)} hubs each`)
assert.ok(tally.me > 30 && tally.red > 30, 'neither side is favoured by much'); assert.ok(fights / nights > 0.5, 'the bot attacks'); assert.ok(held / fights > 0.25 && held / fights < 0.7)
