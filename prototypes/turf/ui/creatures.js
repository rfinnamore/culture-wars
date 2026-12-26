/* Working and display tabs, and everything you can do with one creature. */
(function () {
  'use strict'
  const { h } = UI
  const isMine = (c) => c.owner === 'me'
  const missing = (cost, tokens) => (cost > tokens ? `You need ${cost - tokens} more Tokens` : null)
  const ready = (get, c) => !get.tired(c.id) && !c.marched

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

  const saleWords = (price, base) => {
    if (price * 100 <= base * 100) return 'Sells most nights.'
    if (price * 100 <= base * 125) return 'Sells some nights.'
    if (price * 100 <= base * 150) return 'Sells rarely.'
    return 'Nobody pays that.'
  }

  App.tabs.creatures = () => {
    const { get } = App.game, room = get.room, spare = (n) => (room > 6 ? 0 : 6 - n)
    const working = get.working('me').slice().sort((a, b) => Number(ready(get, b)) - Number(ready(get, a)))
    const shown = get.shown('me')
    const empties = (n) => Array.from({ length: n }, () => h('div', { class: 'creatures-empty', 'aria-hidden': 'true' }))

    return h('div', { class: 'creatures' },
      h('section', { class: 'creatures-part' },
        h('div', { class: 'creatures-head' }, h('h2', {}, 'Working'), h('span', { class: 'muted' }, `${working.length} of ${room}`)),
        h('div', { class: 'cards' },
          working.map((c) => UI.tile(c, { key: `creature:${c.id}`, grey: get.tired(c.id), onclick: () => App.open('creature', { id: c.id }) })),
          empties(spare(working.length)))),
      h('section', { class: 'creatures-part' },
        h('div', { class: 'creatures-head' }, h('h2', {}, 'On display'), h('span', { class: 'muted' }, `${shown.length} of 3`)),
        UI.say(h('p', { class: 'muted creatures-note' }, 'Safe and seen by everyone, but they cannot work.')),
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
    const tokens = state.sides.me.tokens
    const atGuardable = (c.place === 'vault' || c.place === 'guard') && !get.away(c.id), craft = state.rules.craft
    const selling = args.mode === 'sell'
    const market = state.rules.market, theirs = !!market && c.place === 'listed' && !!c.owner && !mine // somebody else's, for sale
    const onSale = (c.place === 'stock' && c.owner === null) || theirs
    const least = market ? Math.max(10, Math.ceil((UI.price(c) * market.low) / 100)) : 10, most = market ? Math.min(999, Math.floor((UI.price(c) * market.high) / 100)) : 999
    const sale = onSale || args.bought != null
    if (sale && args.zoom == null) args.zoom = stockZoom()
    const paid = args.paid; args.paid = false
    let buy = null

    if (mine) {
      if (atGuardable && get.land('me').length) {
        actions.push(UI.button(c.place === 'guard' ? 'Move' : 'Put on guard', {
          kind: selling ? 'steel' : 'gold', key: 'to-guard',
          onclick: () => { args.mode = 'at'; App.render() }
        }))
        if (args.mode === 'at') {
          actions.push(h('div', { class: 'creatures-at' }, get.land('me').map((key) => {
            const l = state.land[key], guard = l.guard ? state.creatures[l.guard] : null
            const score = UI.say(get.fits(c.id, key) ? `At home, scores ${c.legend}` : 'Away, scores 1', `+${get.fits(c.id, key) ? c.legend : 1} a night`)
            const now = !guard ? 'No guard' : guard.id === c.id ? 'Guards it now' : `Guarded by ${UI.species(guard).name}`
            return h('button', { type: 'button', class: 'choice creatures-at-btn', 'data-key': `at:${key}`, onclick: () => App.swap('place', { key, pick: c.id }) },
              h('b', {}, UI.landName(key)), h('small', {}, `${score} · ${now}`))
          })))
        }
      }

      if (c.place === 'guard') {
        actions.push(UI.button('Back to the Vault', { kind: 'steel', key: 'recall', onclick: () => { App.act('recall', c.id); App.render() } }))
      }

      if (get.tired(c.id) && atGuardable) {
        const note = craft ? (get.have('me', 'tonic') ? null : UI.say('Brew a Tonic in your Lab first', 'Brew one in the Lab')) : missing(40, tokens)
        actions.push(UI.button(craft ? `Use a Tonic · ${get.have('me', 'tonic')}` : 'Wake it · 40', { kind: 'steel', key: 'tonic', disabled: !!note, note, onclick: () => { const r = App.act('tonic', c.id); if (r.ok) App.toast(r.message); App.render() } }))
      }

      if (atGuardable) {
        const note = get.shown('me').length >= 3 ? 'You can only show three creatures.' : null
        actions.push(UI.button('Put on display', { kind: 'steel', key: 'show', disabled: !!note, note, onclick: () => { App.act('show', c.id); App.render() } }))
      } else if (c.place === 'display') {
        const note = get.working('me').length >= get.room ? 'There is no room in the vault.' : null
        actions.push(UI.button('Back to the Vault', { kind: 'steel', key: 'unshow', disabled: !!note, note, onclick: () => { App.act('unshow', c.id); App.render() } }))
      }

      if (c.place === 'vault' && !get.away(c.id)) {
        const base = UI.price(c)
        if (!selling) {
          actions.push(UI.button('Sell', { kind: 'steel', key: 'sell', onclick: () => { args.mode = 'sell'; args.price = base; App.render() } }))
        } else {
          const price = args.price == null ? base : args.price
          actions.push(h('div', { class: 'creatures-sell' },
            h('div', { class: 'creatures-price' },
              h('button', { type: 'button', class: 'choice', 'data-key': 'price:-10', 'aria-label': '10 Tokens less', disabled: price <= least, onclick: () => { args.price = Math.max(least, price - 10); App.render() } }, '−10'),
              h('span', { class: 'creatures-price-now' }, `${price} Tokens`),
              h('button', { type: 'button', class: 'choice', 'data-key': 'price:10', 'aria-label': '10 Tokens more', disabled: price >= most, onclick: () => { args.price = Math.min(most, price + 10); App.render() } }, '+10')),
            h('p', { class: 'muted' }, UI.say(`You get ${Math.floor((price * 95) / 100)} after the 5% fee.`, `You get ${Math.floor((price * 95) / 100)}`)),
            h('p', { class: 'muted' }, saleWords(price, base)),
            UI.button('List for sale', { kind: 'gold', key: 'list', onclick: () => { const r = App.act('list', c.id, price); if (r.ok) App.toast(r.message); App.render() } })))
        }
      }

      if (c.place === 'listed') {
        actions.push(h('p', { class: 'muted creatures-listed' }, `For sale at ${c.price} Tokens.`))
        actions.push(UI.button('Take it back', { kind: 'steel', key: 'unlist', onclick: () => { App.act('unlist', c.id); App.render() } }))
      }
    } else if (onSale) {
      const free = get.working('me').length < get.room || get.shown('me').length < 3
      const note = free ? missing(c.price, tokens) : 'You have no free place'
      buy = UI.button(`Buy · ${c.price}`, {
        kind: 'gold', key: 'buy', disabled: !!note, note,
        onclick: () => {
          const price = c.price
          const r = App.act('buy', c.id)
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
          UI.boosts && UI.boosts(c),
          actions)
      ],
      foot
    }
  }
})()
