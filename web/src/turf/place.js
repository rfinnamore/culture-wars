// The place window: look at a territory, march on it, or set its guard. From prototypes/turf/ui/place.js.
const { h } = UI

const ownerFlag = (o) => (!o || o === 'wild' ? null : UI.flag(o, 1.5))
const ownerName = (o) => (!o || o === 'wild' ? 'Wild' : UI.who(o))
const regionName = (key) => WORLD.regions[UI.place(key).region].name
const landmark = (key) => key === 'signal-hill'
  ? 'Signal Hill: once a day, its holder sees one guard’s next move for certain during a fight.'
  : key === 'the-gate' ? 'The Gate: wild creatures here are always Rare or better.' : null

const foeReason = (get, c, key) => c.owner === 'wild' ? 'wild' : get.tired(c.id) ? 'tired' : get.fits(c.id, key) ? 'at home here' : 'away from home'

function foePanel(get, c, key, what, wall) {
  const sp = UI.species(c), inst = UI.nature(c).instinct
  return h('section', { class: 'box place-foe' },
    h('div', { class: 'place-foehead' }, h('h3', {}, what === 'hunt' ? `${sp.name} is visiting` : `${sp.name} on guard`), h('span', { class: 'place-sub' }, Fight.TIERS[c.tier].name)),
    h('p', {}, `Starts ${get.edge(key, what)} ahead, ${{ wild: 'like every wild creature', tired: 'because it is tired', 'at home here': 'because it is at home here', 'away from home': 'because it is away from home' }[foeReason(get, c, key)]}.`),
    inst && h('p', {}, 'Usually ', UI.plan(inst)),
    wall && what !== 'hunt' && h('p', { class: 'place-wall' }, UI.icon('wall', 2), ' A wall stands here.'))
}

function segButtons(args, opts, what, mine) {
  if (opts.length < 2) return null
  const label = (id) => (mine ? (id === 'guard' ? 'Your guard' : 'The visitor') : (id === 'attack' ? 'The guard' : 'The visitor'))
  return h('div', { class: 'seg', role: 'group', 'aria-label': 'Who to face' },
    opts.map((id) => h('button', {
      type: 'button', class: 'place-segbtn', 'data-key': `what:${id}`, 'aria-pressed': String(id === what),
      onclick: () => { args.what = id; App.render() }
    }, label(id))))
}

function guardSection(args, key, l, get, s) {
  const cands = get.owned('me').filter((c) => c.place === 'vault' || c.place === 'guard')
  const pts = (c) => (get.fits(c.id, key) ? c.legend : 1), here = (c) => c.place === 'guard' && c.at === key && get.standing(c.id)
  cands.sort((a, b) => (a.id === l.guard ? -1 : b.id === l.guard ? 1 : pts(b) - pts(a)))
  if (!cands.some((c) => c.id === args.guard)) {
    const pick = args.pick && cands.find((c) => c.id === args.pick)
    const cur = l.guard && cands.find((c) => c.id === l.guard)
    args.guard = (pick || cur || cands[0] || {}).id
  }
  const rows = cands.map((c) => {
    const fits = get.fits(c.id, key)
    const from = here(c) ? 'tonight' : s.day < s.days ? 'from tomorrow' : null // a new guard has to stand a night first
    let note = `${fits ? 'At home' : 'Away from home'}, ${from ? `scores ${pts(c)} ${from}` : 'too late to score'}`
    if (c.place === 'guard' && c.at) note += `, guards ${UI.landName(c.at)} now`
    if (get.tired(c.id)) note += `, tired until ${UI.until(c.rested)}`
    return UI.row(c, {
      note, key: `guard:${c.id}`, chosen: c.id === args.guard,
      onclick: () => { args.guard = c.id; delete args.plan; App.render() }
    })
  })
  const chosen = cands.find((c) => c.id === args.guard)
  const parts = [h('h3', {}, 'Who guards it?'), rows.length ? h('div', { class: 'crows' }, rows) : h('p', { class: 'muted' }, 'No creature of yours is free to guard.')]
  if (!chosen) return { body: parts, foot: null }

  const inst = UI.nature(chosen).instinct
  const fallback = chosen.plan ? chosen.plan.slice() : (inst && War.goodPlan(inst) ? inst.slice() : War.PLANS[0].slice())
  if (!Array.isArray(args.plan) || args.plan.length !== 3 || !args.plan.every((m) => War.MOVES.includes(m))) args.plan = fallback
  const plan = args.plan
  const guardCols = [0, 1, 2].map((i) => h('div', { class: 'place-round' },
    h('span', { class: 'place-roundname' }, `Round ${i + 1}`),
    h('div', { class: 'place-moves' }, War.MOVES.map((m) => h('button', {
      type: 'button', class: 'choice', 'data-key': `plan:${i}:${m}`, 'aria-pressed': String(plan[i] === m),
      onclick: () => { args.plan = plan.slice(); args.plan[i] = m; App.render() }
    }, UI.icon(m, 2), h('span', {}, UI.MOVE[m]))))))
  parts.push(guardCols && h('div', { class: 'place-plan' }, guardCols))
  parts.push(inst
    ? h('p', { class: 'place-line' }, 'Attackers know it usually goes ', UI.plan(inst), '. Surprise them.')
    : h('p', { class: 'place-line' }, 'Attackers do not know its habit. Surprise them.'))

  const guardsHere = chosen.place === 'guard' && chosen.at === key
  const good = War.goodPlan(plan)
  const post = UI.button(guardsHere ? 'Save the plan' : `Put ${UI.species(chosen).name} on guard`, {
    kind: 'gold', key: 'post', disabled: !good, note: good ? undefined : 'Use at least two different moves',
    onclick: async () => {
      const p = args.plan || plan
      const r = await (guardsHere ? App.act('setPlan', chosen.id, p) : App.act('post', chosen.id, key, p))
      if (r.ok) App.toast(r.message)
      App.render()
    }
  })

  const { wall_price: wall, lure_price: lure, walls_a_season: walls } = s.dials, short = (n) => (s.tokens < n ? `You need ${n - s.tokens} more Tokens` : null)
  const wallWhy = l.walled ? 'Already built this season' : get.usedInSeason('wall') >= walls ? 'You have built all your walls this season' : short(wall)
  const lureWhy = s.day === s.days ? 'It is the last day' : l.visitor ? 'A visitor is already here' : l.lured ? 'Already lured today' : get.usedToday('lure') ? 'One lure a day' : short(lure)
  const tools = [
    l.guard && UI.button('Back to the Vault', {
      kind: 'steel', key: 'recall',
      onclick: async () => { const r = await App.act('recall', l.guard); if (r.ok) App.toast(r.message); App.render() }
    }),
    UI.button(h('span', { class: 'place-lab' }, UI.icon('wall', 2), `Build a wall · ${wall}`), {
      kind: 'steel', key: 'wall', disabled: !!wallWhy, note: wallWhy || 'Falls instead of the guard the first time it is beaten.',
      onclick: async () => { const r = await App.act('wall', key); if (r.ok) App.toast(r.message); App.render() }
    }),
    UI.button(h('span', { class: 'place-lab' }, UI.icon('lure', 2), `Set a lure · ${lure}`), {
      kind: 'steel', key: 'lure', disabled: !!lureWhy, note: lureWhy || 'A wild creature turns up here tonight.',
      onclick: async () => {
        const r = await App.act('lure', key)
        if (r.ok) App.toast(r.message)
        App.render()
      }
    })
  ]
  parts.push(h('div', { class: 'place-tools' }, tools))
  return { body: parts, foot: post }
}

function marchSection(args, key, l, what, foe, get, s, kind) {
  const awake = get.awake('me')
  const list = awake.map((c) => ({ c, p: get.odds(c.id, key, what) })).sort((a, b) => b.p - a.p)
  if (!args.send || !list.some((x) => x.c.id === args.send)) args.send = list[0].c.id
  const pick = list.find((x) => x.c.id === args.send)
  const rows = list.map(({ c, p }) => UI.row(c, {
    key: `send:${c.id}`, chosen: c.id === args.send,
    note: c.place === 'guard' && c.at ? `Guards ${UI.landName(c.at)}${foe ? '. Tonight its legend won’t grow and it is easier to take' : ''}` : undefined,
    right: h('span', { class: 'place-odds' }, h('span', { class: 'place-num' }, `${UI.tens(p)} in 10`), UI.odds(p)),
    onclick: () => { args.send = c.id; App.render() }
  }))
  const parts = [h('h3', {}, 'Who do you send?'), h('div', { class: 'crows' }, rows)]
  const me = pick.c
  let stakes
  if (what === 'hunt') stakes = `Win, and ${UI.species(foe).name} is yours.`
  else if (!foe) stakes = 'Win, and you keep the land.'
  else if (l.wall) stakes = 'Win, and the wall falls. The guard stays.'
  else stakes = `Win, and you keep the land and ${UI.species(foe).name}.`
  if (foe) {
    const nights = Fight.rest({ sides: [me, foe], score: [0, 1] }, [me.tier, foe.tier])[0]
    stakes += ` Lose, and ${UI.species(me).name} is tired until ${UI.until(get.ready(nights))}.`
  }
  parts.push(h('p', { class: 'place-stakes' }, stakes))
  if (kind === 'mine' && l.visitor) {
    const v = s.creatures[l.visitor]
    if (v) parts.unshift(h('p', { class: 'place-line' }, `A wild ${UI.species(v).name} is here.`))
  }
  const noGuard = what === 'attack' && !foe
  const foot = [
    noGuard && h('p', { class: 'place-line' }, 'Nobody is on guard. Walk in.'),
    UI.button(`Send ${UI.species(me).name}`, {
      kind: 'gold', key: 'march',
      onclick: async () => {
        const r = await App.act('march', me.id, key, what)
        if (!r.ok) { App.render(); return }
        if (App.game.state.fight) { App.stack = []; App.open('battle') }
        else App.render()
      }
    })
  ]
  return { body: parts, foot }
}

function noWayReason(key, l, hasAttack, hasHunt, get, s) {
  if (s.over) return 'The season is over.'
  if (s.phase === 'paused') return 'The game is paused for a moment.'
  if (l.owner !== 'me' && !get.reach('me').includes(key)) return 'It is not next to your land, so you cannot march there.'
  if (get.closing()) return 'Night is about to fall. No more marches today.'
  if (!hasAttack && !hasHunt) {
    if (get.fighting(key)) return `${UI.who(get.fighting(key).side)} is fighting there right now. Look again in a few minutes.`
    if (l.owner !== 'me' && l.closed) return 'It was already fought over today.'
    if (l.owner !== 'me' && get.tried(key)) return 'You already tried it today. Somebody else still can.'
    if (l.visitor && l.hunted) return 'The visitor there was already hunted today.'
  }
  if (get.marchesLeft() <= 0) return get.marchAt() ? `Three marches in twelve hours is the most. Your next one is at ${UI.until(get.marchAt())}.` : 'You have no marches left today.'
  if (get.awake('me').length === 0) return 'Everybody is tired or has marched already.'
  return 'There is nothing to march on here.'
}

App.sheets.place = (args) => {
  const key = args.key, s = App.game.state, get = App.game.get, l = s.land[key]
  const mine = l.owner === 'me'
  const targets = get.targets('me').filter((t) => t.key === key)
  const hasAttack = targets.some((t) => t.what === 'attack'), hasHunt = targets.some((t) => t.what === 'hunt')
  const opts = mine ? ['guard', ...(hasHunt ? ['hunt'] : [])] : [...(hasAttack ? ['attack'] : []), ...(hasHunt ? ['hunt'] : [])]
  if (!opts.includes(args.what)) args.what = opts[0] || null
  const what = args.what
  const guard = l.guard ? s.creatures[l.guard] : null
  const visitor = l.visitor ? s.creatures[l.visitor] : null
  const showFoe = what === 'hunt' ? visitor : guard
  const land = UI.place(key)

  const head = h('div', { class: 'place-head' },
    !l.owner || l.owner === 'wild' ? h('span', { class: 'place-own' }, 'Wild') : h('span', { class: 'place-own' }, ownerFlag(l.owner), ownerName(l.owner)),
    h('span', { class: 'place-region' }, regionName(key)))
  const power = landmark(key)
  const pad = [head, h('p', { class: 'place-line muted' }, land.line)]
  if (power) pad.push(h('p', { class: 'place-line' }, power))
  pad.push(segButtons(args, opts, what, mine))

  let body = pad, foot = null
  if (mine && what === 'guard') {
    if (visitor) body.push(h('p', { class: 'place-line' }, `A wild ${UI.species(visitor).name} is here.`))
    const g = guardSection(args, key, l, get, s)
    body = body.concat(g.body); foot = g.foot
  } else if (what === 'attack' || what === 'hunt') {
    if (what === 'attack' && guard) body.push(foePanel(get, guard, key, 'attack', l.wall))
    if (what === 'hunt' && visitor) body.push(foePanel(get, visitor, key, 'hunt', false))
    const canStart = get.awake('me').length > 0 && get.marchesLeft() > 0
    if (canStart) {
      const m = marchSection(args, key, l, what, what === 'attack' ? guard : visitor, get, s, mine ? 'mine' : 'foe')
      body = body.concat(m.body); foot = m.foot
    } else {
      body.push(h('p', { class: 'place-reason' }, noWayReason(key, l, hasAttack, hasHunt, get, s)))
    }
  } else {
    body.push(h('p', { class: 'place-reason' }, noWayReason(key, l, hasAttack, hasHunt, get, s)))
  }

  const tip = mine && UI.tip('guard', 'A guard scores once it has stood a night. Whoever takes the land keeps the guard.')
  if (tip) body.unshift(tip)
  return { title: land.name, body: [UI.view(key, { right: showFoe }), h('div', { class: 'pad' }, body)], foot }
}
