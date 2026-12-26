/* Exchange tab and the item window. */
(function () {
  'use strict'
  const { h } = UI
  const ITEMS = {
    lure: { name: 'Lure', cost: 30, line: 'A wild creature turns up on your land tonight.', what: 'A wild creature turns up on that land tonight.', none: 'You have no land without a visitor.' },
    tonic: { name: 'Tonic', cost: 40, line: 'Wakes a tired creature.', what: 'Wakes a tired creature at once, so it can march again.', none: 'No one is tired.' },
    wall: { name: 'Wall', cost: 50, line: 'A wall falls instead of the guard.', what: 'A wall falls instead of the guard when a challenger wins. One wall per territory all season.', none: 'Every place you own already has a wall.' }
  }
  const missing = (cost, tokens) => (cost > tokens ? `You need ${cost - tokens} more Tokens` : null)

  App.tabs.exchange = () => {
    const state = App.game.state, tokens = state.sides.me.tokens
    const stock = Object.values(state.creatures).filter((c) => c.place === 'stock' && c.owner === null)
    const listings = Object.values(state.creatures).filter((c) => c.owner === 'me' && c.place === 'listed')

    return h('div', { class: 'exchange' },
      h('section', { class: 'exchange-part' },
        h('h2', {}, 'For sale'),
        h('div', { class: 'cards exchange-stock' }, stock.map((c) => {
          const canPay = tokens >= c.price
          return UI.tile(c, { key: `stock:${c.id}`, state: canPay ? [`${c.price} Tokens`] : [`${c.price} Tokens`, 'Too dear'], still: true, onclick: () => App.open('creature', { id: c.id }) })
        })),
        h('p', { class: 'muted exchange-note' }, 'One leaves every night.')),
      listings.length > 0 && h('section', { class: 'exchange-part' },
        h('h2', {}, 'Your listings'),
        h('div', { class: 'crows' }, listings.map((c) => UI.row(c, { note: `For sale at ${c.price} Tokens`, right: UI.tok(c.price) })))),
      h('section', { class: 'exchange-part' },
        h('h2', {}, 'Items'),
        h('div', { class: 'exchange-items' }, Object.entries(ITEMS).map(([name, item]) =>
          h('button', { type: 'button', class: 'exchange-item', 'data-key': `item:${name}`, onclick: () => App.open('item', { name }) },
            UI.icon(name, 2),
            h('span', { class: 'exchange-item-main' }, h('b', {}, item.name), h('small', {}, item.line)),
            h('span', { class: 'exchange-item-price' }, UI.tok(item.cost)))))))
  }

  App.sheets.item = (args) => {
    const name = args.name, item = ITEMS[name]
    const state = App.game.state, get = App.game.get
    if (!item) return { title: 'Item', body: h('div', { class: 'pad' }, h('p', {}, 'That item is not sold here.')) }
    const bag = state.rules.craft ? state.sides.me.bag : null // with a tower, potions come out of your bag and cost nothing to use
    const tokens = state.sides.me.tokens, short = bag ? (bag[name === 'wall' ? 'ward' : name] ? null : 'Brew one in your Lab first') : missing(item.cost, tokens)

    let targets
    if (name === 'lure') targets = get.land('me').filter((k) => !state.land[k].visitor).map((k) => ({ id: k, label: UI.landName(k), note: 'No visitor' }))
    else if (name === 'wall') targets = get.land('me').filter((k) => !state.land[k].walled).map((k) => ({ id: k, label: UI.landName(k), note: state.land[k].wall ? 'Walled' : 'No wall yet' }))
    else targets = get.owned('me').filter((c) => (c.place === 'vault' || c.place === 'guard') && get.tired(c.id)).map((c) => ({ id: c.id, label: `${UI.species(c).name} “${c.name}”`, note: `Tired until day ${c.rested}` }))

    // Every target uses the same engine action for its item.
    const use = (id) => {
      const r = App.act(name, id)
      if (r.ok) { App.ui.paid = !bag; App.toast(r.message); App.close() } else App.render()
    }

    return {
      title: bag && name === 'wall' ? 'Ward' : item.name,
      body: h('div', { class: 'pad exchange-item-sheet' },
        h('div', { class: 'exchange-item-icon' }, bag ? UI.good(name === 'wall' ? 'ward' : name, 6) : UI.icon(name, 6)),
        h('p', { class: 'exchange-item-what' }, bag && name === 'wall' ? 'A Ward breaks instead of the guard when a challenger wins. One for each place, two a season.' : item.what),
        h('h3', {}, 'Use it where?'),
        short && h('p', { class: 'bad' }, short),
        targets.length
          ? h('div', { class: 'exchange-item-list' }, targets.map((t) => UI.button(t.label, { kind: 'steel', key: `use:${t.id}`, disabled: !!short, note: short || t.note, onclick: () => use(t.id) })))
          : h('p', { class: 'muted' }, item.none))
    }
  }
})()
