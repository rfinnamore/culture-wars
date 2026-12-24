/* A look at the new cards and windows, with real creatures, real rules and real odds. */
(function () {
  'use strict'
  const { h, sprite } = Kit, img = (name, cls) => h('img', { src: ART[name], alt: '', class: cls })
  const make = (species, tier, legend, nature) => {
    const sp = MANIFEST.species[species], n = MANIFEST.natures.find((x) => x.key === nature)
    return { species, tier, legend, nature: n, parts: '0000', mutation: 'none', name: sp.names[0], biome: sp.biome, base: sp.stats, stats: Fight.strong(sp.stats.map((v, i) => v + (i === n.up ? 1 : i === n.down ? -1 : 0)), tier) }
  }
  const type = (key, label) => h('span', {}, WarIcons.icon(key, 24), `${label} ${WarIcons.NAMES[key]}`)

  function card(c) {
    const sp = MANIFEST.species[c.species], [strike, trick] = War.SPECIES[c.species].domains, myth = Fight.myth(c.species), T = Fight.TIERS[c.tier], most = T.legend + 3
    return h('article', { class: `card ${c.biome}`, 'aria-label': `${sp.name}, ${T.name}` },
      img(`card-${c.biome}`, 'art'), img(`crest-${c.tier}`, 'crest'), h('div', { class: 'title' }, sp.name),
      h('div', { class: 'who' }, sprite(c, 48 * S, true)),
      h('div', { class: 'shelf' }, h('span', {}, `“${c.name}”`), h('span', {}, `${T.name} · ${c.nature.name}`)),
      h('div', { class: 'slab' },
        h('div', { class: 'types' }, type(strike, 'Strike'), type(trick, 'Trick')),
        h('dl', { class: 'nums' }, MANIFEST.stats.map((s, i) => h('div', { class: c.stats[i] > c.base[i] ? 'up' : '' }, h('dt', {}, s.name), h('dd', {}, c.stats[i])))),
        h('p', { class: 'myth' }, h('b', {}, `${myth.name}. `), myth.text)),
      h('div', { class: 'pips', role: 'img', 'aria-label': `Legend ${c.legend} of ${most}` }, Array.from({ length: most }, (_, i) => img(i < c.legend ? 'legend-on' : 'legend-off'))))
  }
  const small = (c, state, tired) => h('article', { class: `card small ${c.biome} ${tired ? 'tired' : ''}` },
    img(`card-${c.biome}`, 'art'), img(`crest-${c.tier}`, 'crest'), h('div', { class: 'title' }, MANIFEST.species[c.species].name), h('div', { class: 'who' }, sprite(c, 48, !tired)), h('div', { class: 'state' }, state.map((x) => h('span', {}, x))))

  const S = matchMedia('(max-width:359px)').matches ? 2.5 : 3
  const sphinx = make('sphinx', 'crown', 6, 'sneaky'), seraph = make('seraph', 'epic', 4, 'brash'), hart = make('hart', 'rare', 2, 'wary'), omen = make('omen', 'common', 1, 'stoic'), ammit = make('ammit', 'rare', 4, 'blunt')
  const lost = Fight.rest({ sides: [seraph, ammit], score: [0, 1] }, [seraph.tier, ammit.tier])[0] - 1
  const chance = Fight.odds(seraph, ammit, Fight.EDGE.home, ammit.nature.instinct), tens = Math.round(chance * 10)
  const button = (text, kind, c) => h('button', { class: 'lbtn', type: 'button', style: `--b:url(${ART[`button-${kind}`]});--c:${c}` }, h('span', {}, text))
  const attack = h('section', { class: 'window', style: `--frame:url(${ART.window})`, 'aria-label': 'Attack Dry Court' }, h('div', { class: 'in' },
    h('div', { class: 'view', style: `background-image:url(${ART['scene-dry-court']})` }, h('div', { class: 'sign' }, 'Dry Court'), h('div', { class: 'who' }, sprite(ammit, 144, true))),
    h('div', { class: 'txt' }, h('h3', {}, 'Vesper’s Ammit is on guard'),
      h('p', {}, `It is at home here, so it starts ${Fight.EDGE.home} points ahead.`),
      h('div', {}, h('p', {}, `Seraph wins about ${tens} times in 10.`), h('div', { class: 'odds', 'aria-hidden': 'true' }, Array.from({ length: 10 }, (_, i) => h('i', { class: i < tens ? 'on' : '' })))),
      h('p', {}, `Win, and you keep the land and Ammit. Lose, and Seraph misses ${lost === 1 ? 'a day' : `${lost} days`}.`)),
    button('Send Seraph', 'gold', '#2a1420'), button('Pick another', 'steel', '#f0f0ff')))

  document.body.append(h('main', {}, h('h1', {}, 'The new look'),
    h('div', { class: 'cards' }, [sphinx, seraph, hart, omen].map(card)),
    h('section', {}, h('h2', {}, 'In a list'), h('div', { class: 'cards mini' }, small(sphinx, ['Guarding', 'Sunfall']), small(hart, ['Ready']), small(seraph, ['Tired until', 'day 4'], true))),
    h('section', {}, h('h2', {}, 'A window'), attack)))
})()
