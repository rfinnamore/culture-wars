// The fast odds must agree with the real rules. Usage: node --test prototypes/turf/test_fight.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import '../war/rules.js'
import './fight.js'

const { War, Fight } = globalThis
const manifest = JSON.parse(readFileSync(new URL('../roster/manifest.json', import.meta.url), 'utf8'))
const all = Object.entries(manifest.species).map(([species, s]) => ({ species, stats: s.stats }))

/** Best play worked out slowly with War.step itself. */
function slow(state, plans) {
  const i = state.rounds.length
  if (i === 3) return state.score[0] > state.score[1] ? plans.length : 0
  const go = (a, moves) => moves.reduce((n, g) => { const left = plans.filter((p) => p[i] === g); return n + (left.length ? slow(War.step(state, a, g), left) : 0) }, 0)
  if (i !== Fight.TELL_ROUND) return Math.max(...War.MOVES.map((a) => go(a, War.MOVES)))
  let total = 0
  for (const no of War.MOVES) total += Math.max(...War.MOVES.map((a) => go(a, War.MOVES.filter((g) => g !== no)) / 2))
  return total
}

test('fast odds equal the slow, obvious calculation for every species', () => {
  for (let k = 0; k < 16; k++) for (const j of [k, (k + 5) % 16, (k + 11) % 16]) {
    const a = all[k], g = all[j], want = slow(Fight.begin(a, g, 9), War.PLANS) / War.PLANS.length
    assert.ok(Math.abs(Fight.odds(a, g, 9) - want) < 1e-9, `${a.species} v ${g.species}`)
  }
})

test('advice ranks moves by the chance of winning, and is certain when the plan is known', () => {
  const s = War.step(War.step(Fight.begin(all[0], all[1], 5), 'strike', 'block'), 'trick', 'block')
  const list = Fight.advise(s, 'block')
  assert.equal(list.length, 3)
  assert.ok(list[0].chance >= list[2].chance && list.every((x) => x.chance >= 0 && x.chance <= 1))
  const best = Math.max(...War.MOVES.map((a) => ['strike', 'trick'].filter((g) => { const n = War.step(s, a, g).score; return n[0] > n[1] }).length / 2))
  assert.ok(Math.abs(list[0].chance - best) < 1e-9)
})

test('a tell never lies', () => {
  let s = 7; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647
  for (const m of War.MOVES) { const seen = new Set(); for (let i = 0; i < 200; i++) seen.add(Fight.tell(m, rnd)); assert.equal(seen.size, 2); assert.ok(!seen.has(m)) }
})

test('tiers add to the best stats and never past them', () => {
  assert.deepEqual(Fight.strong([4, 5, 9, 6], 'common'), [4, 5, 9, 6])
  assert.deepEqual(Fight.strong([4, 5, 9, 6], 'rare'), [4, 5, 10, 6])
  assert.deepEqual(Fight.strong([5, 5, 5, 5], 'epic'), [6, 6, 5, 5])
  assert.deepEqual(Fight.strong([4, 5, 9, 6], 'crown'), [5, 6, 10, 7])
})

test('every result has a reason, and the advice after a loss is true', () => {
  let losses = 0
  for (const a of all) for (const g of all) for (const plan of [['strike', 'trick', 'block'], ['block', 'block', 'trick']]) for (const mine of [['strike', 'strike', 'strike'], ['trick', 'block', 'strike']]) {
    const end = mine.reduce((s, m, i) => War.step(s, m, plan[i]), Fight.begin(a, g, 10)), why = Fight.explain(end, ['A', 'B'], 10)
    assert.ok(why.decided.length > 10 && !/undefined|NaN/.test(why.decided + why.instead))
    const won = end.score[0] > end.score[1]
    assert.equal(why.instead === null, won)
    const hit = /^(\w+) in round (\d)/.exec(why.instead || '')
    if (hit) { losses++; const again = mine.map((m, i) => (i === hit[2] - 1 ? hit[1].toLowerCase() : m)).reduce((s, m, i) => War.step(s, m, plan[i]), Fight.begin(a, g, 10)); assert.ok(again.score[0] > again.score[1]) }
  }
  assert.ok(losses > 100)
})

test('marching tires, losing a march tires longer, and a guard that holds stays fresh', () => {
  const end = (a, g, score) => ({ sides: [{ species: a }, { species: g }], score })
  assert.deepEqual(Fight.rest(end('omen', 'ares', [10, 5]), ['common', 'common']), [1, 1])
  assert.deepEqual(Fight.rest(end('omen', 'ares', [5, 5]), ['common', 'crown']), [2, 0], 'a tie holds')
  assert.deepEqual(Fight.rest(end('omen', 'ares', [5, 9]), ['crown', 'rare']), [4, 0])
  assert.deepEqual(Fight.rest(end('talaria', 'ares', [5, 9]), ['rare', 'rare']), [2, 0], 'Talaria only skips the extra day')
  assert.deepEqual(Fight.rest(end('omen', 'mandrake', [9, 5]), ['rare', 'epic']), [3, 2])
  assert.deepEqual(Fight.rest(end('mandrake', 'omen', [5, 9]), ['common', 'rare']), [2, 1])
})

test('a fight nobody wins a round of still has a reason', () => {
  const side = (nerve) => ({ species: 'ares', stats: [5, 5, 5, nerve] }), plan = ['strike', 'block', 'trick']
  for (const [mine, theirs, edge] of [[9, 2, 0], [2, 9, 0], [5, 5, 18], [30, 2, 8]]) {
    const end = plan.reduce((s, m) => War.step(s, m, m), Fight.begin(side(mine), side(theirs), edge)), why = Fight.explain(end, ['A', 'B'], edge)
    assert.ok(end.rounds.every((r) => r.winner === null)); assert.match(why.decided, /head start|ahead/); assert.ok(!/undefined|NaN/.test(why.decided))
  }
})
