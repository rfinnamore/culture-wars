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
        open: null,
        settled: 0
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

    /** The end screen is about the player, so only their side is counted. */
    const count = (side, key) => { if (side === 'me') state.tally[key] += 1 }

    const get = {
      /** Can stand guard tonight: awake and not already posted. Having worked today is fine. */
      postable: (owner) => Object.values(state.creatures).filter((c) => c.owner === owner && !c.post && !isTired(c)),
      /** A hub that just changed hands can't be attacked yet. */
      safe: (slug) => state.day <= state.hubs[slug].settled,
      ready(owner) {
        return Object.values(state.creatures).filter((c) => c.owner === owner && !c.spent && !isTired(c))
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
        // Lost everything: strike anywhere, so nobody is ever stuck watching.
        if (!Object.values(state.hubs).some((h) => h.owner === owner)) return Object.keys(state.hubs).sort()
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
        count(attacker.owner, 'attacksWon')
      } else {
        if (guard.owner === 'me' || guard.owner === 'red') state.points[guard.owner] += 1
        count(guard.owner, 'defencesWon')
      }

      if (res.winner === 0) {
        hub.walls = Math.max(0, hub.walls - 1)
        if (hub.walls === 0) {
          hub.open = attacker.owner
          if (hub.guard === guard.id) hub.guard = null
          count(guard.owner, 'guardsLost')
          if (guard.owner === 'wild') guard.owner = null
          guard.post = null
          guard.plan = null
          guard.known = [null, null, null]
          guard.hand = null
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
      hub.settled = side === 'me' ? state.day : state.day + 1 // safe through the other side's next turn, so its new owner can post a guard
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
      const err = c.post === slug ? `${c.name} is already guarding ${hub.name}.` : isTired(c) ? readyError(c) : null
      if (err) return fail(err)
      if (c.post) state.hubs[c.post].guard = null // it walks over from its old hub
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
      if (unknown.length < 3) return fail('That guard has already been scouted today.')
      const hidden = unknown[Math.floor(rng() * unknown.length)]
      for (const i of unknown) if (i !== hidden) guard.known[i] = guard.plan[i]
      c.spent = true
      count(side, 'scouts')
      return ok(`${c.name} watched ${guard.name}: two of its three moves are out.`)
    }

    function attackAction(side, id, slug) {
      const c = state.creatures[id]
      if (!c) return fail('That creature does not exist.')
      if (c.owner !== side) return fail('That creature is not yours.')
      const hub = state.hubs[slug]
      if (!hub) return fail('That hub does not exist.')
      if (!get.canReach(side, slug)) return fail('That hub is out of reach.')
      if (hub.open !== null) return fail('That hub is already open.')
      if (get.safe(slug)) return fail(`${hub.name} just changed hands. It can be attacked from day ${hub.settled + 1}.`)
      const err = readyError(c)
      if (err) return fail(err)

      c.spent = true
      count(side, 'attacks')

      if (!hub.guard) {
        hub.walls = 0 // walls only help while somebody stands on them
        hub.open = side
        count(side, 'attacksWon')
        return ok(`${hub.name} was empty. ${c.name} walked right in.`)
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
      count(guard.owner, 'defences')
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
      if (side === 'me') state.tally.moves[move] += 1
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
        count(side, 'guardsBought')
        count(oldOwner, 'guardsLost')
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
      c.rested = Math.max(c.rested, state.day + 1) // it arrives tomorrow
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

  /** How hard RED plays. Tuned with strategies.mjs. */
  const RED = { attacks: 2, minOdds: 0.5, slip: 0.3, buysGuard: 1 / 4, team: 6 }

  /** Rough worth in a fight: average points of its three moves plus its head start. */
  const fighting = (c) => (c.stats[0] + c.stats[1] + c.stats[2]) * 0.67 + c.stats[3]

  /** One side's whole turn. Side-generic, so tests can let the bot play both. */
  function night(war, side) {
    const { state, get } = war
    if (!state || state.over) return
    const internals = war._internals
    const other = side === 'me' ? 'red' : 'me'
    const act = (name, ...args) => internals.act(side, name, ...args)
    const report = (entry) => pushReport(state, { side, ...entry })
    const mine = (h) => h.owner === side
    const hubs = Object.values(state.hubs)
    const frontline = (h) => [...(adjacencyOf(war).get(h.slug) || [])].some((s) => state.hubs[s].owner === other)
    const who = side === 'me' ? 'You' : 'Red'

    // 1. Take what is open, or close what the other side opened and never claimed.
    const claimOpen = () => {
      for (const hub of hubs) {
        if (hub.open === null || (hub.open !== side && side !== 'red')) continue
        const owner = hub.owner
        hub.open = side
        if (owner !== side && get.canReach(side, hub.slug) && act('claim', hub.slug).ok) {
          report({ kind: 'claim', hub: hub.slug, text: `${who} took ${hub.name}${owner === 'me' ? ' from you' : ''} for ${CLAIM_COST} Tokens.` })
        } else {
          hub.open = null
          hub.walls = Math.max(1, hub.walls)
          report({ kind: 'claim', hub: hub.slug, text: `${hub.name} was never claimed. It has a wall again.` })
        }
      }
    }
    claimOpen()

    // 2. Attack. Empty hubs first, then fights with fair odds, keeping enough back to guard its own front.
    for (let n = 0; n < RED.attacks; n++) {
      const ready = get.ready(side)
      const targets = get.reach(side).filter((s) => state.hubs[s].open === null && !get.safe(s))
      // Losing would leave its hub with a tired guard, so a posted creature needs better odds than a free one.
      const odds = ready.flatMap((c) => targets.map((slug) => ({ c, slug, p: chance(war, c.id, slug) - (c.post ? 0.1 : 0) }))).sort((a, b) => b.p - a.p)
      if (!odds.length) break
      const empty = odds.find((o) => !state.hubs[o.slug].guard)
      let pick = null
      if (empty && state.tokens[side] >= CLAIM_COST) pick = odds.filter((o) => o.slug === empty.slug).sort((a, b) => fighting(a.c) - fighting(b.c))[0]
      else pick = odds.find((o) => state.hubs[o.slug].guard && o.p >= RED.minOdds)
      if (!pick) break
      const attacker = pick.c.name, hub = state.hubs[pick.slug]
      if (!act('attack', pick.c.id, pick.slug).ok) break
      if (state.fight) {
        const fight = state.fight, guard = state.creatures[fight.guard].name, start = fight.s.score.slice()
        while (!fight.done) if (!act('move', internals.rng() < RED.slip ? MOVES[Math.floor(internals.rng() * 3)] : bestMove(war, fight)).ok) break
        report({
          kind: 'fight', hub: fight.hub, attacker: fight.attacker, guard: fight.guard, rounds: fight.s.rounds, start, score: fight.s.score.slice(), winner: fight.result.winner,
          text: fight.result.winner === 0 ? `${attacker} beat ${guard} at ${hub.name}. A wall fell.` : `${guard} held ${hub.name} against ${attacker}.`
        })
        act('finish')
      } else report({ kind: 'raid', hub: pick.slug, attacker: pick.c.id, text: `${attacker} walked into ${hub.name}. Nobody was guarding it.` })
      claimOpen()
    }

    // 3. Buy one creature: sometimes a guard off an enemy hub, otherwise the best fighter it can afford.
    {
      const affordable = (c) => state.tokens[side] - c.price >= 20
      const guards = get.reach(side).map((s) => state.hubs[s]).filter((h) => h.owner === other && h.guard).map((h) => state.creatures[h.guard]).filter(affordable)
      const free = Object.values(state.creatures).filter((c) => c.owner === null && affordable(c)).sort((a, b) => fighting(b) - fighting(a) || a.id.localeCompare(b.id))
      const own = Object.values(state.creatures).filter((c) => c.owner === side).length
      const pick = guards.length && internals.rng() < RED.buysGuard ? guards[Math.floor(internals.rng() * guards.length)] : own < RED.team ? free[0] : null
      if (pick) {
        const { id, name, price, post } = pick
        if (act('buy', id).ok) report({ kind: 'buy', attacker: id, text: `${who} bought ${name}${post ? ` off its post at ${state.hubs[post].name}` : ''} for ${price} Tokens.` })
      }
    }

    // 4. Guard what is empty, the front first. Every guard gets a new plan.
    for (const hub of hubs.filter((h) => mine(h) && !h.guard).sort((a, b) => frontline(b) - frontline(a) || a.slug.localeCompare(b.slug))) {
      const c = get.postable(side).sort((a, b) => b.stats[1] + b.stats[3] - a.stats[1] - a.stats[3])[0]
      if (c && act('post', c.id, hub.slug, internals.planFor(c)).ok && side === 'me') report({ kind: 'post', hub: hub.slug, attacker: c.id, text: `${c.name} guards ${hub.name}.` })
    }
    for (const hub of hubs) if (mine(hub) && hub.guard) act('setPlan', hub.guard, internals.planFor(state.creatures[hub.guard]))

    // 5. Walls, where somebody stands behind them.
    for (const hub of hubs) if (mine(hub) && hub.guard && hub.walls < 2 && state.tokens[side] >= WALL_COST + 40) act('wall', hub.slug)
  }

  const WarBot = { chance, night }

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
