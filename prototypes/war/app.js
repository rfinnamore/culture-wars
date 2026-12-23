/* War prototype screens. Classic script; uses Kit, War, WarIcons, createWar and WarBot. */
(function () {
  'use strict'

  const { h, sprite, scene, btn, stats } = Kit
  const MOVES = ['strike', 'block', 'trick']
  const LABEL = { strike: 'Strike', block: 'Block', trick: 'Trick' }
  const HUB_POS = {
    london: [16, 14], paris: [28, 38], madrid: [14, 66], berlin: [54, 20],
    rome: [50, 60], moscow: [86, 14], istanbul: [80, 50], cairo: [80, 84],
  }
  const HUB_ORDER = ['london', 'paris', 'madrid', 'berlin', 'rome', 'moscow', 'istanbul', 'cairo']
  const SVGNS = 'http' + '://www.w3.org/2000/svg'

  const founders = Array.isArray(FOUNDERS) ? FOUNDERS : FOUNDERS.founders
  const params = new URLSearchParams(location.search)

  function randomSeed() {
    try {
      const a = new Uint32Array(1)
      crypto.getRandomValues(a)
      return a[0]
    } catch {
      return Date.now() >>> 0
    }
  }

  function seedFromUrl() {
    const raw = params.get('seed')
    if (raw !== null && /^\d+$/.test(raw.trim())) {
      const n = Number(raw.trim())
      if (Number.isSafeInteger(n)) return n
    }
    return randomSeed()
  }

  let seed = seedFromUrl()
  let war = createWar(founders, MANIFEST, seed)
  let timer = null
  let lastScreen = null
  let lastSheetKey = null

  const ui = {
    screen: 'start',
    sheet: null,
    editor: null,
    confirmBuy: null,
    reportOpen: null,
    reportDay: 1,
    reveal: null,
  }

  const root = document.getElementById('app')
  const toastBox = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' })
  document.body.append(toastBox)

  function toast(text, bad = true) {
    const el = h('div', { class: 'toast' + (bad ? ' bad' : '') }, text)
    toastBox.append(el)
    setTimeout(() => { if (el.isConnected) el.remove() }, bad ? 4200 : 2600)
  }

  function act(name, ...args) {
    const r = war.act(name, ...args)
    if (!r || !r.ok) {
      toast(r && r.error ? r.error : 'That did not work.')
      return null
    }
    return r
  }

  const st = () => war.state
  const viewOf = (id) => war.get.view(id)
  const asView = (c) => war.get.view(typeof c === 'string' ? c : c.id)
  const mineViews = () => war.get.mine().map(asView).filter(Boolean)
  const readyViews = () => war.get.ready('me').map(asView).filter(Boolean)
  const postableViews = (slug) => war.get.mine().filter((c) => !war.get.tired(c.id) && c.post !== slug).map(asView).filter(Boolean)
  const saleViews = () => Object.values(st().creatures).filter((c) => c.owner === null).map((c) => war.get.view(c.id))
  const natureOf = (key) => MANIFEST.natures.find((n) => n.key === key)
  const domainName = (key) => (WarIcons.NAMES[key] || War.DOMAINS[key].name)
  const ownerWord = (owner) => (owner === 'me' ? 'You' : owner === 'red' ? 'Red' : 'Free')
  const ownerClass = (owner) => (owner === 'me' ? 'me' : owner === 'red' ? 'red' : 'free')
  const guardWordOf = (g) => (g.owner === 'red' ? 'Red' : g.owner === 'wild' ? 'Wild' : 'Guard')
  const speciesName = (sp) => (MANIFEST.species[sp] ? MANIFEST.species[sp].name : sp)
  const biomeOf = (sp) => (MANIFEST.species[sp] && MANIFEST.species[sp].biome ? MANIFEST.species[sp].biome : 'solar-dunes')

  function moveIcon(species, move, size = 20) {
    const d = War.domainOf(species, move)
    return d ? WarIcons.icon(d, size) : Kit.icon('shield', size)
  }

  function sentence(text) {
    const t = String(text || '').trim()
    if (!t) return ''
    return t.charAt(0).toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.')
  }

  function mythLine(key) {
    const sp = War.SPECIES[key]
    if (!sp) return ''
    return `${sp.myth}: ${sp.text.replace(/ against it\.$/, '.')}`
  }

  function planFor(c) {
    const nat = natureOf(c.nature)
    const p = nat && nat.instinct
    return War.goodPlan(p) ? [...p] : [...War.PLANS[0]]
  }

  function statusOf(c) {
    const at = c.post && st().hubs[c.post] ? `Guarding ${st().hubs[c.post].name}` : ''
    if (war.get.tired(c.id)) {
      const text = c.spent && c.rested === st().day + 1 ? 'Arrives tomorrow' : `Tired until day ${c.rested}`
      return { text: at ? `${at}, ${text.toLowerCase()}` : text, cls: 'tired' }
    }
    if (at) return { text: c.spent ? `${at}, done today` : at, cls: 'guard' }
    if (c.spent) return { text: 'Done today', cls: 'busy' }
    return { text: 'Ready', cls: 'ready' }
  }

  function oddsLabel(p) {
    if (p >= 0.6) return { text: 'Good odds', cls: '' }
    if (p < 0.4) return { text: 'Long shot', cls: ' wr-long' }
    return { text: 'Even', cls: ' wr-even' }
  }

  function wallsPips(n) {
    return h('span', { class: 'wr-hub-walls', 'aria-hidden': 'true' },
      Array.from({ length: 3 }, (_, i) => h('i', { class: 'wr-pip' + (i < n ? ' on' : '') })),
      h('span', { class: 'wr-wall-n' }, String(n)))
  }

  // --- navigation

  function startWar(nextSeed) {
    seed = nextSeed
    war = createWar(founders, MANIFEST, seed)
    ui.screen = 'start'
    ui.sheet = null
    ui.editor = null
    ui.confirmBuy = null
    ui.reportOpen = null
    ui.reveal = null
    render()
  }

  function openHub(slug) {
    const hub = st().hubs[slug]
    if (!hub) return
    ui.editor = null
    ui.confirmBuy = null
    ui.sheet = { type: hub.owner === 'me' ? 'myhub' : 'hub', slug }
    render()
  }

  function openCreature(id) {
    ui.editor = null
    ui.confirmBuy = null
    ui.sheet = { type: 'creature', id }
    render()
  }

  function openChart(focus, back) {
    ui.sheet = { type: 'domains', focus: focus || null, back: back || null }
    render()
  }

  function closeSheet() {
    if (ui.sheet && ui.sheet.back) {
      ui.sheet = ui.sheet.back
    } else {
      ui.sheet = null
      ui.editor = null
      ui.confirmBuy = null
    }
    render()
  }

  // --- start

  function startView() {
    return h('main', { class: 'wr-main' },
      h('section', { class: 'wr-start' },
        h('h1', { tabindex: '-1', 'data-title': true }, 'Seven days of war'),
        h('div', { class: 'wr-start-art' }, Object.values(st().creatures).filter((c) => c.owner === 'me').slice(0, 3).map((c, i) => sprite(viewOf(c.id), i === 1 ? 128 : 88, true))),
        h('ul', {},
          h('li', {}, 'Each creature can attack or scout once a day, and guard one hub.'),
          h('li', {}, 'Guards pick three moves in secret. Work out what is coming, then beat it.'),
          h('li', {}, 'Losing tires a creature. Red attacks every night, so keep something awake at home.')),
        btn('Start', { kind: 'gold', key: 'start', onclick: () => { ui.screen = 'board'; render() } })))
  }

  // --- board

  function topBar() {
    const s = st()
    return h('header', { class: 'wr-top' },
      h('div', { class: 'wr-top-inner' },
        h('span', { class: 'wr-day' }, `Day ${s.day} of ${s.days}`),
        Kit.tok(s.tokens.me, 16),
        h('span', { class: 'wr-score' }, `You ${s.points.me} · Red ${s.points.red}`),
        btn('Who beats what', { key: 'top-who-beats', onclick: () => openChart(null, null) })))
  }

  function boardLines(s) {
    const svg = document.createElementNS(SVGNS, 'svg')
    svg.setAttribute('viewBox', '0 0 100 100')
    svg.setAttribute('preserveAspectRatio', 'none')
    svg.setAttribute('class', 'wr-lines')
    svg.setAttribute('aria-hidden', 'true')
    for (const edge of s.edges || []) {
      const a = HUB_POS[edge[0]]
      const b = HUB_POS[edge[1]]
      if (!a || !b) continue
      const line = document.createElementNS(SVGNS, 'line')
      line.setAttribute('x1', String(a[0]))
      line.setAttribute('y1', String(a[1]))
      line.setAttribute('x2', String(b[0]))
      line.setAttribute('y2', String(b[1]))
      svg.append(line)
    }
    return svg
  }

  function hubTile(hub) {
    const reachable = war.get.canReach('me', hub.slug)
    const attackable = hub.owner !== 'me' && reachable && !hub.open && !war.get.safe(hub.slug)
    const claimable = hub.open === 'me'
    const guard = hub.guard ? viewOf(hub.guard) : null
    const word = ownerWord(hub.owner)
    const label = [
      hub.name, word, `${hub.walls} walls`,
      guard ? `guard ${guard.name}` : 'no guard',
      attackable ? 'can attack' : '', claimable ? 'can claim' : '',
    ].filter(Boolean).join(', ')
    return h('button', {
      type: 'button',
      class: 'wr-hub' + (attackable ? ' wr-attackable' : '') + (claimable ? ' wr-claimable' : ''),
      style: `left:${HUB_POS[hub.slug][0]}%;top:${HUB_POS[hub.slug][1]}%`,
      'data-key': `hub:${hub.slug}`,
      'aria-label': label,
      onclick: () => openHub(hub.slug),
    },
    h('span', { class: 'wr-hub-name' }, hub.name),
    h('span', { class: 'wr-hub-meta' },
      h('span', { class: 'wr-hub-owner' }, h('i', { class: 'wr-dot wr-dot-' + ownerClass(hub.owner), 'aria-hidden': 'true' }), word),
      wallsPips(hub.walls)),
    guard && h('span', { class: 'wr-hub-guard' },
      h('span', { class: 'wr-guard-mark' }, Kit.icon('shield', 12)),
      sprite(guard, 32, false)),
    attackable && h('span', { class: 'wr-hub-tag' }, 'Attack'),
    claimable && h('span', { class: 'wr-hub-tag wr-tag-claim' }, 'Claim'))
  }

  function teamRow() {
    const list = mineViews()
    if (!list.length) return h('p', { class: 'muted small' }, 'No creatures yet.')
    return h('div', { class: 'wr-team' }, list.map((c) => {
      const status = statusOf(c)
      const sp = War.SPECIES[c.species]
      return h('button', {
        type: 'button', class: 'wr-creature', 'data-key': `creature:${c.id}`,
        'aria-label': `${c.name}, ${speciesName(c.species)}, ${status.text}`,
        onclick: () => openCreature(c.id),
      },
      sprite(c, 56, false),
      h('span', { class: 'wr-cname' }, c.name),
      sp.domains.map((d) => h('span', { class: 'wr-domain-line' }, WarIcons.icon(d, 14), domainName(d))),
      h('span', { class: 'wr-status wr-status-' + status.cls }, status.text))
    }))
  }

  function saleBlock() {
    const list = saleViews()
    if (!list.length) return h('div', { class: 'win' }, h('h3', {}, 'For sale'), h('p', { class: 'muted small' }, 'Nothing for sale.'))
    return h('div', { class: 'win' },
      h('h3', {}, 'For sale'),
      h('div', { class: 'wr-sale-grid' }, list.map((c) => h('button', {
        type: 'button', class: 'wr-sale', 'data-key': `sale:${c.id}`,
        'aria-label': `${c.name}, ${speciesName(c.species)}, ${c.price} Tokens`,
        onclick: () => openCreature(c.id),
      },
      sprite(c, 44, false),
      h('span', { class: 'wr-sale-text' },
        h('span', { class: 'wr-sale-name' }, c.name),
        Kit.tok(c.price, 14))))))
  }

  function endDayBlock() {
    const s = st()
    const ready = war.get.ready('me')
    const unguarded = Object.values(s.hubs).filter((x) => x.owner === 'me' && !x.guard).map((x) => x.name)
    const parts = []
    if (ready.length) parts.push(`${ready.length} can still attack or scout`)
    if (unguarded.length === 1) parts.push(`${unguarded[0]} is unguarded`)
    else if (unguarded.length > 1) parts.push(`${unguarded.slice(0, -1).join(', ')} and ${unguarded[unguarded.length - 1]} are unguarded`)
    const note = parts.join(', ')
    return h('div', { class: 'win wr-end' },
      btn('End the day', {
        kind: 'gold', wide: true, key: 'end-day',
        note: note || undefined,
        onclick: endDay,
      }))
  }

  function boardView() {
    const s = st()
    const hubs = HUB_ORDER.filter((slug) => s.hubs[slug]).map((slug) => hubTile(s.hubs[slug]))
    return h('div', {},
      topBar(),
      h('main', { class: 'wr-main' },
        h('div', { class: 'wr-layout' },
          h('section', { class: 'win wr-board-wrap' },
            h('div', { class: 'wr-board' }, boardLines(s), hubs)),
          h('div', { class: 'wr-side' },
            h('section', { class: 'win' }, h('h3', {}, 'Your creatures'), teamRow()),
            saleBlock(),
            endDayBlock()))))
  }

  // --- hub sheets

  function sheetWrap(title, content, opts = {}) {
    const closeLabel = opts.closeLabel || 'Close'
    return h('div', {
      class: 'veil',
      onclick: (e) => { if (e.target === e.currentTarget) closeSheet() },
    },
    h('section', { class: 'sheet wr-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'sheet-top' },
        h('h2', { tabindex: '-1', 'data-sheet-focus': true }, title),
        btn(closeLabel, { key: 'sheet-close', onclick: closeSheet })),
      content))
  }

  function domainChip(d, keyPrefix, i, species) {
    const role = i === 0 ? 'Strike' : i === 1 ? 'Trick' : null
    return h('button', {
      type: 'button', class: 'wr-chip', 'data-key': `${keyPrefix}:${d}`,
      'aria-label': `${domainName(d)}${role ? ', powers ' + role : ''}, open who beats what`,
      onclick: () => openChart(d, ui.sheet),
    }, WarIcons.icon(d, 20), h('span', {}, role ? `${domainName(d)} · ${role}` : domainName(d)))
  }

  function rivalSheet(slug) {
    const s = st()
    const hub = s.hubs[slug]
    const guard = hub.guard ? viewOf(hub.guard) : null
    const content = []

    if (guard) {
      const sp = War.SPECIES[guard.species]
      const nat = natureOf(guard.nature)
      content.push(h('div', { class: 'wr-scene' },
        scene(hub.biome),
        h('div', { class: 'wr-scene-hero' }, sprite(guard, 96, true))))
      content.push(h('div', { class: 'wr-block' },
        h('div', { class: 'wr-tagline' },
          h('b', { class: 'wr-aname' }, guard.name),
          h('span', { class: 'muted small' }, speciesName(guard.species))),
        h('div', { class: 'wr-domains' }, sp.domains.map((d, i) => domainChip(d, 'hub-domain', i, guard.species)))))
      content.push(h('div', { class: 'wr-block' },
        h('span', { class: 'muted small' }, 'Myth'),
        h('h3', {}, sp.myth),
        h('p', { class: 'wr-detail-line' }, sp.text)))
      if (nat) {
        content.push(h('div', { class: 'wr-block' },
          h('span', { class: 'muted small' }, 'Nature'),
          h('h3', {}, nat.name),
          h('p', { class: 'wr-detail-line' }, nat.blurb),
          Array.isArray(guard.hand) ? null : h('p', { class: 'muted small' }, `Habit: ${nat.instinct.map((m) => LABEL[m]).join(', ')}. It usually changes one of them.`)))
      }
      const known = Array.isArray(guard.known) ? guard.known : [null, null, null]
      content.push(h('div', { class: 'wr-block' },
        h('h3', {}, 'Its plan'),
        h('div', { class: 'wr-slots' }, [0, 1, 2].map((i) => h('div', { class: 'wr-slot' + (known[i] ? ' wr-known' : '') },
          h('small', {}, `Slot ${i + 1}`),
          h('span', {}, known[i] ? LABEL[known[i]] : '?')))),
        h('p', { class: 'muted small' }, war.get.tired(guard.id) ? 'Tired, so it has no home edge. A good time to attack.' : 'A scout reveals two of the three.')))
      if (Array.isArray(guard.hand) && guard.hand.length === 3) {
        content.push(h('div', { class: 'wr-block' },
          h('h3', {}, 'Same moves, new order'),
          h('p', { class: 'muted small' }, 'It will use these three moves in an unknown order.'),
          h('div', { class: 'wr-domains' }, guard.hand.map((m) => h('span', { class: 'tag' }, LABEL[m])))))
      }
    } else if (hub.open === 'me') {
      content.push(h('div', { class: 'wr-block' }, h('p', {}, 'The walls are down and the hub is open to you.')))
    } else if (hub.open === 'red') {
      content.push(h('div', { class: 'wr-block' }, h('p', {}, 'Red broke this hub open.')))
    } else {
      content.push(h('div', { class: 'wr-block' }, h('p', {}, 'Nobody is guarding this hub. Any creature can walk in, and you can claim it for 60 Tokens.')))
    }

    if (hub.open === 'me') {
      const canClaim = s.tokens.me >= 60
      content.push(h('div', { class: 'wr-block' },
        btn('Claim for 60 Tokens', {
          kind: 'gold', wide: true, key: `claim:${slug}`,
          disabled: !canClaim,
          note: canClaim ? undefined : `Need ${60 - s.tokens.me} more Tokens`,
          onclick: () => claimHub(slug),
        })))
    } else if (!hub.open && war.get.safe(slug)) {
      content.push(h('div', { class: 'wr-block' }, h('p', {}, `${hub.name} just changed hands. It can be attacked from day ${hub.settled + 1}.`)))
    } else if (!hub.open) {
      const ready = readyViews()
      const heading = guard ? 'Send a creature' : 'Walk in'
      content.push(h('div', { class: 'wr-block' },
        h('h3', {}, heading),
        ready.length ? ready.map((c) => attackerRow(c, hub, guard, slug)) : h('p', { class: 'muted small' }, 'No creatures ready today.')))
    }

    if (guard && guard.owner !== 'me') {
      if (guard.owner === 'wild') {
        content.push(h('div', { class: 'wr-block' },
          btn(`Buy this guard for ${guard.price} Tokens`, {
            wide: true, key: 'buy-guard', disabled: true,
            note: 'Wild guards cannot be bought',
          })))
      } else {
        const canBuy = s.tokens.me >= guard.price
        const armed = ui.confirmBuy === guard.id
        content.push(h('div', { class: 'wr-block' },
          btn(armed ? `Tap again to buy for ${guard.price} Tokens` : `Buy this guard for ${guard.price} Tokens`, {
            kind: armed ? 'armed' : '', wide: true, key: 'buy-guard',
            disabled: !canBuy,
            note: canBuy ? undefined : `Need ${guard.price - s.tokens.me} more Tokens`,
            onclick: () => buyGuard(guard.id),
          })))
      }
    }

    content.push(h('div', { class: 'wr-block' },
      btn('Who beats what', { wide: true, key: 'hub-who-beats', onclick: () => openChart(null, ui.sheet) })))

    return sheetWrap(hub.name, content)
  }

  function attackerRow(c, hub, guard, slug) {
    const reach = war.get.canReach('me', slug)
    const knownCount = guard && Array.isArray(guard.known) ? guard.known.filter(Boolean).length : 0
    let odds = null
    if (guard && globalThis.WarBot && typeof WarBot.chance === 'function') {
      try {
        odds = oddsLabel(WarBot.chance(war, c.id, slug))
      } catch {
        odds = null
      }
    }
    const moveCells = guard ? ['strike', 'trick'].map((m) => {
      const d = War.domainOf(c.species, m)
      const net = War.edge(c.species, m, guard.species).net
      const points = War.worth(c, m, guard)
      return h('div', { class: 'wr-atk-move' },
        h('b', {}, LABEL[m]),
        h('div', { class: 'wr-atk-top' }, WarIcons.icon(d, 16), h('span', {}, domainName(d))),
        h('div', { class: 'wr-atk-top' },
          h('span', { class: 'wr-points' }, `${points} points`),
          net > 0 && h('span', { class: 'wr-tag wr-strong' }, 'Strong'),
          net < 0 && h('span', { class: 'wr-tag wr-weak' }, 'Weak')))
    }) : []

    let attackWhy = ''
    if (!reach) attackWhy = 'Not next to your hubs'
    let scoutWhy = ''
    if (guard) {
      if (!reach) scoutWhy = 'Not next to your hubs'
      else if (knownCount >= 1) scoutWhy = 'Already scouted today'
    }

    const attackLabel = guard ? 'Attack' : 'Send it in'
    return h('div', { class: 'wr-attacker' },
      h('div', { class: 'wr-attacker-head' },
        sprite(c, 44, false),
        h('span', { class: 'wr-aname' }, c.name),
        h('span', { class: 'muted small' }, speciesName(c.species)),
        odds && h('span', { class: 'wr-odds' + odds.cls }, odds.text)),
      c.post && h('p', { class: 'muted small' }, `Guards ${st().hubs[c.post].name}. If it loses, it defends tired.`),
      moveCells.length > 0 && h('div', { class: 'wr-atk-moves' }, moveCells),
      h('div', { class: 'wr-actions' + (guard ? '' : ' wr-one') },
        btn(attackLabel, {
          kind: guard ? 'gold' : '', key: `attack:${c.id}`,
          disabled: !!attackWhy, note: attackWhy || undefined,
          onclick: () => attackHub(c.id, slug),
        }),
        guard && btn('Scout', {
          key: `scout:${c.id}`,
          disabled: !!scoutWhy, note: scoutWhy || undefined,
          onclick: () => scoutCreature(c.id, slug),
        })))
  }

  function claimHub(slug) {
    const r = act('claim', slug)
    if (!r) return
    toast(r.message, false)
    ui.sheet = null
    render()
  }

  function scoutCreature(id, slug) {
    const r = act('scout', id, slug)
    if (!r) return
    toast(r.message, false)
    render()
  }

  function attackHub(id, slug) {
    const r = act('attack', id, slug)
    if (!r) return
    if (st().fight) {
      ui.sheet = null
      ui.editor = null
      ui.confirmBuy = null
      ui.screen = 'fight'
      ui.reveal = null
      toastBox.replaceChildren()
      render()
    } else {
      toast(r.message, false)
      render()
    }
  }

  function buyGuard(id) {
    if (ui.confirmBuy !== id) {
      ui.confirmBuy = id
      render()
      return
    }
    const r = act('buy', id)
    ui.confirmBuy = null
    if (r) toast(r.message, false)
    render()
  }

  function myHubSheet(slug) {
    const s = st()
    const hub = s.hubs[slug]
    const guard = hub.guard ? viewOf(hub.guard) : null
    const content = []

    let wallWhy = ''
    if (hub.walls >= 3) wallWhy = 'At most 3 walls'
    else if (s.tokens.me < 25) wallWhy = `Need ${25 - s.tokens.me} more Tokens`
    content.push(h('div', { class: 'wr-block' },
      h('h3', {}, 'Walls'),
      wallsPips(hub.walls),
      btn('Add a wall, 25 Tokens', {
        key: `wall:${slug}`, disabled: !!wallWhy, note: wallWhy || undefined,
        onclick: () => {
          const r = act('wall', slug)
          if (r) { toast(r.message, false); render() }
        },
      })))

    if (guard) {
      if (!ui.editor || ui.editor.guardId !== guard.id || ui.editor.slug !== slug) {
        ui.editor = {
          guardId: guard.id,
          slug,
          plan: Array.isArray(guard.plan) ? [...guard.plan] : ['strike', 'block', 'trick'],
          slot: null,
          error: null,
        }
      }
      const ed = ui.editor
      const sp = War.SPECIES[guard.species]
      const slotRow = h('div', { class: 'wr-slots' }, ed.plan.map((m, i) => h('button', {
        type: 'button',
        class: 'wr-slot' + (ed.slot === i ? ' wr-active' : ''),
        'data-key': `plan-slot:${i}`,
        'aria-label': `Plan slot ${i + 1}: ${LABEL[m]}. Tap to change.`,
        onclick: () => {
          ed.slot = ed.slot === i ? null : i
          ed.error = null
          render()
        },
      }, h('small', {}, `Slot ${i + 1}`), h('span', {}, LABEL[m]))))
      const picker = ed.slot !== null ? h('div', { class: 'wr-picker' }, MOVES.map((m) => h('button', {
        type: 'button', class: 'btn wr-move-pick', 'data-key': `plan-pick:${m}`,
        onclick: () => pickPlanMove(m),
      }, moveIcon(guard.species, m, 18), h('span', {}, LABEL[m])))) : null
      content.push(h('div', { class: 'wr-block' },
        h('div', { class: 'wr-tagline' }, sprite(guard, 56, false), h('b', { class: 'wr-aname' }, guard.name), h('span', { class: 'muted small' }, speciesName(guard.species))),
        h('div', { class: 'wr-domains' }, sp.domains.map((d, i) => domainChip(d, 'hub-domain', i, guard.species))),
        h('h3', {}, 'Guard plan'),
        slotRow,
        picker,
        ed.error && h('p', { class: 'wr-error', role: 'alert' }, ed.error),
        h('p', { class: 'muted small' }, natureOf(guard.nature) && String(natureOf(guard.nature).instinct) === String(ed.plan) ? 'This is its habit, so Red will guess it. Tap a slot to change a move.' : 'Tap a slot, then pick a move.')))
    } else {
      content.push(h('div', { class: 'wr-block' },
        h('h3', {}, 'No guard posted'),
        h('p', { class: 'muted small' }, 'Post a ready creature so the hub is not empty at night.')))
    }

    const ready = postableViews(slug)
    content.push(h('div', { class: 'wr-block' },
      h('h3', {}, guard ? 'Post another creature' : 'Post a guard'),
      ready.length > 0 && h('p', { class: 'muted small' }, 'Guards can still attack and scout.'),
      ready.length ? ready.map((c) => h('div', { class: 'wr-attacker' },
        h('div', { class: 'wr-attacker-head' },
          sprite(c, 44, false),
          h('span', { class: 'wr-aname' }, c.name),
          h('span', { class: 'muted small' }, c.post ? `Leaves ${s.hubs[c.post].name}` : speciesName(c.species))),
        h('div', { class: 'wr-actions wr-one' },
          btn(guard ? 'Post instead' : 'Post', {
            key: `post:${c.id}`,
            onclick: () => postCreature(c.id, slug),
          })))) : h('p', { class: 'muted small' }, 'Nobody is awake to guard it.')))

    content.push(h('div', { class: 'wr-block' },
      btn('Who beats what', { wide: true, key: 'hub-who-beats', onclick: () => openChart(null, ui.sheet) })))

    return sheetWrap(hub.name, content)
  }

  function pickPlanMove(move) {
    const ed = ui.editor
    if (!ed || ed.slot === null) return
    const prev = [...ed.plan]
    const next = [...ed.plan]
    next[ed.slot] = move
    ed.plan = next
    ed.slot = null
    ed.error = null
    if (!War.goodPlan(next)) {
      ed.error = 'Pick at least two different moves'
      render()
      return
    }
    const r = act('setPlan', ed.guardId, next)
    if (!r) {
      ed.plan = prev
      render()
      return
    }
    toast(r.message, false)
    render()
  }

  function postCreature(id, slug) {
    const c = viewOf(id)
    if (!c) return
    const r = act('post', id, slug, planFor(c))
    if (!r) return
    ui.editor = null
    toast(r.message, false)
    render()
  }

  // --- creature sheet

  function creatureSheet(id) {
    const c = viewOf(id)
    if (!c) return sheetWrap('Creature', h('p', {}, 'That creature is gone.'))
    const sp = War.SPECIES[c.species]
    const nat = natureOf(c.nature)
    const content = []
    content.push(h('div', { class: 'wr-scene' },
      scene(biomeOf(c.species)),
      h('div', { class: 'wr-scene-hero' }, sprite(c, 96, true))))
    content.push(h('div', { class: 'wr-block' },
      h('div', { class: 'wr-tagline' },
        h('h3', {}, c.name),
        h('span', { class: 'muted small' }, speciesName(c.species)),
        h('span', { class: 'tag' + (c.owner === 'me' ? ' mine' : '') }, ownerWord(c.owner === 'wild' ? null : c.owner)))))

    content.push(h('div', { class: 'wr-detail-section' },
      h('h3', {}, 'Domains'),
      sp.domains.map((d, i) => {
        const dom = War.DOMAINS[d]
        const loses = Object.keys(War.DOMAINS).filter((k) => War.DOMAINS[k].beats[d])
        return h('div', { class: 'wr-domain-detail' },
          h('button', {
            type: 'button', class: 'wr-chip', 'data-key': `domain:${d}`,
            'aria-label': `${domainName(d)}, open who beats what`,
            onclick: () => openChart(d, ui.sheet),
          }, WarIcons.icon(d, 20), h('span', {}, `${domainName(d)} · ${i === 0 ? 'Strike' : 'Trick'}`)),
          h('p', {}, 'Beats ' + Object.keys(dom.beats).map((b) => `${domainName(b)} (${dom.beats[b]})`).join(', ') + '.'),
          h('p', {}, 'Loses to ' + loses.map((l) => `${domainName(l)} (${War.DOMAINS[l].beats[d]})`).join(', ') + '.'))
      })))

    content.push(h('div', { class: 'wr-detail-section' },
      h('span', { class: 'muted small' }, 'Myth'),
      h('h3', {}, sp.myth),
      h('p', { class: 'wr-detail-line' }, sp.text)))

    content.push(h('div', { class: 'wr-detail-section' },
      h('h3', {}, 'Stats'),
      stats(c.stats, c.nature)))

    if (nat) {
      content.push(h('div', { class: 'wr-detail-section' },
        h('span', { class: 'muted small' }, 'Nature'),
        h('h3', {}, nat.name),
        h('p', { class: 'wr-detail-line' }, nat.blurb)))
    }

    let buyWhy = ''
    if (c.owner === 'me') buyWhy = 'Already yours'
    else if (c.owner === 'wild') buyWhy = 'Wild creatures cannot be bought'
    else if (st().tokens.me < c.price) buyWhy = `Need ${c.price - st().tokens.me} more Tokens`
    content.push(h('div', { class: 'wr-detail-section' },
      h('div', { class: 'wr-tagline' }, h('span', { class: 'muted small' }, 'Price'), Kit.tok(c.price, 18)),
      btn(c.owner === 'me' ? 'Yours' : `Buy for ${c.price} Tokens`, {
        kind: c.owner === 'me' || c.owner === 'wild' ? '' : 'gold',
        wide: true, key: `buy-creature:${c.id}`,
        disabled: !!buyWhy, note: buyWhy || undefined,
        onclick: () => {
          const r = act('buy', c.id)
          if (r) { toast(r.message, false); render() }
        },
      })))

    content.push(h('div', { class: 'wr-detail-section' },
      btn('Who beats what', { wide: true, key: 'creature-who-beats', onclick: () => openChart(null, ui.sheet) })))

    return sheetWrap(c.name, content)
  }

  // --- domain chart

  function domainSheet(focus, back) {
    const rows = Object.keys(War.DOMAINS).map((key) => {
      const dom = War.DOMAINS[key]
      const beats = Object.keys(dom.beats)
      const loses = Object.keys(War.DOMAINS).filter((k) => War.DOMAINS[k].beats[key])
      return h('div', {
        class: 'wr-chart-row' + (key === focus ? ' wr-focus' : ''),
        'data-domain': key,
        'data-key': `chart-row:${key}`,
        tabindex: '-1',
      },
      h('div', { class: 'wr-chart-head' }, WarIcons.icon(key, 24), h('b', {}, dom.name)),
      h('div', { class: 'wr-chart-line' },
        h('b', {}, 'Beats '),
        beats.map((b) => h('span', { class: 'wr-chart-beat' }, WarIcons.icon(b, 14), `${domainName(b)}: ${dom.beats[b]}`))),
      h('div', { class: 'wr-chart-line' },
        h('b', {}, 'Beaten by '),
        loses.map((l) => h('span', { class: 'wr-chart-beat' }, WarIcons.icon(l, 14), domainName(l)))))
    })
    return sheetWrap('Who beats what',
      h('div', { class: 'wr-chart' },
        h('p', { class: 'muted small' }, 'Each domain beats two and loses to two. Icons always sit beside their name.'),
        rows),
      { closeLabel: back ? 'Back' : 'Close' })
  }

  // --- fight

  function roundLine(sides, round, guardWord) {
    const aMove = round.moves[0]
    const gMove = round.moves[1]
    const bits = []
    if (round.winner === null) {
      bits.push(`${LABEL[aMove]} vs ${LABEL[gMove]}: no winner.`)
    } else if (aMove === gMove) {
      bits.push(`Both picked ${LABEL[aMove]}. ${round.winner === 0 ? 'Yours' : 'Theirs'} was better.`)
    } else {
      const winMove = round.moves[round.winner]
      const loseMove = round.moves[1 - round.winner]
      bits.push(`${LABEL[winMove]} beats ${LABEL[loseMove]}.`)
    }
    if (round.winner !== null) {
      const winner = sides[round.winner]
      const loser = sides[1 - round.winner]
      const winMove = round.moves[round.winner]
      const net = War.edge(winner.species, winMove, loser.species).net
      const reasons = War.why(winner.species, winMove, loser.species).filter((w) => w.good === net > 0).map((w) => sentence(w.text))
      if (net > 0) bits.push('Strong hit.', ...reasons)
      if (net < 0) bits.push('Weak hit.', ...reasons)
    }
    if (round.points > 0) bits.push(`${round.points} points.`)
    else bits.push('No points.')
    if (round.winner !== null && aMove === gMove && sides[round.winner].species === 'ophan') bits.push(mythLine('ophan'))
    for (const m of round.myths || []) bits.push(mythLine(m))
    return bits.join(' ')
  }

  function chooseMove(move) {
    const f = st().fight
    if (!f || f.done) return
    const r = act('move', move)
    if (!r) return
    const n = st().fight.s.rounds.length
    ui.reveal = { round: n - 1, ready: Kit.still() }
    render()
  }

  function goOn() {
    if (ui.reveal && !ui.reveal.ready) {
      ui.reveal.ready = true
      render()
    }
  }

  function finishFight() {
    const r = act('finish')
    if (!r) return
    ui.screen = 'board'
    ui.sheet = null
    ui.reveal = null
    render()
  }

  function fightView() {
    const s = st()
    const f = s.fight
    const hub = s.hubs[f.hub]
    const atk = viewOf(f.attacker)
    const grd = viewOf(f.guard)
    const guardWord = guardWordOf(grd)
    const sideState = f.s
    const rounds = sideState.rounds || []
    const reveal = ui.reveal
    const lastIdx = rounds.length - 1
    const lastRound = lastIdx >= 0 ? rounds[lastIdx] : null
    const animating = !!(reveal && !reveal.ready && reveal.round === lastIdx && lastRound)
    const done = !!f.done
    const maxScore = Math.max(sideState.score[0], sideState.score[1], 1)
    const pct = (n) => Math.max(0, Math.min(100, (n / maxScore) * 100))

    // The start score is the current score minus everything won since.
    const guardStart = sideState.score[1] - rounds.reduce((sum, r) => sum + (r.winner === 1 ? r.points : 0), 0)
    const atHome = guardStart === War.begin(sideState.sides[0], sideState.sides[1]).score[1]
    const left = war.get.candidates(f.guard).filter((plan) => rounds.every((r, i) => plan[i] === r.moves[1]))
    const possible = done ? [] : MOVES.filter((m) => left.some((plan) => plan[rounds.length] === m))
    const grdNature = natureOf(grd.nature)
    const grdHabit = grd.hand ? `It has ${[...grd.hand].map((m) => LABEL[m]).join(', ')}, in some order.` : grdNature ? `Habit: ${grdNature.instinct.map((m) => LABEL[m]).join(', ')}. It usually changes one.` : ''
    const headText = possible.length === 1 && !animating ? `Its next move has to be ${LABEL[possible[0]]}.`
      : possible.length === 2 && !animating ? `Its next move is ${LABEL[possible[0]]} or ${LABEL[possible[1]]}.`
        : !rounds.length && grdHabit ? grdHabit
        : atHome ? `Guards start ${War.HOME} ahead at home.` : 'This guard is tired, so it has no home edge.'

    const atkAnim = animating ? (lastRound.winner === 0 ? 'wr-lunge-r' : lastRound.winner === 1 ? 'wr-shake' : '') : ''
    const grdAnim = animating ? (lastRound.winner === 1 ? 'wr-lunge-l' : lastRound.winner === 0 ? 'wr-shake' : '') : ''
    const guardSprite = sprite(grd, 70, true)
    guardSprite.classList.add('wr-mirror')

    const stage = h('div', { class: 'wr-fight-stage' },
      scene(hub.biome),
      h('div', { class: 'wr-fighter wr-left' },
        h('div', { class: 'wr-anim ' + atkAnim }, sprite(atk, 70, true))),
      h('div', { class: 'wr-fighter wr-right' },
        h('div', { class: 'wr-anim ' + grdAnim }, guardSprite)),
      animating && lastRound.winner !== null && lastRound.points > 0 && h('span', {
        class: 'wr-fly ' + (lastRound.winner === 0 ? 'wr-left' : 'wr-right'),
        'aria-hidden': 'true',
      }, `+${lastRound.points}`))

    const scores = h('div', { class: 'wr-scores', role: 'status', 'aria-live': 'polite' },
      h('div', { class: 'wr-score-row' },
        h('span', { class: 'wr-score-label' }, `You · ${atk.name}`, h('small', {}, War.SPECIES[atk.species].domains.map(domainName).join(', '))),
        h('div', { class: 'wr-bar' }, h('div', { class: 'wr-bar-fill', style: `width:${pct(sideState.score[0])}%` })),
        h('span', { class: 'wr-score-num' }, String(sideState.score[0]))),
      h('div', { class: 'wr-score-row' },
        h('span', { class: 'wr-score-label' }, `${guardWord} · ${grd.name}`, h('small', {}, War.SPECIES[grd.species].domains.map(domainName).join(', '))),
        h('div', { class: 'wr-bar' }, h('div', { class: 'wr-bar-fill wr-red', style: `width:${pct(sideState.score[1])}%` })),
        h('span', { class: 'wr-score-num' }, String(sideState.score[1]))),
      h('p', { class: 'wr-headstart' }, headText))

    const known = Array.isArray(grd.known) ? grd.known : [null, null, null]
    const currentIdx = !done && rounds.length < 3 ? rounds.length : -1
    const roundSlots = h('ol', { class: 'wr-rounds', 'aria-label': 'Three rounds' }, [0, 1, 2].map((i) => {
      const played = rounds[i]
      const myMove = played ? played.moves[0] : null
      let theirMove = played ? played.moves[1] : null
      let scouted = false
      if (!played && known[i]) { theirMove = known[i]; scouted = true }
      const pointText = played && played.winner !== null && played.points > 0
        ? `${played.winner === 0 ? 'You' : guardWord} +${played.points}` : null
      return h('li', { class: 'wr-round' + (i === currentIdx ? ' wr-current' : '') },
        h('b', {}, `Round ${i + 1}`),
        h('span', { class: 'wr-rm' }, `You: ${myMove ? LABEL[myMove] : '?'}`),
        h('span', { class: 'wr-rm' + (scouted ? ' wr-scouted' : '') }, `${guardWord}: ${theirMove ? LABEL[theirMove] : '?'}`),
        pointText && h('span', { class: 'wr-rp' }, pointText))
    }))

    const lineText = lastRound ? roundLine(sideState.sides, lastRound, guardWord) : 'Pick a move.'
    const line = h('p', {
      class: 'wr-fight-line' + (lastRound ? '' : ' wr-empty'),
      role: 'status', 'aria-live': 'polite',
    }, lineText)

    const controls = []
    if (animating) {
      controls.push(btn('Tap to go on', { key: 'fight-next', wide: true, onclick: goOn }))
      controls[0].classList.add('wr-go')
    } else if (done) {
      const res = f.result || War.result(sideState)
      const won = res.winner === 0
      const atkTired = war.get.tired(f.attacker)
      const grdTired = war.get.tired(f.guard)
      const lines = []
      if (won) {
        lines.push(`A wall fell at ${hub.name}.`)
        if (hub.walls === 0) lines.push(hub.open === 'me' ? `The walls are down. Claim ${hub.name} for 60 Tokens.` : 'The walls are down.')
      } else {
        lines.push(`${hub.name} keeps its walls.`)
      }
      if (atkTired) lines.push(`${atk.name} is tired until day ${atk.rested}.`)
      if (grdTired) lines.push(`${grd.name} is tired until day ${grd.rested}.`)
      if (!atkTired && !grdTired) lines.push('Nobody is tired.')
      if (won) lines.push('You gain 1 point.')
      else if (grd.owner === 'red') lines.push('Red gains 1 point.')
      controls.push(h('section', { class: 'wr-result' + (won ? '' : ' wr-held'), role: 'status', 'aria-live': 'polite' },
        h('h2', {}, won ? 'You broke through' : 'The guard held'),
        h('p', { class: 'wr-total' }, `You ${sideState.score[0]} · ${guardWord} ${sideState.score[1]}`),
        lines.map((t) => h('p', {}, t)),
        btn('Continue', { kind: 'gold', wide: true, key: 'fight-continue', onclick: finishFight })))
    } else {
      controls.push(h('div', { class: 'wr-moves' }, MOVES.map((m) => {
        const d = War.domainOf(atk.species, m)
        const points = War.worth(atk, m, grd)
        const net = d ? War.edge(atk.species, m, grd.species).net : 0
        const title = `${LABEL[m]}${d ? ' · ' + domainName(d) : ''}`
        return h('button', {
          type: 'button', class: 'btn wr-move-btn', 'data-key': `move:${m}`,
          onclick: () => chooseMove(m),
        },
        h('span', { class: 'wr-move-main' },
          moveIcon(atk.species, m, 22),
          h('span', { class: 'wr-move-text' },
            h('b', {}, title),
            h('small', {}, `Beats ${LABEL[War.BEATS[m]]}`))),
        h('span', { class: 'wr-move-side' },
          h('b', {}, `${points} points`),
          net > 0 && h('span', { class: 'wr-tag wr-strong' }, 'Strong'),
          net < 0 && h('span', { class: 'wr-tag wr-weak' }, 'Weak')))
      })))
    }

    const roundNow = done ? 'Done' : `Round ${Math.min(rounds.length + 1, 3)} of 3`
    return h('main', { class: 'wr-fight' },
      h('div', { class: 'wr-fight-head' },
        h('h1', { tabindex: '-1', 'data-title': true }, `Fight at ${hub.name}`),
        h('span', {}, roundNow)),
      stage,
      scores,
      roundSlots,
      line,
      controls)
  }

  // --- night report

  function reportRank(e) {
    if (e.kind === 'fight') {
      const lost = (e.side === 'red' && e.winner === 0) || (e.side === 'me' && e.winner === 1)
      return lost ? 0 : 5
    }
    if (e.kind === 'claim' || e.kind === 'raid') return e.side === 'red' ? 1 : 6
    if (e.kind === 'buy') return e.side === 'red' ? 2 : 6
    if (e.kind === 'wall') return e.side === 'red' ? 3 : 7
    if (e.kind === 'post') return 8
    return 4
  }

  function endDay() {
    const prev = st().day
    const r = act('endDay')
    if (!r) return
    ui.reportDay = prev
    ui.reportOpen = null
    ui.sheet = null
    ui.editor = null
    ui.confirmBuy = null
    ui.screen = 'report'
    render()
  }

  function reportView() {
    const s = st()
    const entries = (s.report || []).map((e, i) => ({ e, i }))
      .sort((a, b) => reportRank(a.e) - reportRank(b.e) || a.i - b.i)
    const rows = entries.map(({ e, i }) => {
      const worst = reportRank(e) === 0
      if (e.kind === 'fight') {
        const open = ui.reportOpen === i
        const att = e.attacker ? viewOf(e.attacker) : null
        const grd = e.guard ? viewOf(e.guard) : null
        const attName = att ? att.name : 'Attacker'
        const grdName = grd ? grd.name : 'Guard'
        const rounds = open ? h('ol', { class: 'wr-report-rounds' }, (e.rounds || []).map((r, k) => {
          const moves = r.moves || []
          const who = r.winner === 0 ? attName : r.winner === 1 ? grdName : 'Tie'
          return h('li', {},
            h('b', {}, `Round ${k + 1}`),
            ` ${LABEL[moves[0]] || '?'} vs ${LABEL[moves[1]] || '?'} · ${who}${r.points ? ` ${r.points} points` : ''}`)
        })) : null
        const score = open && Array.isArray(e.score)
          ? h('p', { class: 'muted small' }, `Final score ${e.score[0]} to ${e.score[1]}.`) : null
        return h('div', { class: 'wr-report-item' + (worst ? ' wr-worst' : '') },
          h('button', {
            type: 'button', class: 'wr-report-row', 'data-key': `report:${i}`,
            'aria-expanded': String(open),
            onclick: () => { ui.reportOpen = open ? null : i; render() },
          },
          h('span', { class: 'wr-grow' }, e.text),
          h('span', { class: 'wr-report-toggle' }, open ? 'Hide rounds' : 'Show rounds')),
          rounds, score)
      }
      return h('div', { class: 'wr-report-item' + (worst ? ' wr-worst' : '') },
        h('div', { class: 'wr-report-text' }, e.text))
    })
    if (!rows.length) rows.push(h('p', { class: 'muted' }, 'A quiet night.'))
    const held = Object.values(s.hubs).filter((x) => x.owner === 'me').length
    rows.push(h('p', { class: 'muted small' }, `You hold ${held} hubs: +${held * 2} points${s.over ? '' : ` and +${held * 15} Tokens`}.`))
    const nextLabel = s.over ? 'See result' : `Day ${s.day}`
    return h('main', { class: 'wr-main' },
      h('div', { class: 'stack', style: 'gap:10px' },
        h('div', { class: 'stack', style: 'gap:3px' },
          h('h1', { tabindex: '-1', 'data-title': true }, 'Night report'),
          h('p', { class: 'muted small' }, `Day ${ui.reportDay}`)),
        h('div', { class: 'wr-report' }, rows),
        btn(nextLabel, {
          kind: 'gold', wide: true, key: 'report-next',
          onclick: () => {
            ui.reportOpen = null
            ui.screen = s.over ? 'end' : 'board'
            render()
          },
        })))
  }

  // --- end

  function endView() {
    const s = st()
    const title = s.winner === 'me' ? 'You won the war' : s.winner === 'red' ? 'Red won the war' : 'The war ended level'
    const t = s.tally || {}
    const rows = [
      ['Attacks won', t.attacksWon || 0],
      ['Defences held', t.defencesWon || 0],
      ['Scouts', t.scouts || 0],
      ['Guards bought', t.guardsBought || 0],
    ]
    return h('main', { class: 'wr-main' },
      h('div', { class: 'wr-end' },
        h('section', { class: 'win stack', role: 'status', 'aria-live': 'polite' },
          h('h1', { tabindex: '-1', 'data-title': true }, title),
          h('p', { class: 'wr-total' }, `You ${s.points.me} · Red ${s.points.red}`)),
        h('section', { class: 'win stack' },
          h('h2', {}, 'Your war'),
          h('table', { class: 'wr-tally' },
            h('tbody', {}, rows.map(([label, value]) => h('tr', {},
              h('th', { scope: 'row' }, label),
              h('td', {}, String(value))))))),
        h('p', { class: 'muted small' }, `Seed ${seed}`),
        h('div', { class: 'wr-end-buttons' },
          btn('Another war', { kind: 'gold', wide: true, key: 'another-war', onclick: () => startWar(randomSeed()) }),
          btn('Same war again', { wide: true, key: 'same-war', onclick: () => startWar(seed) }))))
  }

  // --- render

  function view() {
    if (ui.screen === 'fight' && st().fight) return [fightView()]
    let screen
    if (ui.screen === 'start') screen = startView()
    else if (ui.screen === 'report') screen = reportView()
    else if (ui.screen === 'end') screen = endView()
    else screen = boardView()
    if (!ui.sheet) return [screen]
    if (ui.sheet.type === 'domains') return [screen, domainSheet(ui.sheet.focus, ui.sheet.back)]
    if (ui.sheet.type === 'creature') return [screen, creatureSheet(ui.sheet.id)]
    if (ui.sheet.type === 'myhub') return [screen, myHubSheet(ui.sheet.slug)]
    if (ui.sheet.type === 'hub') return [screen, rivalSheet(ui.sheet.slug)]
    return [screen]
  }

  function render() {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
    const active = document.activeElement
    const focusKey = active && active.dataset ? active.dataset.key : null
    const screenChanged = lastScreen !== ui.screen
    const sheetKey = ui.sheet ? `${ui.sheet.type}:${ui.sheet.slug || ui.sheet.id || ui.sheet.focus || ''}` : null
    const sheetChanged = sheetKey !== lastSheetKey

    root.replaceChildren(...view())
    document.body.classList.toggle('wr-fighting', ui.screen === 'fight')
    lastScreen = ui.screen
    lastSheetKey = sheetKey

    if (screenChanged) {
      const title = root.querySelector('[data-title]')
      if (title) title.focus({ preventScroll: true })
    } else if (sheetChanged && ui.sheet) {
      const title = root.querySelector('[data-sheet-focus]')
      if (title) title.focus({ preventScroll: true })
    } else if (focusKey) {
      let el = null
      try {
        el = root.querySelector(`[data-key="${CSS.escape(focusKey)}"]`)
      } catch {
        el = null
      }
      if (el) el.focus({ preventScroll: true })
      else if (ui.screen === 'fight' && ui.reveal && !ui.reveal.ready) {
        const next = root.querySelector('[data-key="fight-next"]')
        if (next) next.focus({ preventScroll: true })
      } else if (ui.screen === 'fight' && st().fight && st().fight.done) {
        const cont = root.querySelector('[data-key="fight-continue"]')
        if (cont) cont.focus({ preventScroll: true })
      }
    }

    if (ui.sheet && ui.sheet.type === 'domains' && ui.sheet.focus) {
      const focusDomain = ui.sheet.focus
      requestAnimationFrame(() => {
        if (!ui.sheet || ui.sheet.type !== 'domains' || ui.sheet.focus !== focusDomain) return
        const row = root.querySelector(`[data-domain="${CSS.escape(focusDomain)}"]`)
        if (!row) return
        row.scrollIntoView({ block: 'center' })
        row.focus({ preventScroll: true })
      })
    }

    if (ui.screen === 'fight' && ui.reveal && !ui.reveal.ready && !Kit.still()) {
      timer = setTimeout(() => {
        timer = null
        if (ui.screen !== 'fight' || !ui.reveal || ui.reveal.ready) return
        ui.reveal.ready = true
        render()
      }, 1200)
    }
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !ui.sheet) return
    e.preventDefault()
    closeSheet()
  })

  render()
})()
