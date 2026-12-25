// Everything before and between seasons: signing in, being let in, taking a seat, waiting for the start.
const { h } = Kit
const RULES = [
  ['strike', 'Beat a guard and you keep the land and the guard.'],
  ['moon', 'A guard scores every night once it has stood there a night, more at home.'],
  ['wall', 'Anything on guard can be taken. The Vault is safe.'],
  ['block', 'Night falls once a day. Most points after seven nights wins.'],
]
const HOME = { 'neon-grid': 'the west of the Neon Grid', 'neon-grid:b': 'the east of the Neon Grid', geothermal: 'Geothermal', canopy: 'the coast of the Canopy', 'canopy:b': 'the inland Canopy', 'solar-dunes': 'the Solar Dunes' }
const note = (...kids) => h('section', { class: 'box start-note' }, kids)

/** App.where says which of these it is. */
const SAY = {
  loading: () => note(h('p', {}, 'One moment…')),
  offline: () => [note(h('p', {}, 'No connection to the game.')), UI.button('Try again', { kind: 'gold', key: 'again', onclick: () => App.refresh() })],
  out: () => UI.button('Sign in with Discord', { kind: 'gold', key: 'sign-in', onclick: () => App.net.signIn() }),
  not_invited: () => note(h('h3', {}, 'You’re not on the list yet'), h('p', {}, 'This is a private test. Ask Ryan for a seat.')),
  no_season: () => note(h('h3', {}, 'No season is on right now'), h('p', {}, 'The next one opens soon.')),
  open: (w) => [seats(w), w.seats.length < 6 ? UI.button('Take a seat', { kind: 'gold', key: 'join', onclick: () => App.join() }) : note(h('p', {}, 'All six seats are taken. You can join the next season.'))],
  waiting: (w, m) => [note(h('h3', {}, 'You have a seat'), h('p', {}, `You start in ${HOME[m.home]}. The season begins when Ryan starts it. Empty seats are played by rivals.`)), seats(w)],
  watching: (w) => [note(h('h3', {}, 'A season is on without you'), h('p', {}, `It is day ${w.season.night} of 7. You can join the next one.`)), seats(w)],
  done: (w, m) => [note(h('h3', {}, 'The season is over'), h('p', {}, 'The next one opens soon. You keep your creatures and your Tokens.')),
    m.ok && w.seats.some((s) => s.player === m.player) && UI.button('How it ended', { kind: 'gold', key: 'ended', onclick: () => { App.ui.lobby = false; App.open('ending') } })],
}
const seats = (w) => note(h('h3', {}, `${w.seats.length} of 6 seats taken`), w.seats.length > 0 && h('ul', { class: 'start-seats' }, w.seats.map((s) => h('li', {}, h('b', {}, s.name), h('small', { class: 'muted' }, HOME[s.home])))))

App.tabs.start = () => h('div', { class: 'start' },
  h('div', { class: 'start-hero' }, h('div', { class: 'start-map', style: `background-image:url(${WORLD_PNG})` }), h('h1', { class: 'start-title' }, 'Culture Wars')),
  SAY[App.where](App.world, App.mine),
  h('ul', { class: 'facts start-facts' }, RULES.map(([icon, text]) => h('li', {}, UI.icon(icon, 2), h('span', {}, text)))),
  !['loading', 'out', 'offline'].includes(App.where) && UI.button('Sign out', { kind: 'stone', key: 'sign-out', onclick: () => App.net.signOut() }))
