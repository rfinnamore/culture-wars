/* The front door: five profiles, a name, a companion. Then the lesson, then the season. Classic script; replaces App.tabs.start and exports Door. */
(function () {
  'use strict'
  const { h } = UI, KEY = 'cw-tower-player'
  // One companion for each home. The nickname, temperament and looks are fixed, so a new player reads one thing: who they like.
  const PALS = { canopy: ['hart', 'Moss', 'loyal'], geothermal: ['seraph', 'Ember', 'brash'], 'neon-grid': ['omen', 'Porchlight', 'nosy'], 'solar-dunes': ['sphinx', 'Riddle', 'smug'] }
  const ROBES = ['blue', 'red', 'green', 'gold', 'grey'], GIVES = { canopy: 'sap', geothermal: 'sulphur', 'neon-grid': 'quicksilver', 'solar-dunes': 'salt' }
  const fine = (name) => /^[\p{L}\p{N}][\p{L}\p{N} _.'-]{1,15}$/u.test(name.trim())
  const player = () => App.note(KEY), save = (more) => App.note(KEY, { ...player(), ...more })
  const go = (step) => { App.ui.door = step; App.render() }
  const palOf = (home) => { const [species, name, nature] = PALS[home]; return { species, name, nature, parts: '0000' } }
  /** The season a player starts: their own companion is one of the six creatures everybody gets. */
  const season = () => { const p = player(); const first = App.played() === 0; App.begin({ home: p.home, level: first ? 'easy' : 'full', rules: { ...MODE.rules, calm: first, craft: { pal: p.pal } } }) }
  globalThis.Door = { player, save, season, palOf, PALS }

  // PROFILES: this test build has no sign-in. Five places for five friends, kept on this phone or computer only. No passwords, because we are all friends.
  const SLOTS = [1, 2, 3, 4, 5], day = (saved) => 1 + saved.log.filter((x) => x[0] === 'endDay').length
  function enter(slot) {
    App.use(slot); const p = player()
    if (!p) { App.ui.new = null; return go('name') }
    if (!p.pal) return go('pal')
    if (App.saved()) App.resume(); else if (p.lesson !== 'done') Lesson.start(p.lesson || 0); else season()
  }
  const LAST = 'cw-tower-last'
  function front() {
    const all = SLOTS.map((x) => App.peek(KEY, x)), slot = App.ui.who ??= App.peek(LAST, null) || (all.findIndex((p) => !p) + 1 || 1), p = all[slot - 1], saved = p && App.saved(slot)
    const nights = saved ? day(saved) - 1 : 0, line = !p ? 'This robe is free' : saved ? `Day ${day(saved)} with ${p.pal.name}` : p.lesson === 'done' ? `New season with ${p.pal.name}` : 'Just arrived'
    const pick = (i) => { App.ui.who = i + 1; App.ui.wipe = false; App.render() }
    const play = () => { App.ui.wipe = false; App.note(LAST, slot, null); enter(slot) }
    const erase = () => { if (App.ui.wipe) App.wipe(slot, KEY); App.ui.wipe = !App.ui.wipe; App.render() }
    return Title.stage({
      chosen: slot - 1, pick, cast: all.map((x, i) => ({ robe: ROBES[i], taken: !!x, name: x?.name || '', label: x ? `${x.name}, the ${ROBES[i]} wizard` : `The ${ROBES[i]} robe, free`, key: `slot:${i + 1}` })),
      panel: [h('div', { class: 'title-who' }, h('div', {}, h('b', {}, p?.name || `The ${ROBES[slot - 1]} wizard`), h('small', {}, line)), Title.moons(nights)),
        UI.button(p ? 'Play' : 'Join', { kind: 'gold', key: 'play', onclick: play }),
        h('div', { class: 'title-small' }, h('span', {}, App.saves() ? 'Saved on this device only' : 'This window can’t save. Open the link in your browser.'), p && h('button', { type: 'button', class: 'door-link', 'data-key': 'wipe', onclick: erase }, App.ui.wipe ? `Sure? Erase ${p.name}` : 'Erase'))]
    })
  }
  const back = () => h('button', { type: 'button', class: 'door-link', 'data-key': 'back', onclick: () => go(null) }, 'Back')
  function naming() {
    const d = (App.ui.new ??= { name: '' }), robe = ROBES[App.slot - 1]
    const next = () => { if (!fine(d.name)) return App.toast('Use 2 to 16 letters or numbers', true); App.note(KEY, { name: d.name.trim(), robe }); go('pal') }
    return h('div', { class: 'door room', style: `--night:url(${ART['title-night']})` }, h('div', { class: 'door-card' }, h('h2', {}, 'Who are you?'), h('div', { class: 'door-you' }, UI.img(`wizard-${robe}`, 'door-wizard big')),
      h('input', { type: 'text', maxlength: '16', placeholder: 'Your name', 'aria-label': 'Your name', autocomplete: 'nickname', 'data-key': 'you', value: d.name, oninput: (e) => { d.name = e.target.value }, onkeydown: (e) => { if (e.key === 'Enter') next() } }),
      UI.button('Step ashore', { kind: 'gold', key: 'ashore', onclick: next }), back()))
  }
  function companion() {
    const home = App.ui.pal
    return h('div', { class: 'door room', style: `--night:url(${ART['title-night']})` }, h('div', { class: 'door-card' }, h('h2', {}, 'Who comes with you?'),
      h('div', { class: 'door-pals' }, Object.entries(PALS).map(([region, [species, name]]) => h('button', { type: 'button', class: 'choice pal', 'data-key': `pal:${region}`, 'aria-pressed': String(home === region), onclick: () => { App.ui.pal = region; App.render() } },
        h('span', { class: 'pal-art' }, UI.img(`card-${region}`), UI.sprite({ species, parts: '0000', mutation: 'none' }, innerWidth < 360 ? 96 : 120, home === region)), h('b', {}, `“${name}”`), h('span', { class: 'pal-home' }, UI.good(GIVES[region]), WORLD.regions[region].name)))),
      UI.button(home ? `Take ${PALS[home][1]}` : 'Pick one', { kind: 'gold', key: 'take-pal', disabled: !home, onclick: () => { save({ home, pal: palOf(home), lesson: 0 }); App.ui.door = null; App.ui.pal = null; Lesson.start(0) } }), back()))
  }
  App.tabs.start = () => (App.ui.door === 'name' ? naming() : App.ui.door === 'pal' ? companion() : front())
})()
