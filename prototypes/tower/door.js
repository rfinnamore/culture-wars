/* The front door: sign in, a wizard, a companion. Then the lesson, then the season. Classic script; replaces App.tabs.start and exports Door. */
(function () {
  'use strict'
  const { h } = UI, KEY = 'cw-tower-player'
  // One companion for each home. The nickname, temperament and looks are fixed, so a new player reads one thing: who they like.
  const PALS = { canopy: ['hart', 'Moss', 'loyal'], geothermal: ['seraph', 'Ember', 'brash'], 'neon-grid': ['omen', 'Porchlight', 'nosy'], 'solar-dunes': ['sphinx', 'Riddle', 'smug'] }
  const ROBES = ['blue', 'red', 'green', 'gold'], GIVES = { canopy: 'sap', geothermal: 'sulphur', 'neon-grid': 'quicksilver', 'solar-dunes': 'salt' }
  const fine = (name) => /^[\p{L}\p{N}][\p{L}\p{N} _.'-]{1,15}$/u.test(name.trim())
  const player = () => App.note(KEY), save = (more) => App.note(KEY, { ...player(), ...more })
  const go = (step) => { App.ui.door = step; App.render() }
  const palOf = (home) => { const [species, name, nature] = PALS[home]; return { species, name, nature, parts: '0000' } }
  /** The season a player starts: their own companion is one of the six creatures everybody gets. */
  const season = () => { const p = player(); const first = App.played() === 0; App.begin({ home: p.home, level: first ? 'easy' : 'full', rules: { ...MODE.rules, calm: first, craft: { pal: p.pal } } }) }
  globalThis.Door = { player, save, season, palOf, PALS }

  // SIGN-IN: this offline page can't reach Discord. In the app, `signIn` is Supabase's Discord login, and the name step starts with the Discord name.
  const signIn = () => go('name')

  function front() {
    const p = player(), saved = App.saved(), ready = p?.pal
    const main = saved ? UI.button('Carry on', { kind: 'gold', key: 'resume', note: `Day ${1 + saved.log.filter((x) => x[0] === 'endDay').length}`, onclick: () => App.resume() })
      : ready && p.lesson !== 'done' ? UI.button('Carry on', { kind: 'gold', key: 'resume', onclick: () => Lesson.start(p.lesson || 0) })
        : ready ? UI.button('New season', { kind: 'gold', key: 'begin', onclick: season })
          : UI.button('Continue with Discord', { kind: 'gold', key: 'discord', onclick: signIn })
    return h('div', { class: 'door' }, h('div', { class: 'door-map', style: `background-image:url(${WORLD_PNG})`, 'aria-hidden': 'true' }),
      h('div', { class: 'door-top' }, h('h1', {}, 'Culture Wars'), h('p', {}, 'Raise a tower. Take the map.')),
      h('div', { class: 'door-cast', 'aria-hidden': 'true' }, ready ? [UI.sprite({ species: p.pal.species, parts: p.pal.parts, mutation: 'none' }, 144, true), UI.img(`wizard-${p.robe}`, 'door-wizard')] : ['omen', 'fafnir', 'hart'].map((x) => UI.sprite({ species: x, parts: '0000', mutation: 'none' }, 96, true))),
      h('div', { class: 'door-foot' }, main, ready ? h('button', { type: 'button', class: 'door-link', 'data-key': 'fresh', onclick: () => { if (App.ui.fresh) { App.note(KEY, null); App.note(MODE.save, null); App.note('cw-turf-seen', null); App.note('cw-turf-played', null); App.ui.fresh = false } else App.ui.fresh = true; App.render() } }, App.ui.fresh ? 'Sure? This erases your season' : 'Start as a new player')
        : h('p', { class: 'door-small' }, 'We only see your name and picture. Tokens have no cash value.'), h('p', { class: 'door-small test' }, 'Test build: nothing is sent to Discord')))
  }
  function naming() {
    const d = (App.ui.new ??= { name: '', robe: 'blue' })
    const next = () => { if (!fine(d.name)) return App.toast('Use 2 to 16 letters or numbers', true); App.note(KEY, { name: d.name.trim(), robe: d.robe }); go('pal') }
    return h('div', { class: 'door room' }, h('div', { class: 'door-card' }, h('h2', {}, 'Who are you?'), h('div', { class: 'door-you' }, UI.img(`wizard-${d.robe}`, 'door-wizard big')),
      h('input', { type: 'text', maxlength: '16', placeholder: 'Your name', 'aria-label': 'Your name', autocomplete: 'nickname', 'data-key': 'you', value: d.name, oninput: (e) => { d.name = e.target.value }, onkeydown: (e) => { if (e.key === 'Enter') next() } }),
      h('div', { class: 'door-robes', role: 'group', 'aria-label': 'Your robe' }, ROBES.map((r) => h('button', { type: 'button', class: `robe ${r}`, 'data-key': `robe:${r}`, 'aria-label': `A ${r} robe`, 'aria-pressed': String(d.robe === r), onclick: () => { d.robe = r; App.render() } }))),
      UI.button('Step ashore', { kind: 'gold', key: 'ashore', onclick: next })))
  }
  function companion() {
    const home = App.ui.pal
    return h('div', { class: 'door room' }, h('div', { class: 'door-card' }, h('h2', {}, 'Who comes with you?'),
      h('div', { class: 'door-pals' }, Object.entries(PALS).map(([region, [species, name]]) => h('button', { type: 'button', class: 'choice pal', 'data-key': `pal:${region}`, 'aria-pressed': String(home === region), onclick: () => { App.ui.pal = region; App.render() } },
        h('span', { class: 'pal-art' }, UI.img(`card-${region}`), UI.sprite({ species, parts: '0000', mutation: 'none' }, innerWidth < 360 ? 96 : 120, home === region)), h('b', {}, `“${name}”`), h('span', { class: 'pal-home' }, UI.good(GIVES[region]), WORLD.regions[region].name)))),
      UI.button(home ? `Take ${PALS[home][1]}` : 'Pick one', { kind: 'gold', key: 'take-pal', disabled: !home, onclick: () => { save({ home, pal: palOf(home), lesson: 0 }); App.ui.door = null; Lesson.start(0) } })))
  }
  App.tabs.start = () => { const p = player(); return App.ui.door === 'name' ? naming() : App.ui.door === 'pal' || (p && !p.pal) ? companion() : front() }
})()
