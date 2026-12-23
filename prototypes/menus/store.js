/* In-memory game store for the menu prototype. Classic script: sets globalThis.createStore. */
(function () {
  'use strict'

  const CONFIG = {
    bumpBps: 2500,
    feeBps: 500,
    poolBps: 300,
    decayBps: 500,
    strongholdMin: 5,
    strongholdBonusBps: 1000,
    maxLayers: 5,
    layerHours: 24,
    layerBps: 1000,
    siegeCost: 50,
    siegeHours: 4,
    stripMinutes: 15,
    breachMinutes: 60,
    clanCost: 100,
    clanMax: 20,
    clanWaitHours: 24
  }

  const CLAN_COLOURS = ['#5cc8ff', '#ff9f5c', '#c79bff', '#ff7ac6', '#ffd84d', '#4fe0b5']

  const OTHER_PLAYERS = [
    ['p1', 'Moss Lantern'],
    ['p2', 'Quiet Harbor'],
    ['p3', 'Copper Wren'],
    ['p4', 'Salt Meadow'],
    ['p5', 'Amber Kite'],
    ['p6', 'Cinder Vale'],
    ['p7', 'Tidal Fox'],
    ['p8', 'Pale Juniper'],
    ['p9', 'Rook Ember']
  ]

  const MINUTE = 60000
  const HOUR = 3600000
  const DAY = 86400000

  function copyTree(value) {
    return JSON.parse(JSON.stringify(value))
  }

  function createStore(founders, manifest, scene, now) {
    const state = {
      now,
      me: 'you',
      online: true,
      loading: false,
      isAdmin: false,
      wallet: 1000,
      config: { ...CONFIG },
      players: {},
      creatures: {},
      hubs: {},
      edges: [],
      pools: {},
      clans: {},
      clanWaitUntil: null,
      activity: []
    }

    state.players.you = { id: 'you', name: 'You' }
    for (const [id, name] of OTHER_PLAYERS) state.players[id] = { id, name }

    const founderList = founders && Array.isArray(founders.founders) ? founders.founders : []
    founderList.forEach((f, i) => {
      const id = 'c' + (i + 1)
      state.creatures[id] = {
        id,
        species: f.species,
        name: f.name,
        biome: f.biome,
        pool: f.pool,
        rarity: f.rarity,
        nature: f.nature,
        parts: f.parts,
        mutation: f.mutation,
        note: f.note,
        stats: Array.isArray(f.stats) ? f.stats.slice() : f.stats,
        basePrice: f.basePrice,
        price: f.basePrice,
        owner: null,
        retired: false,
        history: []
      }
      if (!state.pools[f.pool]) {
        state.pools[f.pool] = { key: f.pool, biome: f.biome, exchange: f.exchange, tokens: 0 }
      }
    })

    if (scene !== 'empty') {
      const poolTokens = [480, 415, 350, 290, 230, 175, 120, 60]
      Object.values(state.pools).forEach((pool, i) => {
        pool.tokens = poolTokens[i % poolTokens.length]
      })
    }

    const hubList = founders && Array.isArray(founders.hubs) ? founders.hubs : []
    const hubSlugs = []
    for (const h of hubList) {
      hubSlugs.push(h.slug)
      state.hubs[h.slug] = {
        slug: h.slug,
        name: h.name,
        country: h.country,
        lat: h.lat,
        lon: h.lon,
        biome: h.biome,
        rent: h.rent,
        basePrice: h.basePrice,
        price: h.basePrice,
        owner: null,
        rentDue: 0,
        layers: [],
        breachedUntil: null,
        siege: null
      }
    }

    state.edges = (founders && Array.isArray(founders.edges) ? founders.edges : []).map((e) => [e[0], e[1]])

    let nextClanNum = 1
    let nextActivityNum = 1

    function addActivity(kind, text, target, loss) {
      const item = {
        id: 'a' + nextActivityNum++,
        at: state.now,
        kind,
        text,
        target: target || null,
        loss: !!loss,
        read: false
      }
      state.activity.unshift(item)
      return item
    }

    function pickColour() {
      const used = new Set(Object.values(state.clans).map((c) => c.colour))
      for (const colour of CLAN_COLOURS) if (!used.has(colour)) return colour
      return CLAN_COLOURS[Object.keys(state.clans).length % CLAN_COLOURS.length]
    }

    function makeClan(id, tag, name, colour, treasury, members) {
      state.clans[id] = { id, tag, name, colour, treasury, members }
    }

    function ownOthersNew() {
      const refs = []
      let ci = 0
      let hi = 0
      while (ci < founderList.length || hi < hubSlugs.length) {
        if (ci < founderList.length) refs.push({ type: 'creature', id: 'c' + (ci + 1) })
        if (hi < hubSlugs.length) refs.push({ type: 'hub', id: hubSlugs[hi] })
        ci++
        hi++
      }
      const total = refs.length
      if (total === 0) return
      const want = Math.floor(total * 0.6 + 0.5)
      for (let k = 0; k < want; k++) {
        const idx = (k * 37 + 17) % total
        const ref = refs[idx]
        const playerId = 'p' + ((k % 9) + 1)
        if (ref.type === 'creature') state.creatures[ref.id].owner = playerId
        else state.hubs[ref.id].owner = playerId
      }
    }

    function buildNewClans() {
      const groups = [
        ['cl1', 'MOTH', 'Lantern Watch', CLAN_COLOURS[0], 320, ['p1', 'p2', 'p3']],
        ['cl2', 'WREN', 'Wren Court', CLAN_COLOURS[1], 210, ['p4', 'p5', 'p6']],
        ['cl3', 'RIFT', 'Rift Guild', CLAN_COLOURS[2], 140, ['p7', 'p8', 'p9']]
      ]
      for (const [id, tag, name, colour, treasury, players] of groups) {
        makeClan(id, tag, name, colour, treasury, players.map((player, i) => ({
          player,
          role: i === 0 ? 'leader' : 'member'
        })))
      }
    }

    function buildVeteran(mode) {
      state.wallet = 640

      // Other creatures belong to the nine other players; seven belong to us.
      founderList.forEach((f, i) => {
        const c = state.creatures['c' + (i + 1)]
        if (!c.owner) c.owner = 'p' + ((i % 9) + 1)
      })

      const mineCreatureIds = ['c1', 'c8', 'c9', 'c19', 'c27', 'c37', 'c57']
      mineCreatureIds.forEach((id, i) => {
        const c = state.creatures[id]
        c.owner = 'you'
        c.history = [{ buyer: 'you', seller: null, price: c.basePrice, at: now - (i + 3) * HOUR }]
      })

      makeClan('cl1', 'MOTH', 'Lantern Watch', CLAN_COLOURS[0], 500, [
        { player: 'p1', role: 'leader' },
        { player: 'you', role: 'officer' },
        { player: 'p2', role: 'member' },
        { player: 'p3', role: 'member' },
        { player: 'p4', role: 'member' },
        { player: 'p5', role: 'member' }
      ])
      makeClan('cl2', 'WREN', 'Wren Court', CLAN_COLOURS[1], 300, [
        { player: 'p6', role: 'leader' },
        { player: 'p7', role: 'member' }
      ])
      makeClan('cl3', 'RIFT', 'Rift Guild', CLAN_COLOURS[2], 250, [{ player: 'p8', role: 'leader' }])
      makeClan('cl4', 'DUSK', 'Dusk Pack', CLAN_COLOURS[3], 200, [{ player: 'p9', role: 'leader' }])

      const myHubs = ['london', 'paris', 'rome', 'berlin']
      for (const slug of myHubs) {
        const h = state.hubs[slug]
        h.owner = 'you'
        h.rentDue = h.rent
      }

      // A handful of rival hubs, kept too sparse to form a Stronghold.
      state.hubs.istanbul.owner = 'p6'
      state.hubs.moscow.owner = 'p6'
      state.hubs['new-york'].owner = 'p8'
      state.hubs['los-angeles'].owner = 'p8'
      state.hubs.tokyo.owner = 'p9'
      state.hubs.seoul.owner = 'p9'

      state.activity = [
        {
          id: 'a1',
          at: now - 5 * MINUTE,
          kind: 'taken',
          text: 'Wren Court took Tokyo from you.',
          target: { type: 'hub', id: 'tokyo' },
          loss: true,
          read: false
        },
        {
          id: 'a2',
          at: now - 25 * MINUTE,
          kind: 'siege',
          text: 'Your clan started a siege on Istanbul.',
          target: { type: 'hub', id: 'istanbul' },
          loss: false,
          read: false
        },
        {
          id: 'a3',
          at: now - HOUR,
          kind: 'sold',
          text: 'Flicker Tax was bought from you.',
          target: { type: 'creature', id: 'c15' },
          loss: true,
          read: false
        },
        {
          id: 'a4',
          at: now - 2 * HOUR,
          kind: 'clan',
          text: 'You became an officer of Lantern Watch.',
          target: null,
          loss: false,
          read: false
        },
        {
          id: 'a5',
          at: now - 3 * HOUR,
          kind: 'payday',
          text: 'Dividends paid 24 Tokens.',
          target: null,
          loss: false,
          read: true
        },
        {
          id: 'a6',
          at: now - 5 * HOUR,
          kind: 'rent',
          text: 'Rent came due on Rome.',
          target: { type: 'hub', id: 'rome' },
          loss: false,
          read: true
        },
        {
          id: 'a7',
          at: now - 8 * HOUR,
          kind: 'bought',
          text: 'You bought Rome.',
          target: { type: 'hub', id: 'rome' },
          loss: false,
          read: true
        },
        {
          id: 'a8',
          at: now - 12 * HOUR,
          kind: 'siege',
          text: 'A rival siege on London began.',
          target: { type: 'hub', id: 'london' },
          loss: false,
          read: true
        },
        {
          id: 'a9',
          at: now - DAY,
          kind: 'breach',
          text: 'The walls of Berlin held.',
          target: { type: 'hub', id: 'berlin' },
          loss: false,
          read: true
        }
      ]

      if (mode === 'war') {
        state.isAdmin = true
        const madrid = state.hubs.madrid
        madrid.owner = 'you'
        madrid.rentDue = madrid.rent

        state.hubs.london.layers = [now + 20 * HOUR, now + 21 * HOUR, now + 22 * HOUR]
        state.hubs.london.siege = {
          clan: 'cl2',
          endsAt: now + 2 * HOUR,
          nextStripAt: now + 15 * MINUTE
        }

        state.hubs.paris.breachedUntil = now + 60 * MINUTE

        state.hubs.istanbul.layers = [now + 20 * HOUR, now + 24 * HOUR]
        state.hubs.istanbul.siege = {
          clan: 'cl1',
          endsAt: now + 3 * HOUR,
          nextStripAt: now
        }
      } else if (mode === 'offline') {
        state.online = false
      } else if (mode === 'loading') {
        state.loading = true
      }
    }

    if (scene === 'new') {
      ownOthersNew()
      buildNewClans()
    } else if (scene === 'empty') {
      // Nobody owns anything and there are no clans.
    } else if (scene === 'veteran' || scene === 'war' || scene === 'offline' || scene === 'loading') {
      buildVeteran(scene)
    }

    for (const id of Object.keys(state.clans)) {
      const m = /^cl(\d+)$/.exec(id)
      if (m) nextClanNum = Math.max(nextClanNum, Number(m[1]) + 1)
    }
    for (const a of state.activity) {
      const m = /^a(\d+)$/.exec(a.id)
      if (m) nextActivityNum = Math.max(nextActivityNum, Number(m[1]) + 1)
    }

    function fail(error) {
      return { ok: false, error }
    }

    function ok(message) {
      return { ok: true, message }
    }

    function offlineGuard() {
      if (state.online === false) return fail("You're offline. Try again in a moment.")
      return null
    }

    function activeLayers(hub) {
      return hub.layers.filter((expiresAt) => expiresAt > state.now)
    }

    function rentAmount(hub, strongMap, myClanId) {
      const base = Math.floor(hub.rentDue || 0)
      if (base <= 0) return 0
      const bonus = myClanId && strongMap.get(hub.slug) === myClanId
        ? Math.floor((base * state.config.strongholdBonusBps) / 10000)
        : 0
      return base + bonus
    }

    const get = {
      name(playerId) {
        const p = state.players[playerId]
        return p ? p.name : null
      },

      clanOf(playerId) {
        for (const clan of Object.values(state.clans)) {
          if (clan.members.some((m) => m.player === playerId)) return clan
        }
        return null
      },

      myClan() {
        return get.clanOf('you')
      },

      myRole() {
        const clan = get.myClan()
        if (!clan) return null
        const m = clan.members.find((x) => x.player === 'you')
        return m ? m.role : null
      },

      shares(pool) {
        let n = 0
        for (const c of Object.values(state.creatures)) {
          if (!c.retired && c.pool === pool) n++
        }
        return n
      },

      layerCount(slug) {
        const h = state.hubs[slug]
        return h ? activeLayers(h).length : 0
      },

      layerCost(slug) {
        const h = state.hubs[slug]
        if (!h) return 0
        return Math.ceil((h.price * state.config.layerBps) / 10000)
      },

      strongholds() {
        const adj = new Map()
        for (const slug of Object.keys(state.hubs)) adj.set(slug, new Set())
        for (const [a, b] of state.edges) {
          if (adj.has(a) && adj.has(b)) {
            adj.get(a).add(b)
            adj.get(b).add(a)
          }
        }
        const hubClan = new Map()
        for (const [slug, h] of Object.entries(state.hubs)) {
          if (!h.owner) continue
          const clan = get.clanOf(h.owner)
          if (clan) hubClan.set(slug, clan.id)
        }
        const result = new Map()
        const seen = new Set()
        for (const slug of Object.keys(state.hubs)) {
          if (seen.has(slug)) continue
          const clanId = hubClan.get(slug)
          if (!clanId) {
            seen.add(slug)
            continue
          }
          const component = []
          const queue = [slug]
          seen.add(slug)
          while (queue.length) {
            const cur = queue.shift()
            component.push(cur)
            for (const nb of adj.get(cur) || []) {
              if (!seen.has(nb) && hubClan.get(nb) === clanId) {
                seen.add(nb)
                queue.push(nb)
              }
            }
          }
          if (component.length >= state.config.strongholdMin) {
            for (const s of component) result.set(s, clanId)
          }
        }
        return result
      },

      touches(slug) {
        const my = get.myClan()
        if (!my || !state.hubs[slug]) return false
        for (const [a, b] of state.edges) {
          let other = null
          if (a === slug) other = b
          else if (b === slug) other = a
          else continue
          const h = state.hubs[other]
          if (!h || !h.owner) continue
          const clan = get.clanOf(h.owner)
          if (clan && clan.id === my.id) return true
        }
        return false
      },

      holdings(playerId) {
        let sum = 0
        for (const c of Object.values(state.creatures)) {
          if (c.owner === playerId && !c.retired) sum += c.price
        }
        for (const h of Object.values(state.hubs)) {
          if (h.owner === playerId) sum += h.price
        }
        return sum
      },

      mine(kind) {
        if (kind === 'creatures') {
          return Object.values(state.creatures).filter((c) => c.owner === 'you' && !c.retired)
        }
        if (kind === 'hubs') return Object.values(state.hubs).filter((h) => h.owner === 'you')
        return []
      },

      rentTotal() {
        const strong = get.strongholds()
        const myClanId = get.myClan() ? get.myClan().id : null
        let total = 0
        for (const h of Object.values(state.hubs)) {
          if (h.owner === 'you') total += rentAmount(h, strong, myClanId)
        }
        return total
      }
    }

    function act(name, ...args) {
      switch (name) {
        case 'buyCreature': {
          const [id, maxPrice] = args
          const off = offlineGuard()
          if (off) return off
          const c = state.creatures[id]
          if (!c) return fail('That creature does not exist.')
          if (c.retired) return fail('That creature has been retired.')
          if (c.owner === 'you') return fail('You already own that creature.')
          const price = c.price
          if (!Number.isFinite(maxPrice) || price > maxPrice) return fail('The price changed. Check it again.')
          if (state.wallet < price) return fail(`You need ${price - state.wallet} more Tokens.`)
          const seller = c.owner
          state.wallet -= price
          const newPrice = Math.ceil((price * (10000 + state.config.bumpBps)) / 10000)
          c.history.unshift({ buyer: 'you', seller, price, at: state.now })
          c.owner = 'you'
          c.price = newPrice
          const pool = state.pools[c.pool]
          if (pool) pool.tokens += Math.floor((price * state.config.poolBps) / 10000)
          const msg = `${c.name} is yours.`
          addActivity('bought', msg, { type: 'creature', id: c.id }, false)
          return ok(msg)
        }

        case 'buyHub': {
          const [slug, maxPrice] = args
          const off = offlineGuard()
          if (off) return off
          const h = state.hubs[slug]
          if (!h) return fail('That hub does not exist.')
          if (h.owner === 'you') return fail('You already own that hub.')
          if (activeLayers(h).length > 0) return fail('That hub is fortified. Besiege it first.')
          const price = h.price
          if (!Number.isFinite(maxPrice) || price > maxPrice) return fail('The price changed. Check it again.')
          if (state.wallet < price) return fail(`You need ${price - state.wallet} more Tokens.`)
          state.wallet -= price
          h.owner = 'you'
          h.price = Math.ceil((price * (10000 + state.config.bumpBps)) / 10000)
          h.layers = []
          h.siege = null
          const msg = `${h.name} is yours.`
          addActivity('bought', msg, { type: 'hub', id: h.slug }, false)
          return ok(msg)
        }

        case 'claimRent': {
          const [slug] = args
          const off = offlineGuard()
          if (off) return off
          const strong = get.strongholds()
          const myClanId = get.myClan() ? get.myClan().id : null
          if (slug !== undefined && slug !== null) {
            const h = state.hubs[slug]
            if (!h) return fail('That hub does not exist.')
            if (h.owner !== 'you') return fail('That hub is not yours.')
            const amount = rentAmount(h, strong, myClanId)
            if (amount <= 0) return fail('Nothing to collect yet.')
            h.rentDue = 0
            state.wallet += amount
            const msg = `Collected ${amount} Tokens from ${h.name}.`
            addActivity('rent', msg, { type: 'hub', id: h.slug }, false)
            return ok(msg)
          }
          const collectible = Object.values(state.hubs).filter(
            (h) => h.owner === 'you' && rentAmount(h, strong, myClanId) > 0
          )
          if (collectible.length === 0) return fail('Nothing to collect yet.')
          let total = 0
          for (const h of collectible) total += rentAmount(h, strong, myClanId)
          for (const h of collectible) h.rentDue = 0
          state.wallet += total
          const msg = `Collected ${total} Tokens in rent.`
          addActivity('rent', msg, null, false)
          return ok(msg)
        }

        case 'fortify': {
          const [slug] = args
          const off = offlineGuard()
          if (off) return off
          const h = state.hubs[slug]
          if (!h) return fail('That hub does not exist.')
          const myClan = get.myClan()
          const sameClan = myClan && h.owner && get.clanOf(h.owner) && get.clanOf(h.owner).id === myClan.id
          if (h.owner !== 'you' && !sameClan) return fail('You can only fortify a hub your clan holds.')
          if (h.breachedUntil && h.breachedUntil > state.now) return fail('That hub is breached. Wait for it to settle.')
          const active = activeLayers(h)
          if (active.length >= state.config.maxLayers) return fail('That hub is already at maximum layers.')
          const cost = get.layerCost(slug)
          if (state.wallet < cost) return fail(`You need ${cost - state.wallet} more Tokens.`)
          state.wallet -= cost
          active.push(state.now + state.config.layerHours * HOUR)
          active.sort((a, b) => a - b)
          h.layers = active
          return ok(`Added a layer to ${h.name}.`)
        }

        case 'startSiege': {
          const [slug] = args
          const off = offlineGuard()
          if (off) return off
          const h = state.hubs[slug]
          if (!h) return fail('That hub does not exist.')
          const myClan = get.myClan()
          if (!myClan) return fail('You are not in a clan.')
          const role = get.myRole()
          if (role !== 'officer' && role !== 'leader') return fail('Only officers and leaders can start a siege.')
          if (activeLayers(h).length === 0) return fail('That hub is not fortified.')
          const ownerClan = h.owner ? get.clanOf(h.owner) : null
          if (ownerClan && ownerClan.id === myClan.id) return fail('That hub belongs to your clan.')
          if (!ownerClan) return fail('That hub is not held by a rival clan.')
          if (!get.touches(slug)) return fail("That hub does not touch your clan's territory.")
          if (h.siege) {
            if (h.siege.clan === myClan.id) return fail('Your clan is already besieging that hub.')
            return fail('That hub is already under siege.')
          }
          const cost = state.config.siegeCost
          if (myClan.treasury < cost) return fail(`The treasury needs ${cost - myClan.treasury} more Tokens.`)
          myClan.treasury -= cost
          h.siege = {
            clan: myClan.id,
            endsAt: state.now + state.config.siegeHours * HOUR,
            nextStripAt: state.now + state.config.stripMinutes * MINUTE
          }
          const msg = `Siege started on ${h.name}.`
          addActivity('siege', msg, { type: 'hub', id: h.slug }, false)
          return ok(msg)
        }

        case 'strip': {
          const [slug] = args
          const off = offlineGuard()
          if (off) return off
          const h = state.hubs[slug]
          if (!h) return fail('That hub does not exist.')
          const myClan = get.myClan()
          if (!myClan || !h.siege || h.siege.clan !== myClan.id) {
            return fail('Your clan has no siege on that hub.')
          }
          if (state.now < h.siege.nextStripAt) return fail('The siege lines are not ready yet.')
          const active = activeLayers(h)
          const cost = get.layerCost(slug)
          if (state.wallet < cost) return fail(`You need ${cost - state.wallet} more Tokens.`)
          state.wallet -= cost
          if (active.length > 0) {
            let earliest = 0
            for (let i = 1; i < active.length; i++) {
              if (active[i] < active[earliest]) earliest = i
            }
            active.splice(earliest, 1)
          }
          h.layers = active
          if (h.layers.length === 0) {
            h.siege = null
            h.breachedUntil = state.now + state.config.breachMinutes * MINUTE
            const msg = `${h.name} is breached.`
            addActivity('breach', msg, { type: 'hub', id: h.slug }, false)
            return ok(msg)
          }
          h.siege.nextStripAt = state.now + state.config.stripMinutes * MINUTE
          const msg = `Stripped a layer from ${h.name}.`
          addActivity('siege', msg, { type: 'hub', id: h.slug }, false)
          return ok(msg)
        }

        case 'donate': {
          const [n] = args
          const off = offlineGuard()
          if (off) return off
          const myClan = get.myClan()
          if (!myClan) return fail('You are not in a clan.')
          if (!Number.isInteger(n) || n <= 0) return fail('Donate a positive whole number of Tokens.')
          if (state.wallet < n) return fail(`You need ${n - state.wallet} more Tokens.`)
          state.wallet -= n
          myClan.treasury += n
          const msg = `Donated ${n} Tokens to the clan.`
          addActivity('clan', msg, null, false)
          return ok(msg)
        }

        case 'withdraw': {
          const [n] = args
          const off = offlineGuard()
          if (off) return off
          const myClan = get.myClan()
          if (!myClan) return fail('You are not in a clan.')
          const role = get.myRole()
          if (role !== 'officer' && role !== 'leader') return fail('Only officers and leaders can withdraw.')
          if (!Number.isInteger(n) || n <= 0) return fail('Withdraw a positive whole number of Tokens.')
          if (myClan.treasury < n) return fail(`The treasury needs ${n - myClan.treasury} more Tokens.`)
          myClan.treasury -= n
          state.wallet += n
          const msg = `Withdrew ${n} Tokens from the treasury.`
          addActivity('clan', msg, null, false)
          return ok(msg)
        }

        case 'createClan': {
          const [tag, name] = args
          const off = offlineGuard()
          if (off) return off
          if (get.myClan()) return fail('You are already in a clan.')
          if (state.clanWaitUntil && state.now < state.clanWaitUntil) {
            return fail('You must wait before joining or creating a clan.')
          }
          if (typeof tag !== 'string' || !/^[A-Za-z0-9]{2,4}$/.test(tag)) {
            return fail('Clan tags are 2 to 4 letters or digits.')
          }
          const normTag = tag.toUpperCase()
          if (typeof name !== 'string') return fail('Clan names are 2 to 32 characters.')
          const normName = name.trim()
          if (normName.length < 2 || normName.length > 32) return fail('Clan names are 2 to 32 characters.')
          if (/[\u0000-\u001f\u007f]/.test(normName)) return fail('Clan names cannot contain control characters.')
          for (const c of Object.values(state.clans)) {
            if (c.tag.toUpperCase() === normTag) return fail('That clan tag is already taken.')
            if (c.name.toLowerCase() === normName.toLowerCase()) return fail('That clan name is already taken.')
          }
          const cost = state.config.clanCost
          if (state.wallet < cost) return fail(`You need ${cost - state.wallet} more Tokens.`)
          state.wallet -= cost
          let id
          do {
            id = 'cl' + nextClanNum++
          } while (state.clans[id])
          const clan = {
            id,
            tag: normTag,
            name: normName,
            colour: pickColour(),
            treasury: 0,
            members: [{ player: 'you', role: 'leader' }]
          }
          state.clans[id] = clan
          state.clanWaitUntil = null
          const msg = `Clan ${normTag} founded.`
          addActivity('clan', msg, null, false)
          return ok(msg)
        }

        case 'joinClan': {
          const [id] = args
          const off = offlineGuard()
          if (off) return off
          if (get.myClan()) return fail('You are already in a clan.')
          if (state.clanWaitUntil && state.now < state.clanWaitUntil) {
            return fail('You must wait before joining a clan.')
          }
          const clan = state.clans[id]
          if (!clan) return fail('That clan does not exist.')
          if (clan.members.length >= state.config.clanMax) return fail('That clan is full.')
          clan.members.push({ player: 'you', role: 'member' })
          state.clanWaitUntil = null
          const msg = `Joined ${clan.name}.`
          addActivity('clan', msg, null, false)
          return ok(msg)
        }

        case 'leaveClan': {
          const off = offlineGuard()
          if (off) return off
          const myClan = get.myClan()
          if (!myClan) return fail('You are not in a clan.')
          if (get.myRole() === 'leader') return fail('Leaders cannot leave. Disband the clan first.')
          const idx = myClan.members.findIndex((m) => m.player === 'you')
          if (idx >= 0) myClan.members.splice(idx, 1)
          state.clanWaitUntil = state.now + state.config.clanWaitHours * HOUR
          const msg = `You left ${myClan.name}.`
          addActivity('clan', msg, null, false)
          return ok(msg)
        }

        case 'setRole': {
          const [player, role] = args
          const off = offlineGuard()
          if (off) return off
          const myClan = get.myClan()
          if (!myClan) return fail('You are not in a clan.')
          if (get.myRole() !== 'leader') return fail('Only the leader can change roles.')
          if (role !== 'leader' && role !== 'officer' && role !== 'member') {
            return fail('Pick leader, officer or member.')
          }
          if (player === 'you') return fail('You cannot change your own role.')
          const target = myClan.members.find((m) => m.player === player)
          if (!target) return fail('That player is not in your clan.')
          if (target.role === role) return ok(`${get.name(player)} is already ${role}.`)
          if (role === 'leader') {
            const me = myClan.members.find((m) => m.player === 'you')
            if (me) me.role = 'officer'
            target.role = 'leader'
            const msg = `${get.name(player)} is now the leader.`
            addActivity('clan', msg, null, false)
            return ok(msg)
          }
          target.role = role
          const msg = `${get.name(player)} is now ${role === 'officer' ? 'an officer' : 'a member'}.`
          addActivity('clan', msg, null, false)
          return ok(msg)
        }

        case 'kick': {
          const [player] = args
          const off = offlineGuard()
          if (off) return off
          const myClan = get.myClan()
          if (!myClan) return fail('You are not in a clan.')
          if (player === 'you') return fail('You cannot remove yourself.')
          const myRole = get.myRole()
          const target = myClan.members.find((m) => m.player === player)
          if (!target) return fail('That player is not in your clan.')
          if (myRole !== 'leader' && myRole !== 'officer') {
            return fail('Only leaders and officers can remove players.')
          }
          if (myRole === 'officer' && target.role !== 'member') {
            return fail('Officers can only remove members.')
          }
          myClan.members.splice(myClan.members.indexOf(target), 1)
          const msg = `Removed ${get.name(player)} from the clan.`
          addActivity('clan', msg, null, false)
          return ok(msg)
        }

        case 'disband': {
          const off = offlineGuard()
          if (off) return off
          const myClan = get.myClan()
          if (!myClan) return fail('You are not in a clan.')
          if (get.myRole() !== 'leader') return fail('Only the leader can disband the clan.')
          const count = myClan.members.length || 1
          const treasury = myClan.treasury
          const share = Math.floor(treasury / count)
          const remainder = treasury - share * count
          state.wallet += share + remainder
          const tag = myClan.tag
          delete state.clans[myClan.id]
          state.clanWaitUntil = state.now + state.config.clanWaitHours * HOUR
          const msg = `Clan ${tag} disbanded.`
          addActivity('clan', msg, null, false)
          return ok(msg)
        }

        case 'retire': {
          const [id] = args
          const off = offlineGuard()
          if (off) return off
          if (!state.isAdmin) return fail('Only an admin can retire a creature.')
          const c = state.creatures[id]
          if (!c) return fail('That creature does not exist.')
          if (c.retired) return fail('That creature is already retired.')
          let refund = 0
          if (c.owner) {
            const last = c.history.find((h) => h.buyer === c.owner)
            refund = last ? last.price : c.basePrice
          }
          c.retired = true
          if (c.owner === 'you') state.wallet += refund
          return ok(`${c.name} is retired.`)
        }

        case 'readActivity': {
          for (const item of state.activity) item.read = true
          return ok('')
        }

        case 'skip': {
          const [minutes] = args
          if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 0) {
            return fail('Skip a non-negative number of minutes.')
          }
          state.now += minutes * MINUTE
          for (const h of Object.values(state.hubs)) {
            h.layers = h.layers.filter((expiresAt) => expiresAt > state.now).sort((a, b) => a - b)
            if (h.siege && state.now >= h.siege.endsAt) h.siege = null
          }
          return ok('')
        }

        default:
          return fail('Unknown action.')
      }
    }

    return { state, get, act }
  }

  globalThis.createStore = createStore
})()
