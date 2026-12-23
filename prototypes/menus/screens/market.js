/* Exchange, Vault and Activity: the market side of the menu prototype. */
(function () {
  'use strict'
  const { h, icon, sprite, scene, tok, num, btn, win, rarity, habitat, ago } = Kit
  const MUT = { shiny: 'Shiny', albino: 'Albino', glitch: 'Glitch' }
  const HABITATS = Object.keys(MANIFEST.biomes)
  const SORTS = [
    ['price-high', 'Price high'], ['price-low', 'Price low'], ['rarity', 'Rarity'],
    ['might', 'Might'], ['guard', 'Guard'], ['guile', 'Guile'], ['nerve', 'Nerve']
  ]
  const EXCHANGES = [['all', 'Dawn and Dusk'], ['dawn', 'Dawn'], ['dusk', 'Dusk']]
  const RANK = { common: 0, rare: 1, epic: 2, crown: 3 }
  const statIndex = (key) => MANIFEST.stats.findIndex((s) => s.key === key)

  App.parts = App.parts || {}

  /** A creature tile for the exchange grid and the vault shelf. */
  App.parts.creatureTile = (c, opts = {}) => {
    const { state: s, get } = App.store
    const sp = MANIFEST.species[c.species]
    const owner = c.owner === s.me ? 'Yours' : c.owner ? `Owned by ${get.name(c.owner)}` : 'No owner yet'
    const si = opts.stat ? statIndex(opts.stat) : -1
    return h('button', { type: 'button', class: c.owner === s.me ? 'tile mine' : 'tile', 'data-key': opts.key || `tile:${c.id}`, onclick: () => App.open('creature', c.id) },
      sprite(c, 96),
      h('span', { class: 'name' }, c.name),
      h('span', { class: 'small muted' }, sp.name),
      h('span', { class: 'row', style: 'justify-content:center;gap:4px' }, rarity(c.rarity), c.mutation !== 'none' && h('span', { class: 'tag', style: '--c:var(--mint)' }, MUT[c.mutation])),
      si >= 0 && h('span', { class: 'small' }, `${MANIFEST.stats[si].name} ${c.stats[si]}`),
      tok(c.price, 15),
      h('span', { class: 'small muted' }, owner))
  }

  const sortStat = (sort) => (statIndex(sort) >= 0 ? sort : null)

  const ordered = (list, sort) => {
    const stat = sortStat(sort)
    const price = (a, b) => b.price - a.price
    const cmp = sort === 'price-low' ? (a, b) => a.price - b.price
      : sort === 'rarity' ? (a, b) => (RANK[b.rarity] - RANK[a.rarity]) || price(a, b)
        : stat ? (a, b) => (b.stats[statIndex(stat)] - a.stats[statIndex(stat)]) || price(a, b)
          : price
    return list.slice().sort((a, b) => cmp(a, b) || a.name.localeCompare(b.name))
  }

  App.screens.exchange = () => {
    const { state: s } = App.store
    const habChoice = App.ui.exHabitat ?? 'all', exchChoice = App.ui.exExchange ?? 'all'
    const sort = App.ui.exSort ?? 'price-high', afford = !!App.ui.exAfford
    const all = Object.values(s.creatures).filter((c) => !c.retired)

    const list = ordered(all.filter((c) => {
      const pool = s.pools[c.pool]
      return (habChoice === 'all' || c.biome === habChoice)
        && (exchChoice === 'all' || (pool && pool.exchange === exchChoice))
        && (!afford || c.price <= s.wallet)
    }), sort)
    const stat = sortStat(sort)

    const set = (name, value) => { App.ui[name] = value; App.render() }
    const habs = h('div', { class: 'hab', role: 'group', 'aria-label': 'Habitat' },
      [['all', 'All', 'exchange'], ...HABITATS.map((b) => [b, MANIFEST.biomes[b], b])].map(([id, text, ic]) =>
        h('button', { type: 'button', class: 'hab-btn', 'aria-pressed': String(id === habChoice), 'data-key': `ex-hab:${id}`, onclick: () => set('exHabitat', id) }, icon(ic, 18), text)))

    const pools = habChoice === 'all' ? [] :
      Object.values(s.pools).filter((p) => p.biome === habChoice)
        .sort((a, b) => (a.exchange === 'dawn' ? 0 : 1) - (b.exchange === 'dawn' ? 0 : 1))
        .map((p) => {
          const shares = Object.values(s.creatures).filter((c) => !c.retired && c.pool === p.key).length
          return h('p', { class: 'small pool' }, h('b', {}, `${p.exchange === 'dawn' ? 'Dawn' : 'Dusk'} pool `), tok(p.tokens, 13), ` · ${shares} ${shares === 1 ? 'share' : 'shares'}`)
        })

    const filters = win(null,
      habs,
      h('div', { class: 'filters' },
        h('label', { class: 'field' }, h('span', { class: 'small muted' }, 'Exchange'),
          h('select', { 'data-key': 'ex-exchange', onchange: (e) => set('exExchange', e.target.value) }, EXCHANGES.map(([v, t]) => h('option', { value: v, selected: v === exchChoice }, t)))),
        h('label', { class: 'field' }, h('span', { class: 'small muted' }, 'Sort'),
          h('select', { 'data-key': 'ex-sort', onchange: (e) => set('exSort', e.target.value) }, SORTS.map(([v, t]) => h('option', { value: v, selected: v === sort }, t))))))

    const clear = () => { App.ui.exHabitat = 'all'; App.ui.exExchange = 'all'; App.ui.exSort = 'price-high'; App.ui.exAfford = false; App.render() }

    return h('div', { class: 'stack' },
      h('h1', {}, 'Exchange'),
      h('p', { class: 'muted' }, `${all.length} creatures. Each one has a single owner.`),
      filters,
      pools,
      h('div', { class: 'exchange-count' },
        h('p', { class: 'muted small' }, `${list.length} ${list.length === 1 ? 'creature' : 'creatures'}`),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', 'data-key': 'ex-afford', checked: afford, onchange: (e) => set('exAfford', e.target.checked) }), 'Can afford')),
      list.length === 0
        ? h('div', { class: 'empty' }, h('p', {}, 'Nothing here right now.'), btn('Clear filters', { kind: 'gold', key: 'ex-clear', onclick: clear }))
        : h('div', { class: 'grid' }, list.map((c) => App.parts.creatureTile(c, { stat })))) 
  }

  App.screens.vault = () => {
    const { state: s, get } = App.store
    const creatures = get.mine('creatures'), hubs = get.mine('hubs')
    if (creatures.length === 0 && hubs.length === 0) {
      return h('div', { class: 'stack' },
        h('h1', {}, 'Vault'),
        win(null, h('div', { class: 'empty' },
          h('p', {}, 'Your Vault is empty.'),
          h('p', { class: 'muted' }, 'Everything you buy lives here until someone takes it.'),
          h('div', { class: 'row' }, btn('Go to Exchange', { kind: 'gold', key: 'vault-exchange', onclick: () => App.go('exchange') }), btn('Open the map', { key: 'vault-map', onclick: () => App.go('map') })))))
    }

    const rent = get.rentTotal(), value = get.holdings(s.me)
    const top = win(null,
      h('div', { class: 'muted small' }, 'Everything you own is worth'),
      h('div', { style: 'font-size:26px' }, tok(value, 26)),
      h('p', { class: 'small muted' }, `${creatures.length} ${creatures.length === 1 ? 'creature' : 'creatures'} · ${hubs.length} ${hubs.length === 1 ? 'hub' : 'hubs'}`),
      btn(rent > 0 ? `Collect ${num(rent)} Tokens rent` : 'Collect rent', { kind: 'gold', wide: true, key: 'vault-rent', disabled: rent <= 0, note: rent <= 0 ? 'Nothing to collect yet' : undefined, onclick: () => App.act('claimRent') }))

    const byPrice = creatures.slice().sort((a, b) => b.price - a.price)
    const feature = byPrice[0], rest = byPrice.slice(1)
    const featureStage = h('div', { class: 'stage', style: 'height:180px' }, scene(feature.biome), h('span', { class: 'shade' }), h('div', { class: 'hero' }, sprite(feature, 144, true)))
    const featureTile = h('button', { type: 'button', class: 'tile mine feature', 'data-key': `vault:${feature.id}`, onclick: () => App.open('creature', feature.id) },
      featureStage,
      h('span', { class: 'name' }, feature.name),
      h('span', { class: 'small muted' }, MANIFEST.species[feature.species].name),
      h('span', { class: 'row', style: 'justify-content:center;gap:4px' }, rarity(feature.rarity), feature.mutation !== 'none' && h('span', { class: 'tag', style: '--c:var(--mint)' }, MUT[feature.mutation])),
      tok(feature.price, 16))
    const shelf = h('div', { class: 'stack' },
      h('h2', {}, 'Creatures'),
      h('div', { class: 'well shelf' },
        h('div', { class: 'shelf-feature' }, featureTile),
        rest.length > 0 && h('div', { class: 'shelf-row' }, rest.map((c) => h('div', { class: 'shelf-item' }, App.parts.creatureTile(c, { key: `vault:${c.id}` }))))))

    const hubList = h('div', { class: 'stack' },
      h('h2', {}, 'Hubs'),
      h('div', { class: 'well' }, h('ul', { class: 'list' }, hubs.map((hub) => {
        const layers = get.layerCount(hub.slug)
        return h('li', {}, h('button', { type: 'button', class: 'line', 'data-key': `vault-hub:${hub.slug}`, onclick: () => App.open('hub', hub.slug) },
          icon(hub.biome, 24),
          h('span', { class: 'grow' }, h('b', {}, hub.name),
            h('span', { class: 'small muted', style: 'display:block' }, `Rent ${num(hub.rent)} Tokens a day · Rent due ${num(hub.rentDue)} Tokens · ${layers} ${layers === 1 ? 'layer' : 'layers'}`))))
      }))))

    const risks = [
      ...hubs.filter((hub) => get.layerCount(hub.slug) === 0).map((hub) => ({ kind: 'hub', id: hub.slug, name: hub.name, biome: hub.biome, price: hub.price })),
      ...creatures.filter((c) => c.price < c.basePrice).map((c) => ({ kind: 'creature', id: c.id, name: c.name, biome: c.biome, price: c.price }))
    ].sort((a, b) => a.price - b.price).slice(0, 3)
    const riskList = risks.length > 0 && h('div', { class: 'stack' },
      h('h2', {}, 'At risk'),
      h('div', { class: 'well' }, h('ul', { class: 'list' }, risks.map((r) => h('li', {},
        h('button', { type: 'button', class: 'line', 'data-key': `vault-risk:${r.kind}:${r.id}`, onclick: () => App.open(r.kind, r.id) },
          icon(r.biome, 24),
          h('span', { class: 'grow' }, h('b', {}, r.name), h('span', { class: 'small muted', style: 'display:block' }, `Anyone can take it for ${num(r.price)} Tokens`))))))))

    return h('div', { class: 'stack' },
      h('h1', {}, 'Vault'),
      top,
      creatures.length > 0 && shelf,
      hubs.length > 0 && hubList,
      riskList)
  }

  const KIND_ICON = { taken: 'swords', sold: 'coin', bought: 'exchange', payday: 'coin', rent: 'vault', siege: 'swords', breach: 'shield', clan: 'clan' }

  App.sheets.activity = () => {
    const { state: s } = App.store
    const items = s.activity.slice().sort((a, b) => b.at - a.at)
    const away = items.filter((a) => !a.read && a.loss)
    const earlier = items.filter((a) => !away.includes(a))
    const unread = items.some((a) => !a.read)

    const targetName = (t) => t.type === 'creature' ? s.creatures[t.id].name : s.hubs[t.id].name
    const row = (a) => {
      const showSee = a.loss && a.target
      return h('li', {}, h('div', { class: 'line activity-row' },
        icon(KIND_ICON[a.kind] || 'bell', 24),
        h('span', { class: 'grow' }, h('span', {}, a.text), !a.read && h('span', { class: 'tag', style: '--c:var(--mint);margin-left:6px' }, 'New'),
          h('span', { class: 'small muted', style: 'display:block' }, ago(a.at, s.now))),
        showSee && btn(`See ${targetName(a.target)}`, { key: `see:${a.id}`, onclick: () => App.open(a.target.type, a.target.id) })))
    }

    if (items.length === 0) return { title: 'Activity', body: h('div', { class: 'empty' }, h('p', {}, 'Nothing yet. Buy something and people will notice.')) }

    return { title: 'Activity', body: h('div', { class: 'stack' },
      unread && btn('Mark all as read', { wide: true, key: 'activity-read', onclick: () => App.act('readActivity') }),
      away.length > 0 && h('div', { class: 'stack' }, h('h3', {}, 'While you were away'), h('div', { class: 'well' }, h('ul', { class: 'list' }, away.map(row)))),
      earlier.length > 0 && h('div', { class: 'stack' }, h('h3', {}, 'Earlier'), h('div', { class: 'well' }, h('ul', { class: 'list' }, earlier.map(row))))) }
  }
})()
