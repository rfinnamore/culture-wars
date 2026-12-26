/* Night report, season ending and season tab. Classic script; registers App.sheets.night, App.sheets.ending and App.tabs.season. */
(function () {
  'use strict'
  const { h } = UI
  const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th'], shared = () => !!globalThis.World?.active()

  // The four sides, sorted by points, with the last change in points and a bar scaled to the leader.
  function scoreRows(s, { before = null, showLand = false } = {}) {
    const get = App.game.get, order = get.standings(), max = Math.max(1, ...UI.SIDES.map((x) => s.sides[x].points))
    const prevBefore = before && before.points ? before.points : null
    const prevHistory = s.history.length > 1 ? s.history.at(-2).points : null
    const prev = prevBefore || prevHistory
    const orderBefore = prevBefore
      ? UI.SIDES.slice().sort((a, b) => (prevBefore[b] || 0) - (prevBefore[a] || 0) || UI.SIDES.indexOf(a) - UI.SIDES.indexOf(b))
      : null
    return order.map((side) => {
      const total = s.sides[side].points, gain = prev ? total - (prev[side] || 0) : 0
      let move = null
      if (orderBefore) {
        const was = orderBefore.indexOf(side), now = order.indexOf(side)
        if (was !== now) {
          const up = now < was, who = side === 'me' ? 'You' : UI.who(side)
          move = `${who} ${side === 'me' ? (up ? 'move up to' : 'drop to') : (up ? 'moves up to' : 'drops to')} ${ORD[now]}.`
        }
      }
      return h('div', { class: `nt-rank ${side === 'me' ? 'mine' : ''}` },
        h('span', { class: 'nt-flag' }, UI.flag(side, 1.5)),
        h('span', { class: 'nt-who' }, h('b', {}, UI.who(side)), showLand && h('small', {}, UI.plural(get.land(side).length, 'place'))),
        h('span', { class: 'nt-gain good' }, `+${gain}`),
        h('b', { class: 'nt-total' }, String(total)),
        h('span', { class: 'nt-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${(total / max) * 100}%` })),
        !UI.quiet && move && h('small', { class: 'nt-move muted' }, move))
    })
  }

  // Pixel-step line chart of every night so far, with each side's flag at the end of its line.
  function chart(s) {
    const W = 160, H = 72, X0 = 8, STEP = 19, Y0 = 60
    const cv = h('canvas', { class: 'nt-chart', width: W, height: H, role: 'img', 'aria-label': 'Points after each night' })
    const c = cv.getContext('2d')
    if (!c || !s.history.length) return cv
    const max = Math.max(1, ...s.history.flatMap((d) => UI.SIDES.map((x) => d.points[x] || 0)))
    const place = (side, i, p) => [X0 + i * STEP, Math.round(Y0 - (p / max) * (H - 22))]
    for (const side of UI.SIDES) {
      const own = UI.owner(side)
      c.fillStyle = own.colour
      let last = null
      s.history.forEach((d, i) => {
        const point = place(side, i, d.points[side] || 0)
        if (last) {
          c.fillRect(last[0], last[1], point[0] - last[0], 2)
          c.fillRect(point[0], Math.min(last[1], point[1]), 2, Math.abs(point[1] - last[1]) + 2)
        }
        last = point
      })
      if (last) {
        const art = own.banner[0], pal = { k: '#0d0a1a', w: '#fffdf0', a: own.colour, b: own.dark }
        const fx = last[0] + 3, fy = Math.max(0, Math.min(H - art.length, last[1] - 8))
        art.forEach((row, y) => [...row].forEach((p, x) => { if (pal[p]) { c.fillStyle = pal[p]; c.fillRect(fx + x, fy + y, 1, 1) } }))
      }
    }
    return cv
  }

  // One panel for a fight or walk-in that happened on land the player held last night.
  function fightPanel(r) {
    const [attacker, guard] = r.cast || []
    if (r.kind === 'walk' || !attacker || !guard) {
      return h('article', { class: 'box nt-fight', 'data-key': `fight:${r.key}` }, h('p', { class: 'bad' }, r.text))
    }
    const aName = UI.species(attacker).name, gName = UI.species(guard).name
    let line, cls
    if (r.kind === 'take') { line = `${UI.who(r.side)}’s ${aName} took ${UI.landName(r.key)} and kept ${gName}`; cls = 'bad' }
    else if (r.kind === 'hold' && r.won) { line = `Your wall at ${UI.landName(r.key)} fell. ${gName} is still there.`; cls = 'bad' }
    else if (r.kind === 'hold') { line = `${gName} held ${UI.landName(r.key)} against ${UI.who(r.side)}’s ${aName}`; cls = 'good' }
    else { line = r.text; cls = r.won ? 'bad' : 'good' }
    return h('article', { class: 'box nt-fight', 'data-key': `fight:${r.key}` },
      h('div', { class: 'nt-cast' }, [[attacker, UI.who(r.side)], [guard, 'Yours']].map(([c, whose]) => h('span', { class: 'nt-fighter' }, UI.sprite(c, 48), h('span', {}, UI.species(c).name, h('small', { class: 'muted' }, whose)))), h('p', { class: cls }, `${line}${/[.]$/.test(line) ? '' : '.'}`)),
      r.rounds && r.rounds.length > 0 && h('div', { class: 'nt-rounds' }, r.rounds.map((rd) =>
        h('span', { class: 'nt-round', role: 'img', 'aria-label': `${UI.MOVE[rd.moves[0]]} then ${UI.MOVE[rd.moves[1]]}` }, UI.icon(rd.moves[0], 1.5), UI.icon(rd.moves[1], 1.5)))),
      !UI.quiet && r.why && h('p', { class: 'small muted' }, r.why.decided))
  }

  UI.fightPanel = fightPanel
  App.sheets.night = (args) => {
    const s = App.game.state, get = App.game.get, told = s.past || s.report // a shared world has already begun a new page
    const before = args && args.before ? args.before : { day: Math.max(1, s.day - 1), points: {}, tokens: s.sides.me.tokens, land: [], owned: [] }
    App.ui.before = before
    const consumed = new Set(), heldBefore = new Set(before.land || [])

    const touched = told.filter((r) => (r.rounds && r.from === 'me') || (r.kind === 'walk' && (s.past ? r.from === 'me' : heldBefore.has(r.key))))
    touched.forEach((r) => consumed.add(r))
    const whatHappened = touched.length
      ? touched.map(fightPanel)
      : h('p', { class: 'muted' }, UI.say('Nobody touched your land.', 'A quiet night.'))

    const notes = UI.homeNews ? UI.homeNews(s) : []
    const gained = s.sides.me.tokens - before.tokens
    if (gained > 0) notes.push(h('p', {}, 'You gained ', UI.tok(gained, 16), '.'))
    for (const r of told.filter((x) => x.kind === 'sold' && x.side === 'me')) {
      consumed.add(r)
      notes.push(h('p', {}, r.text))
    }
    for (const old of before.owned || []) {
      const c = s.creatures[old.id]
      if (c && c.owner === 'me' && before.day < old.rested && s.day >= old.rested) notes.push(h('p', {}, `${UI.species(c).name} is ready again.`))
    }
    const mineNow = get.land('me'), near = new Set([...mineNow, ...mineNow.flatMap((k) => get.next(k))])
    for (const r of told.filter((x) => x.kind === 'visit' && near.has(x.key))) {
      consumed.add(r)
      const v = s.creatures[r.visitor]
      if (v) notes.push(h('p', {}, `A wild ${UI.species(v).name} is at ${UI.landName(r.key)}.`))
    }

    const elsewhere = told.filter((r) => !consumed.has(r) && !(s.past && r.side === 'me' && r.kind !== 'score'))
    const rest = elsewhere.length
      ? h('details', { class: 'nt-elsewhere' }, h('summary', {}, 'Elsewhere'), h('div', { class: 'nt-else-list' }, elsewhere.map((r) => h('p', { class: 'small' }, s.past && ['take', 'walk', 'hunt', 'flee'].includes(r.kind) ? `${UI.who(r.side)}: ${r.text}` : r.text))))
      : h('details', { class: 'nt-elsewhere' }, h('summary', {}, 'Elsewhere'), h('p', { class: 'small muted' }, 'Nothing else happened.'))

    const body = [
      h('h2', { class: 'nt-title pad' }, UI.icon('moon', 2), `Night ${before.day}`),
      UI.box(UI.say('What happened to you'), whatHappened),
      UI.box('Points', h('div', { class: 'nt-ranks' }, scoreRows(s, { before }))),
      notes.length || !UI.quiet ? UI.box(UI.say('For you', 'Home'), notes.length ? notes : h('p', { class: 'muted' }, 'Nothing for you tonight.')) : null,
      h('div', { class: 'pad' }, rest)
    ]
    const foot = UI.button(s.over ? 'See how it ended' : `Start day ${s.day}`, {
      kind: 'gold', key: 'next',
      onclick: () => { if (s.over) App.swap('ending'); else App.close() }
    })
    return { title: `Night ${before.day}`, body, foot, fixed: true, wide: false }
  }

  App.sheets.ending = () => {
    const s = App.game.state, get = App.game.get
    const winner = s.winner || get.standings()[0]
    const title = winner === 'me' ? 'You win the season' : `${UI.who(winner)} wins the season`
    const guards = get.owned(winner).filter((c) => c.place === 'guard' && c.at && s.land[c.at] && s.land[c.at].owner === winner)
    guards.sort((a, b) => b.legend - a.legend || Fight.TIERS[b.tier].legend - Fight.TIERS[a.tier].legend)
    const best = guards[0], key = (best && best.at) || get.land(winner)[0] || Object.keys(s.land)[0]

    const t = s.tally, played = t.won + t.lost
    const favEntry = Object.entries(t.moves).sort((a, b) => b[1] - a[1])[0]
    const fav = favEntry && favEntry[1] > 0 ? favEntry[0] : null
    const bestCreature = get.owned('me').slice().sort((a, b) => b.legend - a.legend || Fight.TIERS[b.tier].legend - Fight.TIERS[a.tier].legend)[0]

    const season = h('div', { class: 'nt-stats' },
      h('p', {}, `Captured: ${t.captured}`),
      h('p', {}, `Stolen from you: ${t.stolen}`),
      h('p', {}, `Hunted: ${t.hunted}`),
      h('p', {}, `Fights won: ${t.won} of ${played}`),
      h('p', { class: 'nt-fav' }, 'Favourite move: ', fav ? [UI.icon(fav, 1.5), UI.MOVE[fav]] : 'none yet'),
      bestCreature && h('div', { class: 'nt-best' }, h('p', { class: 'small muted' }, 'Your best creature'), UI.tile(bestCreature, { key: 'best' })))

    const rival = winner === 'me' ? get.standings()[1] : winner, each = (side) => Math.round(s.sides[side].points / s.days)
    const why = `Points come from guards at home. Yours scored about ${each('me')} a night, ${UI.who(rival)}’s about ${each(rival)}.`
    const body = [
      h('h2', { class: 'nt-title pad' }, title),
      UI.view(key, best ? { right: best } : {}),
      h('p', { class: 'pad' }, why),
      UI.box('Final points', h('div', { class: 'nt-ranks' }, scoreRows(s, { showLand: true }))),
      UI.box('Points over time', chart(s)),
      UI.box('Your season', season)
    ]
    const foot = h('div', { class: 'pair' },
      UI.button(shared() ? 'Back to the title' : 'New season', { kind: 'gold', key: 'again', onclick: () => App.leave() }),
      UI.button('Look around', { kind: 'steel', key: 'look', onclick: () => { App.stack = []; App.go('season') } }))
    return { title, body, foot, fixed: true }
  }

  App.tabs.season = () => {
    const s = App.game.state
    const nightNow = Math.min(s.day, s.days)
    const report = App.ui.before
      ? UI.button("Last night's report", { kind: 'steel', key: 'report', onclick: () => App.open('night', { before: App.ui.before }) })
      : null
    const armed = !!App.ui.leaveArm
    const leave = shared() ? UI.button('Back to the title', { kind: 'stone', key: 'leave', onclick: () => App.leave() }) : UI.button(armed ? 'Sure? Leave this season' : 'Leave this season', {
      kind: 'stone', key: 'leave',
      onclick: () => {
        if (App.ui.leaveArm) { App.ui.leaveArm = false; App.leave() }
        else { App.ui.leaveArm = true; App.render() }
      }
    })
    return h('div', { class: 'nt-season' },
      h('h2', { class: 'nt-title' }, UI.icon('moon', 2), `Day ${nightNow} of ${s.days}`),
      UI.box('Points', h('div', { class: 'nt-ranks' }, scoreRows(s, { showLand: true }))),
      h('section', { class: 'box' }, h('h3', {}, 'Points over time'), chart(s)),
      shared() && World.today(),
      UI.work && UI.work('me'),
      UI.again && UI.again(),
      report,
      !UI.work && UI.box('How to score',
        h('ul', { class: 'facts' },
          h('li', {}, 'Every night each guard scores.'),
          h('li', {}, 'In its own habitat it scores its legend, and the legend grows by 1 if it is awake.'),
          h('li', {}, 'Away from home it scores 1.'),
          h('li', {}, 'Most points after seven nights wins.'))),
      leave)
  }
})()
