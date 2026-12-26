/* The place window: look at a territory, march on it, or set its guard. Classic script; registers App.sheets.place. */
(function () {
  'use strict'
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
      h('p', {}, UI.quiet ? `Starts ${get.edge(key, what)} ahead` : `Starts ${get.edge(key, what)} ahead, ${{ wild: 'like every wild creature', tired: 'because it is tired', 'at home here': 'because it is at home here', 'away from home': 'because it is away from home' }[foeReason(get, c, key)]}.`),
      inst && h('p', {}, 'Usually ', UI.plan(inst)),
      wall && what !== 'hunt' && h('p', { class: 'place-wall' }, UI.icon('wall', 2), ' ', c.owner !== 'wild' && App.game.state.rules.craft ? 'A Ward protects it.' : 'A wall stands here.'))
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

  /** With towers (rules.craft) a guard harvests its land for the Great Work. */
  const GIVES = (get, key) => get.kinds(key).join(' or ')
  const harvest = (get, s, c, key) => {
    const n = get.fits(c.id, key) ? c.legend : 1, now = c.at === key && get.standing(c.id)
    return `${n > 1 || get.fits(c.id, key) ? 'At home' : 'Away from home'}, brings in ${n} ${GIVES(get, key)}${now ? ' tonight' : s.day < s.days ? ' a night, from tomorrow' : ' a night, but it is too late this season'}`
  }
  const potion = (s, name) => (App.game.get.have('me', name) ? null : `Brew a ${name === 'ward' ? 'Ward' : 'Lure'} in your Lab first`)
  function guardSection(args, key, l, get, s) {
    const craft = s.rules.craft
    const cands = get.owned('me').filter((c) => (c.place === 'vault' || c.place === 'guard') && !get.away(c.id))
    const pts = (c) => (get.fits(c.id, key) ? c.legend : 1)
    cands.sort((a, b) => (a.id === l.guard ? -1 : b.id === l.guard ? 1 : pts(b) - pts(a)))
    if (!cands.some((c) => c.id === args.guard)) {
      const pick = args.pick && cands.find((c) => c.id === args.pick)
      const cur = l.guard && cands.find((c) => c.id === l.guard)
      args.guard = (pick || cur || cands[0] || {}).id
    }
    const rows = cands.map((c) => {
      const fits = get.fits(c.id, key)
      let note = craft ? harvest(get, s, c, key) : fits ? `At home, scores ${c.legend} tonight` : 'Away from home, scores 1 tonight'
      if (c.place === 'guard' && c.at) note += `, guards ${UI.landName(c.at)} now`
      if (get.tired(c.id)) note += `, tired until day ${c.rested}`
      if (UI.quiet) note = [c.place === 'guard' && (c.at === key ? 'Here now' : `At ${UI.landName(c.at)}`), get.tired(c.id) && 'Tired'].filter(Boolean).join(' · ') || Fight.TIERS[c.tier].name
      return UI.row(c, {
        note, key: `guard:${c.id}`, chosen: c.id === args.guard, right: UI.quiet && h('span', { class: 'gain' }, `+${get.fits(c.id, key) ? c.legend : 1}`, get.kinds(key).slice(0, 1).map((k) => UI.good(k))),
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
        type: 'button', class: 'choice', 'data-key': `plan:${i}:${m}`, 'aria-label': UI.quiet ? `Round ${i + 1}: ${UI.MOVE[m]}` : undefined, 'aria-pressed': String(plan[i] === m),
        onclick: () => { args.plan = plan.slice(); args.plan[i] = m; App.render() }
      }, UI.icon(m, 2), UI.say(h('span', {}, UI.MOVE[m])))))))
    parts.push(guardCols && h('div', { class: 'place-plan' }, guardCols))
    parts.push(inst
      ? h('p', { class: 'place-line' }, UI.say('Attackers know it usually goes ', 'They expect '), UI.plan(inst), UI.say('. Surprise them.'))
      : h('p', { class: 'place-line' }, 'Attackers do not know its habit. Surprise them.'))

    const guardsHere = chosen.place === 'guard' && chosen.at === key
    const good = War.goodPlan(plan)
    const post = UI.button(guardsHere ? 'Save the plan' : `Put ${UI.call(chosen)} on guard`, {
      kind: 'gold', key: 'post', disabled: !good, note: good ? undefined : 'Use at least two different moves',
      onclick: () => {
        const p = args.plan || plan
        const r = guardsHere ? App.act('setPlan', chosen.id, p) : App.act('post', chosen.id, key, p)
        if (r.ok) App.toast(r.message)
        App.render()
      }
    })

    const tokens = s.sides.me.tokens
    const wallWhy = l.walled ? (craft ? 'Already warded this season' : 'Already built this season') : craft ? potion(s, 'ward') : tokens < 50 ? `You need ${50 - tokens} more Tokens` : null
    const lureWhy = l.visitor ? 'A visitor is already here' : App.ui.lured === s.day ? 'Already lured today' : craft ? potion(s, 'lure') : tokens < 30 ? `You need ${30 - tokens} more Tokens` : null
    const tools = [
      l.guard && UI.button('Back to the Vault', {
        kind: 'steel', key: 'recall',
        onclick: () => { const r = App.act('recall', l.guard); if (r.ok) App.toast(r.message); App.render() }
      }),
      UI.button(h('span', { class: 'place-lab' }, craft ? UI.good('ward') : UI.icon('wall', 2), craft ? `Use a Ward · ${get.have('me', 'ward')}` : 'Build a wall · 50'), {
        kind: 'steel', key: 'wall', disabled: !!wallWhy, note: wallWhy || UI.say('Falls instead of the guard the first time it is beaten.'),
        onclick: () => { const r = App.act('wall', key); if (r.ok) App.toast(r.message); App.render() }
      }),
      UI.button(h('span', { class: 'place-lab' }, UI.icon('lure', 2), craft ? `Use a Lure · ${get.have('me', 'lure')}` : 'Set a lure · 30'), {
        kind: 'steel', key: 'lure', disabled: !!lureWhy, note: lureWhy || UI.say('A wild creature turns up here tonight.'),
        onclick: () => {
          const r = App.act('lure', key)
          if (r.ok) { App.ui.lured = App.game.state.day; App.toast(r.message) }
          App.render()
        }
      })
    ]
    if (UI.quiet) { if (wallWhy) tools[1] = null; if (lureWhy) tools[2] = null } // only what can be done now
    parts.push(h('div', { class: 'place-tools' }, tools))
    return { body: parts, foot: post }
  }

  function marchSection(args, key, l, what, foe, get, s, kind) {
    const awake = get.awake('me')
    const canMarch = awake.length > 0 && s.sides.me.marches > 0
    if (!canMarch) {
      const why = s.sides.me.marches <= 0 ? 'You have no marches left today.' : 'Everybody is tired or has marched already.'
      return { body: [h('p', { class: 'place-reason' }, why)], foot: null }
    }
    const list = awake.map((c) => ({ c, p: get.odds(c.id, key, what) })).sort((a, b) => b.p - a.p)
    if (!args.send || !list.some((x) => x.c.id === args.send)) args.send = list[0].c.id
    const pick = list.find((x) => x.c.id === args.send)
    const rows = list.map(({ c, p }) => UI.row(c, {
      key: `send:${c.id}`, chosen: c.id === args.send,
      note: c.place === 'guard' && c.at ? `Guards ${UI.landName(c.at)}${foe && !UI.quiet ? '. Tonight its legend won’t grow and it is easier to take' : ''}` : undefined,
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
      const days = Fight.rest({ sides: [{ species: me.species, stats: me.stats }, { species: foe.species, stats: foe.stats }], score: [0, 1] }, [me.tier, foe.tier])[0]
      stakes += ` Lose, and ${UI.species(me).name} is tired until day ${s.day + days}.`
    }
    if (UI.quiet) {
      const days = foe ? Fight.rest({ sides: [{ species: me.species, stats: me.stats }, { species: foe.species, stats: foe.stats }], score: [0, 1] }, [me.tier, foe.tier])[0] : 0
      parts.push(h('div', { class: 'stakes' }, h('p', { class: 'good' }, h('b', {}, 'Win'), what === 'hunt' ? UI.species(foe).name : !foe ? 'the land' : l.wall ? 'the Ward breaks' : `the land and ${UI.species(foe).name}`), days > 0 && h('p', { class: 'bad' }, h('b', {}, 'Lose'), `tired ${UI.plural(days, 'day')}`)))
    } else parts.push(h('p', { class: 'place-stakes' }, stakes))
    if (kind === 'mine' && l.visitor) {
      const v = s.creatures[l.visitor]
      if (v) parts.unshift(h('p', { class: 'place-line' }, `A wild ${UI.species(v).name} is here.`))
    }
    const noGuard = what === 'attack' && !foe
    const foot = [
      noGuard && h('p', { class: 'place-line' }, 'Nobody is on guard. Walk in.'),
      UI.button(`Send ${UI.call(me)}`, {
        kind: 'gold', key: 'march',
        onclick: () => {
          const r = App.act('march', me.id, key, what)
          if (!r.ok) { App.render(); return }
          if (App.game.state.fight) { App.stack = []; App.open('battle') }
          else App.render()
        }
      })
    ]
    return { body: parts, foot }
  }

  function noWayReason(key, l, hasAttack, hasHunt, get, s) {
    if (get.shut?.(key)) return 'Somebody is fighting here right now.'
    if (l.owner !== 'me' && !get.reach('me').includes(key)) return 'It is not next to your land, so you cannot march there.'
    if (!hasAttack && !hasHunt) {
      if (l.owner !== 'me' && l.fought !== s.day && l.tried?.day === s.day && l.tried.sides.includes('me')) return 'You already tried it today.'
      if (l.owner !== 'me' && l.fought === s.day) return 'It was already fought over today.'
      if (l.visitor && l.hunted === s.day) return 'The visitor there was already hunted today.'
    }
    if (s.sides.me.marches <= 0) return 'You have no marches left today.'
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
    const pad = [head, UI.say(h('p', { class: 'place-line muted' }, land.line))]
    if (s.rules.craft) pad.push(h('p', { class: 'place-line tw-gives' }, UI.say(null, 'Gives'), get.kinds(key).map((k) => UI.good(k)), UI.quiet ? null : get.kinds(key).length > 1 ? `Gives ${GIVES(get, key)}, whichever your Great Work has less of.` : `Gives ${GIVES(get, key)} for the Great Work.`))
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
      const canStart = get.awake('me').length > 0 && s.sides.me.marches > 0
      if (canStart) {
        const m = marchSection(args, key, l, what, what === 'attack' ? guard : visitor, get, s, mine ? 'mine' : 'foe')
        body = body.concat(m.body); foot = m.foot
      } else {
        body.push(h('p', { class: 'place-reason' }, noWayReason(key, l, hasAttack, hasHunt, get, s)))
      }
    } else {
      body.push(h('p', { class: 'place-reason' }, noWayReason(key, l, hasAttack, hasHunt, get, s)))
    }

    const tip = mine && UI.tip('guard', 'Guards score every night, but whoever takes the land keeps the guard.')
    if (tip) body.unshift(tip)
    return { title: land.name, body: [UI.view(key, { right: showFoe }), h('div', { class: 'pad' }, body)], foot }
  }
})()
