/* Turf war prototype engine. Classic script; sets globalThis.createTurf. No DOM. */
(function () {
  'use strict'
  const War = globalThis.War, Fight = globalThis.Fight
  const FOUR = ['me', 'vesper', 'marrow', 'halloran']
  const SIX = [...FOUR, 'sable', 'corrigan']
  const NAMES = { me: 'You', vesper: 'Vesper', marrow: 'Marrow', halloran: 'Halloran', sable: 'Sable', corrigan: 'Corrigan' }
  const HOMES = ['neon-grid', 'geothermal', 'canopy', 'solar-dunes'], HOMES_SIX = ['neon-grid', 'neon-grid:b', 'geothermal', 'canopy', 'canopy:b', 'solar-dunes']
  const FIRST = { 'neon-grid': ['signal-hill', 'switchyard'], geothermal: ['kilnmouth', 'blackvent'], canopy: ['greywater', 'high-bough'], 'solar-dunes': ['long-noon', 'dry-court'], shallows: ['tidewall', 'drowned-market'], 'glass-fields': ['mirrorpan', 'shatterline'] }
  /** Six seats: two share the Neon Grid and two the Canopy. Chosen by simulation: every home wins 14% to 19% (docs/state/REAL-TIME.md). */
  const FIRST_SIX = { ...FIRST, 'neon-grid:b': ['arclight', 'lowtown'], geothermal: ['blackvent', 'ember-coast'], 'canopy:b': ['rootway', 'thornmere'], 'solar-dunes': ['saltgate', 'long-noon'] }
  const STOCK_TIERS = { common: 50, rare: 30, epic: 15, crown: 5 }
  const VISIT_TIERS = { common: 62, rare: 26, epic: 9, crown: 3 }
  const GATE_TIERS = { rare: 70, epic: 22, crown: 8 }
  const GUARD_TIERS = { common: 75, rare: 20, epic: 5 }
  const LURE_COST = 30, TONIC_COST = 40, WALL_COST = 50
  const fail = (error) => ({ ok: false, error })
  const ok = (message) => ({ ok: true, message })
  const label = (side) => NAMES[side] || 'Nobody'
  const inText = (side) => (side === 'me' ? 'you' : NAMES[side] || 'nobody')
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
  const need = (n) => `You need ${plural(n, 'more Token')}.`
  function makeRng(seed) {
    let a = (Number(seed) >>> 0) || 0x9e3779b9
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0
      let t = Math.imul(a ^ (a >>> 15), 1 | a)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }
  function roman(n) {
    const out = []
    for (const [v, s] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) {
      while (n >= v) { out.push(s); n -= v }
    }
    return out.join('')
  }
  function createTurf(data, seed, home = 'neon-grid', level = 'full', rules = {}) {
    const rng = makeRng(seed)
    const layout = data.layout, manifest = data.manifest
    const territories = layout.territories, keys = territories.map((t) => t.key)
    const byKey = Object.fromEntries(territories.map((t) => [t.key, t]))
    const speciesKeys = Object.keys(manifest.species)
    const natures = Object.fromEntries(manifest.natures.map((n) => [n.key, n]))
    const habitat = (key) => { const r = layout.regions[byKey[key].region]; return r.home ? [r.home] : r.mix }
    const landName = (key) => byKey[key].name
    /** The species leads wherever a creature is named (Ryan). */
    const full = (c) => `${manifest.species[c.species].name} “${c.name}”`
    const adj = new Map(keys.map((k) => [k, new Set()]))
    for (const kind of ['ways', 'bridges', 'ferries']) for (const [a, b] of layout[kind]) {
      if (adj.has(a)) adj.get(a).add(b)
      if (adj.has(b)) adj.get(b).add(a)
    }
    const nextKeys = (key) => [...(adj.get(key) || [])].sort()
    const ruleSet = { standing: false, staggered: false, tries: 1, tonics: 0, buys: 0, walls: 0, redraw: false, seats: 4, first: null, pay: 10, release: false, wallStep: 0, perFoe: 0, market: null, homes: null, ...rules }
    const seats = ruleSet.seats === 6 ? 6 : 4
    const SIDES = seats === 6 ? SIX : FOUR, homes = ruleSet.homes || (seats === 6 ? HOMES_SIX : HOMES)
    const blankBook = () => ({ pay: 0, release: 0, sold: 0, stock: 0, players: 0, lure: 0, tonic: 0, wall: 0 })
    const state = {
      level, rules: ruleSet,
      day: 1, days: 7, over: false, winner: null, sides: {}, books: Object.fromEntries(SIDES.map((s) => [s, blankBook()])),
      creatures: {}, land: {}, fight: null, report: [], history: [], acted: [],
      tally: { marches: 0, won: 0, lost: 0, captured: 0, stolen: 0, hunted: 0, moves: { strike: 0, block: 0, trick: 0 } }
    }
    for (const key of keys) state.land[key] = { key, owner: null, guard: null, visitor: null, wall: false, walled: false, fought: 0, hunted: 0, tried: { day: 0, sides: [], lapsed: 0 } }
    const others = homes.filter((h) => h !== home)
    SIDES.forEach((side, i) => { state.sides[side] = { name: NAMES[side], home: side === 'me' ? home : others[i - 1], tokens: 60, points: 0, marches: 3, peeked: false } })
    const firstLand = { ...(seats === 6 ? FIRST_SIX : FIRST), ...(state.rules.first || {}) }
    for (const side of SIDES) for (const key of firstLand[state.sides[side].home] || []) if (state.land[key]) state.land[key].owner = side
    let nextId = 1, stockOrder = [], oddsCache = new Map(), lureState = {}
    const used = Object.fromEntries(SIDES.map((s) => [s, { tonics: 0, buys: 0 }]))
    const wallsBuilt = Object.fromEntries(SIDES.map((s) => [s, 0])) // for the whole season
    const boughtPlayers = Object.fromEntries(SIDES.map((s) => [s, 0])) // for the whole season
    let foeAttacks = Object.fromEntries(SIDES.map((s) => [s, {}]))
    const nameCount = {}
    const makeName = (species) => {
      const list = manifest.species[species].names, n = nameCount[species] = (nameCount[species] || 0) + 1
      const base = list[(n - 1) % list.length], round = Math.floor((n - 1) / list.length)
      return round === 0 ? base : `${base} ${roman(round + 1)}`
    }
    const tierRoll = (table) => {
      const roll = Math.floor(rng() * 100); let acc = 0
      for (const [tier, w] of Object.entries(table)) { acc += w; if (roll < acc) return tier }
      return Object.keys(table)[0]
    }
    const pick = (list) => list[Math.floor(rng() * list.length)]
    const fittingSpecies = (key) => speciesKeys.filter((s) => habitat(key).includes(manifest.species[s].biome))
    function habitPlan(c) {
      const nature = natures[c.nature], instinct = nature && nature.instinct
      if (instinct && rng() < 0.6) {
        for (let tries = 0; tries < 32; tries++) {
          const i = Math.floor(rng() * 3), plan = instinct.slice(), alt = War.MOVES.filter((m) => m !== instinct[i])
          plan[i] = alt[Math.floor(rng() * alt.length)]
          if (War.goodPlan(plan)) return plan
        }
      }
      return pick(War.PLANS).slice()
    }
    function makeCreature(species, tier, owner, place, extra = {}) {
      const nature = pick(manifest.natures)
      const raw = manifest.species[species].stats.map((v, i) => v + (i === nature.up ? 1 : 0) - (i === nature.down ? 1 : 0))
      const parts = [0, 1, 2, 3].map(() => (rng() < 0.5 ? '0' : '1')).join('')
      const c = { id: 'c' + (nextId++), species, name: makeName(species), tier, nature: nature.key, parts, mutation: 'none',
        stats: Fight.strong(raw, tier), owner, place, at: extra.at || null, plan: null, legend: Fight.TIERS[tier].legend,
        rested: extra.rested === undefined ? 1 : extra.rested, marched: false, stood: null,
        price: extra.price === undefined ? null : extra.price, until: extra.until === undefined ? null : extra.until }
      state.creatures[c.id] = c; return c
    }
    function stockCreatures() {
      const out = [], seen = new Set()
      for (const id of stockOrder) { const c = state.creatures[id]; if (c && c.place === 'stock' && c.owner === null) { out.push(c); seen.add(id) } }
      for (const c of Object.values(state.creatures)) if (!seen.has(c.id) && c.place === 'stock' && c.owner === null) out.push(c)
      return out
    }
    function removeStock(id) { stockOrder = stockOrder.filter((x) => x !== id); delete state.creatures[id] }
    function topStock() {
      while (stockCreatures().length < seats) {
        const tier = tierRoll(STOCK_TIERS), c = makeCreature(pick(speciesKeys), tier, null, 'stock', { price: Fight.TIERS[tier].price })
        stockOrder.push(c.id)
      }
    }
    function toStock(c) {
      while (stockCreatures().length >= seats + 2) removeStock(stockCreatures()[0].id)
      c.owner = null; c.place = 'stock'; c.at = null; c.plan = null; c.until = null; c.price = Fight.TIERS[c.tier].price
      if (!stockOrder.includes(c.id)) stockOrder.push(c.id)
    }
    // --- set-up ---
    for (const side of SIDES) {
      const s = state.sides[side], mine = [], region = layout.regions[s.home.split(':')[0]] // 'canopy:b' is a second seat in the Canopy
      const homeSpecies = region.mix
        ? region.mix.flatMap((b) => {
          const list = speciesKeys.filter((sp) => manifest.species[sp].biome === b)
          return [0, 1].map(() => list.splice(Math.floor(rng() * list.length), 1)[0])
        })
        : speciesKeys.filter((sp) => manifest.species[sp].biome === region.home)
      const rareAt = Math.floor(rng() * homeSpecies.length), guards = side !== 'me' || state.rules.standing
      homeSpecies.forEach((species, i) => { const c = makeCreature(species, i === rareAt ? 'rare' : 'common', side, 'vault', { rested: 1 }); if (guards) mine.push(c) })
      if (guards) {
        mine.sort((a, b) => (b.stats[1] + b.stats[3]) - (a.stats[1] + a.stats[3]))
        keys.filter((k) => state.land[k].owner === side).forEach((key, i) => {
          const c = mine[i]; if (c) { c.place = 'guard'; c.at = key; c.plan = habitPlan(c); c.stood = 0; state.land[key].guard = c.id }
        })
      }
    }
    for (const key of keys) {
      if (state.land[key].owner !== null) continue
      const tier = tierRoll(key === 'the-gate' ? GATE_TIERS : GUARD_TIERS), c = makeCreature(pick(fittingSpecies(key)), tier, 'wild', 'guard', { at: key, rested: 1 })
      c.plan = habitPlan(c); state.land[key].guard = c.id
    }
    for (let i = 0; i < seats; i++) { const tier = tierRoll(STOCK_TIERS); stockOrder.push(makeCreature(pick(speciesKeys), tier, null, 'stock', { price: Fight.TIERS[tier].price }).id) }
    const visitLands = keys.slice()
    for (let i = 0; i < seats - 1; i++) {
      const key = visitLands.splice(Math.floor(rng() * visitLands.length), 1)[0], tier = tierRoll(key === 'the-gate' ? GATE_TIERS : VISIT_TIERS)
      const c = makeCreature(pick(fittingSpecies(key)), tier, 'wild', 'visit', { at: key, until: state.day + 2, rested: 1 })
      c.plan = habitPlan(c); state.land[key].visitor = c.id
    }
    // --- reads ---
    const isTired = (id) => { const c = state.creatures[id]; return !!c && state.day < c.rested }
    const fits = (id, key) => { const c = state.creatures[id]; return !!c && !!byKey[key] && habitat(key).includes(manifest.species[c.species].biome) }
    const triedToday = (l) => (l.tried && l.tried.day === state.day ? l.tried : { day: state.day, sides: [], lapsed: 0 })
    const foeFull = (side, owner) => state.rules.perFoe > 0 && SIDES.includes(owner) && owner !== side && ((foeAttacks[side] && foeAttacks[side][owner]) || 0) >= state.rules.perFoe
    const instinctOf = (c) => { const n = natures[c.nature]; return n && n.instinct ? n.instinct : null }
    const get = {
      tired: isTired, fits, next: nextKeys,
      land: (side) => keys.filter((k) => state.land[k].owner === side),
      wallPrice: (side) => WALL_COST + state.rules.wallStep * Math.max(0, get.land(side).length - 2),
      owned: (side) => Object.values(state.creatures).filter((c) => c.owner === side),
      working: (side) => Object.values(state.creatures).filter((c) => c.owner === side && ['vault', 'guard', 'listed'].includes(c.place)),
      shown: (side) => Object.values(state.creatures).filter((c) => c.owner === side && c.place === 'display'),
      awake: (side) => Object.values(state.creatures).filter((c) => c.owner === side && (c.place === 'vault' || c.place === 'guard') && !isTired(c.id) && !c.marched),
      reach(side) {
        const own = keys.filter((k) => state.land[k].owner === side)
        if (!own.length) return keys.filter((k) => state.land[k].owner !== side)
        const out = new Set()
        for (const k of own) for (const n of nextKeys(k)) if (state.land[n].owner !== side) out.add(n)
        return [...out].sort()
      },
      edge(key, what) {
        const l = state.land[key]; if (!l) return 0
        const id = what === 'hunt' ? l.visitor : l.guard
        if (!id) return 0
        const c = state.creatures[id]; if (!c) return 0
        if (c.owner === 'wild') return Fight.EDGE.wild
        if (isTired(id)) return Fight.EDGE.tired
        return fits(id, key) ? Fight.EDGE.home : Fight.EDGE.away
      },
      targets(side) {
        const reachSet = new Set(get.reach(side)), out = []
        for (const key of keys) {
          const l = state.land[key]
          if (reachSet.has(key) && l.owner !== side && l.fought !== state.day && !triedToday(l).sides.includes(side) && !foeFull(side, l.owner)) out.push({ key, what: 'attack', foe: l.guard || null })
          if (l.visitor && l.hunted !== state.day && (l.owner === side || reachSet.has(key))) out.push({ key, what: 'hunt', foe: l.visitor })
        }
        return out
      },
      standing(id) {
        const c = state.creatures[id]
        if (!c || c.place !== 'guard') return false
        if (!state.rules.standing) return true
        return typeof c.stood === 'number' && c.stood < state.day
      },
      odds(id, key, what) {
        const l = state.land[key]; if (!l) return 1
        const foeId = what === 'hunt' ? l.visitor : l.guard
        if (!foeId) return 1
        const a = state.creatures[id], f = state.creatures[foeId]
        if (!a || !f) return 1
        const edge = get.edge(key, what), inst = instinctOf(f)
        const ck = `${a.species}|${a.stats.join(',')}|${f.species}|${f.stats.join(',')}|${edge}|${inst ? inst.join(',') : ''}`
        if (oddsCache.has(ck)) return oddsCache.get(ck)
        const p = Fight.odds({ species: a.species, stats: a.stats }, { species: f.species, stats: f.stats }, edge, inst)
        oddsCache.set(ck, p); return p
      },
      instinct(id) { const c = state.creatures[id]; return c ? (instinctOf(c) || null) : null },
      view(id) {
        const c = state.creatures[id]; if (!c) return null
        const plan = c.owner === 'me' && c.plan ? c.plan.slice() : null
        return { id: c.id, species: c.species, name: c.name, tier: c.tier, nature: c.nature, parts: c.parts, mutation: c.mutation, stats: c.stats.slice(), owner: c.owner, place: c.place, at: c.at, plan, legend: c.legend, rested: c.rested, marched: c.marched, stood: c.stood, price: c.price, until: c.until }
      },
      standings() { return SIDES.slice().sort((a, b) => state.sides[b].points - state.sides[a].points || get.land(b).length - get.land(a).length || SIDES.indexOf(a) - SIDES.indexOf(b)) }
    }
    // --- shared changes ---
    const report = (entry) => state.report.push({ day: state.day, ...entry })
    /** Every Token movement goes through one of these, so the books always balance. */
    const pay = (side, amount, book) => { state.sides[side].tokens -= amount; state.books[side][book] -= amount }
    const earn = (side, amount, book) => { state.sides[side].tokens += amount; state.books[side][book] += amount }
    const shuffle = (list) => {
      const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }; return a
    }
    const ownCreature = (side, id) => { const c = state.creatures[id]; return !c ? fail('That creature is not here.') : c.owner !== side ? fail('That creature is not yours.') : null }
    const landCheck = (side, key) => !state.land[key] ? fail('That land is not on the map.') : state.land[key].owner !== side ? fail(`${landName(key)} is not yours.`) : null
    const freePlace = (side) => get.working(side).length < 6 ? 'vault' : get.shown(side).length < 3 ? 'display' : null
    function join(c, side) {
      c.legend = Fight.TIERS[c.tier].legend; c.plan = null; c.at = null; c.price = null; c.until = null; c.stood = null
      if (get.working(side).length < 6) { c.owner = side; c.place = 'vault' }
      else if (get.shown(side).length < 3) { c.owner = side; c.place = 'display' }
      else { toStock(c); earn(side, state.rules.release ? 0 : Math.floor(c.price / 2), 'release') }
    }
    function settleFight(f, lapsed = false) {
      const a = state.creatures[f.attacker], foe = state.creatures[f.foe], l = state.land[f.key]
      const prevOwner = l.owner, oldFoeOwner = foe.owner
      if (lapsed) { f.won = false; f.lapsed = true; f.why = { decided: 'The clock ran out.', instead: null } }
      else { f.won = f.s.score[0] > f.s.score[1]; f.why = Fight.explain(f.s, [a, foe].map((c) => (a.species === foe.species ? full(c) : manifest.species[c.species].name)), f.edge) }
      const days = Fight.rest(lapsed ? { ...f.s, score: [0, 1] } : f.s, [a.tier, foe.tier])
      // With a second try allowed, a holding guard must stay fresh even against a Mandrake, or a friend could soften it up.
      const fresh = state.rules.tries > 1 && f.what === 'attack' && !f.won
      if (days[0] > 0) a.rested = Math.max(a.rested, state.day + days[0]); if (days[1] > 0 && !fresh) foe.rested = Math.max(foe.rested, state.day + days[1])
      const won = f.won
      let wallFell = false, tookLand = false, tookVisitor = false
      if (won && f.what === 'attack') {
        if (l.wall) { l.wall = false; wallFell = true }
        else { l.owner = f.side; l.guard = null; tookLand = true; join(foe, f.side) }
      } else if (won && f.what === 'hunt') { l.visitor = null; tookVisitor = true; join(foe, f.side) }
      // A guard that survives draws a new plan, so losing on purpose to read one is worth nothing.
      if (state.rules.redraw && !tookLand && !tookVisitor) foe.plan = habitPlan(foe)
      if (f.what === 'attack') {
        if (l.tried.day !== state.day) l.tried = { day: state.day, sides: [], lapsed: 0 }
        if (tookLand || wallFell) l.fought = state.day // a wall that falls buys the rest of the day
        if (lapsed) {
          l.tried.lapsed += 1
          const limit = state.rules.tries
          if (!tookLand && (limit === 0 || l.tried.sides.length - l.tried.lapsed < limit)) l.fought = 0
        }
      }
      if (f.side === 'me') {
        if (won) state.tally.won += 1; else state.tally.lost += 1
        if (tookVisitor) state.tally.hunted += 1
        if (tookLand && oldFoeOwner !== 'wild' && oldFoeOwner !== null) state.tally.captured += 1
      }
      if (tookLand && oldFoeOwner === 'me' && f.side !== 'me') state.tally.stolen += 1
      f.done = true
      if (f.side !== 'me') {
        let kind, text
        if (won && f.what === 'attack' && wallFell) { kind = 'hold'; text = `${full(a)} beat ${full(foe)} at ${landName(f.key)}. The wall fell and the guard stayed.` }
        else if (tookLand) { kind = 'take'; text = prevOwner ? `${full(a)} took ${landName(f.key)} from ${inText(prevOwner)} by beating ${full(foe)}.` : `${full(a)} took ${landName(f.key)} by beating ${full(foe)}.` }
        else if (tookVisitor) { kind = 'hunt'; text = `${full(a)} caught ${full(foe)} at ${landName(f.key)}.` }
        else if (f.what === 'hunt') { kind = 'flee'; text = `${full(foe)} got away from ${full(a)} at ${landName(f.key)}.` }
        else { kind = 'hold'; text = `${full(foe)} held ${landName(f.key)} against ${full(a)}.` }
        report({ side: f.side, kind, key: f.key, text, attacker: f.attacker, foe: f.foe, cast: [a, foe].map(({ species, name, tier, parts, mutation }) => ({ species, name, tier, parts, mutation })), from: f.what === 'attack' ? prevOwner : 'wild', edge: f.edge, rounds: f.s.rounds, start: f.start, score: f.s.score.slice(), won, why: f.why })
      }
    }
    // --- actions ---
    function marchAction(side, id, key, what) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id], l = state.land[key]
      if (c.place !== 'vault' && c.place !== 'guard') return fail(`${full(c)} cannot march from there.`)
      if (isTired(id)) return fail(`${full(c)} is tired until day ${c.rested}.`); if (c.marched) return fail(`${full(c)} has already marched today.`)
      if (state.sides[side].marches <= 0) return fail(`${side === 'me' ? 'You have' : `${NAMES[side]} has`} no marches left today.`)
      if (what !== 'attack' && what !== 'hunt') return fail('Choose attack or hunt.')
      if (!l) return fail('That land is not on the map.')
      if (!get.targets(side).some((t) => t.key === key && t.what === what)) {
        if (what === 'attack') {
          if (l.owner === side) return fail(`${landName(key)} is already yours.`)
          if (triedToday(l).sides.includes(side)) return fail(`You already tried ${landName(key)} today.`)
          if (l.fought === state.day) return fail(`${landName(key)} was already fought over today.`)
          if (!get.reach(side).includes(key)) return fail(`${landName(key)} is out of reach.`)
          if (foeFull(side, l.owner)) return fail(side === 'me' ? `You have already attacked ${NAMES[l.owner] || 'that side'} as often as one day allows.` : `${NAMES[side]} has already attacked ${NAMES[l.owner] || 'that side'} as often as one day allows.`)
          return fail(`You cannot attack ${landName(key)}.`)
        }
        if (!l.visitor) return fail(`There is no visitor at ${landName(key)}.`)
        if (l.hunted === state.day) return fail(`The visitor at ${landName(key)} was already hunted today.`)
        return fail(`You cannot hunt at ${landName(key)}.`)
      }
      const edge = get.edge(key, what)
      state.sides[side].marches -= 1; c.marched = true; if (side === 'me') state.tally.marches += 1
      if (what === 'attack' && SIDES.includes(l.owner) && l.owner !== side) foeAttacks[side][l.owner] = (foeAttacks[side][l.owner] || 0) + 1
      if (what === 'hunt') l.hunted = state.day
      else if (!l.guard) l.fought = state.day
      else {
        if (l.tried.day !== state.day) l.tried = { day: state.day, sides: [], lapsed: 0 }
        l.tried.sides.push(side)
        const limit = state.rules.tries
        if (limit > 0 && l.tried.sides.length - l.tried.lapsed >= limit) l.fought = state.day
      }
      if (what === 'attack' && !l.guard) {
        l.owner = side; l.guard = null
        if (side !== 'me') report({ side, kind: 'walk', key, attacker: id, text: `${full(c)} walked into ${landName(key)}.` })
        return ok(`${full(c)} walks into ${landName(key)}.`)
      }
      const foeId = what === 'hunt' ? l.visitor : l.guard, foe = state.creatures[foeId]
      const s = Fight.begin({ species: c.species, stats: c.stats }, { species: foe.species, stats: foe.stats }, edge)
      state.fight = { side, key, what, attacker: id, foe: foeId, from: foe.owner, edge, s, tell: null, peek: null, done: false, won: null, why: null, start: s.score.slice() }
      return ok(`${full(c)} marches on ${landName(key)}.`)
    }
    function moveAction(side, move) {
      const f = state.fight; if (!f) return fail('There is no fight.')
      if (f.side !== side) return fail('That is not your fight.'); if (f.done) return fail('The fight is over.')
      if (!War.MOVES.includes(move)) return fail('Choose strike, block or trick.')
      const round = f.s.rounds.length, foe = state.creatures[f.foe]; if (round >= 3) return fail('The fight is over.')
      f.s = War.step(f.s, move, foe.plan[round]); if (side === 'me') state.tally.moves[move] += 1
      if (f.s.rounds.length === Fight.TELL_ROUND) f.tell = Fight.tell(foe.plan[f.s.rounds.length], rng)
      if (f.s.rounds.length === 3) settleFight(f)
      return ok('The round is over.')
    }
    function peekAction(side) {
      const f = state.fight; if (!f) return fail('There is no fight.')
      if (f.side !== side) return fail('That is not your fight.')
      if (state.land['signal-hill'].owner !== side) return fail(`${side === 'me' ? 'You do not hold' : `${NAMES[side]} does not hold`} Signal Hill.`)
      if (f.done || f.s.rounds.length >= 3) return fail('There is no coming round to peek at.')
      if (state.sides[side].peeked) return fail(`${side === 'me' ? 'You have' : `${NAMES[side]} has`} already used Signal Hill today.`)
      const round = f.s.rounds.length, foe = state.creatures[f.foe]
      f.peek = { round, move: foe.plan[round] }; state.sides[side].peeked = true; return ok('Signal Hill shows the coming move.')
    }
    function lapseAction(side) {
      const f = state.fight; if (!f) return fail('There is no fight.')
      if (f.side !== side) return fail('That is not your fight.')
      if (f.done) return fail('The fight is over.')
      settleFight(f, true)
      return ok('The clock runs out.')
    }
    function finishAction(side) {
      const f = state.fight; if (!f) return fail('There is no fight.')
      if (f.side !== side) return fail('That is not your fight.'); if (!f.done) return fail('The fight is not over yet.')
      state.fight = null; return ok('The fight is over.')
    }
    function postAction(side, id, key, plan) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id]
      if (c.place !== 'vault' && c.place !== 'guard') return fail(`${full(c)} cannot guard from there.`)
      const le = landCheck(side, key); if (le) return le
      if (plan !== undefined && !War.goodPlan(plan)) return fail('Pick a plan with at least two different moves.')
      const l = state.land[key]
      const keep = c.place === 'guard' && c.at === key && typeof c.stood === 'number'
      if (c.place === 'guard' && c.at && state.land[c.at] && state.land[c.at].guard === c.id) state.land[c.at].guard = null
      if (l.guard && l.guard !== c.id) { const old = state.creatures[l.guard]; if (old) { old.place = 'vault'; old.at = null; old.plan = null; old.price = null; old.stood = null } }
      c.place = 'guard'; c.at = key; c.plan = plan === undefined ? habitPlan(c) : plan.slice(); c.price = null; c.until = null; c.stood = keep ? c.stood : state.day; l.guard = c.id
      return ok(`${full(c)} now guards ${landName(key)}.`)
    }
    function recallAction(side, id) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id]; if (c.place !== 'guard') return fail(`${full(c)} is not guarding anywhere.`)
      if (c.at && state.land[c.at] && state.land[c.at].guard === c.id) state.land[c.at].guard = null
      c.place = 'vault'; c.at = null; c.plan = null; c.price = null; c.stood = null; return ok(`${full(c)} returns to the vault.`)
    }
    function setPlanAction(side, id, plan) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id]; if (c.place !== 'guard') return fail(`${full(c)} is not guarding anywhere.`)
      if (!War.goodPlan(plan)) return fail('Pick a plan with at least two different moves.')
      c.plan = plan.slice(); return ok(`${full(c)} changes its plan.`)
    }
    function showAction(side, id) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id]
      if (c.place !== 'vault' && c.place !== 'guard') return fail(`${full(c)} cannot go on display from there.`)
      if (get.shown(side).length >= 3) return fail('You can only show three creatures.')
      if (c.place === 'guard' && c.at && state.land[c.at] && state.land[c.at].guard === c.id) state.land[c.at].guard = null
      c.place = 'display'; c.at = null; c.plan = null; c.price = null; return ok(`${full(c)} is now on display.`)
    }
    function unshowAction(side, id) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id]
      if (c.place !== 'display') return fail(`${full(c)} is not on display.`)
      if (get.working(side).length >= 6) return fail('There is no room in the vault.')
      c.place = 'vault'; c.at = null; c.plan = null; c.price = null; return ok(`${full(c)} returns to the vault.`)
    }
    function listAction(side, id, price) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id]
      if (c.place !== 'vault') return fail(`${full(c)} can only be listed from the vault.`)
      const market = state.rules.market, tierPrice = Fight.TIERS[c.tier].price
      const low = market ? Math.max(10, Math.ceil((tierPrice * market.low) / 100)) : 10
      const high = market ? Math.min(999, Math.floor((tierPrice * market.high) / 100)) : 999
      if (!Number.isInteger(price) || price < low || price > high) return fail(`Set a price from ${low} to ${high} Tokens.`)
      c.place = 'listed'; c.price = price; c.at = null; c.plan = null; return ok(`${full(c)} is listed for ${price} Tokens.`)
    }
    function unlistAction(side, id) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id]
      if (c.place !== 'listed') return fail(`${full(c)} is not listed.`)
      c.place = 'vault'; c.price = null; c.at = null; c.plan = null; return ok(`${full(c)} returns to the vault.`)
    }
    function buyAction(side, id) {
      const c = state.creatures[id], market = state.rules.market
      const listed = !!c && c.place === 'listed' && !!c.owner && c.owner !== side
      if (!c || (!listed && (c.place !== 'stock' || c.owner !== null))) return fail('That creature is not for sale.')
      if (listed && !market) return fail('That creature is not for sale.')
      const place = freePlace(side); if (!place) return fail('You have no free place for another creature.')
      if (!listed && state.rules.buys > 0 && used[side].buys >= state.rules.buys) return fail(side === 'me' ? 'You have already bought a creature today.' : `${NAMES[side]} has already bought a creature today.`)
      if (listed && boughtPlayers[side] >= (market.buys || 0)) return fail(side === 'me' ? 'You have bought all your creatures from players this season.' : `${NAMES[side]} has bought all its creatures from players this season.`)
      if (state.sides[side].tokens < c.price) return fail(need(c.price - state.sides[side].tokens))
      const price = c.price, seller = listed ? c.owner : null
      if (listed) { pay(side, price, 'players'); earn(seller, Math.floor((price * 95) / 100), 'sold'); boughtPlayers[side] += 1 }
      else { pay(side, price, 'stock'); used[side].buys += 1 }
      c.owner = side; c.place = place; c.at = null; c.plan = null; c.price = null; c.until = null; c.marched = true; c.legend = Fight.TIERS[c.tier].legend
      if (!listed) stockOrder = stockOrder.filter((x) => x !== id)
      if (listed) report({ side: seller, kind: 'sold', key: null, buyer: side, price, text: `${label(side)} bought ${full(c)} from ${inText(seller)} for ${price} Tokens.` })
      else if (side !== 'me') report({ side, kind: 'buy', key: null, text: `${NAMES[side]} bought ${full(c)} for ${price} Tokens.` })
      return ok(`${full(c)} is yours.`)
    }
    function lureAction(side, key) {
      const le = landCheck(side, key); if (le) return le
      const l = state.land[key]
      if (l.visitor) return fail(`${landName(key)} already has a visitor.`)
      if (lureState[side] && lureState[side].day === state.day) return fail(`${side === 'me' ? 'You have' : `${NAMES[side]} has`} already used a lure today.`)
      if (Object.values(lureState).some((x) => x.day === state.day && x.key === key)) return fail(`Somebody already lured ${landName(key)} today.`)
      if (state.sides[side].tokens < LURE_COST) return fail(need(LURE_COST - state.sides[side].tokens))
      pay(side, LURE_COST, 'lure'); lureState[side] = { day: state.day, key }; return ok(`${landName(key)} is lured for tonight.`)
    }
    function tonicAction(side, id) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id]
      if (c.place !== 'vault' && c.place !== 'guard') return fail(`${full(c)} cannot take a tonic there.`)
      if (!isTired(id)) return fail(`${full(c)} is not tired.`)
      if (state.rules.tonics > 0 && used[side].tonics >= state.rules.tonics) return fail(side === 'me' ? "You have used today's Tonic." : `${NAMES[side]} has used today's Tonic.`)
      if (state.sides[side].tokens < TONIC_COST) return fail(need(TONIC_COST - state.sides[side].tokens))
      pay(side, TONIC_COST, 'tonic'); used[side].tonics += 1; c.rested = Math.min(c.rested, state.day); c.marched = false; return ok(`${full(c)} wakes up.`)
    }
    function wallAction(side, key) {
      const le = landCheck(side, key); if (le) return le
      const l = state.land[key]; if (l.walled) return fail(`${landName(key)} already had a wall this season.`)
      if (state.rules.walls > 0 && wallsBuilt[side] >= state.rules.walls) return fail(side === 'me' ? 'You have built all your walls for this season.' : `${NAMES[side]} has built all their walls for this season.`)
      const cost = get.wallPrice(side)
      if (state.sides[side].tokens < cost) return fail(need(cost - state.sides[side].tokens))
      pay(side, cost, 'wall'); wallsBuilt[side] += 1; l.wall = true; l.walled = true; return ok(`${landName(key)} is walled.`)
    }
    // --- night ---
    function addVisitor(key) {
      const tier = tierRoll(key === 'the-gate' ? GATE_TIERS : VISIT_TIERS)
      const c = makeCreature(pick(fittingSpecies(key)), tier, 'wild', 'visit', { at: key, until: state.day + 2, rested: state.day })
      c.plan = habitPlan(c); state.land[key].visitor = c.id
      report({ side: state.land[key].owner || 'wild', kind: 'visit', key, visitor: c.id, text: `${full(c)} arrived at ${landName(key)}.` })
    }
    function night() {
      const gained = Object.fromEntries(SIDES.map((s) => [s, 0]))
      for (const key of keys) {
        const l = state.land[key]
        if (!l.owner || !l.guard) continue
        const g = state.creatures[l.guard]; if (!g) continue
        if (state.rules.standing && !(typeof g.stood === 'number' && g.stood < state.day)) continue
        let pts
        if (fits(g.id, key)) {
          pts = g.legend
          const max = Fight.TIERS[g.tier].legend + 3
          if (!isTired(g.id) && g.legend < max) g.legend += 1
        } else pts = 1
        gained[l.owner] += pts
      }
      for (const side of SIDES) {
        state.sides[side].points += gained[side]
        report({ side, kind: 'score', key: null, points: gained[side], text: `${label(side)} scored ${plural(gained[side], 'point')} tonight.` })
      }
      for (const side of SIDES) earn(side, state.rules.pay * get.land(side).length, 'pay')
      for (const c of Object.values(state.creatures)) {
        if (c.place !== 'listed' || !c.owner) continue
        const tierPrice = Fight.TIERS[c.tier].price
        const bps = c.price * 100 <= tierPrice * 100 ? 7000 : c.price * 100 <= tierPrice * 125 ? 3500 : c.price * 100 <= tierPrice * 150 ? 1000 : 0
        if (!bps || Math.floor(rng() * 10000) >= bps) continue
        const seller = c.owner, market = state.rules.market
        const buyers = SIDES.filter((s) => s !== seller && state.sides[s].tokens >= c.price && freePlace(s) && (!market || boughtPlayers[s] < (market.buys || 0)))
        if (!buyers.length) continue
        const buyer = buyers[Math.floor(rng() * buyers.length)], price = c.price, place = freePlace(buyer)
        earn(seller, Math.floor((price * 95) / 100), 'sold'); pay(buyer, price, 'players'); boughtPlayers[buyer] += 1
        c.owner = buyer; c.place = place; c.at = null; c.plan = null; c.price = null; c.until = null; c.legend = Fight.TIERS[c.tier].legend; c.marched = false
        report({ side: seller, kind: 'sold', key: null, buyer, price, text: `${label(buyer)} bought ${full(c)} from ${inText(seller)} for ${price} Tokens.` })
      }
      const stock = stockCreatures()
      if (stock.length) removeStock(stock[0].id)
      topStock()
      while (stockCreatures().length > seats + 2) removeStock(stockCreatures()[0].id)
      for (const key of keys) {
        const l = state.land[key]; if (!l.visitor) continue
        const v = state.creatures[l.visitor]
        if (!v || v.until <= state.day) { delete state.creatures[l.visitor]; l.visitor = null }
      }
      for (const side of SIDES) {
        const lure = lureState[side]
        if (!lure || lure.day !== state.day) continue
        const l = state.land[lure.key]
        if (l && !l.visitor) addVisitor(lure.key)
      }
      let extra = seats / 2
      while (extra > 0 && Object.values(state.land).filter((l) => l.visitor).length < seats) {
        const free = keys.filter((k) => !state.land[k].visitor); if (!free.length) break
        addVisitor(free[Math.floor(rng() * free.length)]); extra -= 1
      }
      state.history.push({ day: state.day, points: Object.fromEntries(SIDES.map((s) => [s, state.sides[s].points])) })
      state.acted = []
      if (state.day === state.days) { state.over = true; state.winner = get.standings()[0] }
      else {
        state.day += 1
        for (const side of SIDES) { state.sides[side].marches = 3; state.sides[side].peeked = false; used[side] = { tonics: 0, buys: 0 } }
        for (const c of Object.values(state.creatures)) c.marched = false
        for (const key of keys) state.land[key].tried = { day: state.day, sides: [], lapsed: 0 }
        foeAttacks = Object.fromEntries(SIDES.map((s) => [s, {}]))
      }
    }
    function stagger() {
      for (const rival of shuffle(SIDES.slice(1))) {
        if (rng() < 0.5) { globalThis.TurfBot.turn(game, rival); state.acted.push(rival) }
      }
    }
    function endDayAction(side, before, after) {
      if (side !== 'me') return fail('Only you can end the day.')
      state.report = []
      for (const rival of shuffle(SIDES.slice(1))) if (!state.acted.includes(rival)) globalThis.TurfBot.turn(game, rival)
      if (typeof before === 'function') before(game)
      night()
      if (typeof after === 'function' && !state.over) after(game)
      if (state.rules.staggered && !state.over) stagger()
      return ok('The night passes.')
    }
    function apply(side, name, args) {
      if (!state.sides[side]) return fail('That side is not playing.')
      if (state.over) return fail('The season is over.')
      if (state.fight && !['move', 'peek', 'finish', 'lapse'].includes(name)) return fail('Finish the fight first.')
      switch (name) {
        case 'march': return marchAction(side, args[0], args[1], args[2])
        case 'move': return moveAction(side, args[0])
        case 'peek': return peekAction(side)
        case 'lapse': return lapseAction(side)
        case 'finish': return finishAction(side)
        case 'post': return postAction(side, args[0], args[1], args[2])
        case 'recall': return recallAction(side, args[0])
        case 'setPlan': return setPlanAction(side, args[0], args[1])
        case 'show': return showAction(side, args[0])
        case 'unshow': return unshowAction(side, args[0])
        case 'list': return listAction(side, args[0], args[1])
        case 'unlist': return unlistAction(side, args[0])
        case 'buy': return buyAction(side, args[0])
        case 'lure': return lureAction(side, args[0])
        case 'tonic': return tonicAction(side, args[0])
        case 'wall': return wallAction(side, args[0])
        case 'endDay': return endDayAction(side, args[0], args[1])
        default: return fail('Unknown action.')
      }
    }
    const game = { state, get, act: (name, ...args) => apply('me', name, args), play: (side, name, ...args) => apply(side, name, args), random: rng }
    if (state.rules.staggered) stagger()
    return game
  }
  globalThis.createTurf = createTurf
})()
