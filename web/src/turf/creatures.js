// The creatures tab and everything you can do with one creature. Selling and trading come with M5.4.

const { h } = UI
const isMine = (c) => c.owner === 'me'
const missing = (cost, tokens) => (cost > tokens ? `You need ${cost - tokens} more Tokens` : null)
const ready = (get, c) => !get.tired(c.id) && get.why(c.id) === null

const voiceLine = (c) => {
  const voice = UI.species(c).voice || {}
  return isMine(c) ? (voice.idle2 || voice.idle) : (voice.idle || voice.idle2)
}

// The habit is public; a creature's actual plan is shown only where it is mine.
const habit = (c) => {
  const nature = UI.nature(c)
  const moves = nature && nature.instinct
  if (!moves) return null
  return h('p', { class: 'creatures-habit' }, 'Usually ',
    h('span', { class: 'creatures-instinct', role: 'img', 'aria-label': moves.map((m) => UI.MOVE[m]).join(', then ') }, moves.map((m) => UI.icon(m, 2))))
}

App.tabs.creatures = () => {
  const { get } = App.game
  const working = get.working('me').slice().sort((a, b) => Number(ready(get, b)) - Number(ready(get, a)))
  const shown = get.shown('me')
  const empties = (n) => Array.from({ length: n }, () => h('div', { class: 'creatures-empty', 'aria-hidden': 'true' }))

  return h('div', { class: 'creatures' },
    h('section', { class: 'creatures-part' },
      h('div', { class: 'creatures-head' }, h('h2', {}, 'Working'), h('span', { class: 'muted' }, `${working.length} of 6`)),
      h('div', { class: 'cards' },
        working.map((c) => UI.tile(c, { key: `creature:${c.id}`, grey: get.tired(c.id), onclick: () => App.open('creature', { id: c.id }) })),
        empties(6 - working.length))),
    h('section', { class: 'creatures-part' },
      h('div', { class: 'creatures-head' }, h('h2', {}, 'On display'), h('span', { class: 'muted' }, `${shown.length} of 3`)),
      h('p', { class: 'muted creatures-note' }, 'Safe and seen by everyone, but they cannot work.'),
      h('div', { class: 'cards' },
        shown.map((c) => UI.tile(c, { key: `creature:${c.id}`, onclick: () => App.open('creature', { id: c.id }) })),
        empties(3 - shown.length))))
}

/** A card for sale has to fit the screen it is opened on. */
const stockZoom = () => {
  const z = innerHeight >= 720 ? 3 : innerHeight >= 620 ? 2.5 : 2
  return innerWidth < 360 ? Math.min(z, 2.5) : z
}

App.sheets.creature = (args) => {
  const { state, get } = App.game
  const c = state.creatures[args.id]
  if (!c) return { title: 'Creature', body: h('div', { class: 'pad' }, h('p', {}, 'That creature is gone.')) }
  const sp = UI.species(c), mine = isMine(c), actions = []
  const tokens = state.tokens
  const atGuardable = c.place === 'vault' || c.place === 'guard'
  const onSale = c.place === 'stock' && c.owner === null
  const sale = onSale || args.bought != null
  if (sale && args.zoom == null) args.zoom = stockZoom()
  const paid = args.paid; args.paid = false
  let buy = null

  if (mine) {
    if (atGuardable && get.land('me').length) {
      actions.push(UI.button(c.place === 'guard' ? 'Move' : 'Put on guard', {
        kind: 'gold', key: 'to-guard',
        onclick: () => { args.mode = 'at'; App.render() }
      }))
      if (args.mode === 'at') {
        actions.push(h('div', { class: 'creatures-at' }, get.land('me').map((key) => {
          const l = state.land[key], guard = l.guard ? state.creatures[l.guard] : null
          const score = get.fits(c.id, key) ? `At home, scores ${c.legend}` : 'Away, scores 1'
          const now = !guard ? 'No guard' : guard.id === c.id ? 'Guards it now' : `Guarded by ${UI.species(guard).name}`
          return h('button', { type: 'button', class: 'choice creatures-at-btn', 'data-key': `at:${key}`, onclick: () => App.swap('place', { key, pick: c.id }) },
            h('b', {}, UI.landName(key)), h('small', {}, `${score} · ${now}`))
        })))
      }
    }

    if (c.place === 'guard') {
      actions.push(UI.button('Back to the Vault', { kind: 'steel', key: 'recall', onclick: async () => { await App.act('recall', c.id); App.render() } }))
    }

    if (get.tired(c.id) && atGuardable) {
      const cost = state.dials.tonic_price, note = get.usedToday('tonic') >= state.dials.tonics_a_day ? 'You have used today’s Tonic' : missing(cost, tokens)
      actions.push(UI.button(`Wake it · ${cost}`, { kind: 'steel', key: 'tonic', disabled: !!note, note, onclick: async () => { const r = await App.act('tonic', c.id); if (r.ok) App.toast(r.message); App.render() } }))
    }

    if (atGuardable) {
      const note = get.shown('me').length >= 3 ? 'You can only show three creatures.' : null
      actions.push(UI.button('Put on display', { kind: 'steel', key: 'show', disabled: !!note, note, onclick: async () => { await App.act('show', c.id); App.render() } }))
    } else if (c.place === 'display') {
      const note = get.working('me').length >= 6 ? 'There is no room in the vault.' : null
      actions.push(UI.button('Back to the Vault', { kind: 'steel', key: 'unshow', disabled: !!note, note, onclick: async () => { await App.act('unshow', c.id); App.render() } }))
    }
  } else if (onSale) {
    const free = get.working('me').length < 6 || get.shown('me').length < 3
    const note = free ? missing(c.price, tokens) : 'You have no free place'
    buy = UI.button(`Buy · ${c.price}`, {
      kind: 'gold', key: 'buy', disabled: !!note, note,
      onclick: async () => {
        const price = c.price
        const r = await App.act('buy', c.id)
        if (r.ok) { args.bought = price; args.paid = true } // no toast: the window itself shows the receipt
        App.render()
      }
    })
  }

  const foot = sale ? [
    h('p', { class: `creatures-purse${paid ? ' exchange-paid' : ''}`, role: 'status' },
      args.bought != null ? `Paid ${args.bought}. You have ` : 'You have ', UI.tok(tokens)),
    buy
  ] : null

  return {
    title: sp.name,
    body: [
      UI.card(c, sale ? args.zoom : undefined),
      h('div', { class: 'pad creatures-sheet' },
        h('p', { class: 'creatures-voice' }, `“${voiceLine(c)}”`),
        h('p', { class: 'creatures-doing' }, UI.doing(c).join(' ')),
        habit(c),
        c.founder && h('p', { class: 'muted' }, `Founder ${c.founder} of 68. There is only one.`),
        mine && c.best_legend > c.legend && h('p', { class: 'muted' }, `Its best legend was ${c.best_legend}.`),
        onSale && h('p', { class: 'muted' }, 'It can march the day after you buy it.'),
        actions)
    ],
    foot
  }
}
