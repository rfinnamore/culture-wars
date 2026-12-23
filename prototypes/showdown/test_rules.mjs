import assert from 'node:assert/strict'

await import('./rules.js')
const { play, opponentPlan } = globalThis.Showdown

const stats = (might, guard, guile, nerve) => [might, guard, guile, nerve]
const MOVES = ['strike', 'block', 'trick']
const BEATS = { strike: 'trick', trick: 'block', block: 'strike' }
const INDEX = { strike: 0, block: 1, trick: 2 }

// All nine move pairs, including the six non-ties and three same-move cases.
for (const a of MOVES) {
  for (const b of MOVES) {
    const A = stats(10, 8, 6, 5)
    const B = stats(7, 9, 4, 3)
    const out = play(A, B, [a, a, a], [b, b, b])
    assert.equal(out.rounds.length, 3)
    for (const round of out.rounds) {
      assert.equal(round.a, a)
      assert.equal(round.b, b)
      if (a === b) {
        const av = A[INDEX[a]]
        const bv = B[INDEX[b]]
        if (av > bv) {
          assert.equal(round.winner, 'a')
          assert.equal(round.points, 2 * (av - bv))
        } else if (bv > av) {
          assert.equal(round.winner, 'b')
          assert.equal(round.points, 2 * (bv - av))
        } else {
          assert.equal(round.winner, null)
          assert.equal(round.points, 0)
        }
      } else if (BEATS[a] === b) {
        assert.equal(round.winner, 'a')
        assert.equal(round.points, 2 * A[INDEX[a]])
      } else {
        assert.equal(round.winner, 'b')
        assert.equal(round.points, 2 * B[INDEX[b]])
      }
    }
    assert.deepEqual(out.start, [5, 3])
    const expA = 5 + out.rounds.reduce((n, r) => n + (r.winner === 'a' ? r.points : 0), 0)
    const expB = 3 + out.rounds.reduce((n, r) => n + (r.winner === 'b' ? r.points : 0), 0)
    assert.deepEqual(out.total, [expA, expB])
    assert.equal(out.result, expA > expB ? 'a' : expB > expA ? 'b' : 'draw')
  }
}

// Same move: higher stat scores double the difference, equal scores nothing.
{
  const out = play(stats(8, 5, 5, 4), stats(3, 5, 9, 4), ['strike', 'block', 'trick'], ['strike', 'block', 'trick'])
  assert.deepEqual(out.rounds, [
    { a: 'strike', b: 'strike', winner: 'a', points: 10 },
    { a: 'block', b: 'block', winner: null, points: 0 },
    { a: 'trick', b: 'trick', winner: 'b', points: 8 },
  ])
  assert.deepEqual(out.start, [4, 4])
  assert.deepEqual(out.total, [14, 12])
  assert.equal(out.result, 'a')
}

// Nerve is the starting score and can decide the result without points.
{
  const same = ['block', 'block', 'block']
  const draw = play(stats(1, 1, 1, 10), stats(1, 1, 1, 10), same, same)
  assert.deepEqual(draw.start, [10, 10])
  assert.deepEqual(draw.rounds.map((r) => r.points), [0, 0, 0])
  assert.deepEqual(draw.total, [10, 10])
  assert.equal(draw.result, 'draw')

  const nerveWin = play(stats(1, 1, 1, 12), stats(1, 1, 1, 4), same, same)
  assert.deepEqual(nerveWin.start, [12, 4])
  assert.deepEqual(nerveWin.rounds.map((r) => r.points), [0, 0, 0])
  assert.deepEqual(nerveWin.total, [12, 4])
  assert.equal(nerveWin.result, 'a')
}

// Draws: equal totals report 'draw'.
{
  const out = play(stats(5, 5, 5, 5), stats(5, 5, 5, 5), ['strike', 'block', 'trick'], ['strike', 'block', 'trick'])
  assert.equal(out.result, 'draw')
  assert.deepEqual(out.total, [5, 5])
  assert.ok(out.rounds.every((r) => r.winner === null && r.points === 0))
}

// Bad plans throw.
{
  const s = stats(1, 1, 1, 1)
  const good = ['strike', 'block', 'trick']
  const badPlans = [
    null,
    undefined,
    [],
    ['strike', 'block'],
    ['strike', 'block', 'trick', 'strike'],
    ['strike', 'block', 'jump'],
    ['strike', 'block', 1],
    'strike',
  ]
  for (const bad of badPlans) {
    assert.throws(() => play(s, s, bad, good), /planA/)
    assert.throws(() => play(s, s, good, bad), /planB/)
  }
}

// Opponent plan: seeded determinism, exactly one slot differs from instinct.
{
  const natures = [
    { key: 'brash', instinct: ['strike', 'strike', 'trick'] },
    { key: 'stoic', instinct: ['block', 'block', 'strike'] },
  ]
  for (const nature of natures) {
    const base = nature.instinct
    const one = opponentPlan(nature.key, natures, 42)
    const two = opponentPlan(nature.key, natures, 42)
    assert.deepEqual(one, two)
    assert.equal(one.length, 3)
    const diffs = one.filter((move, i) => move !== base[i])
    assert.equal(diffs.length, 1)
    assert.ok(MOVES.includes(one.find((move, i) => move !== base[i])))
    for (const move of one) assert.ok(MOVES.includes(move))
  }
  const outputs = new Set()
  for (let seed = 0; seed < 30; seed += 1) outputs.add(opponentPlan('brash', natures, seed).join(','))
  assert.ok(outputs.size > 1, 'different seeds should vary')
  assert.throws(() => opponentPlan('missing', natures, 1), /unknown nature/)
}

console.log('showdown rules: ok')
