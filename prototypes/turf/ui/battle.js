/* The fight window: stage, score, three slots, the choice, the result and the capture card. Classic script; registers App.sheets.battle. */
(function () {
  'use strict'
  const { h } = UI
  const SACRED = ['gaja', 'ananta', 'seraph', 'ophan']

  // What one played round was, in one short line.
  function roundSay(r, sides, foeName) {
    const [mine, theirs] = r.moves, w = r.winner
    if (w === null) return `Both ${UI.MOVE[mine]}. Nobody scores.`
    if (mine === theirs) return `Both ${UI.MOVE[mine]}. The harder hit scores.`
    const winMove = w === 0 ? mine : theirs, loseMove = w === 0 ? theirs : mine
    const why = !r.myths.length ? War.why(sides[w].species, winMove, sides[1 - w].species).find((x) => x.good) : null
    return `${UI.MOVE[winMove]} beats ${UI.MOVE[loseMove]}.${why ? ` ${why.text}.` : ''}`
  }

  // One of the three columns in the rounds table.
  function slot(i, f, foeName) {
    const r = f.s.rounds[i]
    if (r) {
      const cls = r.winner === 0 ? 'mine' : r.winner === 1 ? 'foe' : 'tie'
      const pts = r.winner === null ? 'nobody' : r.winner === 0 ? `+${r.points} you` : `+${r.points} ${foeName}`
      return h('div', { class: `bt-slot ${cls}`, 'data-key': `round:${i}` },
        h('span', { class: 'bt-slot-mine' }, UI.icon(r.moves[0], 1.5), UI.say(UI.MOVE[r.moves[0]], h('i', { class: 'sr' }, UI.MOVE[r.moves[0]]))),
        h('span', { class: 'bt-slot-foe' }, UI.icon(r.moves[1], 1.5), UI.say(UI.MOVE[r.moves[1]], h('i', { class: 'sr' }, UI.MOVE[r.moves[1]]))),
        h('span', { class: 'bt-slot-pts' }, UI.say(pts, r.winner === null ? '0' : `+${r.points}`)))
    }
    if (!f.done && i === f.s.rounds.length) return h('div', { class: 'bt-slot now' }, h('span', {}, UI.say(`Round ${i + 1}`, i + 1)), UI.say(h('small', {}, 'your move')))
    return h('div', { class: 'bt-slot next' }, h('span', {}, UI.say(`Round ${i + 1}`, i + 1)))
  }

  // A pressing move: big icon, word, what it beats, what it is worth, and a word for strong or weak.
  function moveButton(move, sides, onPick) {
    const mine = sides[0], foe = sides[1], times = War.edge(mine.species, move, foe.species).times
    const power = times > 1 ? 'strong' : times < 1 ? 'weak' : ''
    const zoom = innerHeight <= 600 ? 2 : 3
    // A new fight puts the keyboard on the first move, never on the once-a-day peek above it.
    return h('button', { type: 'button', class: `bt-move ${power}`, 'data-key': `move:${move}`, 'data-autofocus': move === 'strike' ? '' : undefined, onclick: () => onPick(move) },
      UI.icon(move, zoom),
      h('b', { class: 'bt-move-name' }, UI.MOVE[move]),
      h('small', {}, `beats ${UI.MOVE[UI.LOSES[move]]}`),
      h('small', {}, `+${War.worth(mine, move, foe)}`, power && h('span', { class: `bt-power ${power}` }, ` · ${power}`)))
  }

  /** A round won by something that flies at its target (the fireball): the target must not flinch before it lands. */
  function flies(r, sides) {
    const w = r.winner
    if (w === null || r.moves[w] === 'block' || War.domainOf(sides[w].species, r.moves[w]) !== 'flame') return false
    return r.moves[w] === 'strike' || SACRED.includes(sides[1 - w].species)
  }

  // Ask the effects module for this round's effect, and for the capture card's effect.
  function askFX(f) {
    const fx = globalThis.FX
    if (!fx) return
    const r = f.s.rounds.at(-1)
    if (!r) return
    const box = document.querySelector('.bt-stage .view')
    if (!box) return
    const left = document.querySelector('.bt-stage .stand.left')
    const right = document.querySelector('.bt-stage .stand.right')
    const w = r.winner
    if (w === null) fx.stop()
    else {
      const move = r.moves[w], type = War.domainOf(f.s.sides[w].species, move)
      const winner = w === 0 ? left : right, loser = w === 0 ? right : left
      const loserSpecies = f.s.sides[1 - w].species
      if (move === 'block') fx.play('block', box, { target: winner, source: loser })
      else if (move === 'strike') fx.play(`hit.${type}`, box, { target: loser, source: winner })
      else if (SACRED.includes(loserSpecies)) fx.play(`hit.${type}`, box, { target: loser, source: winner })
      else fx.play('trick', box, { target: loser, source: winner, type })
    }
    const s = App.game.state
    const captured = f.won && (f.what === 'hunt' || (f.what === 'attack' && s.land[f.key].owner === 'me')) ? s.creatures[f.foe] : null
    if (!captured || captured.owner !== 'me') return
    fx.play(captured.tier === 'crown' ? 'crown' : 'won', box, { target: right, source: left, next: true })
  }

  App.sheets.battle = () => {
    const s = App.game.state, get = App.game.get, f = s.fight
    if (!f) return { title: 'Battle', body: h('div', { class: 'pad' }, h('p', {}, 'There is no fight.')), fixed: true }

    // The view only gets public creature copies; the foe's plan is never read.
    const attacker = get.view(f.attacker) || { ...f.s.sides[0], id: f.attacker, name: '', parts: '0000', mutation: 'none', tier: 'common' }
    const foe = get.view(f.foe) || { ...f.s.sides[1], id: f.foe, name: '', parts: '0000', mutation: 'none', tier: 'common' }
    const mineName = UI.call(s.creatures[f.attacker] || attacker), foeName = UI.species(foe).name
    const [myScore, foeScore] = f.s.score, total = Math.max(1, myScore + foeScore)
    const tookLand = !!f.won && f.what === 'attack' && s.land[f.key].owner === 'me'
    const roundNow = f.s.rounds.length
    const lastRound = f.s.rounds.at(-1)

    const onMove = (move) => {
      const r = App.act('move', move)
      if (r.ok) {
        App.ui.hit = { n: App.game.state.fight.s.rounds.length, at: Date.now() }
        App.render()
        askFX(App.game.state.fight)
      } else App.render()
    }

    const hit = !!(App.ui.hit && lastRound && App.ui.hit.n === f.s.rounds.length && Date.now() - App.ui.hit.at < 700 && !Kit.still())
    const won = hit ? (lastRound.winner === 0 ? 'w-left' : lastRound.winner === 1 ? 'w-right' : 'w-none') : ''
    const stage = h('div', { class: `bt-stage ${hit ? 'hit' : ''} ${won} ${hit && flies(lastRound, f.s.sides) ? 'shot' : ''} ${f.done ? 'over' : ''} ${f.done && !f.won ? 'lost' : ''}` },
      UI.view(f.key, { left: attacker, right: foe }),
      hit && lastRound.points > 0 && h('b', { class: `bt-hit-pts ${lastRound.winner === 0 ? 'mine' : 'foe'}`, 'aria-hidden': 'true' }, `+${lastRound.points}`))
    // The two creatures must not breathe in step.
    const other = stage.querySelector('.stand.right canvas')
    if (other) other.dataset.phase = '1'

    const names = h('div', { class: 'bt-names' },
      h('div', { class: 'bt-name left' }, h('b', {}, mineName), h('small', {}, `Yours · ${Fight.TIERS[attacker.tier].name}`)),
      h('div', { class: 'bt-name right' }, h('b', {}, foeName), h('small', {}, `${f.from === 'wild' ? 'Wild' : UI.who(f.from)} · ${Fight.TIERS[foe.tier].name}`)))

    const nums = h('div', { class: 'bt-nums' },
      h('b', { class: 'mine' }, String(myScore)),
      h('span', { class: 'bt-bar', role: 'img', 'aria-label': `You ${myScore}, ${foeName} ${foeScore}` },
        h('i', { class: 'mine', style: `width:${(myScore / total) * 100}%` }),
        h('i', { class: 'foe', style: `width:${(foeScore / total) * 100}%` })),
      h('b', { class: 'foe' }, String(foeScore)))

    const slots = h('div', { class: 'bt-slots' },
      h('div', { class: 'bt-labels', 'aria-hidden': 'true' }, h('span', {}, 'You'), h('span', {}, foeName)),
      [0, 1, 2].map((i) => slot(i, f, foeName)))

    let say
    if (!f.done) {
      if (!roundNow) {
        const tip = UI.tip('moves', 'Strike beats Trick. Trick beats Block. Block beats Strike.')
        if (tip) say = tip
        else say = h('p', { class: 'bt-say' }, `${f.edge > 0 ? `${foeName} starts ${f.edge} ahead. ` : ''}${UI.say('Most points after three rounds wins.', '')}`)
      } else {
        say = h('p', { class: 'bt-say' }, `${roundSay(lastRound, f.s.sides, foeName)}${UI.say(` You need more than ${foeScore}.`, '')}`)
      }
    }

    let tellText = ''
    if (!f.done && f.peek && f.peek.round === roundNow) tellText = UI.say(`Signal Hill sees it: ${UI.MOVE[f.peek.move]} next.`, `Next: ${UI.MOVE[f.peek.move]}`)
    else if (!f.done && f.tell) tellText = UI.say(`It gives itself away: it will not ${UI.MOVE[f.tell]}.`, `It won’t ${UI.MOVE[f.tell]}`)
    const instinct = UI.nature(foe) && UI.nature(foe).instinct
    const canPeek = s.land['signal-hill'] && s.land['signal-hill'].owner === 'me' && !s.sides.me.peeked && !f.done
    const know = h('div', { class: 'bt-know' },
      h('div', { class: 'bt-know-row' },
        h('div', { class: 'bt-habit' }, h('span', {}, 'Usually'), instinct && UI.plan(instinct)),
        canPeek && h('div', { class: 'bt-peek' }, UI.button('Ask Signal Hill', {
          kind: 'steel', key: 'peek',
          // Clear the battle animation so the look is the only thing that changes.
          onclick: () => { App.ui.hit = null; App.act('peek'); App.render() }
        }))),
      h('p', { class: 'bt-tell', 'data-key': 'tell' }, tellText))

    let foot, result = null
    if (!f.done) {
      const clock = h('div', { class: 'bt-clock' },
        h('i', { class: 'bt-clock-bar', 'aria-hidden': 'true' }), UI.say(h('span', {}, 'No clock in practice')))
      const moves = h('div', { class: 'bt-moves' }, War.MOVES.map((m) => moveButton(m, f.s.sides, onMove)))
      foot = [UI.fightClock ? UI.fightClock(f) : UI.say(clock), moves]
    } else {
      const headline = f.won ? 'You win' : 'You lose'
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
      result = h('div', { class: 'bt-result' },
        h('h2', { class: f.won ? 'good' : 'bad' }, headline),
        h('p', { class: 'bt-change' }, change),
        went && h('p', { class: 'muted' }, went),
        !UI.quiet && f.why && h('p', {}, f.why.decided),
        !UI.quiet && f.why && f.why.instead && h('p', { class: 'muted' }, f.why.instead),
        tired && h('p', { class: 'bt-tired' }, tired))

      foot = UI.button(tookLand ? 'Choose a guard' : UI.say('Back to the map', 'Carry on'), {
        kind: 'gold', key: 'done',
        onclick: () => {
          App.ui.hit = null
          globalThis.FX?.stop()
          App.act('finish')
          App.stack = []
          if (tookLand) App.open('place', { key: f.key })
          else App.render()
        }
      })
    }

    // The captured creature's card, once for this fight and place-day.
    const capturedNow = f.done && f.won && (tookLand || f.what === 'hunt') ? s.creatures[f.foe] : null
    const showCard = !!(capturedNow && capturedNow.owner === 'me' && App.ui.seen !== `${f.key}:${s.day}`)
    let reveal = null
    if (showCard) {
      // Cards are locked at 3 screen pixels to a drawn one (2.5 on narrow phones); only a short screen goes smaller.
      const zoom = innerHeight < 620 ? 2 : (innerHeight < 660 || innerWidth < 360) ? 2.5 : 3
      const closeCard = (e) => { e?.stopPropagation?.(); App.ui.seen = `${f.key}:${s.day}`; App.render() }
      reveal = h('div', { class: `bt-reveal ${capturedNow.tier === 'crown' ? 'crown' : ''} ${Kit.still() ? 'still' : ''}`, onclick: closeCard },
        h('p', { class: 'bt-reveal-say' }, `${UI.species(capturedNow).name} is yours`),
        UI.card(capturedNow, zoom),
        UI.button('Carry on', { kind: 'gold', key: 'card:ok', onclick: closeCard }))
    }

    const body = h('div', { class: 'bt' },
      stage, names, nums, slots,
      f.done ? result : [say, know],
      reveal)

    return { title: UI.landName(f.key), body, foot, fixed: true }
  }
})()
