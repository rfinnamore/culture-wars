// The night report, the season tab and the ending. What happened comes from the season's public feed.
const { h } = UI
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th']
const name = (c) => UI.species(c).name
const S = () => App.game.state

/** One feed row in one sentence, told from where I stand. */
function tell(r) {
  const at = r.key && UI.landName(r.key), a = r.attacker && name(r.attacker), g = r.foe && name(r.foe), mine = r.side === 'me', who = mine ? 'Your' : `${UI.who(r.side)}’s`
  const from = r.from == null ? 'wild' : App.game.get.side(r.from)
  if (r.kind === 'walk') return mine ? `You walked into ${at}.` : `${UI.who(r.side)} walked into ${at}${from === 'me' ? ', which had no guard' : ''}.`
  if (r.kind === 'take') return `${who} ${a} took ${at}${from === 'me' ? ' from you' : from === 'wild' ? '' : ` from ${UI.who(from)}`} and kept ${g}.`
  if (r.kind === 'wall') return `${who} ${a} broke the wall at ${at}. ${g} is still there.`
  if (r.kind === 'hold') return `${g} held ${at} against ${mine ? 'your' : `${UI.who(r.side)}’s`} ${a}${r.lapsed ? ', whose clock ran out' : ''}.`
  if (r.kind === 'hunt') return `${who} ${a} caught ${g} at ${at}.`
  if (r.kind === 'flee') return `${g} got away from ${mine ? 'your' : `${UI.who(r.side)}’s`} ${a} at ${at}.`
  if (r.kind === 'visit') return `A wild ${name(r.visitor)} came to ${at}.`
  return null
}
const onMe = (r) => ['take', 'walk', 'wall', 'hold'].includes(r.kind) && r.side !== 'me' && r.from != null && App.game.get.side(r.from) === 'me'

// Everybody by points, with what the last night added and a bar scaled to the leader.
function scoreRows({ night = null, showLand = false } = {}) {
  const { get } = App.game, s = S(), n = night ?? s.history.at(-1)?.day ?? 0
  const at = (d) => s.history.find((x) => x.day === d)?.points ?? {}, now = night ? at(n) : Object.fromEntries(s.SIDES.map((x) => [x, s.sides[x].points])), before = at(n - 1)
  const rank = (p) => s.SIDES.slice().sort((a, b) => (p[b] || 0) - (p[a] || 0) || s.SIDES.indexOf(a) - s.SIDES.indexOf(b)), was = rank(before), order = night ? rank(now) : get.standings(), max = Math.max(1, ...order.map((x) => now[x] || 0))
  return order.map((side, i) => {
    const gain = n ? (at(n)[side] || 0) - (before[side] || 0) : 0, old = was.indexOf(side), you = side === 'me'
    const move = night > 1 && old !== i ? `${UI.who(side)} ${you ? (i < old ? 'move up to' : 'drop to') : (i < old ? 'moves up to' : 'drops to')} ${ORD[i]}.` : null
    return h('div', { class: `nt-rank ${you ? 'mine' : ''}` },
      h('span', { class: 'nt-flag' }, UI.flag(side, 1.5)),
      h('span', { class: 'nt-who' }, h('b', {}, UI.who(side)), showLand && h('small', {}, UI.plural(get.land(side).length, 'place'))),
      h('span', { class: 'nt-gain good' }, n ? `+${gain}` : ''),
      h('b', { class: 'nt-total' }, String(now[side] || 0)),
      h('span', { class: 'nt-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${((now[side] || 0) / max) * 100}%` })),
      move && h('small', { class: 'nt-move muted' }, move))
  })
}

// Pixel-step line chart of every night so far, with each side's flag at the end of its line.
function chart() {
  const s = S(), W = 160, H = 72, X0 = 8, STEP = 19, Y0 = 60, history = [{ points: {} }, ...s.history]
  const cv = h('canvas', { class: 'nt-chart', width: W, height: H, role: 'img', 'aria-label': 'Points after each night' }), c = cv.getContext('2d')
  const max = Math.max(1, ...s.history.flatMap((d) => s.SIDES.map((x) => d.points[x] || 0)))
  for (const side of s.SIDES.slice().reverse()) { // mine is painted last, on top
    const own = UI.owner(side); let last = null
    c.fillStyle = own.colour
    history.forEach((d, i) => {
      const point = [X0 + i * STEP, Math.round(Y0 - ((d.points[side] || 0) / max) * (H - 22))]
      if (last) { c.fillRect(last[0], last[1], point[0] - last[0], 2); c.fillRect(point[0], Math.min(last[1], point[1]), 2, Math.abs(point[1] - last[1]) + 2) }
      last = point
    })
    if (s.history.length > 6) continue // the flags would hang over the edge; the rows above have the colours
    const art = own.banner[0], pal = { k: '#0d0a1a', w: '#fffdf0', a: own.colour, b: own.dark }, fx = last[0] + 3, fy = Math.max(0, Math.min(H - art.length, last[1] - 8))
    art.forEach((row, y) => [...row].forEach((p, x) => { if (pal[p]) { c.fillStyle = pal[p]; c.fillRect(fx + x, fy + y, 1, 1) } }))
  }
  return cv
}

// One panel for something that happened to land of mine.
function panel(r) {
  const cls = r.kind === 'hold' ? 'good' : 'bad'
  if (!r.foe) return h('article', { class: 'box nt-fight', 'data-key': `event:${r.id}` }, h('p', { class: cls }, tell(r)))
  return h('article', { class: 'box nt-fight', 'data-key': `event:${r.id}` },
    h('div', { class: 'nt-cast' }, [[r.attacker, UI.who(r.side)], [r.foe, 'Yours']].map(([c, whose]) => h('span', { class: 'nt-fighter' }, UI.sprite(c, 48), h('span', {}, name(c), h('small', { class: 'muted' }, whose)))), h('p', { class: cls }, tell(r))),
    r.rounds?.length > 0 && h('div', { class: 'nt-rounds' }, r.rounds.map((x) => h('span', { class: 'nt-round', role: 'img', 'aria-label': `${UI.MOVE[x.moves[0]]} against ${UI.MOVE[x.moves[1]]}` }, UI.icon(x.moves[0], 1.5), UI.icon(x.moves[1], 1.5)))))
}
const elsewhere = (rows) => h('details', { class: 'nt-elsewhere' }, h('summary', {}, 'Elsewhere'),
  rows.length ? h('div', { class: 'nt-else-list' }, rows.map((r) => h('p', { class: 'small' }, tell(r)))) : h('p', { class: 'small muted' }, 'Nothing else happened.'))

/** The day that ended with this night: its fights, its points and what it brought. */
App.sheets.night = ({ night }) => {
  const s = S(), { get } = App.game, rows = s.feed.filter((r) => r.night === night && tell(r)).reverse(), touched = rows.filter(onMe)
  const near = new Set(get.land('me').flatMap((k) => [k, ...get.next(k)])), visits = rows.filter((r) => r.kind === 'visit' && near.has(r.key)), used = new Set([...touched, ...visits])
  const notes = [s.pay[night] > 0 && h('p', {}, 'Your land paid ', UI.tok(s.pay[night], 16), '.'), ...visits.map((r) => h('p', {}, tell(r)))].filter(Boolean)
  const last = night === s.days
  return {
    title: `Night ${night}`, fixed: true,
    body: [
      h('h2', { class: 'nt-title pad' }, UI.icon('moon', 2), `Night ${night}`),
      UI.box('What happened to you', touched.length ? touched.map(panel) : h('p', { class: 'muted' }, 'Nobody touched your land.')),
      UI.box('Points', h('div', { class: 'nt-ranks' }, scoreRows({ night }))),
      UI.box('For you', notes.length ? notes : h('p', { class: 'muted' }, 'Nothing for you tonight.')),
      h('div', { class: 'pad' }, elsewhere(rows.filter((r) => !used.has(r)))),
    ],
    foot: UI.button(last ? 'See how it ended' : night === s.day - 1 ? `Start day ${s.day}` : 'Close', { kind: 'gold', key: 'next', onclick: () => (last ? App.swap('ending') : App.close()) }),
  }
}

/** My season in numbers, from the whole feed. */
function tally(feed) {
  const t = { won: 0, lost: 0, captured: 0, stolen: 0, hunted: 0, moves: { strike: 0, block: 0, trick: 0 } }
  for (const r of feed) {
    if (r.kind === 'take' && r.side !== 'me' && App.game.get.side(r.from) === 'me') t.stolen++
    if (r.side !== 'me' || !r.rounds) continue
    if (['take', 'wall', 'hunt'].includes(r.kind)) t.won++; else t.lost++
    if (r.kind === 'take' && r.from != null) t.captured++
    if (r.kind === 'hunt') t.hunted++
    for (const x of r.rounds) t.moves[x.moves[0]]++
  }
  return t
}

App.sheets.ending = () => {
  const s = S(), { get } = App.game, winner = s.winner ?? get.standings()[0], t = App.ui.tally = App.ui.tally ?? (App.ui.whole ? tally(App.ui.whole) : null)
  if (!t) void App.wholeFeed()
  const key = { 'neon-grid': 'signal-hill', 'neon-grid:b': 'arclight', geothermal: 'blackvent', canopy: 'greywater', 'canopy:b': 'rootway', 'solar-dunes': 'saltgate' }[s.sides[winner].home]
  const fav = t && Object.entries(t.moves).sort((a, b) => b[1] - a[1])[0], best = get.owned('me').sort((a, b) => b.best_legend - a.best_legend || b.legend - a.legend)[0]
  const rival = winner === 'me' ? get.standings()[1] : winner, each = (side) => Math.round(s.sides[side].points / s.days)
  return {
    title: 'The season is over', fixed: true,
    body: [
      h('h2', { class: 'nt-title pad' }, winner === 'me' ? 'You win the season' : `${UI.who(winner)} wins the season`),
      UI.view(key),
      h('p', { class: 'pad' }, `Points come from guards at home. Yours scored about ${each('me')} a night, ${UI.who(rival)}’s about ${each(rival)}.`),
      UI.box('Final points', h('div', { class: 'nt-ranks' }, scoreRows())),
      UI.box('Points over time', chart()),
      UI.box('Your season', h('div', { class: 'nt-stats' }, t ? [
        h('p', {}, `Captured from others: ${t.captured}`), h('p', {}, `Stolen from you: ${t.stolen}`), h('p', {}, `Hunted: ${t.hunted}`), h('p', {}, `Fights won: ${t.won} of ${t.won + t.lost}`),
        h('p', { class: 'nt-fav' }, 'Favourite move: ', fav[1] > 0 ? [UI.icon(fav[0], 1.5), UI.MOVE[fav[0]]] : 'none yet')] : h('p', { class: 'muted' }, 'Counting…'),
        best && h('div', { class: 'nt-best' }, h('p', { class: 'small muted' }, 'Your best creature'), UI.tile(best, { key: 'best', state: ['Best legend', String(best.best_legend)] })))),
      h('p', { class: 'pad muted' }, 'You keep your creatures and your Tokens. Land and points start again next season.'),
    ],
    foot: UI.button('Carry on', { kind: 'gold', key: 'again', onclick: () => { App.stack = []; App.ui.lobby = true; App.render() } }),
  }
}

App.tabs.season = () => {
  const s = S(), today = s.feed.filter((r) => r.night === s.day && r.kind !== 'visit' && tell(r)), last = s.history.at(-1)?.day
  return h('div', { class: 'nt-season' },
    h('h2', { class: 'nt-title' }, UI.icon('moon', 2), s.over ? 'The season is over' : `Day ${s.day} of ${s.days}`),
    UI.box('Points', h('div', { class: 'nt-ranks' }, scoreRows({ showLand: !s.over }))),
    !s.over && UI.box('Today so far', today.length ? h('div', { class: 'nt-news' }, today.map((r) => h('p', { class: onMe(r) ? (r.kind === 'hold' ? 'good' : 'bad') : '' }, h('small', { class: 'muted' }, UI.until(Date.parse(r.at)), ' '), tell(r)))) : h('p', { class: 'muted' }, 'Nobody has marched yet.')),
    s.history.length > 0 && UI.box('Points over time', chart()),
    last && UI.button(s.over ? 'How it ended' : 'Last night’s report', { kind: 'steel', key: 'report', onclick: () => (s.over ? App.open('ending') : App.open('night', { night: last })) }),
    UI.box('How to score', h('ul', { class: 'facts' }, [
      ['moon', 'Every night, a guard that has stood there since the night before scores.'], ['strike', 'In its own habitat it scores its legend, and the legend grows by 1 if it is awake.'],
      ['block', 'Away from home it scores 1.'], ['wall', 'Most points after seven nights wins.']].map(([i, text]) => h('li', {}, UI.icon(i, 2), h('span', {}, text))))),
    UI.button('Sign out', { kind: 'stone', key: 'sign-out', onclick: () => App.net.signOut() }))
}
