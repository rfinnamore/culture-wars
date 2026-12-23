/* Showdown screens: pick, plan, fight, result. Classic script; uses Kit and Showdown. */
(function () {
  'use strict'

  const { h, sprite, scene, btn, stats } = Kit
  const MOVES = ['strike', 'block', 'trick']
  const LABEL = { strike: 'Strike', block: 'Block', trick: 'Trick' }
  const STAT_INDEX = { strike: 0, block: 1, trick: 2 }
  const STAT_NAME = ['Might', 'Guard', 'Guile']
  const BEATS = { strike: 'trick', trick: 'block', block: 'strike' }

  const natureOf = (key) => MANIFEST.natures.find((n) => n.key === key)

  const hashSeed = (seed) => {
    if (typeof seed === 'number' && Number.isFinite(seed)) return seed >>> 0
    const text = String(seed)
    let h = 2166136261
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    return h >>> 0
  }

  const mulberry32 = (seed) => {
    let state = seed >>> 0
    return () => {
      state = (state + 0x6d2b79f5) >>> 0
      let t = state
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  const pickCreatures = (seed) => {
    const rnd = mulberry32(hashSeed(seed))
    const species = [...new Set(FOUNDERS.map((f) => f.species))]
    for (let i = species.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rnd() * (i + 1))
      ;[species[i], species[j]] = [species[j], species[i]]
    }
    const candidates = species.slice(0, 8).map((sp) => {
      const list = FOUNDERS.filter((f) => f.species === sp)
      return list[Math.floor(rnd() * list.length)]
    })
    const rest = FOUNDERS.filter((f) => !candidates.includes(f))
    return { candidates, opp: rest[Math.floor(rnd() * rest.length)] }
  }

  const initialSeed = (() => {
    try {
      const a = new Uint32Array(1)
      crypto.getRandomValues(a)
      return a[0]
    } catch {
      return Date.now() >>> 0
    }
  })()

  const state = {
    seed: initialSeed,
    game: 0,
    screen: 'pick',
    candidates: [],
    opp: null,
    my: null,
    choices: [],
    result: null,
    revealed: 0,
    animate: false,
  }

  const root = document.getElementById('app')
  let timer = null
  let lastScreen = null

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  function newCreatures() {
    state.seed = hashSeed(`${state.seed}:new:${state.game}`)
    state.game = 0
    const picked = pickCreatures(state.seed)
    state.candidates = picked.candidates
    state.opp = picked.opp
    state.my = null
    state.choices = []
    state.result = null
    state.revealed = 0
    state.animate = false
    state.screen = 'pick'
    render()
  }

  function rematch() {
    state.choices = []
    state.result = null
    state.revealed = 0
    state.animate = false
    state.screen = 'plan'
    render()
  }

  function startFight() {
    const my = state.my
    const opp = state.opp
    const oppNature = natureOf(opp.nature)
    const plan = Showdown.opponentPlan(oppNature.key, MANIFEST.natures, `${state.seed}:${state.game}`)
    state.result = Showdown.play(my.stats, opp.stats, state.choices.slice(), plan)
    state.game += 1
    state.screen = 'fight'
    state.revealed = Kit.still() ? 3 : 1
    state.animate = !Kit.still()
    render()
  }

  function skipReveal() {
    if (state.screen !== 'fight' || state.revealed >= 3) return
    clearTimer()
    state.revealed = 3
    state.animate = false
    render()
  }

  function card(f, isOpp, size, animClass, scoreText) {
    const cv = sprite(f, size, true)
    if (isOpp) cv.classList.add('mirror')
    return h('div', { class: 'fighter-card' },
      h('div', { class: 'stage sd-stage' }, scene(f.biome), h('span', { class: 'shade' }),
        h('div', { class: 'hero fighter ' + (animClass || '') }, cv)),
      h('div', { class: 'fighter-name' }, h('b', {}, isOpp ? 'Opponent' : 'You'), h('span', { class: 'muted small' }, f.name)),
      scoreText !== undefined && h('div', { class: 'score px' }, scoreText))
  }

  function pickView() {
    const oppNature = natureOf(state.opp.nature)
    const grid = h('div', { class: 'grid' }, state.candidates.map((f, i) => {
      const nat = natureOf(f.nature)
      return h('button', {
        type: 'button', class: 'tile', 'data-key': `founder:${i}`,
        'aria-label': `Pick ${f.name}, ${MANIFEST.species[f.species].name}, ${nat.name} nature`,
        onclick: () => { state.my = f; state.choices = []; state.screen = 'plan'; render() },
      },
      sprite(f, 72, true),
      h('span', { class: 'name' }, f.name),
      h('span', { class: 'muted small' }, `${MANIFEST.species[f.species].name} · ${nat.name}`),
      stats(f.stats, f.nature))
    }))
    return h('main', { class: 'stack sd' },
      h('div', { class: 'stack', style: 'gap:4px' },
        h('h1', { tabindex: '-1', 'data-title': true }, 'Showdown'),
        h('p', { class: 'muted small' }, 'Pick a creature. Eight founders, one per species.')),
      h('div', { class: 'note stack', style: 'gap:4px' },
        h('b', {}, `Opponent: ${state.opp.name}`),
        h('span', { class: 'small' }, `${oppNature.name} nature — ${oppNature.blurb}`)),
      grid)
  }

  function planView() {
    const my = state.my
    const opp = state.opp
    const slots = h('ol', { class: 'slots', 'aria-label': 'Your locked moves' }, [0, 1, 2].map((i) => {
      const move = state.choices[i]
      return h('li', { class: 'slot' + (move ? ' filled' : '') },
        h('span', { class: 'slot-n' }, String(i + 1)),
        h('span', {}, move ? LABEL[move] : 'Empty'))
    }))
    const moves = MOVES.map((m) => btn(
      `${LABEL[m]} ${my.stats[STAT_INDEX[m]]} · beats ${LABEL[BEATS[m]]}`,
      {
        key: `move:${m}`, wide: true, disabled: state.choices.length >= 3,
        note: `Uses ${STAT_NAME[STAT_INDEX[m]]}`,
        onclick: () => {
          if (state.choices.length >= 3) return
          state.choices.push(m)
          render()
        },
      }))
    return h('main', { class: 'stack sd' },
      h('h1', { tabindex: '-1', 'data-title': true }, 'Plan your moves'),
      h('div', { class: 'duel' }, card(my, false, 84), card(opp, true, 84)),
      slots,
      h('div', { class: 'stack', style: 'gap:8px' }, moves),
      h('div', { class: 'stack', style: 'gap:8px' },
        btn('Undo', {
          key: 'undo', wide: true, disabled: state.choices.length === 0,
          onclick: () => { state.choices.pop(); render() },
        }),
        state.choices.length === 3 && btn('Fight', { kind: 'gold', wide: true, key: 'fight', onclick: startFight })),
      h('div', { class: 'note stack', style: 'gap:4px' },
        h('h3', {}, 'How it works'),
        h('p', { class: 'small' }, 'Lock three moves. Strike uses Might, Block Guard, Trick Guile. Strike beats Trick, Trick beats Block, Block beats Strike. Winner scores double. Same move: higher stat scores double the gap. Nerve is your starting score.')))
  }

  function fightView() {
    const res = state.result
    const revealed = state.revealed
    const last = state.animate && revealed > 0 ? res.rounds[revealed - 1] : null
    const myAnim = last ? (last.winner === 'a' ? 'nudge-r' : last.winner === 'b' ? 'shake' : '') : ''
    const oppAnim = last ? (last.winner === 'b' ? 'nudge-l' : last.winner === 'a' ? 'shake' : '') : ''
    let scoreA = res.start[0]
    let scoreB = res.start[1]
    for (let i = 0; i < revealed; i += 1) {
      const r = res.rounds[i]
      if (r.winner === 'a') scoreA += r.points
      if (r.winner === 'b') scoreB += r.points
    }
    const skip = revealed < 3
    const rows = h('ol', { class: 'exchanges' }, res.rounds.map((r, i) => {
      if (i >= revealed) {
        return h('li', { class: 'exchange pending' },
          h('span', { class: 'muted small' }, `Exchange ${i + 1}`),
          h('span', { class: 'muted small' }, 'Locked'))
      }
      let ra = res.start[0]
      let rb = res.start[1]
      for (let j = 0; j <= i; j += 1) {
        if (res.rounds[j].winner === 'a') ra += res.rounds[j].points
        if (res.rounds[j].winner === 'b') rb += res.rounds[j].points
      }
      const winnerText = r.winner === 'a' ? 'You win' : r.winner === 'b' ? 'Opponent wins' : 'Tie'
      const pointsText = r.points > 0 ? `+${r.points} points` : 'no points'
      return h('li', { class: 'exchange' },
        h('div', { class: 'ex-head' },
          h('b', {}, `Exchange ${i + 1}`),
          h('span', { class: 'small muted' }, `You ${ra} · Opp ${rb}`)),
        h('div', { class: 'ex-moves px' }, `${LABEL[r.a]} vs ${LABEL[r.b]}`),
        h('div', { class: 'ex-result' }, `${winnerText} · ${pointsText}`))
    }))
    const panel = h('div', {
      class: 'fight-panel stack',
      'data-key': 'fight-panel',
      role: skip ? 'button' : undefined,
      tabindex: skip ? '0' : undefined,
      'aria-label': skip ? 'Skip reveal and show all exchanges' : undefined,
      onclick: skip ? skipReveal : undefined,
      onkeydown: skip ? (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); skipReveal() } } : undefined,
    },
    h('div', { class: 'duel' },
      card(state.my, false, 84, myAnim),
      card(state.opp, true, 84, oppAnim)),
    h('div', { class: 'scoreboard px', role: 'status', 'aria-live': 'polite' }, `You ${scoreA} · ${state.opp.name} ${scoreB}`),
    skip && h('p', { class: 'muted small', style: 'text-align:center' }, 'Tap to skip'),
    rows)
    return h('main', { class: 'stack sd' },
      h('h1', { tabindex: '-1', 'data-title': true }, 'Fight'),
      panel,
      revealed === 3 && btn('See result', {
        kind: 'gold', wide: true, key: 'see-result',
        onclick: () => { state.screen = 'result'; render() },
      }))
  }

  function describeRound(r) {
    if (r.a === r.b) return `${LABEL[r.a]} vs ${LABEL[r.a]} scored ${r.points} points`
    if (r.winner === 'a') return `${LABEL[r.a]} beat ${LABEL[r.b]} for ${r.points} points`
    return `${LABEL[r.b]} beat ${LABEL[r.a]} for ${r.points} points`
  }

  function reasonLine(res, my, opp) {
    if (res.result === 'draw') {
      let idx = -1
      for (let i = 2; i >= 0; i -= 1) {
        if (res.rounds[i].points > 0) { idx = i; break }
      }
      if (idx < 0) return 'All three exchanges cancelled out; Nerve started level.'
      return `Exchange ${idx + 1} left it level: ${describeRound(res.rounds[idx])}.`
    }
    let idx = -1
    for (let i = 2; i >= 0; i -= 1) {
      const r = res.rounds[i]
      if (r.winner === res.result && r.points > 0) { idx = i; break }
    }
    if (idx < 0) {
      const side = res.result === 'a' ? 'You' : opp.name
      const start = res.start[res.result === 'a' ? 0 : 1]
      return `Nerve decided it: ${side} started on ${start} and held on.`
    }
    return `Exchange ${idx + 1} decided it: ${describeRound(res.rounds[idx])}.`
  }

  function resultView() {
    const res = state.result
    const my = state.my
    const opp = state.opp
    const title = res.result === 'a' ? `${my.name} wins` : res.result === 'b' ? `${opp.name} wins` : 'Draw'
    const natures = res.result === 'draw'
      ? [natureOf(my.nature), natureOf(opp.nature)]
      : [natureOf(res.result === 'a' ? my.nature : opp.nature)]
    return h('main', { class: 'stack sd' },
      h('section', { class: 'stack', role: 'status', 'aria-live': 'polite' },
        h('h1', { tabindex: '-1', 'data-title': true }, title),
        h('div', { class: 'well stack', style: 'gap:4px' },
          h('div', { class: 'row' },
            h('span', { class: 'px' }, `You ${res.total[0]}`),
            h('span', { class: 'right px' }, `${opp.name} ${res.total[1]}`)),
          h('p', { class: 'small muted' }, `Nerve start ${res.start[0]}–${res.start[1]}`),
          h('p', {}, reasonLine(res, my, opp))),
        natures.map((n) => h('div', { class: 'note stack', style: 'gap:2px' },
          h('b', {}, `${n.name} nature`),
          h('span', { class: 'small' }, n.blurb))),
        h('p', { class: 'note good small' }, 'Just for fun. No Tokens change hands.')),
      h('div', { class: 'stack', style: 'gap:8px' },
        btn('Rematch', { kind: 'gold', wide: true, key: 'rematch', onclick: rematch }),
        btn('New creatures', { wide: true, key: 'new', onclick: newCreatures })))
  }

  function view() {
    if (state.screen === 'plan') return planView()
    if (state.screen === 'fight') return fightView()
    if (state.screen === 'result') return resultView()
    return pickView()
  }

  function render() {
    clearTimer()
    const focusKey = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null
    const changed = lastScreen !== state.screen
    root.replaceChildren(view())
    lastScreen = state.screen
    if (changed) {
      const title = root.querySelector('[data-title]')
      if (title) title.focus({ preventScroll: true })
    } else if (focusKey) {
      try {
        const el = root.querySelector(`[data-key="${CSS.escape(focusKey)}"]`)
        if (el) el.focus({ preventScroll: true })
      } catch {}
    }
    if (state.screen === 'fight' && state.revealed < 3 && !Kit.still()) {
      timer = setTimeout(() => {
        timer = null
        if (state.screen !== 'fight' || state.revealed >= 3) return
        state.revealed += 1
        state.animate = true
        render()
      }, 900)
    }
  }

  newCreatures()
})()
