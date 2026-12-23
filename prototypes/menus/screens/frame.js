/* Title, loading and offline: the screens around the game. */
(function () {
  'use strict'
  const { h, sprite, scene } = Kit

  // The plain look of three species from different habitats, the middle one larger.
  const CAST = [
    { species: 'fafnir', parts: '0000', mutation: 'none' },
    { species: 'ares', parts: '0000', mutation: 'none' },
    { species: 'seraph', parts: '0000', mutation: 'none' }
  ]

  App.screens.title = () => h('div', { class: 'title' },
    h('div', { class: 'title-sky' },
      scene('neon-grid'),
      h('span', { class: 'shade' }),
      h('div', { class: 'title-head' },
        h('h1', {}, 'Culture Wars'),
        h('p', { class: 'title-line' }, 'Own the myth until someone takes it.')),
      h('div', { class: 'title-cast' }, CAST.map((c, i) => sprite(c, i === 1 ? 176 : 88, true)))),
    h('div', { class: 'title-copy' },
      h('button', { type: 'button', class: 'btn gold wide', 'data-key': 'title:signin', onclick: () => App.go('map') }, 'Sign in with Discord'),
      h('p', { class: 'small muted' }, 'Free to play. Tokens have no cash value.')))

  App.screens.loading = () => h('div', { class: 'loading' },
    h('h1', { role: 'status' }, 'Opening the market'),
    h('div', { class: 'loading-windows', 'aria-hidden': 'true' }, [0, 1, 2].map(() =>
      h('div', { class: 'win loading-win' },
        h('span', { class: 'pulse' }),
        h('span', { class: 'pulse' }),
        h('span', { class: 'pulse' })))))

  App.screens.offline = () => h('div', { class: 'note warn offline', role: 'status' }, "You're offline. Showing the last prices we have. Buying is paused.")
})()
