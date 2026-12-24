/* The fight window: score, rounds so far, the choice, and the result. Classic script; registers App.sheets.battle. */
(function () {
  'use strict'
  const { h } = UI

  // One line per round played, with the reason for the winning move when no myth changed the points.
  function roundLine(r, i, sides, foeName) {
    const [mine, theirs] = r.moves, w = r.winner
    const winMove = w === 0 ? mine : w === 1 ? theirs : null, loseMove = w === 0 ? theirs : w === 1 ? mine : null
    let line
    if (w === null) line = `Both ${UI.MOVE[mine]} · nobody scores`
    else if (mine === theirs) line = `Both ${UI.MOVE[mine]} · ${w === 0 ? `+${r.points} for you` : `${foeName} +${r.points}`}`
    else line = `${UI.MOVE[winMove]} beats ${UI.MOVE[loseMove]} · +${r.points} for ${w === 0 ? 'you' : foeName}`
    const why = w !== null && !r.myths.length
      ? War.why(sides[w].species, winMove, sides[1 - w].species).find((x) => x.good)
      : null
    return h('div', { class: `bt-round ${w === 0 ? 'mine' : w === 1 ? 'foe' : ''}`, 'data-key': `round:${i}` },
      UI.icon(mine, 1.5), UI.icon(theirs, 1.5), h('span', { class: 'bt-r-line' }, line, why && h('small', { class: 'muted' }, `${why.text}.`)))
  }

  // A pressing move: big icon, word, what it beats, what it is worth, and a word for strong or weak.
  function moveButton(move, sides, onPick) {
    const mine = sides[0], foe = sides[1], times = War.edge(mine.species, move, foe.species).times
    const power = times > 1 ? 'strong' : times < 1 ? 'weak' : ''
    return h('button', { type: 'button', class: `bt-move ${power}`, 'data-key': `move:${move}`, onclick: () => onPick(move) },
      UI.icon(move, 3),
      h('b', { class: 'bt-move-name' }, UI.MOVE[move]),
      h('small', {}, `beats ${UI.MOVE[UI.LOSES[move]]}`),
      h('small', {}, `+${War.worth(mine, move, foe)} if it lands`),
      power && h('span', { class: `bt-power ${power}` }, power))
  }

  App.sheets.battle = () => {
    const s = App.game.state, get = App.game.get, f = s.fight
    if (!f) return { title: 'Battle', body: h('div', { class: 'pad' }, h('p', {}, 'There is no fight.')), fixed: true }

    // The view only gets public creature copies; the foe's plan is never read.
    const attacker = get.view(f.attacker) || { ...f.s.sides[0], id: f.attacker, name: '', parts: '0000', mutation: 'none', tier: 'common' }
    const foe = get.view(f.foe) || { ...f.s.sides[1], id: f.foe, name: '', parts: '0000', mutation: 'none', tier: 'common' }
    const mineName = UI.species(attacker).name, foeName = UI.species(foe).name
    const [myScore, foeScore] = f.s.score, total = Math.max(1, myScore + foeScore)
    const tookLand = !!f.won && f.what === 'attack' && s.land[f.key].owner === 'me'

    const onMove = (move) => {
      const r = App.act('move', move)
      if (r.ok) App.ui.hit = { n: App.game.state.fight.s.rounds.length, at: Date.now() }
      App.render()
    }

    const lastRound = f.s.rounds.at(-1)
    const hit = App.ui.hit && lastRound && App.ui.hit.n === f.s.rounds.length && Date.now() - App.ui.hit.at < 700 && !Kit.still()

    const stage = h('div', { class: `bt-stage ${hit ? 'hit' : ''} ${f.done ? 'over' : ''}` },
      UI.view(f.key, { left: attacker, right: foe }),
      hit && h('div', { class: 'bt-hit', 'aria-hidden': 'true' },
        h('span', { class: 'bt-hit-move left' }, UI.icon(lastRound.moves[0], 3)),
        h('span', { class: 'bt-hit-move right' }, UI.icon(lastRound.moves[1], 3)),
        lastRound.points > 0 && h('b', { class: `bt-hit-pts ${lastRound.winner === 0 ? 'mine' : 'foe'}` }, `+${lastRound.points}`)))

    const names = h('div', { class: 'bt-names pad' },
      h('div', { class: 'bt-name left' }, h('b', {}, mineName), h('small', {}, `Yours · ${Fight.TIERS[attacker.tier].name}`)),
      h('div', { class: 'bt-name right' }, h('b', {}, foeName), h('small', {}, `${f.from === 'wild' ? 'Wild' : UI.who(f.from)} · ${Fight.TIERS[foe.tier].name}`)))

    const score = h('div', { class: 'bt-score pad' },
      h('div', { class: 'bt-nums' },
        h('b', { class: 'mine' }, String(myScore)),
        h('span', { class: 'bt-bar', role: 'img', 'aria-label': `You ${myScore}, ${foeName} ${foeScore}` },
          h('i', { class: 'mine', style: `width:${(myScore / total) * 100}%` }),
          h('i', { class: 'foe', style: `width:${(foeScore / total) * 100}%` })),
        h('b', { class: 'foe' }, String(foeScore))),
      !f.done && h('p', { class: 'bt-need' }, f.s.rounds.length ? `You need more than ${foeScore} to win.` : `${f.edge > 0 ? `${foeName} starts ${f.edge} ahead. ` : ''}Highest score wins.`))

    const rounds = h('div', { class: 'bt-rounds pad' }, f.s.rounds.map((r, i) => roundLine(r, i, f.s.sides, foeName)))

    const roundNow = f.s.rounds.length
    let tellText = ''
    if (!f.done && f.peek && f.peek.round === roundNow) tellText = `Signal Hill sees it: ${UI.MOVE[f.peek.move]} next.`
    else if (!f.done && f.tell) tellText = `It gives itself away: it will not ${UI.MOVE[f.tell]}.`
    const instinct = UI.nature(foe) && UI.nature(foe).instinct
    const know = h('div', { class: 'bt-know pad' },
      h('div', { class: 'bt-habit' }, h('span', {}, `Round ${roundNow + 1} of 3. It usually goes`), instinct && h('span', { class: 'plan', role: 'img', 'aria-label': instinct.map((m) => UI.MOVE[m]).join(', then ') }, instinct.map((m) => UI.icon(m, 1.5)))),
      h('p', { class: 'bt-tell', 'data-key': 'tell' }, tellText))

    let main, foot
    if (!f.done) {
      const moves = h('div', { class: 'bt-moves pad' }, War.MOVES.map((m) => moveButton(m, f.s.sides, onMove)))
      const peek = s.land['signal-hill'] && s.land['signal-hill'].owner === 'me' && !s.sides.me.peeked
        ? h('div', { class: 'pad' }, UI.button('Ask Signal Hill', {
            kind: 'steel', key: 'peek',
            // Clear the battle animation so the look is the only thing that changes.
            onclick: () => { App.ui.hit = null; App.act('peek'); App.render() }
          }))
        : null
      const tip = !roundNow && UI.tip('moves', 'Strike beats Trick. Trick beats Block. Block beats Strike.')
      main = [stage, names, score, rounds, know, tip, moves, peek]
      foot = null
    } else {
      const result = f.won ? 'You win' : 'You lose'
      let change
      if (f.what === 'attack') {
        if (f.won && tookLand) change = `${UI.landName(f.key)} is yours, and so is ${foeName}.`
        else if (f.won) change = `The wall falls. ${foeName} still holds ${UI.landName(f.key)}.`
        else change = `${foeName} held ${UI.landName(f.key)}.`
      } else change = f.won ? `${foeName} is yours.` : `${foeName} got away.`

      const captured = f.won && (tookLand || f.what === 'hunt') ? s.creatures[f.foe] : null
      let went = null
      if (captured && captured.owner !== 'me') went = `${foeName} sold for ${Math.floor(UI.price(captured) / 2)} Tokens.`
      else if (captured && captured.place === 'display') went = `${foeName} goes on display.`

      const tired = get.tired(f.attacker) ? `${mineName} is tired until day ${attacker.rested}.` : null
      const panel = h('div', { class: 'bt-result pad' },
        h('h2', { class: f.won ? 'good' : 'bad' }, result),
        h('p', { class: 'bt-change' }, change),
        went && h('p', { class: 'muted' }, went),
        f.why && h('p', {}, f.why.decided),
        f.why && f.why.instead && h('p', { class: 'muted' }, f.why.instead),
        tired && h('p', { class: 'bt-tired' }, tired))
      main = [stage, names, score, rounds, panel]
      foot = UI.button(tookLand ? 'Choose a guard' : 'Back to the map', {
        kind: 'gold', key: 'done',
        onclick: () => {
          App.act('finish')
          App.stack = []
          if (tookLand) App.open('place', { key: f.key })
          else App.render()
        }
      })
    }

    return { title: UI.landName(f.key), body: main, foot, fixed: true }
  }
})()
