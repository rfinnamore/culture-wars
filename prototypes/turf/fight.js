/* Turf war fights: the war prototype's types and moves, plus tiers, ground, honest tells, exact odds and a reason for every result.
   Classic script; needs War (../war/rules.js); exports one global, Fight. No DOM, usable in Node. */
(function () {
  'use strict'
  const War = globalThis.War, MOVES = War.MOVES, WINS_OVER = { strike: 2, trick: 1, block: 0 }

  /** Rarer hits harder, scores more and rests longer. boost = how many of its best stats go up by one. rest = extra days off. legend = where its legend starts. */
  const TIERS = {
    common: { name: 'Common', boost: 0, rest: 0, legend: 1, price: 60 },
    rare: { name: 'Rare', boost: 1, rest: 1, legend: 2, price: 110 },
    epic: { name: 'Epic', boost: 2, rest: 1, legend: 3, price: 180 },
    crown: { name: 'Crown', boost: 4, rest: 2, legend: 4, price: 300 }
  }
  /** Points a guard starts ahead: fresh in its own habitat, fresh anywhere else, tired, or wild. Home is worth about one won round. */
  const EDGE = { home: 18, away: 12, tired: 6, wild: 8 }

  /**
   * The guard gives itself away before the last round only, counted from 0. With a tell every round a good attacker beat a fresh guard at
   * home 72% of the time, so nobody would have guarded.
   */
  const TELL_ROUND = 2

  /** Myths whose old wording no longer fits, because tiredness now depends on rarity. */
  const MYTHS = { talaria: 'It starts 2 points further ahead, and losing a march costs it no extra rest.', mandrake: 'If it loses, the winner is tired for a day longer.' }
  const myth = (species) => ({ name: War.SPECIES[species].myth, text: MYTHS[species] || War.SPECIES[species].text })

  /** Stats with the tier counted in. Ties go to the earlier stat, so the same creature always gets the same numbers. */
  function strong(stats, tier) {
    const order = [0, 1, 2, 3].sort((a, b) => stats[b] - stats[a] || a - b).slice(0, TIERS[tier].boost)
    return stats.map((v, i) => v + (order.includes(i) ? 1 : 0))
  }

  /** side = { species, stats } with the tier already in the stats. edge = points the guard starts ahead. */
  function begin(attacker, guard, edge) {
    const s = War.begin(attacker, guard, false)
    return { ...s, score: [s.score[0], s.score[1] + edge] }
  }

  /** An honest tell: one of the two moves the guard is NOT about to make. */
  const tell = (move, random) => { const not = MOVES.filter((m) => m !== move); return not[Math.floor(random() * 2)] }

  /**
   * Days before each side can work again, counted from today: 1 = ready tomorrow. tiers = [attacker, guard].
   * Marching always tires, and losing a march costs a day more. A guard that holds is not tired at all.
   */
  function rest(state, tiers) {
    const lost = state.score[0] > state.score[1] ? 1 : 0, who = state.sides.map((x) => x.species)
    return [0, 1].map((i) => {
      const own = i === 1 && lost === 0 ? 0 : 1 + TIERS[tiers[i]].rest + (i === 0 && lost === 0 && who[i] !== 'talaria' ? 1 : 0)
      return own + (i !== lost && who[lost] === 'mandrake' ? 1 : 0)
    })
  }

  // --- exact odds ----------------------------------------------------------------------------------------------------
  // The same sums as War.step on plain numbers, because the bots ask thousands of times a season. test_fight.mjs holds the two together.

  function pair(attacker, guard) {
    const sides = [attacker, guard]
    return { who: sides.map((s) => s.species), v: sides.map((s, i) => MOVES.map((m) => War.worth(s, m, sides[1 - i]))) }
  }
  const beats = (a, b) => (a === 0 && b === 2) || (a === 2 && b === 1) || (a === 1 && b === 0)

  /** Signed points for one round: above 0 to the attacker. wins = rounds won so far, last = who won the last round, used = moves already played, as bits. */
  function swing(p, round, diff, wins, last, used, a, g) {
    let w, pts
    if (a !== g) { w = beats(a, g) ? 0 : 1; pts = p.v[w][w ? g : a] }
    else {
      const eyes = p.who[0] === 'ophan' ? 0 : 1, one = (p.who[0] === 'ophan') !== (p.who[1] === 'ophan'), x = p.v[0][a], y = p.v[1][g]
      if (one) { w = eyes; pts = Math.max(3, eyes ? y - x : x - y) }
      else if (x !== y) { w = x > y ? 0 : 1; pts = Math.abs(x - y) }
      else return 0
    }
    const me = p.who[w], foe = p.who[1 - w], move = w ? g : a, behind = w ? diff > 0 : diff < 0
    if (me === 'filament' && !wins[w]) pts *= 1.5
    if (me === 'lerna' && round && last === 1 - w) pts *= 1.5
    if (me === 'fafnir') pts += 4 * wins[w]
    if (me === 'kraken' && round === 2) pts *= 1.5
    if (me === 'ammit' && behind) pts += 3
    if (me === 'ares' && move === 0) pts += 4
    if (foe === 'gaja' && !wins[w]) pts *= 0.67
    if (foe === 'sphinx' && used[w] & (1 << move)) pts *= 0.5
    if (foe === 'sirocco' && move === 1) pts *= 0.5
    if (foe === 'hart' && pts > 12) pts = 12
    pts = Math.round(pts)
    return w ? -pts : pts
  }

  /** Plan weights as a tree: tree[a][b][c]. */
  function tree(plans, weights) {
    const t = [0, 1, 2].map(() => [0, 1, 2].map(() => [0, 0, 0]))
    plans.forEach((q, i) => { t[MOVES.indexOf(q[0])][MOVES.indexOf(q[1])][MOVES.indexOf(q[2])] += weights ? weights[i] : 1 })
    return t
  }
  const sum = (t) => (typeof t === 'number' ? t : t.reduce((n, x) => n + sum(x), 0))

  /** For each of my moves and each move the guard may make: weight times my chance of winning from there. */
  function grid(p, round, diff, wins, last, used, t) {
    return [0, 1, 2].map((a) => [0, 1, 2].map((g) => {
      const w = sum(t[g]); if (!w) return 0
      const s = swing(p, round, diff, wins, last, used, a, g), d = diff + s
      if (round === 2) return d > 0 ? w : 0
      return value(p, round + 1, d, s > 0 ? [wins[0] + 1, wins[1]] : s < 0 ? [wins[0], wins[1] + 1] : wins, s > 0 ? 0 : s < 0 ? 1 : null, [used[0] | (1 << a), used[1] | (1 << g)], t[g])
    }))
  }
  /** Weight times chance with best play. Only the last round comes with a tell. */
  function value(p, round, diff, wins, last, used, t) {
    const c = grid(p, round, diff, wins, last, used, t)
    if (round !== TELL_ROUND) return Math.max(...c.map((row) => row[0] + row[1] + row[2]))
    let total = 0
    for (let no = 0; no < 3; no++) total += Math.max(...c.map((row) => row.reduce((n, x, g) => n + (g === no ? 0 : x / 2), 0)))
    return total
  }

  /** How likely each plan is, for somebody who knows the guard's habit: plans one move away from it are three times as common. */
  const habit = (instinct) => War.PLANS.map((q) => (instinct && q.filter((m, i) => m !== instinct[i]).length <= 1 ? 3 : 1))

  /** Chance that the attacker wins with best play. */
  function odds(attacker, guard, edge, instinct) {
    const s = begin(attacker, guard, edge).score, w = habit(instinct)
    return value(pair(attacker, guard), 0, s[0] - s[1], [0, 0], null, [0, 0], tree(War.PLANS, w)) / w.reduce((n, x) => n + x, 0)
  }

  /** Each move's chance of winning the whole fight from here, best first: [{ move, chance }]. no = the move the tell rules out, or null. */
  function advise(state, no, instinct) {
    const round = state.rounds.length, w = habit(instinct), done = state.rounds.map((r) => r.moves[1])
    const plans = War.PLANS.map((q, i) => [q, w[i]]).filter(([q]) => done.every((m, i) => q[i] === m))
    let t = tree(plans.map((x) => x[0]), plans.map((x) => x[1])); for (const m of done) t = t[MOVES.indexOf(m)]
    const bits = (list) => list.reduce((n, m) => n | (1 << MOVES.indexOf(m)), 0), c = state.rounds.at(-1)
    const cells = grid(pair(...state.sides), round, state.score[0] - state.score[1], state.won, c ? c.winner : null, state.used.map(bits), t), skip = MOVES.indexOf(no)
    const weight = [0, 1, 2].reduce((n, g) => n + (g === skip ? 0 : sum(t[g])), 0) || 1
    return cells.map((row, a) => ({ move: MOVES[a], chance: row.reduce((n, x, g) => n + (g === skip ? 0 : x), 0) / weight })).sort((x, y) => y.chance - x.chance)
  }

  // --- why it went that way --------------------------------------------------------------------------------------------
  const NAME = { strike: 'Strike', block: 'Block', trick: 'Trick' }

  /** Two short sentences after a finished fight: what decided it, and what would have changed it. names = [attacker, guard]. edge as in begin. */
  function explain(state, names, edge) {
    const won = state.score[0] > state.score[1] ? 0 : 1, big = state.rounds.map((r, i) => ({ ...r, i })).filter((r) => r.winner === won).sort((a, b) => b.points - a.points)[0]
    const lead = edge && won === 1 && (!big || big.points <= edge)
    let first
    if (!big) first = `Nobody pulled ahead, so the head start decided it: ${names[won]} began ${Math.abs(begin(state.sides[0], state.sides[1], edge).score.reduce((x, y) => x - y))} in front.`
    else if (lead) first = `${names[1]} started ${edge} ahead, and that was enough.`
    else {
      const move = big.moves[won], why = War.why(state.sides[won].species, move, state.sides[1 - won].species).find((x) => x.good)
      first = `Round ${big.i + 1} decided it: ${NAME[move]} scored ${big.points} for ${names[won]}.${why ? ` ${why.text}.` : ''}`
    }
    if (won === 0) return { decided: first, instead: null }
    const start = begin(state.sides[0], state.sides[1], edge), mine = state.rounds.map((r) => r.moves[0]), theirs = state.rounds.map((r) => r.moves[1])
    const run = (list) => { const s = list.reduce((x, m, i) => War.step(x, m, theirs[i]), start); return s.score[0] - s.score[1] }
    let best = null
    for (let i = 0; i < 3; i++) for (const m of MOVES) if (m !== mine[i]) { const gap = run(mine.map((x, k) => (k === i ? m : x))); if (gap > 0 && (!best || gap > best.gap)) best = { i, m, gap } }
    return { decided: first, instead: best ? `${NAME[best.m]} in round ${best.i + 1} would have won it.` : 'No single move would have turned it. Send somebody else.' }
  }

  globalThis.Fight = { TIERS, EDGE, TELL_ROUND, myth, strong, begin, tell, rest, odds, advise, explain, habit }
})()
