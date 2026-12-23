/* The map, the hub list and the hub sheet: the world, who holds it, and what it costs. */
(function () {
  'use strict'
  const { h, icon, tok, btn, win, segments, habitat, num, left, scene } = Kit

  const SVG_NS = 'http://www.w3.org/2000/svg'
  const GREY = '#6d6590'

  const svg = (tag, attrs = {}) => {
    const el = document.createElementNS(SVG_NS, tag)
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null && v !== false) el.setAttribute(k, String(v))
    return el
  }

  const layersOf = (hub, now) => hub.layers.filter((t) => t > now).sort((a, b) => a - b)
  const neighbours = (slug) => {
    const out = []
    for (const [a, b] of App.store.state.edges) {
      if (a === slug) out.push(b)
      else if (b === slug) out.push(a)
    }
    return out
  }
  const clanOfHub = (hub, get) => (hub.owner ? get.clanOf(hub.owner) : null)
  const colourOf = (hub, get) => { const c = clanOfHub(hub, get); return c ? c.colour : GREY }
  const layerWords = (n) => (n === 0 ? 'no layers' : n === 1 ? '1 layer' : `${n} layers`)
  const bps = (n) => `${Number((n / 100).toFixed(2))}%`

  // The land is drawn once at 300 px wide, then scaled up with hard edges.
  let landCanvas = null
  const land = () => {
    if (landCanvas) return landCanvas
    const W = 300
    const H = Math.round((W * GEO.height) / GEO.width)
    const cv = h('canvas', { width: W, height: H, class: 'map-land', 'aria-hidden': 'true' })
    const c = cv.getContext('2d')
    c.fillStyle = '#11142e'
    c.fillRect(0, 0, W, H)
    c.fillStyle = '#191c3a'
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((x * 7 + y * 11) % 23 === 0) c.fillRect(x, y, 1, 1)
    const mask = document.createElement('canvas')
    mask.width = W
    mask.height = H
    const m = mask.getContext('2d')
    m.save()
    m.scale(W / GEO.width, H / GEO.height)
    m.fillStyle = '#000'
    m.fill(new Path2D(GEO.land))
    m.restore()
    const px = m.getImageData(0, 0, W, H).data
    const isLand = (x, y) => x >= 0 && y >= 0 && x < W && y < H && px[(y * W + x) * 4 + 3] > 127
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!isLand(x, y)) continue
        c.fillStyle = isLand(x, y - 1) ? '#356a6e' : '#7ab8a0'
        c.fillRect(x, y, 1, 1)
      }
    }
    landCanvas = cv
    return cv
  }

  function cheapestUnowned(state) {
    let best = null
    for (const hub of Object.values(state.hubs)) {
      if (hub.owner || hub.price > state.wallet) continue
      if (!best || hub.price < best.price) best = hub
    }
    return best
  }

  const restoreMapScroll = () => {
    const well = document.querySelector('.map-well')
    if (!well) return
    const world = well.querySelector('.map-world')
    const scale = world && world.clientWidth ? world.clientWidth / GEO.width : 1
    const yScale = world && world.clientHeight ? world.clientHeight / GEO.height : scale
    const saved = App.ui.mapScroll
    if (saved) {
      well.scrollLeft = saved.left
      well.scrollTop = saved.top
      return
    }
    const { state, get } = App.store
    const mine = get.mine('hubs')
    const hub = mine[0] || cheapestUnowned(state)
    const point = GEO.points[hub ? hub.slug : 'london'] || GEO.points.london
    if (!point) return
    well.scrollLeft = Math.max(0, point.x * scale - (well.clientWidth || 0) / 2)
    well.scrollTop = Math.max(0, point.y * yScale - (well.clientHeight || 0) / 2)
    App.ui.mapScroll = { left: well.scrollLeft, top: well.scrollTop }
  }
  const later = (fn) => { if (typeof queueMicrotask === 'function') queueMicrotask(fn); else setTimeout(fn, 0) }

  function guideFor(state, get) {
    const mine = get.mine('hubs')
    const step = (text, label, key, onclick) => h('div', { class: 'note good guide' },
      h('p', {}, text),
      h('button', { type: 'button', class: 'btn', 'data-key': key, onclick }, label))

    if (mine.length === 0) {
      const hub = cheapestUnowned(state)
      if (hub) {
        return step('Buy your first hub. It pays rent every day.', `Open ${hub.name}`, 'guide:map', () => App.open('hub', hub.slug))
      }
      return step('Buy your first hub. It pays rent every day.', 'Open the map', 'guide:map', () => { App.ui.mapTab = 'map'; App.render() })
    }
    if (get.mine('creatures').length === 0) {
      return step('Pick a creature at the Exchange. Its pool splits a share each day.', 'Go to Exchange', 'guide:exchange', () => App.go('exchange'))
    }
    const myClan = get.myClan()
    if (!myClan) {
      return step('Join a clan. Five connected hubs make a Stronghold and pay 10% more rent.', 'See clans', 'guide:clan', () => App.go('clan'))
    }
    for (const hub of mine) {
      if (layersOf(hub, state.now).length > 0) continue
      const rival = neighbours(hub.slug).some((slug) => {
        const other = state.hubs[slug]
        if (!other || !other.owner) return false
        const clan = get.clanOf(other.owner)
        return clan && clan.id !== myClan.id
      })
      if (rival) {
        return step(`${hub.name} has no layers. Anyone can buy it.`, `Open ${hub.name}`, 'guide:layer', () => App.open('hub', hub.slug))
      }
    }
    return null
  }

  function hubRow(hub, state, get, key) {
    const clan = clanOfHub(hub, get)
    const layers = layersOf(hub, state.now).length
    const owner = hub.owner ? get.name(hub.owner) : 'Unowned'
    return h('button', { type: 'button', class: 'line hub-row', 'data-key': key, onclick: () => App.open('hub', hub.slug) },
      icon(hub.biome, 18, MANIFEST.biomes[hub.biome]),
      h('span', { class: 'grow hub-row-text' },
        h('b', { class: 'hub-row-name' }, hub.name),
        h('span', { class: 'hub-row-meta small muted' },
          h('span', {}, `${owner}${clan ? ` [${clan.tag}]` : ''}`),
          h('span', { 'aria-hidden': 'true' }, ' · '),
          h('span', {}, layerWords(layers)),
          hub.siege && h('span', { class: 'tag bad' }, 'Under siege'))),
      tok(hub.price, 16))
  }

  function mapView(state, get) {
    const now = state.now
    const strong = get.strongholds()
    const rows = Object.values(state.hubs).map((hub) => {
      const point = GEO.points[hub.slug]
      if (!point) return null
      const mine = hub.owner === 'you'
      const clan = clanOfHub(hub, get)
      const layers = layersOf(hub, now).length
      const siege = hub.siege
      const siegeClan = siege ? state.clans[siege.clan] : null
      const owner = hub.owner ? `owned by ${get.name(hub.owner)}` : 'unowned'
      const label = `${hub.name}, ${owner}${clan ? ` [${clan.tag}]` : ''}, ${num(hub.price)} Tokens, ${layerWords(layers)}, ${siege ? `under siege by [${siegeClan ? siegeClan.tag : '???'}]` : 'not under siege'}`
      return h('button', {
        type: 'button',
        class: `map-hub${mine ? ' mine' : ''}`,
        'data-key': `hub:${hub.slug}`,
        style: `left:${(point.x / GEO.width) * 100}%;top:${(point.y / GEO.height) * 100}%`,
        'aria-label': label,
        onclick: () => App.open('hub', hub.slug)
      },
        h('span', { class: 'marker', style: `--c:${colourOf(hub, get)}` }, icon(hub.biome, 14)),
        layers > 0 && h('span', { class: 'map-pips', 'aria-hidden': 'true' }, Array.from({ length: layers }, () => h('i', {}))),
        siege && h('span', { class: 'map-siege', 'aria-hidden': 'true' }, icon('swords', 12)))
    })

    const labels = Object.values(state.hubs).map((hub) => {
      const spot = GEO.labels[hub.slug]
      if (!spot) return null
      return h('span', {
        class: 'map-label',
        'aria-hidden': 'true',
        style: `left:${(spot.x / GEO.width) * 100}%;top:${(spot.y / GEO.height) * 100}%`
      }, hub.name)
    })

    const links = svg('svg', { class: 'map-links', viewBox: `0 0 ${GEO.width} ${GEO.height}`, 'aria-hidden': 'true' })
    for (const link of GEO.links) {
      const clanId = strong.get(link.a)
      const same = clanId && strong.get(link.b) === clanId
      const clan = same ? state.clans[clanId] : null
      for (const [a, b] of link.lines) {
        links.append(svg('line', {
          x1: a.x, y1: a.y, x2: b.x, y2: b.y,
          stroke: clan ? clan.colour : '#3c3668',
          'stroke-width': same ? 4 : 1.5
        }))
      }
    }

    const world = h('div', { class: 'map-world', style: `aspect-ratio:${GEO.width} / ${GEO.height}` },
      land(), links, rows, labels)
    const well = h('div', {
      class: 'map-well', role: 'group', 'aria-label': 'World map of hubs',
      onscroll: (e) => { App.ui.mapScroll = { left: e.currentTarget.scrollLeft, top: e.currentTarget.scrollTop } }
    }, world)
    later(restoreMapScroll)

    return h('div', { class: 'map-wrap' }, well,
      h('p', { class: 'map-legend' }, 'Grey: no clan. Cream: yours. Thick: Stronghold.'))
  }

  function listView(state, get) {
    const now = state.now
    const filter = App.ui.mapFilter ?? 'all'
    const rows = Object.values(state.hubs)
      .filter((hub) => {
        if (filter === 'mine') return hub.owner === 'you'
        if (filter === 'sale') return hub.owner !== 'you' && layersOf(hub, now).length === 0
        if (filter === 'siege') return Boolean(hub.siege)
        return true
      })
      .sort((a, b) => b.price - a.price || a.name.localeCompare(b.name))
    return h('div', { class: 'stack' },
      segments('Filter', [['all', 'All'], ['mine', 'Mine'], ['sale', 'For sale'], ['siege', 'Under siege']], filter, (id) => { App.ui.mapFilter = id; App.render() }),
      rows.length === 0
        ? h('p', { class: 'empty' }, 'No hubs match.')
        : h('ul', { class: 'list' }, rows.map((hub) => h('li', {}, hubRow(hub, state, get, `hub-row:${hub.slug}`)))))
  }

  App.screens.map = () => {
    const { state, get } = App.store
    const tab = App.ui.mapTab ?? 'map'
    return h('div', { class: 'map-screen stack' },
      h('div', { class: 'map-head' },
        h('h1', {}, 'Map'),
        segments('Map or list', [['map', 'Map'], ['list', 'List']], tab, (id) => { App.ui.mapTab = id; App.render() })),
      guideFor(state, get),
      tab === 'list' ? listView(state, get) : mapView(state, get))
  }

  App.sheets.hub = (slug) => {
    const { state: s, get } = App.store
    const hub = s.hubs[slug]
    const now = s.now
    const mine = hub.owner === 'you'
    const clan = clanOfHub(hub, get)
    const myClan = get.myClan()
    const strong = get.strongholds()
    const strongClan = strong.get(slug)
    const inStrong = strongClan !== undefined
    const active = layersOf(hub, now)
    const layerCount = active.length
    const maxLayers = s.config.maxLayers
    const fortified = layerCount > 0
    const breached = hub.breachedUntil && hub.breachedUntil > now ? hub.breachedUntil : 0
    const siege = hub.siege
    const siegeClan = siege ? s.clans[siege.clan] : null
    const sameClan = Boolean(myClan && clan && clan.id === myClan.id)
    const canManage = mine || sameClan
    const mySiege = Boolean(siege && myClan && siege.clan === myClan.id)
    const role = get.myRole()
    const officer = role === 'officer' || role === 'leader'
    const offline = !s.online
    const offlineNote = "You're offline. Try again in a moment."
    const fees = bps(s.config.feeBps)
    const bonus = bps(s.config.strongholdBonusBps)
    const rentBase = Math.floor(hub.rentDue || 0)
    const rentBonus = myClan && strongClan === myClan.id ? Math.floor((rentBase * s.config.strongholdBonusBps) / 10000) : 0
    const due = rentBase + rentBonus
    const layerCost = get.layerCost(slug)
    const siegeCost = s.config.siegeCost

    const stage = h('div', { class: 'stage', style: 'height:236px' },
      scene(hub.biome),
      h('span', { class: 'shade' }),
      h('div', { class: 'hero' },
        h('div', { class: `crest${mine ? ' mine' : ''}`, style: `--c:${colourOf(hub, get)}` }, icon(hub.biome, 44, MANIFEST.biomes[hub.biome]))))

    const tags = h('div', { class: 'row' },
      habitat(hub.biome),
      inStrong && h('span', { class: 'tag', style: '--c:var(--gold)' }, 'Stronghold'),
      siege && h('span', { class: 'tag bad' }, icon('swords', 14), 'Under siege'))

    if (App.ui.hubArmed === slug && App.ui.hubArmedPrice !== hub.price) {
      App.ui.hubArmed = null
      App.ui.hubArmedPrice = null
    }
    const armed = App.ui.hubArmed === slug && App.ui.hubArmedPrice === hub.price
    const short = s.wallet < hub.price
    const buy = () => {
      if (!armed) { App.ui.hubArmed = slug; App.ui.hubArmedPrice = hub.price; App.render(); return }
      App.ui.hubArmed = null
      App.ui.hubArmedPrice = null
      App.act('buyHub', slug, hub.price)
    }
    const rentLine = h('p', { class: 'small muted' }, `Pays ${num(hub.rent)} Tokens a day`, inStrong ? ` +${bonus} Stronghold` : null)
    const priceWin = win(null,
      h('div', { class: 'row' },
        h('div', {},
          h('div', { class: 'muted small' }, mine && !fortified ? 'Anyone can take it for' : 'Price'),
          h('div', { style: 'font-size:24px' }, tok(hub.price, 24))),
        h('div', { class: 'right', style: 'text-align:right' },
          h('div', { class: 'muted small' }, 'Owner'),
          h('b', { class: mine ? 'tag mine' : '' }, hub.owner ? get.name(hub.owner) : 'Nobody'),
          clan && h('span', { class: 'muted small hub-owner-tag' }, ` [${clan.tag}]`))),
      fortified && h('p', { class: 'note warn' }, "Fortified. It can't be bought until its layers are gone."),
      rentLine,
      mine && !fortified && h('p', { class: 'small muted' }, `If someone takes it, you get the price minus a ${fees} fee.`),
      mine
        ? btn(`Collect ${num(due)} Tokens`, {
          kind: 'gold', wide: true, key: 'hub-collect',
          disabled: offline || due <= 0,
          note: offline ? offlineNote : due <= 0 ? 'Nothing to collect yet.' : undefined,
          onclick: () => App.act('claimRent', slug)
        })
        : !fortified && btn(armed ? `Confirm: ${num(hub.price)} Tokens` : hub.owner ? 'Buy it out' : 'Buy', {
          kind: armed ? 'armed' : 'gold', wide: true, key: 'hub-buy',
          disabled: offline || short,
          note: offline ? offlineNote : short ? `You need ${num(hub.price - s.wallet)} more Tokens` : armed ? 'Tap again to pay' : undefined,
          onclick: buy
        }))

    let action = null
    if (!hub.owner) {
      action = null
    } else if (canManage) {
      const maxed = layerCount >= maxLayers
      const layerShort = s.wallet < layerCost
      const why = offline ? offlineNote
        : breached ? 'That hub is breached. Wait for it to settle.'
          : maxed ? 'That hub is already at maximum layers.'
            : layerShort ? `You need ${num(layerCost - s.wallet)} more Tokens` : undefined
      action = btn(`Fortify for ${num(layerCost)} Tokens`, { kind: 'gold', wide: true, key: 'hub-fortify', disabled: Boolean(why), note: why, onclick: () => App.act('fortify', slug) })
    } else if (mySiege) {
      const wait = now < siege.nextStripAt
      const layerShort = s.wallet < layerCost
      const why = offline ? offlineNote
        : wait ? `Costs ${num(layerCost)} Tokens.`
          : layerShort ? `You need ${num(layerCost - s.wallet)} more Tokens` : undefined
      action = btn(wait ? `Next strike in ${left(siege.nextStripAt, now)}` : `Strike for ${num(layerCost)} Tokens`, {
        kind: 'gold', wide: true, key: 'hub-strike', disabled: Boolean(why), note: why,
        onclick: () => App.act('strip', slug)
      })
    } else {
      const treasury = myClan ? myClan.treasury : 0
      let why = null
      if (offline) why = offlineNote
      else if (!myClan) why = 'You are not in a clan.'
      else if (!officer) why = 'Only officers and leaders can start a siege.'
      else if (layerCount === 0) why = 'That hub is not fortified.'
      else if (clan && myClan && clan.id === myClan.id) why = 'That hub belongs to your clan.'
      else if (!clan) why = 'That hub is not held by a rival clan.'
      else if (!get.touches(slug)) why = "That hub does not touch your clan's territory."
      else if (siege) why = myClan && siege.clan === myClan.id ? 'Your clan is already besieging that hub.' : 'That hub is already under siege.'
      else if (treasury < siegeCost) why = `The treasury needs ${num(siegeCost - treasury)} more Tokens.`
      action = btn(`Start a siege for ${num(siegeCost)} Tokens`, { kind: 'gold', wide: true, key: 'hub-siege', disabled: Boolean(why), note: why, onclick: () => App.act('startSiege', slug) })
    }

    const defences = win('Defences',
      h('div', { class: 'row' },
        h('span', { class: 'pips layer-pips', style: '--c:var(--ink)', 'aria-hidden': 'true' },
          Array.from({ length: maxLayers }, (_, i) => h('i', { class: i < layerCount ? 'on' : '' }))),
        h('span', { class: 'px' }, `${layerCount} of ${maxLayers} layers`)),
      layerCount > 0 && h('p', { class: 'small muted' }, `Next layer crumbles in ${left(active[0], now)}`),
      siege && h('p', { class: 'small' }, `[${siegeClan ? siegeClan.tag : '???'}] is besieging this hub. ${left(siege.endsAt, now)} left.`),
      breached ? h('p', { class: 'small' }, `Breached. Nobody can fortify it for ${left(breached, now)}.`) : null,
      action)

    const next = neighbours(slug).map((id) => s.hubs[id]).filter(Boolean)
    const nextDoor = win('Next door',
      next.length === 0
        ? h('p', { class: 'muted' }, 'No hubs next door.')
        : h('ul', { class: 'list' }, next.map((other) => h('li', {}, hubRow(other, s, get, `door:${other.slug}`)))))

    return { title: hub.name, body: h('div', { class: 'hub-sheet stack' }, stage, tags, priceWin, defences, nextDoor) }
  }
})()
