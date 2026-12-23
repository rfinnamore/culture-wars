/* Reference screen: the creature sheet and the moment after a buyout. */
(function () {
  'use strict'
  const { h, sprite, scene, tok, btn, win, rarity, habitat, segments, stats, say, ago, num } = Kit
  const MUT = { shiny: 'Shiny', albino: 'Albino', glitch: 'Glitch' }

  const stage = (c, size = 192) => h('div', { class: 'stage', style: 'height:236px' }, scene(c.biome), h('span', { class: 'shade' }), h('div', { class: 'hero' }, sprite(c, size, true)))

  App.sheets.creature = (id) => {
    const { state: s, get } = App.store, c = s.creatures[id], sp = MANIFEST.species[c.species], mine = c.owner === s.me
    const nature = MANIFEST.natures.find((n) => n.key === c.nature), tab = App.ui.creatureTab ?? 'about', armed = App.ui.armed === id && App.ui.armedPrice === c.price
    const short = s.wallet < c.price, pool = s.pools[c.pool]
    const line = App.ui.lineFor === id ? App.ui.line : (App.ui.lineFor = id, App.ui.line = sp.voice[mine ? 'idle2' : 'idle'])

    const buy = () => {
      if (!armed) { App.ui.armed = id; App.ui.armedPrice = c.price; App.render(); return }
      App.ui.armed = null
      const from = c.owner, paid = c.price, r = App.store.act('buyCreature', id, paid)
      if (!r.ok) { App.toast(r.error, true); App.render(); return }
      App.stack.pop(); App.open('won', { id, from, paid })
    }
    const about = [
      h('p', {}, sp.look), h('p', { class: 'muted' }, sp.notes[c.note]),
      h('div', { class: 'well stack', style: 'gap:4px' }, h('h3', {}, `${nature.name} nature`), h('p', { class: 'small' }, nature.blurb))]
    const stat = [stats(c.stats, c.nature),
      h('p', { class: 'small muted' }, `${nature.name}: ▲ ${MANIFEST.stats[nature.up].name}, ▼ ${MANIFEST.stats[nature.down].name}. Every species starts with the same total.`),
      h('p', { class: 'note small' }, 'Stats don’t change price, dividends or rent.')]
    const record = [
      h('dl', { class: 'row small', style: 'gap:18px' }, [['Owners', new Set(c.history.map((x) => x.buyer)).size], ['Top price', num(Math.max(0, ...c.history.map((x) => x.price)))]].map(([k, v]) => h('div', {}, h('dt', { class: 'muted' }, k), h('dd', { class: 'px', style: 'font-size:20px' }, v)))),
      c.history.length === 0 ? h('p', { class: 'muted' }, 'Nobody has owned this one yet.') :
        h('ol', { class: 'list' }, c.history.map((x) => h('li', { class: 'line' }, h('span', { class: 'grow' }, h('b', {}, get.name(x.buyer)), x.seller ? ` took it from ${get.name(x.seller)}` : ' was the first owner', h('span', { class: 'muted small' }, ` · ${ago(x.at, s.now)}`)), tok(x.price, 14))))]

    return { title: c.name, body: h('div', { class: 'stack' },
      stage(c), say(c.name, line),
      h('div', { class: 'row' }, h('span', { class: 'px' }, sp.name), h('span', { class: 'muted small' }, sp.kind), rarity(c.rarity), c.mutation !== 'none' && h('span', { class: 'tag', style: '--c:var(--mint)' }, MUT[c.mutation]), habitat(c.biome)),
      win(null,
        h('div', { class: 'row' }, h('div', {}, h('div', { class: 'muted small' }, mine ? 'Anyone can take it for' : 'Price'), h('div', { style: 'font-size:24px' }, tok(c.price, 24))),
          h('div', { class: 'right', style: 'text-align:right' }, h('div', { class: 'muted small' }, 'Owner'), h('b', { class: mine ? 'tag mine' : '' }, c.owner ? get.name(c.owner) : 'Nobody'))),
        mine ? h('p', { class: 'small muted' }, 'If someone buys it, you get the price minus a 5% fee.') :
          btn(armed ? `Confirm: ${num(c.price)} Tokens` : c.owner ? 'Buy it out' : 'Buy', { kind: armed ? 'armed' : 'gold', wide: true, key: 'buy', disabled: short || !s.online, onclick: buy, note: short ? `You need ${num(c.price - s.wallet)} more Tokens` : armed ? 'Tap again to pay' : undefined }),
        h('p', { class: 'small muted' }, `One of ${get.shares(c.pool)} shares in ${MANIFEST.biomes[c.biome]} · ${pool.exchange === 'dawn' ? 'Dawn' : 'Dusk'}. The pool holds ${num(pool.tokens)} Tokens and splits once a day.`)),
      segments('Details', [['about', 'About'], ['stats', 'Stats'], ['record', 'Record']], tab, (t) => { App.ui.creatureTab = t; App.render() }),
      win(null, tab === 'about' ? about : tab === 'stats' ? stat : record)) }
  }

  /** Full-screen beat after a purchase: who it was, what it says, what it cost. */
  App.sheets.won = ({ id, from, paid }) => {
    const { state: s, get } = App.store, c = s.creatures[id], sp = MANIFEST.species[c.species]
    return { title: from ? 'Taken' : 'Yours', body: h('div', { class: 'stack' }, stage(c, 240), say(c.name, sp.voice.bought),
      win(null, h('h3', {}, from ? `You took ${c.name} from ${get.name(from)}` : `${c.name} is yours`),
        h('div', { class: 'row' }, 'Paid', tok(paid), h('span', { class: 'right muted small' }, 'Next price'), tok(c.price)),
        h('p', { class: 'small muted' }, 'The price drops 5% a day until someone buys it again.')),
      btn('See it in your Vault', { kind: 'gold', wide: true, key: 'to-vault', onclick: () => App.go('vault') })) }
  }
})()
