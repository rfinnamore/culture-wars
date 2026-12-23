/* Showdown rules. Classic script; exports one global, Showdown. No DOM, usable in Node. */
(function () {
  'use strict'

  const MOVES = ['strike', 'block', 'trick']
  const STAT_INDEX = { strike: 0, block: 1, trick: 2 }
  const BEATS = { strike: 'trick', trick: 'block', block: 'strike' }

  const checkPlan = (plan, label) => {
    if (!Array.isArray(plan) || plan.length !== 3) {
      throw new Error(`${label} must be exactly three moves`)
    }
    for (const move of plan) {
      if (!MOVES.includes(move)) {
        throw new Error(`${label} has an invalid move: ${String(move)}`)
      }
    }
  }

  /**
   * Play one match. statsA and statsB are [might, guard, guile, nerve].
   * Returns start, per-exchange rounds, total scores and the result.
   */
  function play(statsA, statsB, planA, planB) {
    checkPlan(planA, 'planA')
    checkPlan(planB, 'planB')
    if (!Array.isArray(statsA) || statsA.length < 4 || !Array.isArray(statsB) || statsB.length < 4) {
      throw new Error('stats must be [might, guard, guile, nerve]')
    }

    const start = [Number(statsA[3]), Number(statsB[3])]
    const total = [start[0], start[1]]
    const rounds = []

    for (let i = 0; i < 3; i += 1) {
      const a = planA[i]
      const b = planB[i]
      let winner = null
      let points = 0

      if (a === b) {
        const stat = STAT_INDEX[a]
        const av = Number(statsA[stat])
        const bv = Number(statsB[stat])
        if (av > bv) {
          winner = 'a'
          points = 2 * (av - bv)
        } else if (bv > av) {
          winner = 'b'
          points = 2 * (bv - av)
        }
      } else if (BEATS[a] === b) {
        winner = 'a'
        points = 2 * Number(statsA[STAT_INDEX[a]])
      } else if (BEATS[b] === a) {
        winner = 'b'
        points = 2 * Number(statsB[STAT_INDEX[b]])
      }

      if (winner === 'a') total[0] += points
      if (winner === 'b') total[1] += points
      rounds.push({ a, b, winner, points })
    }

    const result = total[0] > total[1] ? 'a' : total[1] > total[0] ? 'b' : 'draw'
    return { start, rounds, total, result }
  }

  const hashSeed = (seed) => {
    if (typeof seed === 'number' && Number.isFinite(seed)) return seed >>> 0
    const text = String(seed)
    let h = 2166136261
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    return h >>> 0
  }

  const mulberry32 = (seed) => {
    let state = seed >>> 0
    return () => {
      state = (state + 0x6d2b79f5) >>> 0
      let t = state
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  /**
   * The nature's instinct, with exactly one slot replaced by a seeded random
   * move that differs from the instinct move in that slot.
   */
  function opponentPlan(natureKey, natures, seed) {
    const nature = Array.isArray(natures) ? natures.find((n) => n.key === natureKey) : null
    if (!nature) throw new Error(`unknown nature: ${String(natureKey)}`)
    const plan = Array.isArray(nature.instinct) ? nature.instinct.slice(0, 3) : null
    checkPlan(plan, 'instinct')

    const rnd = mulberry32(hashSeed(seed))
    const slot = Math.floor(rnd() * 3)
    const original = plan[slot]
    const options = MOVES.filter((move) => move !== original)
    plan[slot] = options[Math.floor(rnd() * options.length)]
    return plan
  }

  globalThis.Showdown = { play, opponentPlan, MOVES }
})()
