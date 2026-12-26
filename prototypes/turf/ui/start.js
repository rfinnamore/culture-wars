/* Title screen: pick a home, pick the rivals, start or carry on. */
(function () {
  'use strict'
  const { h } = UI
  const HOMES = ['neon-grid', 'geothermal', 'canopy', 'solar-dunes']
  const FACE = { 'neon-grid': 'omen', geothermal: 'seraph', canopy: 'hart', 'solar-dunes': 'sphinx' } // one creature stands for each home
  const speciesOf = (region) => Object.values(MANIFEST.species).filter((s) => s.biome === region).map((s) => s.name).join(', ')
  // A saved run is a seed plus the steps taken; each endDay is a night already played.
  const dayOf = (saved) => 1 + saved.log.filter((step) => step[0] === 'endDay').length
  const MODE = globalThis.MODE || {}
  const RULES = MODE.facts || [
    ['strike', 'Beat a guard and you keep the land and the guard.'],
    ['moon', 'Guards score every night, more at home.'],
    ['wall', 'Anything on guard can be taken. The Vault is safe.'],
    ['block', 'Most points after seven nights wins.']
  ]

  App.tabs.start = () => {
    const saved = App.saved()
    const home = App.ui.home || HOMES[0]
    const level = App.ui.level || (App.played() > 0 ? 'full' : 'easy')
    const pickHome = (region) => { App.ui.home = region; App.render() }
    const pickLevel = (value) => { App.ui.level = value; App.render() }

    const homes = h('div', { class: 'start-homes' }, HOMES.map((region) =>
      h('button', { type: 'button', class: 'choice start-home', 'data-key': `home:${region}`, 'aria-pressed': String(home === region), onclick: () => pickHome(region) },
        h('span', { class: 'start-home-art' }, UI.img(`card-${region}`), UI.sprite({ species: FACE[region], parts: '0000', mutation: 'none' }, 96)),
        h('span', { class: 'start-home-name' }, WORLD.regions[region].name, home === region && h('span', { class: 'start-chosen' }, 'Chosen')),
        h('small', { class: 'start-home-species' }, MODE.homeNote ? MODE.homeNote(region) : speciesOf(region)))))

    const levelButton = (value, label, note) =>
      h('button', { type: 'button', class: 'choice start-level', 'data-key': `level:${value}`, 'aria-pressed': String(level === value), onclick: () => pickLevel(value) },
        h('b', {}, label), h('small', {}, note), level === value && h('span', { class: 'start-chosen' }, 'Chosen'))

    const rules = h('ul', { class: 'facts start-facts' }, RULES.map(([icon, text]) => h('li', {}, (UI.good && UI.good(icon)) || UI.icon(icon, 2), h('span', {}, text))))

    return h('div', { class: 'start' },
      h('div', { class: `start-hero ${MODE.hero ? 'tw-hero' : ''}` }, h('div', { class: 'start-map', style: `background-image:url(${MODE.hero ? ART[MODE.hero] : WORLD_PNG})` }), h('h1', { class: 'start-title' }, MODE.title || 'Turf War')),
      saved && UI.button(`Carry on, day ${dayOf(saved)}`, { kind: 'gold', key: 'resume', onclick: () => App.resume() }),
      h('h2', { class: 'start-label' }, 'Pick your home'),
      homes,
      h('h2', { class: 'start-label' }, 'Rivals'),
      h('div', { class: 'start-levels' }, levelButton('easy', 'First season', 'Rivals march once a day and make more mistakes.'), levelButton('full', 'Full strength', 'Rivals play to win.')),
      rules,
      UI.button('Start', { kind: saved ? 'steel' : 'gold', key: 'begin', note: saved ? 'Your saved season ends' : undefined, onclick: () => { App.ui.home = home; App.ui.level = level; App.begin({ home, level }) } }))
  }
})()
