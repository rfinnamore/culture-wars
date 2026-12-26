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
  function row(slot) {
    const p = App.peek(KEY, slot), saved = p && App.saved(slot), wiping = App.ui.wipe && p, sure = App.ui.wipe === slot
    const note = !p ? 'Tap to join' : sure ? 'Tap again to erase' : wiping ? 'Erase?' : saved ? `Day ${day(saved)}` : p.lesson === 'done' ? 'New season' : 'Just arrived'
    const press = () => { if (!App.ui.wipe) return enter(slot); if (!p) return; if (sure) { App.wipe(slot, KEY); App.ui.wipe = null } else App.ui.wipe = slot; App.render() }
    return h('button', { type: 'button', class: `crow who ${p ? '' : 'free'} ${wiping ? 'wiping' : ''}`, 'data-key': `slot:${slot}`, onclick: press }, h('span', { class: 'pic' }, UI.img(`wizard-${ROBES[slot - 1]}-small`)),
      h('span', { class: 'grow' }, h('b', {}, p?.name || 'Free'), h('small', {}, note)), p?.pal && h('span', { class: 'end' }, UI.mini({ ...p.pal, mutation: 'none' }, 2, 2)))
  }
  function front() {
    const any = SLOTS.some((x) => App.peek(KEY, x))
    return h('div', { class: 'door' }, h('div', { class: 'door-map', style: `background-image:url(${WORLD_PNG})`, 'aria-hidden': 'true' }),
      h('div', { class: 'door-top' }, h('h1', {}, MODE.title)),
      h('div', { class: 'door-foot' }, h('h2', {}, 'Who’s playing?'), h('div', { class: 'crows' }, SLOTS.map(row)),
        h('p', { class: 'door-small' }, App.saves() ? 'Saved on this device only' : 'This window can’t save. Open the link in your browser.'),
        any && h('button', { type: 'button', class: 'door-link', 'data-key': 'wipe', onclick: () => { App.ui.wipe = App.ui.wipe ? null : 'ask'; App.render() } }, App.ui.wipe ? 'Never mind' : 'Erase a player')))
  }
  const back = () => h('button', { type: 'button', class: 'door-link', 'data-key': 'back', onclick: () => go(null) }, 'Back')
  function naming() {
    const d = (App.ui.new ??= { name: '' }), robe = ROBES[App.slot - 1]
    const next = () => { if (!fine(d.name)) return App.toast('Use 2 to 16 letters or numbers', true); App.note(KEY, { name: d.name.trim(), robe }); go('pal') }
    return h('div', { class: 'door room' }, h('div', { class: 'door-card' }, h('h2', {}, 'Who are you?'), h('div', { class: 'door-you' }, UI.img(`wizard-${robe}`, 'door-wizard big')),
      h('input', { type: 'text', maxlength: '16', placeholder: 'Your name', 'aria-label': 'Your name', autocomplete: 'nickname', 'data-key': 'you', value: d.name, oninput: (e) => { d.name = e.target.value }, onkeydown: (e) => { if (e.key === 'Enter') next() } }),
      UI.button('Step ashore', { kind: 'gold', key: 'ashore', onclick: next }), back()))
  }
  function companion() {
    const home = App.ui.pal
    return h('div', { class: 'door room' }, h('div', { class: 'door-card' }, h('h2', {}, 'Who comes with you?'),
      h('div', { class: 'door-pals' }, Object.entries(PALS).map(([region, [species, name]]) => h('button', { type: 'button', class: 'choice pal', 'data-key': `pal:${region}`, 'aria-pressed': String(home === region), onclick: () => { App.ui.pal = region; App.render() } },
        h('span', { class: 'pal-art' }, UI.img(`card-${region}`), UI.sprite({ species, parts: '0000', mutation: 'none' }, innerWidth < 360 ? 96 : 120, home === region)), h('b', {}, `“${name}”`), h('span', { class: 'pal-home' }, UI.good(GIVES[region]), WORLD.regions[region].name)))),
      UI.button(home ? `Take ${PALS[home][1]}` : 'Pick one', { kind: 'gold', key: 'take-pal', disabled: !home, onclick: () => { save({ home, pal: palOf(home), lesson: 0 }); App.ui.door = null; App.ui.pal = null; Lesson.start(0) } }), back()))
  }
  App.tabs.start = () => (App.ui.door === 'name' ? naming() : App.ui.door === 'pal' ? companion() : front())
})()
