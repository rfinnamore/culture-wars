/* Turf war prototype engine. Classic script; sets globalThis.createTurf. No DOM. */
(function () {
  'use strict'
  const War = globalThis.War, Fight = globalThis.Fight
  const FOUR = ['me', 'vesper', 'marrow', 'halloran']
  const SIX = [...FOUR, 'sable', 'corrigan']
  const RIVALS = { me: 'You', vesper: 'Vesper', marrow: 'Marrow', halloran: 'Halloran', sable: 'Sable', corrigan: 'Corrigan' }
  const WANDERERS = ['Vesper', 'Marrow', 'Halloran', 'Sable', 'Corrigan', 'Aldous'] // who keeps a seat warm until somebody takes it
  const HOMES = ['neon-grid', 'geothermal', 'canopy', 'solar-dunes'], HOMES_SIX = ['neon-grid', 'neon-grid:b', 'geothermal', 'canopy', 'canopy:b', 'solar-dunes']
  const FIRST = { 'neon-grid': ['signal-hill', 'switchyard'], geothermal: ['kilnmouth', 'blackvent'], canopy: ['greywater', 'high-bough'], 'solar-dunes': ['long-noon', 'dry-court'], shallows: ['tidewall', 'drowned-market'], 'glass-fields': ['mirrorpan', 'shatterline'] }
  /** Six seats: two share the Neon Grid and two the Canopy. Chosen by simulation: every home wins 14% to 19% (docs/state/REAL-TIME.md). */
  const FIRST_SIX = { ...FIRST, 'neon-grid:b': ['arclight', 'lowtown'], geothermal: ['blackvent', 'ember-coast'], 'canopy:b': ['rootway', 'thornmere'], 'solar-dunes': ['saltgate', 'long-noon'] }
  const STOCK_TIERS = { common: 50, rare: 30, epic: 15, crown: 5 }
  const VISIT_TIERS = { common: 62, rare: 26, epic: 9, crown: 3 }
  const GATE_TIERS = { rare: 70, epic: 22, crown: 8 }
  const GUARD_TIERS = { common: 75, rare: 20, epic: 5 }
  const LURE_COST = 30, TONIC_COST = 40, WALL_COST = 50
  /** Wizards and Brotherhoods (docs/state/BIG-PICTURE.md), all behind rules.craft. Each habitat gives one material and each potion takes two kinds, so nobody makes everything. */
  const KIND = { 'neon-grid': 'quicksilver', geothermal: 'sulphur', canopy: 'sap', 'solar-dunes': 'salt' }, KINDS = Object.values(KIND)
  const CRAFT = {
    recipes: { tonic: ['sap', 'salt'], ward: ['sulphur', 'quicksilver'], lure: ['sap', 'quicksilver'] },
    familiar: 0, // materials a familiar of your own would bring each day. Off: Ryan wants people to collect enough creatures for both jobs
    room: 25, // creatures a tower can house, besides the three on display
    start: 6, // creatures everybody begins with
    pal: null, // { species, name, nature, parts }: the player's companion takes the place of one of the starting creatures
    sure: false, // the lesson: the first mixture that isn't a known recipe always makes something
    wild: null, // visitors on the map at once; as many as there are seats when null
    haul: 2, // materials from one day's trip
    batch: 1, mastered: 2, // potions from one brew, and from the one recipe a tower has mastered
    set: [0, 0, 4], // extra points for each unit of the second, third and fourth kind the Great Work has most of; the last is a full set
    value: { quicksilver: 10, sulphur: 10, sap: 10, salt: 10, tonic: 40, ward: 50, lure: 30, bloom: 45, scent: 45, brave: 45, stone: 45, renown: 45, wind: 45 }, low: 50, high: 200, fee: 5, // the usual price, and how far from it a listing may be, in percent
    tired: true, // a tired creature may gather while it rests; it stays just as tired
    forest: { material: 1, find: 35 }, // what a day in the forest brings: one material of any kind, and in so many of 100 days a wild creature that follows home
    pools: 2, // tired creatures the lake takes in a day; each is fully rested the next morning
    free: 1 // farm and forest trips allowed without a standing guard; above that, one for each guard that stands
  }
  /** One season shared by several people (rules.world), each on their own phone. Every phone replays the same list of moves, so all of them must come to the same state:
   *  - nothing but words may depend on who is looking. The viewer's seat is 'me', the others p1 to p6, always in the same order;
   *  - whoever moves gets dice of their own, so somebody else's move arriving first changes nothing for them;
   *  - fights run side by side, one for each side, and lock the land and the creatures in them until they end or run out of time.
   *  rules.world = { you: 0 to 5, or -1 to only watch, nights: [seven moments in ms] }. Moves arrive through tick(moment) and play(side, ...). */
  const FIGHT_TIME = 180000, SEATS = 6
  const TOUCHES = { gather: 1, explore: 1, rest: 1, help: 1, march: 1, post: 1, recall: 1, setPlan: 1, show: 1, unshow: 1, list: 1, tonic: 1, sip: 1 }, LANDS = { march: 1, post: 1, lure: 0, wall: 0 } // which argument names a creature, and which a land
  /** Potions nobody is told about. Which mixtures make them is drawn anew every season and never written into the state. */
  const SECRETS = ['bloom', 'scent', 'brave', 'stone', 'renown', 'wind'], WAYS = 2 // mixtures for each
  /** What a creature adds to whatever is brewed while it helps: its kind decides the main touch, its rarity how strong, its temperament a smaller second one. */
  const TOUCH = { war: 'attack', law: 'guard', root: 'farm', storm: 'finds', dream: 'forest', deep: 'rest', flame: 'back', hunger: 'legend' }
  const MOOD = { brash: 'war', blunt: 'law', hotheaded: 'flame', stoic: 'law', stubborn: 'root', wary: 'deep', sneaky: 'dream', nosy: 'storm', twitchy: 'storm', smug: 'hunger', dramatic: 'dream', loyal: 'root' }
  const RANKS = ['common', 'rare', 'epic', 'crown'], size = (what, rank) => (what === 'attack' || what === 'guard' ? 2 + rank : what === 'forest' ? 15 + 5 * rank : what === 'farm' || what === 'finds' ? 1 + (rank >> 1) : 1)
  const touchOf = (c) => {
    const main = TOUCH[globalThis.War.SPECIES[c.species].domains[0]], small = TOUCH[MOOD[c.nature]], out = { [main]: size(main, RANKS.indexOf(c.tier)) }
    out[small] = (out[small] || 0) + (small === 'forest' ? 10 : 1); return out
  }
  const mixKey = (list) => list.slice().sort().join('+')
  const WORD_A = ['Black', 'Quiet', 'Gilded', 'Hollow', 'Seventh', 'Bitter', 'Old', 'Pale', 'Kind', 'Last'], WORD_B = ['Mercy', 'Lantern', 'Oath', 'Ember', 'Bell', 'Harvest', 'Thorn', 'Supper', 'Psalm', 'Moth']
  const fail = (error) => ({ ok: false, error })
  const ok = (message) => ({ ok: true, message })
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
  /** One seed out of three numbers. */
  const stir = (a, b, c) => { let x = (a ^ Math.imul(b + 1, 0x9e3779b1) ^ Math.imul(c + 1, 0x85ebca6b)) >>> 0; x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d); x = Math.imul(x ^ (x >>> 12), 0x297a2d39); return (x ^ (x >>> 15)) >>> 0 }
  function roman(n) {
    const out = []
    for (const [v, s] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) {
      while (n >= v) { out.push(s); n -= v }
    }
    return out.join('')
  }
  function createTurf(data, seed, home = 'neon-grid', level = 'full', rules = {}) {
    let dice = makeRng(seed)
    const rng = () => dice(), world = rules.world || null
    const NAMES = world ? {} : RIVALS, label = (side) => NAMES[side] || 'Nobody', inText = (side) => (side === 'me' ? 'you' : NAMES[side] || 'nobody')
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
    const craft = ruleSet.craft ? { ...CRAFT, ...(ruleSet.craft === true ? {} : ruleSet.craft) } : null
    if (craft) ruleSet.craft = craft
    const room = craft ? craft.room : 6
    if (world) ruleSet.seats = SEATS
    const seats = ruleSet.seats === 6 ? 6 : 4
    const SIDES = world ? HOMES_SIX.map((_, i) => (i === world.you ? 'me' : `p${i + 1}`)) : seats === 6 ? SIX : FOUR, homes = ruleSet.homes || (seats === 6 ? HOMES_SIX : HOMES)
    if (world) SIDES.forEach((side, i) => { NAMES[side] = WANDERERS[i] })
    const blankBook = () => ({ pay: 0, release: 0, sold: 0, stock: 0, players: 0, lure: 0, tonic: 0, wall: 0, ...(craft ? { goodsSold: 0, goodsBought: 0 } : {}) })
    const state = {
      level, rules: ruleSet,
      day: 1, days: 7, over: false, winner: null, sides: {}, books: Object.fromEntries(SIDES.map((s) => [s, blankBook()])),
      creatures: {}, land: {}, fight: null, report: [], history: [], acted: [],
      tally: { marches: 0, won: 0, lost: 0, captured: 0, stolen: 0, hunted: 0, moves: { strike: 0, block: 0, trick: 0 } }
    }
    for (const key of keys) state.land[key] = { key, owner: null, guard: null, visitor: null, wall: false, walled: false, fought: 0, hunted: 0, tried: { day: 0, sides: [], lapsed: 0 } }
    const others = homes.filter((h) => h !== home)
    SIDES.forEach((side, i) => { state.sides[side] = { name: NAMES[side], home: world ? homes[i] : side === 'me' ? home : others[i - 1], tokens: 60, points: 0, marches: 3, peeked: false } })
    const isBot = (side) => (world ? !state.people[side] : side !== 'me')
    let acting = 'me' // whose fight state.fight is
    if (world) {
      Object.assign(state, { people: {}, fights: {}, past: [], asks: {}, time: 0, minted: SIDES.map(() => 0), moves: SIDES.map(() => 0) })
      Object.defineProperty(state, 'fight', { get: () => state.fights[acting] || null, set: (f) => { if (f) state.fights[acting] = f; else delete state.fights[acting] }, enumerable: false, configurable: true })
    }
    /** A new id. In a shared world each side counts its own, so two people brewing at once can't swap flasks. */
    const mint = (letter, side) => { if (!world) return letter + (nextId++); const i = SIDES.indexOf(side); return `${letter}${i + 1}-${++state.minted[i]}` }
    const hidden = new Map() // mixture -> secret potion
    if (craft) {
      state.offers = []; state.traded = []; state.names = {}
      for (const side of SIDES) Object.assign(state.sides[side], { bag: Object.fromEntries([...KINDS, ...Object.keys(craft.recipes)].map((g) => [g, 0])), work: Object.fromEntries(KINDS.map((k) => [k, 0])), master: null, sent: 0, news: [], flasks: [], book: {}, sipped: 0 })
    }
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
      if (craft) {
        const pal = side === 'me' ? craft.pal : null
        for (let i = homeSpecies.length; i < craft.start - (pal ? 1 : 0); i++) makeCreature(homeSpecies[i % homeSpecies.length], 'common', side, 'vault', { rested: 1 })
        if (pal) {
          const nature = manifest.natures.find((n) => n.key === pal.nature)
          Object.assign(makeCreature(pal.species, 'common', side, 'vault', { rested: 1 }), { name: pal.name, nature: nature.key, parts: pal.parts, pal: true, stats: Fight.strong(manifest.species[pal.species].stats.map((v, i) => v + (i === nature.up ? 1 : 0) - (i === nature.down ? 1 : 0)), 'common') })
        }
      }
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
    /** Gone gathering until nightfall. */
    const away = (c) => craft && c.out === state.day
    /** The unfinished fight that has hold of this land or this creature, if any. */
    const heldBy = (key, id) => (world ? Object.values(state.fights).find((f) => !f.done && ((key && f.key === key) || (id && (f.foe === id || f.attacker === id)))) || null : null)
    /** Shut while somebody fights there, or while its guard is out fighting. */
    const shut = (key) => !!world && !!state.land[key] && !!(heldBy(key) || (state.land[key].guard && heldBy(null, state.land[key].guard)))
    const instinctOf = (c) => { const n = natures[c.nature]; return n && n.instinct ? n.instinct : null }
    const get = {
      tired: isTired, fits, next: nextKeys, room, shut, bot: isBot, sides: () => SIDES.slice(),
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
      /** Head start of whoever is attacked, after the potions both sides drank. id: who marches. */
      ...(craft ? { edgeFor(id, key, what) { return Math.max(0, get.edge(key, what) - (state.creatures[id]?.boost?.attack || 0)) } } : {}),
      edge(key, what) {
        const l = state.land[key]; if (!l) return 0
        const id = what === 'hunt' ? l.visitor : l.guard
        if (!id) return 0
        const c = state.creatures[id]; if (!c) return 0
        if (c.owner === 'wild') return Fight.EDGE.wild
        const extra = (craft && c.boost?.guard) || 0
        if (isTired(id)) return Fight.EDGE.tired + extra
        return (fits(id, key) ? Fight.EDGE.home : Fight.EDGE.away) + extra
      },
      targets(side) {
        const reachSet = new Set(get.reach(side)), out = []
        for (const key of keys) {
          const l = state.land[key]; if (shut(key)) continue
          if (reachSet.has(key) && l.owner !== side && l.fought !== state.day && !triedToday(l).sides.includes(side) && !foeFull(side, l.owner)) out.push({ key, what: 'attack', foe: l.guard || null })
          if (l.visitor && l.hunted !== state.day && (l.owner === side || reachSet.has(key))) out.push({ key, what: 'hunt', foe: l.visitor })
        }
        return out
      },
      /** How many more creatures may go gathering today. */
      /** Potions of one sort, signed ones too. */
      have: (side, what) => state.sides[side].bag[what] + state.sides[side].flasks.filter((f) => f.what === what).length,
      helper: (side) => get.owned(side).find((c) => away(c) && c.where === 'lab') || null,
      touch: (id) => touchOf(state.creatures[id]),
      /** Three names to offer whoever finds a potion first. */
      namesFor(what) { const n = [...what].reduce((x, ch) => x * 31 + ch.charCodeAt(0), seed) >>> 0; return [0, 1, 2].map((i) => `${WORD_A[(n + i * 3) % 10]} ${WORD_B[((n >>> 4) + i * 7) % 10]}`) },
      trips(side) {
        const own = get.owned(side)
        return Math.max(craft.free, own.filter((c) => get.standing(c.id)).length) - own.filter((c) => away(c) && (c.where === 'farm' || c.where === 'forest')).length
      },
      /** The materials a land gives. */
      kinds: (key) => habitat(key).map((b) => KIND[b]),
      pools: (side) => craft.pools - get.owned(side).filter((c) => away(c) && c.where === 'lake').length,
      /** What tonight adds to the Great Work if nobody takes a guard: only guards that already stood last night harvest, and full sets count extra. */
      ...(craft ? { tonight(side) {
        const w = { ...state.sides[side].work }, was = sum(w)
        for (const key of get.land(side)) { const g = state.land[key].guard; if (g && get.standing(g)) harvest(side, key, fits(g, key) ? state.creatures[g].legend : 1, w) }
        return sum(w) - was
      } } : {}),
      /** 0 to 1: how badly the Great Work wants what this land gives. 1 when it has none of it. */
      ...(craft ? { scarce(side, key) { const w = state.sides[side].work, top = Math.max(1, ...Object.values(w)); return Math.max(...habitat(key).map((b) => 1 - w[KIND[b]] / top)) } } : {}),
      away: (id) => !!state.creatures[id] && !!away(state.creatures[id]),
      kind: (id) => KIND[manifest.species[state.creatures[id].species].biome],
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
        const edge = craft ? get.edgeFor(id, key, what) : get.edge(key, what), inst = instinctOf(f)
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
    const report = (entry) => state.report.push({ day: state.day, ...(world ? { at: state.time } : {}), ...entry })
    const told = (side) => !!world || side !== 'me' // a player alone doesn't need to be told what they did
    /** Every Token movement goes through one of these, so the books always balance. */
    const pay = (side, amount, book) => { state.sides[side].tokens -= amount; state.books[side][book] -= amount }
    const earn = (side, amount, book) => { state.sides[side].tokens += amount; state.books[side][book] += amount }
    const shuffle = (list) => {
      const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }; return a
    }
    if (craft) {
      const plain = Object.values(craft.recipes).map(mixKey), all = []
      KINDS.forEach((a, i) => KINDS.slice(i).forEach((b, j) => { all.push([a, b]); KINDS.slice(i + j).forEach((c) => all.push([a, b, c])) }))
      const open = shuffle(all.map(mixKey).filter((k) => !plain.includes(k)))
      SECRETS.forEach((s, i) => { for (let n = 0; n < WAYS; n++) hidden.set(open[i * WAYS + n], s) })
    }
    const ownCreature = (side, id) => { const c = state.creatures[id]; return !c ? fail('That creature is not here.') : c.owner !== side ? fail('That creature is not yours.') : null }
    const landCheck = (side, key) => !state.land[key] ? fail('That land is not on the map.') : state.land[key].owner !== side ? fail(`${landName(key)} is not yours.`) : null
    const freePlace = (side) => get.working(side).length < room ? 'vault' : get.shown(side).length < 3 ? 'display' : null
    function join(c, side) {
      delete c.boost
      c.legend = Fight.TIERS[c.tier].legend; c.plan = null; c.at = null; c.price = null; c.until = null; c.stood = null
      if (get.working(side).length < room) { c.owner = side; c.place = 'vault' }
      else if (get.shown(side).length < 3) { c.owner = side; c.place = 'display' }
      else { toStock(c); earn(side, state.rules.release ? 0 : Math.floor(c.price / 2), 'release') }
    }
    /** Points are what the Great Work holds: one for every unit, and more for every full set of the four kinds. */
    const workPoints = (side) => sum(state.sides[side].work)
    const sum = (w) => Object.values(w).sort((a, b) => b - a).reduce((n, x, i) => n + x * (i ? 1 + craft.set[i - 1] : 1), 0)
    /** What a guard brings in from its land. Land with two kinds gives the one the Work has less of. */
    function harvest(side, key, amount, w = state.sides[side].work) {
      const kind = habitat(key).map((b) => KIND[b]).sort((a, b) => w[a] - w[b])[0]
      w[kind] += amount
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
      if (craft) {
        for (const [c, i, spent] of [[a, 0, 'attack'], [foe, 1, 'guard']]) if (c.boost) {
          if (days[i] > 0 && c.boost.rest && c.rested > state.day + 1) { c.rested = Math.max(state.day + 1, c.rested - c.boost.rest); delete c.boost.rest }
          delete c.boost[spent]
        }
        if (won && a.boost?.legend) { a.legend = Math.min(Fight.TIERS[a.tier].legend + 3, a.legend + a.boost.legend); delete a.boost.legend }
      }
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
      if (told(f.side)) {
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
      if (away(c)) return fail(`${full(c)} is out gathering until nightfall.`)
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
      const edge = craft ? get.edgeFor(id, key, what) : get.edge(key, what)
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
        const l0 = l.owner; l.owner = side; l.guard = null
        if (told(side)) report({ side, kind: 'walk', key, ...(world ? { from: l0 } : {}), attacker: id, text: `${full(c)} walked into ${landName(key)}.` })
        return ok(`${full(c)} walks into ${landName(key)}.`)
      }
      const foeId = what === 'hunt' ? l.visitor : l.guard, foe = state.creatures[foeId]
      const s = Fight.begin({ species: c.species, stats: c.stats }, { species: foe.species, stats: foe.stats }, edge)
      state.fight = { side, key, what, attacker: id, foe: foeId, from: foe.owner, edge, s, tell: null, peek: null, done: false, won: null, why: null, start: s.score.slice(), ...(world ? { at: state.time } : {}) }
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
      if (away(c)) return fail(`${full(c)} is out gathering until nightfall.`)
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
      if (away(c)) return fail(`${full(c)} is out gathering until nightfall.`)
      if (c.place !== 'vault' && c.place !== 'guard') return fail(`${full(c)} cannot go on display from there.`)
      if (get.shown(side).length >= 3) return fail('You can only show three creatures.')
      if (c.place === 'guard' && c.at && state.land[c.at] && state.land[c.at].guard === c.id) state.land[c.at].guard = null
      c.place = 'display'; c.at = null; c.plan = null; c.price = null; return ok(`${full(c)} is now on display.`)
    }
    function unshowAction(side, id) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id]
      if (c.place !== 'display') return fail(`${full(c)} is not on display.`)
      if (get.working(side).length >= room) return fail('There is no room in the vault.')
      c.place = 'vault'; c.at = null; c.plan = null; c.price = null; return ok(`${full(c)} returns to the vault.`)
    }
    function listAction(side, id, price) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id]
      if (c.place !== 'vault') return fail(`${full(c)} can only be listed from the vault.`)
      if (away(c)) return fail(`${full(c)} is out gathering until nightfall.`)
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
      else if (told(side)) report({ side, kind: 'buy', key: null, text: `${NAMES[side]} bought ${full(c)} for ${price} Tokens.` })
      return ok(`${full(c)} is yours.`)
    }
    function lureAction(side, key, flask) {
      const le = landCheck(side, key); if (le) return le
      const l = state.land[key]
      if (l.visitor) return fail(`${landName(key)} already has a visitor.`)
      if (lureState[side] && lureState[side].day === state.day) return fail(`${side === 'me' ? 'You have' : `${NAMES[side]} has`} already used a lure today.`)
      if (Object.values(lureState).some((x) => x.day === state.day && x.key === key)) return fail(`Somebody already lured ${landName(key)} today.`)
      if (craft) { if (lacks(side, 'lure', flask)) return fail('You have no Lure.'); open(side, 'lure', flask, state.creatures[l.guard]) }
      else { if (state.sides[side].tokens < LURE_COST) return fail(need(LURE_COST - state.sides[side].tokens)); pay(side, LURE_COST, 'lure') }
      lureState[side] = { day: state.day, key }; return ok(`${landName(key)} is lured for tonight.`)
    }
    function tonicAction(side, id, flask) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id]
      if (c.place !== 'vault' && c.place !== 'guard') return fail(`${full(c)} cannot take a tonic there.`)
      if (away(c)) return fail(`${full(c)} is out gathering until nightfall.`)
      if (!isTired(id)) return fail(`${full(c)} is not tired.`)
      if (state.rules.tonics > 0 && used[side].tonics >= state.rules.tonics) return fail(side === 'me' ? "You have used today's Tonic." : `${NAMES[side]} has used today's Tonic.`)
      if (craft) { if (lacks(side, 'tonic', flask)) return fail('You have no Tonic.'); open(side, 'tonic', flask, c) }
      else { if (state.sides[side].tokens < TONIC_COST) return fail(need(TONIC_COST - state.sides[side].tokens)); pay(side, TONIC_COST, 'tonic') }
      used[side].tonics += 1; c.rested = Math.min(c.rested, state.day); c.marched = false; return ok(`${full(c)} wakes up.`)
    }
    function wallAction(side, key, flask) {
      const le = landCheck(side, key); if (le) return le
      const l = state.land[key]; if (l.walled) return fail(`${landName(key)} already had a wall this season.`)
      if (state.rules.walls > 0 && wallsBuilt[side] >= state.rules.walls) return fail(side === 'me' ? 'You have built all your walls for this season.' : `${NAMES[side]} has built all their walls for this season.`)
      if (craft) { if (lacks(side, 'ward', flask)) return fail('You have no Ward.'); open(side, 'ward', flask, state.creatures[l.guard]) }
      else { const cost = get.wallPrice(side); if (state.sides[side].tokens < cost) return fail(need(cost - state.sides[side].tokens)); pay(side, cost, 'wall') }
      wallsBuilt[side] += 1; l.wall = true; l.walled = true; return ok(`${landName(key)} is walled.`)
    }
    // --- the tower: gathering, brewing and selling ---
    const goods = () => Object.keys(craft.value), bagOf = (side) => state.sides[side].bag
    function gatherAction(side, id) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id]
      if (c.place !== 'vault') return fail(`${full(c)} can only go gathering from the vault.`)
      if (away(c)) return fail(`${full(c)} is already out gathering.`)
      if (isTired(id) && !craft.tired) return fail(`${full(c)} is tired until day ${c.rested}.`); if (c.marched) return fail(`${full(c)} has already worked today.`)
      if (get.trips(side) <= 0) return fail('You can send one gatherer for each guard you have standing.')
      c.marched = true; c.out = state.day; c.where = 'farm'; return ok(`${full(c)} goes to work on the farm.`)
    }
    function exploreAction(side, id) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id]; if (!craft.forest) return fail('There is no forest in this game.')
      if (c.place !== 'vault') return fail(`${full(c)} can only go to the forest from home.`)
      if (away(c)) return fail(`${full(c)} is already out.`)
      if (isTired(id)) return fail(`${full(c)} is too tired for the forest until day ${c.rested}.`); if (c.marched) return fail(`${full(c)} has already worked today.`)
      if (get.trips(side) <= 0) return fail('You can send one creature out for each guard you have standing.')
      c.marched = true; c.out = state.day; c.where = 'forest'; return ok(`${full(c)} goes into the forest.`)
    }
    function restAction(side, id) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id]; if (!craft.pools) return fail('There is no lake in this game.')
      if (c.place !== 'vault') return fail(`${full(c)} can only go to the lake from home.`)
      if (away(c)) return fail(`${full(c)} is already out.`)
      if (!isTired(id)) return fail(`${full(c)} is not tired.`)
      if (c.rested <= state.day + 1) return fail(`${full(c)} will be rested tomorrow anyway.`)
      if (get.pools(side) <= 0) return fail(`The lake has room for ${plural(craft.pools, 'creature')} a day.`)
      c.marched = true; c.out = state.day; c.where = 'lake'; return ok(`${full(c)} goes to the lake.`)
    }
    /** Nightfall: everybody comes home with what they found. */
    function comeHome() {
      for (const side of SIDES) state.sides[side].news = []
      for (const c of Object.values(state.creatures).filter((x) => away(x) && SIDES.includes(x.owner))) {
        if (c.where === 'lab') continue
        const me = state.sides[c.owner], item = { where: c.where, id: c.id }, b = c.boost || {}
        if (c.where === 'lake') c.rested = state.day + 1
        else if (c.where === 'forest') {
          item.kind = pick(KINDS); item.n = craft.forest.material + (b.finds || 0); me.bag[item.kind] += item.n
          if (rng() * 100 < craft.forest.find + (b.forest || 0)) {
            const place = freePlace(c.owner)
            if (place) item.found = makeCreature(pick(speciesKeys), tierRoll(VISIT_TIERS), c.owner, place, { rested: state.day + 1 }).id
            else item.left = true
          }
          delete b.finds; delete b.forest
        } else { item.kind = get.kind(c.id); item.n = craft.haul + (b.farm || 0); delete b.farm; me.bag[item.kind] += item.n }
        me.news.push(item)
      }
    }
    /** The familiar knows its home: it brings that habitat's material. */
    function sendAction(side) {
      const me = state.sides[side]; if (!craft.familiar) return fail('There is no familiar in this game.')
      if (me.sent === state.day) return fail('Your familiar is already out.')
      me.sent = state.day; return ok('Your familiar goes out.')
    }
    const homeKind = (side) => { const x = layout.regions[state.sides[side].home.split(':')[0]]; return KIND[x.home || x.mix[0]] }
    function brewAction(side, potion) {
      const recipe = craft.recipes[potion], bag = bagOf(side); if (!recipe) return fail('There is no such recipe.')
      const missing = recipe.find((k) => bag[k] < 1); if (missing) return fail(`You need more ${missing}.`)
      for (const k of recipe) bag[k] -= 1
      const n = state.sides[side].master === potion ? craft.mastered : craft.batch
      if (get.helper(side)) for (let i = 0; i < n; i++) bottle(side, potion); else bag[potion] += n
      return ok(`You brew ${n} ${potion}.`)
    }
    /** A flask of its own: a secret potion, or anything a creature helped with. It is signed by whoever helped. */
    function bottle(side, what) {
      const c = get.helper(side)
      state.sides[side].flasks.push({ id: mint('f', side), what, by: c ? { name: c.name, species: c.species, tier: c.tier, kind: get.kind(c.id), touch: touchOf(c) } : null })
    }
    function helpAction(side, id) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id]
      if (c.place !== 'vault') return fail(`${full(c)} can only help from home.`)
      if (away(c)) return fail(`${full(c)} is already out.`); if (c.marched) return fail(`${full(c)} has already worked today.`)
      if (get.helper(side)) return fail('Somebody is already helping in the Lab today.')
      c.marched = true; c.out = state.day; c.where = 'lab'; return ok(`${full(c)} helps in the Lab today.`)
    }
    /** Any two or three materials. They are used up whatever happens, and the book remembers. */
    function mixAction(side, list) {
      if (!Array.isArray(list) || list.length < 2 || list.length > 3 || !list.every((k) => KINDS.includes(k))) return fail('Mix two or three materials.')
      const bag = bagOf(side), me = state.sides[side], key = mixKey(list), plain = Object.keys(craft.recipes).find((p) => mixKey(craft.recipes[p]) === key)
      if (plain) return brewAction(side, plain)
      const missing = KINDS.find((k) => list.filter((x) => x === k).length > bag[k]); if (missing) return fail(`You need more ${missing}.`)
      for (const k of list) bag[k] -= 1
      const made = hidden.get(key) || (craft.sure && !me.flasks.some((f) => SECRETS.includes(f.what)) ? 'brave' : null); me.book[key] = made
      if (!made) return ok('It turns grey and goes flat. Nobody will drink that.')
      bottle(side, made)
      if (!state.names[made]) {
        state.names[made] = { by: side, name: null, day: state.day }
        if (isBot(side)) { state.names[made].name = `${pick(WORD_A)} ${pick(WORD_B)}`; report({ side, kind: 'found', key: null, text: `${label(side)} discovered a new potion and named it ${state.names[made].name}.` }) }
      }
      return ok('Something new.')
    }
    function nameAction(side, what, name) {
      const n = state.names[what]; if (!n || n.by !== side) return fail('Only whoever found it first may name it.')
      if (n.name) return fail('It already has a name.')
      name = String(name || '').trim().replace(/ +/g, ' '); if (!/^[A-Za-z][A-Za-z' -]{2,17}$/.test(name)) return fail('Use 3 to 18 letters.')
      n.name = name; if (world) report({ side, kind: 'found', key: null, text: `${label(side)} discovered a new potion and named it ${name}.` })
      return ok(`From now on it is called ${name}.`)
    }
    const drink = (c, more) => { c.boost = c.boost || {}; for (const [k, n] of Object.entries(more)) c.boost[k] = (c.boost[k] || 0) + n }
    /** Takes a potion out of the bag, or a flask if it is named or nothing else is left. Its touch goes to c, if anybody is there. */
    function open(side, what, flask, c) {
      const me = state.sides[side], f = flask ? me.flasks.find((x) => x.id === flask) : me.bag[what] ? null : me.flasks.find((x) => x.what === what)
      if (f) { me.flasks = me.flasks.filter((x) => x !== f); if (f.by) { const { back, ...rest } = f.by.touch; if (back) me.bag[f.by.kind] += back; if (c && c.owner === side) drink(c, rest) } } else me.bag[what] -= 1
    }
    const lacks = (side, what, flask) => (flask ? !state.sides[side].flasks.some((f) => f.id === flask && f.what === what) : !get.have(side, what))
    function sipAction(side, id, flask) {
      const err = ownCreature(side, id); if (err) return err
      const c = state.creatures[id], me = state.sides[side], f = me.flasks.find((x) => x.id === flask), max = Fight.TIERS[c.tier].legend + 3
      if (!f || !SECRETS.includes(f.what)) return fail('You do not have that potion.')
      if (c.place !== 'vault' && c.place !== 'guard') return fail(`${full(c)} cannot drink there.`)
      if (away(c)) return fail(`${full(c)} is out until nightfall.`)
      if (me.sipped === state.day) return fail('One discovered potion a day is enough.')
      if (f.what === 'renown' && c.legend >= max) return fail(`${full(c)} cannot become more famous.`)
      if (f.what === 'wind' && !get.owned(side).some((x) => isTired(x.id))) return fail('Nobody is tired.')
      me.sipped = state.day; open(side, f.what, flask, c)
      if (f.what === 'bloom') drink(c, { farm: 3 }); else if (f.what === 'scent') drink(c, { forest: 100 }); else if (f.what === 'brave') drink(c, { attack: 6 }); else if (f.what === 'stone') drink(c, { guard: 6 })
      else if (f.what === 'renown') c.legend += 1
      else for (const x of get.owned(side)) if (isTired(x.id)) x.rested -= 1
      return ok(`${full(c)} drinks it.`)
    }
    function masterAction(side, potion) {
      if (!craft.recipes[potion]) return fail('There is no such recipe.')
      if (state.sides[side].master) return fail('Your tower has already mastered a recipe.')
      state.sides[side].master = potion; return ok(`Your tower masters the ${potion}.`)
    }
    function offerAction(side, good, price) {
      const f = state.sides[side].flasks.find((x) => x.id === good); if (f) good = f.what
      if (!goods().includes(good)) return fail('That cannot be sold.')
      const low = Math.ceil((craft.value[good] * craft.low) / 100), high = Math.floor((craft.value[good] * craft.high) / 100)
      if (!Number.isInteger(price) || price < low || price > high) return fail(`Set a price from ${low} to ${high} Tokens.`)
      if (f) { state.sides[side].flasks = state.sides[side].flasks.filter((x) => x !== f); state.offers.push({ id: mint('o', side), seller: side, good, flask: f, price, day: state.day }); return ok(`It is for sale at ${price} Tokens.`) }
      if (!(bagOf(side)[good] >= 1)) return fail(`You have no ${good} to sell.`)
      bagOf(side)[good] -= 1; state.offers.push({ id: mint('o', side), seller: side, good, price, day: state.day }); return ok(`Your ${good} is for sale at ${price} Tokens.`)
    }
    function withdrawAction(side, id) {
      const o = state.offers.find((x) => x.id === id && x.seller === side); if (!o) return fail('That is not your listing.')
      state.offers = state.offers.filter((x) => x !== o); if (o.flask) state.sides[side].flasks.push(o.flask); else bagOf(side)[o.good] += 1; return ok(`You take back your ${o.good}.`)
    }
    function takeAction(side, id) {
      const o = state.offers.find((x) => x.id === id); if (!o) return fail('That is no longer for sale.')
      if (o.seller === side) return fail('That is your own listing.')
      if (state.sides[side].tokens < o.price) return fail(need(o.price - state.sides[side].tokens))
      state.offers = state.offers.filter((x) => x !== o)
      pay(side, o.price, 'goodsBought'); earn(o.seller, Math.floor((o.price * (100 - craft.fee)) / 100), 'goodsSold'); if (o.flask) state.sides[side].flasks.push(o.flask); else bagOf(side)[o.good] += 1
      state.traded.push({ day: state.day, good: o.good, price: o.price, seller: o.seller, buyer: side }); return ok(`You buy ${o.good} for ${o.price} Tokens.`)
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
        if (craft) harvest(l.owner, key, pts); else gained[l.owner] += pts
      }
      if (craft) {
        for (const side of SIDES) gained[side] = workPoints(side) - state.sides[side].points
        for (const side of SIDES) if (state.sides[side].sent === state.day) bagOf(side)[homeKind(side)] += craft.familiar
        comeHome()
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
        const buyers = SIDES.filter((s) => s !== seller && (!world || isBot(s)) && state.sides[s].tokens >= c.price && freePlace(s) && (!market || boughtPlayers[s] < (market.buys || 0)))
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
      const wild = (craft && craft.wild) || seats
      let extra = wild / 2
      while (extra > 0 && Object.values(state.land).filter((l) => l.visitor).length < wild) {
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
      for (const rival of shuffle(world ? SIDES.filter(isBot) : SIDES.slice(1))) {
        if (rng() < 0.5) { botTurn(rival); state.acted.push(rival) }
      }
    }
    function botTurn(side) { const was = acting; acting = side; try { globalThis.TurfBot.turn(game, side) } finally { acting = was } }
    // --- a shared world ---
    /** Everything the clock does up to this moment, in order: fights that run out of time, and nights. */
    function tick(now) {
      for (;;) {
        const late = Object.values(state.fights).filter((f) => !f.done).sort((a, b) => a.at - b.at || SIDES.indexOf(a.side) - SIDES.indexOf(b.side))[0], dusk = state.over ? Infinity : world.nights[state.day - 1] ?? Infinity
        const lapse = late ? late.at + FIGHT_TIME : Infinity, next = Math.min(lapse, dusk); if (next > now) break
        state.time = next; if (lapse <= dusk) runOut(late); else nightfall()
      }
      state.time = Math.max(state.time, now)
    }
    function runOut(f) { // dice of its own, or a copy picked up elsewhere would roll differently
      const was = acting, i = SIDES.indexOf(f.side); acting = f.side; dice = makeRng(stir(seed, 50 + i, state.day * 1000 + state.moves[i])); try { settleFight(f, true) } finally { acting = was } }
    function nightfall() {
      for (const f of Object.values(state.fights)) if (!f.done) runOut(f)
      const mine = SIDES.includes('me') ? { day: state.day, points: Object.fromEntries(SIDES.map((s) => [s, state.sides[s].points])), tokens: state.sides.me.tokens, land: get.land('me'), owned: get.owned('me').map((c) => ({ id: c.id, rested: c.rested })) } : null
      dice = makeRng(stir(seed, 97, state.day))
      for (const rival of shuffle(SIDES.filter(isBot))) if (!state.acted.includes(rival)) botTurn(rival)
      night(); state.fights = {}; state.eve = mine; state.past = state.report; state.report = []
      if (!state.over) stagger()
    }
    /** Somebody takes a seat over from the bot that kept it warm, as it stands, and brings a companion. */
    function arriveAction(side, who) {
      if (state.people[side]) return fail('Somebody already lives there.')
      state.people[side] = { name: String(who.name), robe: String(who.robe) }; NAMES[side] = side === 'me' ? 'You' : String(who.name); state.sides[side].name = NAMES[side]
      const pal = who.pal, nature = manifest.natures.find((n) => n.key === pal.nature)
      let place = freePlace(side)
      if (!place) { const out = get.working(side).filter((c) => c.place === 'vault' && c.tier === 'common')[0]; if (out) { delete state.creatures[out.id]; place = 'vault' } }
      if (place) {
        const stats = manifest.species[pal.species].stats.map((v, i) => v + (i === nature.up ? 1 : 0) - (i === nature.down ? 1 : 0)), id = `pal${SIDES.indexOf(side) + 1}`
        state.creatures[id] = { id, species: pal.species, name: pal.name, tier: 'common', nature: nature.key, parts: pal.parts, mutation: 'none', pal: true, stats: Fight.strong(stats, 'common'), owner: side, place, at: null, plan: null, legend: Fight.TIERS.common.legend, rested: state.day, marched: false, stood: null, price: null, until: null }
      }
      Object.assign(state.sides[side], { marches: 3, peeked: false }); report({ side, kind: 'arrive', key: null, text: `${String(who.name)} came ashore.` })
      return ok(`${String(who.name)} came ashore.`)
    }
    /** Why this can't be touched right now, or null. */
    function locked(name, args) {
      if (name === 'march' && shut(args[1])) return 'Somebody is fighting over that land. Try again in a minute.'
      if (name in LANDS && name !== 'march' && heldBy(args[LANDS[name]])) return 'Somebody is fighting there right now. Try again in a minute.'
      if (name in TOUCHES && heldBy(null, args[0])) return 'It is in the middle of a fight.'
      return null
    }
    /** Everything a phone needs to pick the game up elsewhere: the state and what the closures remember. */
    const save = () => JSON.stringify({ state, nextId, stockOrder, lureState, used, wallsBuilt, boughtPlayers, foeAttacks, nameCount, names: NAMES })
    function restore(text) {
      const s = JSON.parse(text)
      for (const k of Object.keys(state)) delete state[k]
      Object.assign(state, s.state); state.rules = ruleSet
      nextId = s.nextId; stockOrder = s.stockOrder; lureState = s.lureState; foeAttacks = s.foeAttacks
      for (const [to, from] of [[used, s.used], [wallsBuilt, s.wallsBuilt], [boughtPlayers, s.boughtPlayers], [nameCount, s.nameCount], [NAMES, s.names]]) { for (const k of Object.keys(to)) delete to[k]; Object.assign(to, from) }
    }
    function endDayAction(side, before, after) {
      if (world) return fail('Night falls by itself.')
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
      if (!Object.hasOwn(state.sides, side)) return fail('That side is not playing.')
      if (!world) return perform(side, name, args)
      const was = acting; acting = side
      try {
        const i = SIDES.indexOf(side), person = !isBot(side)
        if (person) { const why = locked(name, args); if (why) return fail(why); dice = makeRng(stir(seed, i + 1, state.moves[i])) }
        const r = name === 'arrive' ? arriveAction(side, args[0]) : perform(side, name, args)
        if (person && r.ok) state.moves[i] += 1
        return r
      } finally { acting = was }
    }
    function perform(side, name, args) {
      if (state.over) return fail('The season is over.')
      if (state.fight && !['move', 'peek', 'finish', 'lapse'].includes(name)) return fail('Finish the fight first.')
      if (craft) switch (name) {
        case 'gather': return gatherAction(side, args[0])
        case 'explore': return exploreAction(side, args[0])
        case 'rest': return restAction(side, args[0])
        case 'send': return sendAction(side)
        case 'brew': return brewAction(side, args[0])
        case 'help': return helpAction(side, args[0])
        case 'mix': return mixAction(side, args[0])
        case 'name': return nameAction(side, args[0], args[1])
        case 'sip': return sipAction(side, args[0], args[1])
        case 'master': return masterAction(side, args[0])
        case 'offer': return offerAction(side, args[0], args[1])
        case 'withdraw': return withdrawAction(side, args[0])
        case 'take': return takeAction(side, args[0])
      }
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
        case 'lure': return lureAction(side, args[0], args[1])
        case 'tonic': return tonicAction(side, args[0], args[1])
        case 'wall': return wallAction(side, args[0], args[1])
        case 'endDay': return endDayAction(side, args[0], args[1])
        default: return fail('Unknown action.')
      }
    }
    const game = { state, get, act: (name, ...args) => apply('me', name, args), play: (side, name, ...args) => apply(side, name, args), random: rng, ...(world ? { tick, save, restore, side: (i) => SIDES[i] } : {}) }
    if (state.rules.staggered && !state.rules.calm) stagger() // calm: a first season, where nobody moves before the player has
    return game
  }
  globalThis.createTurf = createTurf
})()
