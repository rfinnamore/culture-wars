/* War prototype engine. Classic script; sets globalThis.createWar and globalThis.WarBot. No DOM. */
(function () {
  'use strict'

  const War = globalThis.War
  const MOVES = War.MOVES
  const PLANS = War.PLANS
  const goodPlan = War.goodPlan

  const DAYS = 7
  const START_TOKENS = 120
  const CLAIM_COST = 60
  const CLAIM_SELLER = 57
  const WALL_COST = 25
  const HUB_INCOME = 15
  const HUB_POINTS = 2
  const PRICES = { common: 50, rare: 70, epic: 90, crown: 120 }

  const EDGES = [
    ['london', 'paris'], ['london', 'berlin'], ['paris', 'madrid'], ['paris', 'berlin'],
    ['paris', 'rome'], ['madrid', 'rome'], ['berlin', 'rome'], ['berlin', 'moscow'],
    ['berlin', 'istanbul'], ['rome', 'istanbul'], ['moscow', 'istanbul'], ['rome', 'cairo'],
    ['istanbul', 'cairo']
  ]

  const HUBS = [
    ['london', 'London', 'neon-grid', 'me'],
    ['paris', 'Paris', 'canopy', 'me'],
    ['madrid', 'Madrid', 'solar-dunes', 'me'],
    ['moscow', 'Moscow', 'geothermal', 'red'],
    ['istanbul', 'Istanbul', 'canopy', 'red'],
    ['cairo', 'Cairo', 'solar-dunes', 'red'],
    ['berlin', 'Berlin', 'neon-grid', null],
    ['rome', 'Rome', 'canopy', null]
  ]

  function makeRng(seed) {
    let a = (Number(seed) >>> 0) || 0x9e3779b9
    return function () {
      a |= 0
      a = (a + 0x6d2b79f5) | 0
      let t = Math.imul(a ^ (a >>> 15), 1 | a)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  function fail(error) {
    return { ok: false, error }
  }

  function ok(message) {
    return { ok: true, message }
  }

  function createWar(founders, manifest, seed) {
    const rng = makeRng(seed)
    const natures = new Map((manifest && manifest.natures ? manifest.natures : []).map((n) => [n.key, n]))
    const founderList = Array.isArray(founders) ? founders : (founders && founders.founders) || []

    const state = {
      day: 1,
      days: DAYS,
      over: false,
      winner: null,
      tokens: { me: START_TOKENS, red: START_TOKENS },
      points: { me: 0, red: 0 },
      creatures: {},
      hubs: {},
      edges: EDGES.map((e) => e.slice()),
      fight: null,
      report: [],
      tally: {
        attacks: 0,
        attacksWon: 0,
        defences: 0,
        defencesWon: 0,
        scouts: 0,
        guardsBought: 0,
        guardsLost: 0,
        moves: { strike: 0, block: 0, trick: 0 }
      }
    }

    const adjacency = new Map()
    for (const [slug] of HUBS) adjacency.set(slug, new Set())
    for (const [a, b] of EDGES) {
      if (adjacency.has(a)) adjacency.get(a).add(b)
      if (adjacency.has(b)) adjacency.get(b).add(a)
    }

    // --- set-up ---------------------------------------------------------
    function pickPlan(c) {
      const nature = natures.get(c.nature)
      const instinct = nature && nature.instinct
      if (instinct && rng() < 0.6) {
        for (let tries = 0; tries < 24; tries++) {
          const i = Math.floor(rng() * 3)
          const alternatives = MOVES.filter((m) => m !== instinct[i])
          const replacement = alternatives[Math.floor(rng() * alternatives.length)]
          const plan = instinct.slice()
          plan[i] = replacement
          if (goodPlan(plan)) return plan
        }
      }
      return PLANS[Math.floor(rng() * PLANS.length)].slice()
    }

    const speciesKeys = Object.keys(War.SPECIES)
    const chosen = speciesKeys.map((species) => {
      const options = founderList.filter((f) => f.species === species)
      if (options.length === 0) return null
      return options[Math.floor(rng() * options.length)]
    }).filter(Boolean)

    for (let i = chosen.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      const tmp = chosen[i]
      chosen[i] = chosen[j]
      chosen[j] = tmp
    }

    chosen.forEach((f, i) => {
      const id = 'w' + (i + 1)
      const owner = i < 4 ? 'me' : i < 8 ? 'red' : i < 10 ? 'wild' : null
      state.creatures[id] = {
        id,
        species: f.species,
        name: f.name,
        nature: f.nature,
        parts: f.parts,
        mutation: f.mutation,
        stats: Array.isArray(f.stats) ? f.stats.slice() : f.stats,
        owner,
        price: PRICES[f.rarity] !== undefined ? PRICES[f.rarity] : 50,
        post: null,
        plan: null,
        spent: false,
        rested: 1,
        known: [null, null, null],
        hand: null
      }
    })

    for (const [slug, name, biome, owner] of HUBS) {
      state.hubs[slug] = {
        slug,
        name,
        biome,
        owner,
        walls: owner ? 2 : 1,
        guard: null,
        open: null
      }
    }

    const redCreatures = Object.values(state.creatures).filter((c) => c.owner === 'red')
    const redHubs = Object.values(state.hubs).filter((h) => h.owner === 'red')
    redHubs.forEach((hub, i) => {
      const c = redCreatures[i]
      if (!c) return
      c.post = hub.slug
      c.plan = pickPlan(c)
      hub.guard = c.id
    })

    const wildCreatures = Object.values(state.creatures).filter((c) => c.owner === 'wild')
    const neutralHubs = Object.values(state.hubs).filter((h) => h.owner === null)
    neutralHubs.forEach((hub, i) => {
      const c = wildCreatures[i]
      if (!c) return
      c.post = hub.slug
      c.plan = pickPlan(c)
      hub.guard = c.id
    })

    // --- shared helpers -------------------------------------------------
    const isTired = (c) => state.day < c.rested

    const get = {
      ready(owner) {
        return Object.values(state.creatures).filter((c) => c.owner === owner && !c.post && !c.spent && !isTired(c))
      },
      tired(id) {
        const c = state.creatures[id]
        return c ? isTired(c) : false
      },
      mine() {
        return Object.values(state.creatures).filter((c) => c.owner === 'me')
      },
      reach(owner) {
        const out = []
        const seen = new Set()
        for (const h of Object.values(state.hubs)) {
          if (h.owner !== owner) continue
          for (const nb of adjacency.get(h.slug) || []) {
            if (seen.has(nb)) continue
            const target = state.hubs[nb]
            if (target && target.owner !== owner) {
              seen.add(nb)
              out.push(nb)
            }
          }
        }
        return out.sort()
      },
      canReach(owner, slug) {
        return get.reach(owner).includes(slug)
      },
      view(id) {
        const c = state.creatures[id]
        if (!c) return null
        return {
          ...c,
          stats: Array.isArray(c.stats) ? c.stats.slice() : c.stats,
          plan: c.owner === 'me' && c.plan ? c.plan.slice() : null,
          known: c.known ? c.known.slice() : [null, null, null]
        }
      },
      candidates(id) {
        const c = state.creatures[id]
        if (!c) return []
        const handKey = c.hand ? c.hand.slice().sort().join(',') : null
        return PLANS.filter((plan) => {
          if (c.hand && plan.slice().sort().join(',') !== handKey) return false
          for (let i = 0; i < 3; i++) {
            if (c.known && c.known[i] && plan[i] !== c.known[i]) return false
          }
          return true
        })
      }
    }

    function shuffle(list) {
      const a = list.slice()
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1))
        const tmp = a[i]
        a[i] = a[j]
        a[j] = tmp
      }
      return a
    }

    function resettleGuard(guard) {
      if (!guard.post) return
      const plan = shuffle(guard.plan)
      guard.plan = plan
      guard.known = [null, null, null]
      guard.hand = plan.slice().sort()
    }

    function readyError(c) {
      if (c.post) return `${c.name} is already guarding ${state.hubs[c.post].name}.`
      if (isTired(c)) return `${c.name} is tired until day ${c.rested}.`
      if (c.spent) return `${c.name} has already worked today.`
      return null
    }

    function settleFight(fight) {
      const res = War.result(fight.s)
      const attacker = state.creatures[fight.attacker]
      const guard = state.creatures[fight.guard]
      const hub = state.hubs[fight.hub]

      if (res.tired[0]) attacker.rested = Math.max(attacker.rested, state.day + 2)
      if (res.tired[1]) guard.rested = Math.max(guard.rested, state.day + 2)

      if (res.winner === 0) {
        if (attacker.owner === 'me' || attacker.owner === 'red') state.points[attacker.owner] += 1
        state.tally.attacksWon += 1
      } else {
        if (guard.owner === 'me' || guard.owner === 'red') state.points[guard.owner] += 1
        state.tally.defencesWon += 1
      }

      if (res.winner === 0) {
        hub.walls = Math.max(0, hub.walls - 1)
        if (hub.walls === 0) {
          hub.open = attacker.owner
          if (hub.guard === guard.id) hub.guard = null
          if (guard.owner === 'wild') guard.owner = null
          guard.post = null
          guard.plan = null
          guard.known = [null, null, null]
          guard.hand = null
          state.tally.guardsLost += 1
        } else {
          resettleGuard(guard)
        }
      } else {
        resettleGuard(guard)
      }

      fight.result = res
      fight.done = true
    }

    // --- actions --------------------------------------------------------
    function claimFor(side, slug, forced) {
      const hub = state.hubs[slug]
      if (!hub) return fail('That hub does not exist.')
      if (hub.open === null) return fail('That hub is not open.')
      if (!forced && hub.open !== side) return fail('That hub is not open to you.')
      if (state.tokens[side] < CLAIM_COST) {
        return fail(`You need ${CLAIM_COST - state.tokens[side]} more Tokens.`)
      }
      const oldOwner = hub.owner
      state.tokens[side] -= CLAIM_COST
      if (oldOwner === 'me' || oldOwner === 'red') state.tokens[oldOwner] += CLAIM_SELLER
      hub.owner = side
      hub.walls = 1
      hub.open = null
      if (hub.guard) {
        const oldGuard = state.creatures[hub.guard]
        if (oldGuard) {
          oldGuard.post = null
          oldGuard.plan = null
          oldGuard.known = [null, null, null]
          oldGuard.hand = null
        }
      }
      hub.guard = null
      return ok(`${hub.name} is yours.`)
    }

    function postAction(side, id, slug, plan) {
      const c = state.creatures[id]
      if (!c) return fail('That creature does not exist.')
      if (c.owner !== side) return fail('That creature is not yours.')
      const hub = state.hubs[slug]
      if (!hub) return fail('That hub does not exist.')
      if (hub.owner !== side) return fail('That hub is not yours.')
      if (hub.open !== null) return fail('That hub is open.')
      if (!goodPlan(plan)) return fail('Pick at least two different moves.')
      const err = readyError(c)
      if (err) return fail(err)
      if (hub.guard) {
        const old = state.creatures[hub.guard]
        if (old) {
          old.post = null
          old.plan = null
          old.known = [null, null, null]
          old.hand = null
        }
      }
      hub.guard = c.id
      c.post = slug
      c.plan = plan.slice()
      c.known = [null, null, null]
      c.hand = null
      return ok(`${c.name} now guards ${hub.name}.`)
    }

    function unpostAction(side, id) {
      const c = state.creatures[id]
      if (!c) return fail('That creature does not exist.')
      if (c.owner !== side) return fail('That creature is not yours.')
      if (!c.post) return fail(`${c.name} is not guarding a hub.`)
      const hub = state.hubs[c.post]
      if (hub && hub.guard === c.id) hub.guard = null
      c.post = null
      c.plan = null
      c.known = [null, null, null]
      c.hand = null
      return ok(`${c.name} leaves its post.`)
    }

    function setPlanAction(side, id, plan) {
      const c = state.creatures[id]
      if (!c) return fail('That creature does not exist.')
      if (c.owner !== side) return fail('That creature is not yours.')
      if (!goodPlan(plan)) return fail('Pick at least two different moves.')
      c.plan = plan.slice()
      c.known = [null, null, null]
      c.hand = null
      return ok(`${c.name} changes its plan.`)
    }

    function wallAction(side, slug) {
      const hub = state.hubs[slug]
      if (!hub) return fail('That hub does not exist.')
      if (hub.owner !== side) return fail('That hub is not yours.')
      if (hub.walls >= 3) return fail('That hub already has three walls.')
      if (state.tokens[side] < WALL_COST) {
        return fail(`You need ${WALL_COST - state.tokens[side]} more Tokens.`)
      }
      state.tokens[side] -= WALL_COST
      hub.walls += 1
      return ok(`${hub.name} now has ${hub.walls} walls.`)
    }

    function scoutAction(side, id, slug) {
      const c = state.creatures[id]
      if (!c) return fail('That creature does not exist.')
      if (c.owner !== side) return fail('That creature is not yours.')
      const err = readyError(c)
      if (err) return fail(err)
      const hub = state.hubs[slug]
      if (!hub) return fail('That hub does not exist.')
      if (!get.canReach(side, slug)) return fail('That hub is out of reach.')
      if (!hub.guard) return fail('That hub has no guard.')
      const guard = state.creatures[hub.guard]
      const unknown = [0, 1, 2].filter((i) => guard.known[i] === null)
      if (guard.known.filter(Boolean).length >= 2 || unknown.length === 0) {
        return fail('That guard has already been scouted twice.')
      }
      const idx = unknown[Math.floor(rng() * unknown.length)]
      guard.known[idx] = guard.plan[idx]
      c.spent = true
      state.tally.scouts += 1
      return ok(`${c.name} sees ${guard.name} use ${guard.plan[idx]} in round ${idx + 1}.`)
    }

    function attackAction(side, id, slug) {
      const c = state.creatures[id]
      if (!c) return fail('That creature does not exist.')
      if (c.owner !== side) return fail('That creature is not yours.')
      const hub = state.hubs[slug]
      if (!hub) return fail('That hub does not exist.')
      if (!get.canReach(side, slug)) return fail('That hub is out of reach.')
      if (hub.open !== null) return fail('That hub is already open.')
      const err = readyError(c)
      if (err) return fail(err)

      c.spent = true
      state.tally.attacks += 1

      if (!hub.guard) {
        if (hub.walls > 0) hub.walls -= 1
        if (hub.walls === 0) hub.open = side
        state.tally.attacksWon += 1
        return ok(`${c.name} knocks a wall off ${hub.name}.`)
      }

      const guard = state.creatures[hub.guard]
      const home = !isTired(guard)
      state.fight = {
        hub: slug,
        attacker: c.id,
        guard: guard.id,
        s: War.begin(
          { species: c.species, stats: c.stats },
          { species: guard.species, stats: guard.stats },
          home
        ),
        done: false,
        result: null
      }
      state.tally.defences += 1
      return ok(`${c.name} attacks ${hub.name}.`)
    }

    function moveAction(side, move) {
      const fight = state.fight
      if (!fight) return fail('There is no fight.')
      if (fight.done) return fail('The fight is over.')
      if (!MOVES.includes(move)) return fail('Pick strike, block or trick.')
      const attacker = state.creatures[fight.attacker]
      if (attacker.owner !== side) return fail('That is not your fight.')
      const guard = state.creatures[fight.guard]
      const round = fight.s.rounds.length
      const guardMove = guard.plan[round]
      fight.s = War.step(fight.s, move, guardMove)
      state.tally.moves[move] += 1
      if (fight.s.rounds.length === 3) settleFight(fight)
      return ok('Round played.')
    }

    function finishAction(side) {
      const fight = state.fight
      if (!fight) return fail('There is no fight.')
      if (!fight.done) return fail('The fight is not over yet.')
      const attacker = state.creatures[fight.attacker]
      if (attacker.owner !== side) return fail('That is not your fight.')
      state.fight = null
      return ok('The fight is over.')
    }

    function buyAction(side, id, maxPrice) {
      const c = state.creatures[id]
      if (!c) return fail('That creature does not exist.')
      if (c.owner === side) return fail('You already own that creature.')
      if (c.owner === 'wild') return fail('A wild creature cannot be bought.')
      if (maxPrice !== undefined) {
        if (!Number.isFinite(maxPrice) || c.price > maxPrice) {
          return fail('The price changed. Check it again.')
        }
      }
      const price = c.price
      if (state.tokens[side] < price) {
        return fail(`You need ${price - state.tokens[side]} more Tokens.`)
      }
      const oldOwner = c.owner
      if (c.post) {
        const hub = state.hubs[c.post]
        if (hub && hub.guard === c.id) hub.guard = null
        state.tally.guardsBought += 1
        state.tally.guardsLost += 1
      }
      state.tokens[side] -= price
      if (oldOwner === 'me' || oldOwner === 'red') {
        state.tokens[oldOwner] += Math.floor((price * 95) / 100)
      }
      c.owner = side
      c.post = null
      c.plan = null
      c.known = [null, null, null]
      c.hand = null
      c.spent = true
      c.price = Math.ceil((price * 125) / 100)
      return ok(`${c.name} is yours.`)
    }

    function endDayAction() {
      state.report = []
      WarBot.night(war, 'red')

      for (const hub of Object.values(state.hubs)) {
        if (hub.owner === 'me') state.points.me += HUB_POINTS
        else if (hub.owner === 'red') state.points.red += HUB_POINTS
      }

      if (state.day >= state.days) {
        state.over = true
        state.winner = state.points.me > state.points.red
          ? 'me'
          : state.points.red > state.points.me ? 'red' : 'draw'
      } else {
        state.day += 1
        for (const c of Object.values(state.creatures)) c.spent = false
        for (const hub of Object.values(state.hubs)) {
          if (hub.owner === 'me') state.tokens.me += HUB_INCOME
          else if (hub.owner === 'red') state.tokens.red += HUB_INCOME
        }
      }
      return ok('The night passes.')
    }

    function apply(side, name, args) {
      if (state.over) return fail('The war is over.')
      if (state.fight && name !== 'move' && name !== 'finish') {
        return fail('Finish the fight first.')
      }
      switch (name) {
        case 'post':
          return postAction(side, args[0], args[1], args[2])
        case 'unpost':
          return unpostAction(side, args[0])
        case 'setPlan':
          return setPlanAction(side, args[0], args[1])
        case 'wall':
          return wallAction(side, args[0])
        case 'scout':
          return scoutAction(side, args[0], args[1])
        case 'attack':
          return attackAction(side, args[0], args[1])
        case 'move':
          return moveAction(side, args[0])
        case 'finish':
          return finishAction(side)
        case 'claim':
          return claimFor(side, args[0], false)
        case 'buy':
          return buyAction(side, args[0], args[1])
        case 'endDay':
          return endDayAction()
        default:
          return fail('Unknown action.')
      }
    }

    const war = {
      state,
      get,
      act(name, ...args) {
        return apply('me', name, args)
      }
    }

    Object.defineProperty(war, '_internals', {
      enumerable: false,
      value: {
        rng,
        natures,
        planFor: pickPlan,
        act: (side, name, ...args) => apply(side, name, args),
        claimFor,
        settleSide: side => side === 'me' ? 'red' : 'me'
      }
    })

    return war
  }

  // --- bot helpers ------------------------------------------------------

  function instinctOf(war, creature) {
    const natures = war._internals.natures
    const nature = natures && creature ? natures.get(creature.nature) : null
    return nature && Array.isArray(nature.instinct) ? nature.instinct : null
  }

  function planWeight(war, guard, plan) {
    const instinct = instinctOf(war, guard)
    if (!instinct) return 1
    let diff = 0
    for (let i = 0; i < 3; i++) if (plan[i] !== instinct[i]) diff += 1
    return diff <= 1 ? 3 : 1
  }

  function candidateWeights(war, guardId) {
    const guard = war.state.creatures[guardId]
    const plans = war.get.candidates(guardId)
    const weights = plans.map((plan) => planWeight(war, guard, plan))
    return { plans, weights }
  }

  function allSequences(length) {
    if (length <= 0) return [[]]
    let out = [[]]
    for (let n = 0; n < length; n++) {
      const next = []
      for (const seq of out) for (const m of MOVES) next.push([...seq, m])
      out = next
    }
    return out
  }

  function weightedWinProbability(s, plans, weights, seq) {
    let total = 0
    let weightSum = 0
    for (let i = 0; i < plans.length; i++) {
      const plan = plans[i]
      let cur = s
      for (let k = 0; k < seq.length; k++) {
        const round = cur.rounds.length
        cur = War.step(cur, seq[k], plan[round])
      }
      const won = War.result(cur).winner === 0 ? 1 : 0
      total += won * weights[i]
      weightSum += weights[i]
    }
    return weightSum ? total / weightSum : 0
  }

  function bestMove(war, fight) {
    const guard = war.state.creatures[fight.guard]
    const plans = war.get.candidates(guard.id)
    if (!plans.length) return MOVES[0]
    const weights = plans.map((plan) => planWeight(war, guard, plan))
    const round = fight.s.rounds.length
    if (round >= 3) return MOVES[0]
    let bestScore = -Infinity
    let best = MOVES[0]
    for (const move of MOVES) {
      let total = 0
      let weightSum = 0
      for (let i = 0; i < plans.length; i++) {
        const next = War.step(fight.s, move, plans[i][round])
        const r = next.rounds[next.rounds.length - 1]
        const value = r.winner === 0 ? 1 : 0
        total += value * weights[i]
        weightSum += weights[i]
      }
      const score = weightSum ? total / weightSum : 0
      if (score > bestScore) {
        bestScore = score
        best = move
      }
    }
    return best
  }

  function chance(war, attackerId, slug) {
    const state = war.state
    const attacker = state.creatures[attackerId]
    const hub = state.hubs[slug]
    if (!attacker || !hub) return 0
    if (!hub.guard) return 1
    const guard = state.creatures[hub.guard]
    const plans = war.get.candidates(guard.id)
    if (!plans.length) return 0
    const weights = plans.map((plan) => planWeight(war, guard, plan))
    const home = !(state.day < guard.rested)
    const s = War.begin(
      { species: attacker.species, stats: attacker.stats },
      { species: guard.species, stats: guard.stats },
      home
    )
    let bestScore = -1
    for (const seq of allSequences(3)) {
      const score = weightedWinProbability(s, plans, weights, seq)
      if (score > bestScore) bestScore = score
    }
    return Math.max(0, Math.min(1, bestScore))
  }

  function pushReport(state, entry) {
    state.report.push(entry)
  }

  const WarBot = {
    chance,

    night(war, side) {
      const state = war.state
      if (!state || state.over) return
      const internals = war._internals
      const other = side === 'me' ? 'red' : 'me'
      const act = (name, ...args) => internals.act(side, name, ...args)
      const report = (entry) => pushReport(state, entry)

      // 1. Claim open hubs, and settle those left open to the other side.
      for (const hub of Object.values(state.hubs)) {
        if (hub.open === null) continue
        if (hub.open === side) {
          if (war.get.canReach(side, hub.slug) && state.tokens[side] >= CLAIM_COST) {
            const name = hub.name
            const res = act('claim', hub.slug)
            if (res.ok) {
              report({ kind: 'claim', side, hub: hub.slug, text: `${side === 'me' ? 'You' : 'Red'} claimed ${name}.` })
            }
          } else {
            hub.open = null
            hub.walls = Math.max(1, hub.walls)
          }
        }
      }

      // 2. Buy at most one creature, keeping 40 Tokens.
      {
        const ownCount = Object.values(state.creatures).filter((c) => c.owner === side).length
        const affordable = (c) => state.tokens[side] - c.price >= 40
        let pick = null
        if (internals.rng() < 1 / 3) {
          const targets = []
          for (const slug of war.get.reach(side)) {
            const hub = state.hubs[slug]
            if (!hub || hub.owner !== other || !hub.guard) continue
            const c = state.creatures[hub.guard]
            if (c && c.owner === other && affordable(c)) targets.push(c)
          }
          if (targets.length) pick = targets[Math.floor(internals.rng() * targets.length)]
        }
        if (!pick && ownCount < 6) {
          const free = Object.values(state.creatures)
            .filter((c) => c.owner === null && affordable(c))
            .sort((a, b) => b.price - a.price || a.id.localeCompare(b.id))
          if (free.length) pick = free[0]
        }
        if (pick) {
          const name = pick.name
          const price = pick.price
          const res = act('buy', pick.id)
          if (res.ok) {
            report({ kind: 'buy', side, attacker: pick.id, text: `${side === 'me' ? 'You' : 'Red'} bought ${name} for ${price} Tokens.` })
          }
        }
      }

      // 3. Post ready creatures on unguarded hubs, keeping at least one free to attack.
      {
        const ready = war.get.ready(side).slice()
        const enemyHubs = new Set(Object.values(state.hubs).filter((h) => h.owner === other).map((h) => h.slug))
        const nearEnemy = (hub) => {
          for (const nb of adjacencyOf(war).get(hub.slug) || []) if (enemyHubs.has(nb)) return true
          return false
        }
        const unguarded = Object.values(state.hubs)
          .filter((h) => h.owner === side && h.guard === null)
          .sort((a, b) => (nearEnemy(b) ? 1 : 0) - (nearEnemy(a) ? 1 : 0) || a.slug.localeCompare(b.slug))
        const canPost = Math.max(0, ready.length - 1)
        let posted = 0
        for (const hub of unguarded) {
          if (posted >= canPost) break
          const c = ready[posted]
          if (!c) break
          const plan = internals.planFor(c)
          const res = act('post', c.id, hub.slug, plan)
          if (res.ok) {
            posted += 1
            if (side === 'me') {
              report({ kind: 'post', side, hub: hub.slug, attacker: c.id, text: `${c.name} guards ${hub.name}.` })
            }
          }
        }
        // New plans for all its guards.
        for (const hub of Object.values(state.hubs)) {
          if (hub.owner !== side || !hub.guard) continue
          const guard = state.creatures[hub.guard]
          if (!guard || guard.owner !== side) continue
          act('setPlan', guard.id, internals.planFor(guard))
        }
      }

      // 4. Add a wall where walls are 0 or 1, keeping 60 Tokens.
      {
        for (const hub of Object.values(state.hubs)) {
          if (hub.owner !== side) continue
          if (hub.walls > 1) continue
          if (state.tokens[side] - WALL_COST < 60) continue
          const name = hub.name
          const res = act('wall', hub.slug)
          if (res.ok && side === 'me') {
            report({ kind: 'wall', side, hub: hub.slug, text: `A wall rises on ${name}.` })
          }
        }
      }

      // 5. Up to two attacks with the best estimated chance.
      for (let n = 0; n < 2; n++) {
        const ready = war.get.ready(side)
        if (!ready.length) break
        const targets = war.get.reach(side).filter((slug) => {
          const hub = state.hubs[slug]
          return hub && hub.open === null
        })
        if (!targets.length) break
        let best = null
        for (const c of ready) {
          for (const slug of targets) {
            const p = chance(war, c.id, slug)
            if (!best || p > best.chance) best = { c, slug, chance: p }
          }
        }
        if (!best || best.chance < 0.4) break
        const res = act('attack', best.c.id, best.slug)
        if (!res.ok) break
        if (state.fight) {
          const fight = state.fight
          const hubName = state.hubs[fight.hub].name
          const attackerName = state.creatures[fight.attacker].name
          const guardName = state.creatures[fight.guard].name
          const start = fight.s.score.slice()
          let safety = 0
          while (!fight.done && safety < 4) {
            let move
            if (internals.rng() < 0.15) {
              move = MOVES[Math.floor(internals.rng() * MOVES.length)]
            } else {
              move = bestMove(war, fight)
            }
            const r = act('move', move)
            if (!r.ok) break
            safety += 1
          }
          if (fight.done && fight.result) {
            const result = fight.result
            report({
              kind: 'fight',
              side,
              hub: fight.hub,
              attacker: fight.attacker,
              guard: fight.guard,
              rounds: fight.s.rounds,
              start,
              score: fight.s.score.slice(),
              winner: result.winner,
              text: `${attackerName} fought ${guardName} at ${hubName}.`
            })
            act('finish')
          }
        } else {
          report({
            kind: 'raid',
            side,
            hub: best.slug,
            attacker: best.c.id,
            text: `${best.c.name} raided ${state.hubs[best.slug].name}.`
          })
        }
      }
    }
  }

  function adjacencyOf(war) {
    const map = new Map()
    for (const slug of Object.keys(war.state.hubs)) map.set(slug, new Set())
    for (const [a, b] of war.state.edges) {
      if (map.has(a)) map.get(a).add(b)
      if (map.has(b)) map.get(b).add(a)
    }
    return map
  }

  globalThis.createWar = createWar
  globalThis.WarBot = WarBot
})()
