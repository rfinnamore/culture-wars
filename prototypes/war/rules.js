/* War fight rules: eight domains, one myth per species. Classic script; exports one global, War. No DOM, usable in Node. */
(function () {
  'use strict'

  /** Each domain beats two others and loses to two others. The reason is shown to players, so it has to make sense. */
  const DOMAINS = {
    flame: { name: 'Flame', beats: { root: 'Fire eats the forest', dream: 'Light ends the dream' } },
    deep: { name: 'Deep', beats: { flame: 'Water drowns fire', war: 'The sea swallows fleets' } },
    root: { name: 'Root', beats: { deep: 'Roots drink it dry', law: 'Roots split every courthouse' } },
    storm: { name: 'Storm', beats: { flame: 'Wind blows it out', deep: 'Storms churn the sea' } },
    hunger: { name: 'Hunger', beats: { root: 'It eats the harvest', war: 'Armies starve first' } },
    law: { name: 'Law', beats: { hunger: 'Every appetite is weighed', storm: 'The winds answer to someone' } },
    dream: { name: 'Dream', beats: { law: 'Dreams have no rules', hunger: 'You can’t eat a dream' } },
    war: { name: 'War', beats: { dream: 'Nobody sleeps through it', storm: 'Armies march in any weather' } }
  }

  /** First domain powers Strike, second powers Trick. Both count when it is hit. */
  const SPECIES = {
    omen: { domains: ['dream', 'flame'], myth: 'Foretold', text: 'It sees strong hits coming, so they only count as normal.' },
    ophan: { domains: ['law', 'storm'], myth: 'Eyes all round', text: 'When both pick the same move, it always wins the round, by at least 3.' },
    filament: { domains: ['flame', 'storm'], myth: 'Power surge', text: 'Its first win scores half again.' },
    talaria: { domains: ['storm', 'deep'], myth: 'Already gone', text: 'It starts 2 points further ahead, and losing never tires it.' },
    lerna: { domains: ['war', 'root'], myth: 'Two more heads', text: 'After losing a round, its next win scores half again.' },
    hart: { domains: ['root', 'dream'], myth: 'Never caught', text: 'No single round can score more than 12 against it.' },
    mandrake: { domains: ['root', 'deep'], myth: 'The scream', text: 'If it loses the fight, the winner is tired too.' },
    gaja: { domains: ['law', 'root'], myth: 'Obstacle', text: 'The first round it loses scores a third less.' },
    seraph: { domains: ['flame', 'law'], myth: 'Burning coal', text: 'All its strong hits count double.' },
    fafnir: { domains: ['hunger', 'flame'], myth: 'Compound interest', text: 'Each round it wins adds 4 to its next win.' },
    kraken: { domains: ['deep', 'war'], myth: 'Drag under', text: 'Winning the last round scores half again.' },
    ananta: { domains: ['deep', 'dream'], myth: 'Endless', text: 'It starts 3 points further ahead.' },
    sphinx: { domains: ['dream', 'hunger'], myth: 'Answer me', text: 'A move you repeat scores half against it.' },
    ammit: { domains: ['hunger', 'law'], myth: 'Weighed', text: 'When it’s behind, its wins score 3 more.' },
    sirocco: { domains: ['storm', 'war'], myth: 'Dry season', text: 'Block scores half against it.' },
    ares: { domains: ['war', 'hunger'], myth: 'Front foot', text: 'Its Strikes score 4 more.' }
  }

  const MOVES = ['strike', 'block', 'trick']
  const STAT = { strike: 0, block: 1, trick: 2 }
  const BEATS = { strike: 'trick', trick: 'block', block: 'strike' }
  const NET = { '-2': 0.6, '-1': 0.75, 0: 1, 1: 1.4, 2: 1.75 }
  /** Points the guard starts ahead, for fighting at home. The attacker gets to react, so it needs this to be fair. */
  const HOME = 9

  const domainOf = (species, move) => (move === 'strike' ? SPECIES[species].domains[0] : move === 'trick' ? SPECIES[species].domains[1] : null)

  /** How well a move lands on a species: { net, times, domain }. Block has no domain. */
  function edge(attacker, move, target) {
    const domain = domainOf(attacker, move)
    if (!domain) return { net: 0, times: 1, domain: null }
    const net = SPECIES[target].domains.reduce((n, d) => n + (DOMAINS[domain].beats[d] ? 1 : 0) - (DOMAINS[d].beats[domain] ? 1 : 0), 0)
    const times = target === 'omen' && net > 0 ? 1 : attacker === 'seraph' && net > 0 ? 2 : NET[net]
    return { net, times, domain }
  }

  /** Why a move lands well or badly, in words: [{ good, text }]. */
  function why(attacker, move, target) {
    const domain = domainOf(attacker, move); if (!domain) return []
    return SPECIES[target].domains.flatMap((d) => (DOMAINS[domain].beats[d] ? [{ good: true, text: DOMAINS[domain].beats[d] }] : DOMAINS[d].beats[domain] ? [{ good: false, text: DOMAINS[d].beats[domain] }] : []))
  }

  /** Points a move is worth if it wins, before myths that depend on the fight. */
  const worth = (me, move, foe) => Math.round(2 * me.stats[STAT[move]] * edge(me.species, move, foe.species).times)

  /** side = { species, stats: [might, guard, guile, nerve] }. Index 0 attacks, 1 guards. home = false for a tired guard. */
  function begin(attacker, guard, home = true) {
    const sides = [attacker, guard]
    return { sides, score: sides.map((s, i) => s.stats[3] + (s.species === 'ananta' ? 3 : s.species === 'talaria' ? 2 : 0) + (i && home ? HOME : 0)), won: [0, 0], lost: [0, 0], used: [[], []], rounds: [] }
  }

  /** Plays one round and returns a new state. Never changes the old one. */
  function step(state, attack, guard) {
    const moves = [attack, guard], { sides, score } = state, round = state.rounds.length
    if (round >= 3 || !moves.every((m) => MOVES.includes(m))) throw new Error('bad round')
    const values = moves.map((m, i) => worth(sides[i], m, sides[1 - i]))
    let winner = null, points = 0
    if (attack !== guard) { winner = BEATS[attack] === guard ? 0 : 1; points = values[winner] }
    else {
      const eyes = sides.findIndex((s) => s.species === 'ophan'), both = sides.every((s) => s.species === 'ophan')
      if (eyes >= 0 && !both) { winner = eyes; points = Math.max(3, values[eyes] - values[1 - eyes]) }
      else if (values[0] !== values[1]) { winner = values[0] > values[1] ? 0 : 1; points = Math.abs(values[0] - values[1]) }
    }
    const myths = []
    if (winner !== null) {
      const me = sides[winner].species, foe = sides[1 - winner].species, move = moves[winner]
      const say = (key) => myths.push(key)
      if (me === 'filament' && state.won[winner] === 0) { points *= 1.5; say('filament') }
      if (me === 'lerna' && state.rounds.length && state.rounds.at(-1).winner === 1 - winner) { points *= 1.5; say('lerna') }
      if (me === 'fafnir' && state.won[winner]) { points += 4 * state.won[winner]; say('fafnir') }
      if (me === 'kraken' && round === 2) { points *= 1.5; say('kraken') }
      if (me === 'ammit' && score[winner] < score[1 - winner]) { points += 3; say('ammit') }
      if (me === 'ares' && move === 'strike') { points += 4; say('ares') }
      if (foe === 'gaja' && state.lost[1 - winner] === 0) { points *= 0.67; say('gaja') }
      if (foe === 'sphinx' && state.used[winner].includes(move)) { points *= 0.5; say('sphinx') }
      if (foe === 'sirocco' && move === 'block') { points *= 0.5; say('sirocco') }
      if (foe === 'hart' && points > 12) { points = 12; say('hart') }
      points = Math.round(points)
    }
    const bump = (list, i, by) => list.map((v, k) => (k === i ? v + by : v))
    return {
      sides, score: winner === null ? score : bump(score, winner, points),
      won: winner === null ? state.won : bump(state.won, winner, 1), lost: winner === null ? state.lost : bump(state.lost, 1 - winner, 1),
      used: state.used.map((u, i) => [...u, moves[i]]), rounds: [...state.rounds, { moves, winner, points, myths }]
    }
  }

  /** After three rounds. A tie holds the hub. tired = which side needs rest. */
  function result(state) {
    if (state.rounds.length !== 3) throw new Error('not finished')
    const winner = state.score[0] > state.score[1] ? 0 : 1, loser = 1 - winner
    const tired = [false, false]
    if (state.sides[loser].species !== 'talaria') tired[loser] = true
    if (state.sides[loser].species === 'mandrake') tired[winner] = true
    return { winner, tired }
  }

  /** A guard plan is three moves, and at most two of them may be the same. That is what makes it readable. */
  const goodPlan = (plan) => Array.isArray(plan) && plan.length === 3 && plan.every((m) => MOVES.includes(m)) && new Set(plan).size > 1
  const PLANS = MOVES.flatMap((a) => MOVES.flatMap((b) => MOVES.map((c) => [a, b, c]))).filter(goodPlan)

  globalThis.War = { DOMAINS, SPECIES, HOME, MOVES, BEATS, STAT, PLANS, edge, why, worth, begin, step, result, goodPlan, domainOf }
})()
