// Presses the real buttons in a stand-in browser. Usage: node --test prototypes/turf/ui/test_screens.mjs
// One group while a screen is being built: node --test --test-name-pattern="^map" prototypes/turf/ui/test_screens.mjs   (map, battle, creatures, season)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { beforeEach, test } from 'node:test'
import vm from 'node:vm'
import { SCRIPTS, globals } from './build.mjs'
import { install, key } from './dom.mjs'

install(); Object.assign(globalThis, globals())
for (const p of SCRIPTS) { const url = new URL(p, import.meta.url); vm.runInThisContext(readFileSync(url, 'utf8'), { filename: url.pathname }) }
const { App, UI, Kit, War } = globalThis, HOMES = ['neon-grid', 'geothermal', 'canopy', 'solar-dunes'], stub = (name) => () => ({ title: name, body: Kit.h('p', {}, name) })
for (const t of ['start', 'map', 'creatures', 'exchange', 'season']) App.tabs[t] ??= () => Kit.h('div', {}, t)
for (const s of ['place', 'battle', 'night', 'ending', 'creature', 'item']) App.sheets[s] ??= stub(s)

const find = (k) => document.querySelector(`[data-key="${k}"]`), all = (start) => document.querySelectorAll(`[data-key^="${start}"]`)
const text = () => document.body.textContent.replace(/\s+/g, ' ')
/** Nothing half-made may ever reach the screen. */
const clean = () => { const t = text(), bad = t.match(/.{0,40}(undefined|NaN|\[object|function ?\(|=>).{0,20}/); assert.ok(!bad, bad && bad[0]); for (const b of document.querySelectorAll('button')) assert.ok((b.textContent + (b.getAttribute('aria-label') ?? '')).trim(), `a button without a name: ${b.getAttribute('data-key')}`) }
const press = (k) => { const b = find(k); assert.ok(b, `no button "${k}" in: ${text().slice(0, 300)}`); assert.ok(!b.disabled, `"${k}" is disabled`); assert.ok(!b.blocked(), `"${k}" is behind a window`); b.click(); clean() }
const top = () => App.stack.at(-1)?.name
const S = () => App.game.state, G = () => App.game.get
const begin = (home = 'neon-grid', seed = 5, level = 'full') => { App.begin({ home, seed, level }); clean() }
/** Changes the state directly to set up a case, then redraws. */
const rig = (fn) => { fn(S()); App.render(); clean() }
const target = (what) => G().targets('me').find((t) => t.what === what && t.foe)
const fightOut = (moves = ['strike', 'block', 'trick']) => { for (const m of moves) press(`move:${m}`) }
beforeEach(() => { let n = 1; Math.random = () => (n = (n * 48271) % 2147483647) / 2147483647; localStorage.clear(); App.leave() }) // same seasons every run

// --- map.js and place.js ---
test('map: every territory is a button that says who holds it', () => {
  begin(); const list = all('terr:'); assert.equal(list.length, 24)
  for (const b of list) { const l = S().land[b.dataset.key.slice(5)], label = b.getAttribute('aria-label'); assert.ok(label.includes(UI.landName(l.key))); assert.match(label, l.owner === 'me' ? /yours/i : l.owner ? new RegExp(UI.who(l.owner)) : /wild/i) }
})
test('map: choosing a place shows it below and opens its window', () => {
  begin(); const t = target('attack'); press(`terr:${t.key}`); assert.equal(App.ui.sel, t.key); assert.ok(text().includes(UI.landName(t.key)))
  press(`open:${t.key}`); assert.equal(top(), 'place'); assert.equal(App.stack.at(-1).args.key, t.key); press('close'); assert.equal(top(), undefined)
})
test('map: the same map element survives a redraw', () => { begin(); const a = App.tabs.map(); App.render(); assert.equal(App.tabs.map(), a) })
test('map: owners on the map follow the game', () => { begin(); const k = target('attack').key; rig((s) => { s.land[k].owner = 'me' }); assert.match(find(`terr:${k}`).getAttribute('aria-label'), /yours/i) })
test('map: ending the day asks first only when there is something left to do', () => {
  begin(); press('end-day'); assert.equal(S().day, 1); assert.match(find('end-day').textContent, /3 marches/); press('end-day'); assert.equal(S().day, 2)
  begin(); rig((s) => { s.sides.me.marches = 0 }); press('end-day'); assert.equal(S().day, 2)
})
test('map: the points promised for tonight are the points scored', () => {
  begin('canopy'); const turn = globalThis.TurfBot.turn, own = G().owned('me'); G().land('me').forEach((k, i) => App.act('post', own[i].id, k)); App.render(); clean()
  const want = Object.fromEntries(UI.SIDES.map((x) => [x, UI.tonight(x)])); assert.ok(want.me >= 2); assert.ok(find('score').textContent.includes(`+${want.me}`)); assert.ok(find('score').getAttribute('aria-label').includes(`${want.me} more tonight`))
  globalThis.TurfBot.turn = () => {}; try { App.act('endDay'); for (const x of UI.SIDES) assert.equal(S().sides[x].points, want[x]) } finally { globalThis.TurfBot.turn = turn }
})
test('map: picking another place forgets the question about ending the day', () => { begin(); press('end-day'); press(`terr:${target('attack').key}`); press('end-day'); assert.equal(S().day, 1) })
test('place: attackers are listed best chance first, and sending one starts the fight', () => {
  begin(); const t = target('attack'); App.open('place', { key: t.key }); clean()
  const ids = all('send:').map((b) => b.dataset.key.slice(5)), odds = ids.map((id) => G().odds(id, t.key, 'attack'))
  assert.equal(ids.length, G().awake('me').length); assert.deepEqual(odds, odds.slice().sort((a, b) => b - a)); for (const p of odds) assert.ok(text().includes(`${UI.tens(p)} in 10`))
  press(`send:${ids[1]}`); assert.match(find('march').textContent, new RegExp(UI.species(S().creatures[ids[1]]).name)); press('march'); assert.equal(S().fight.attacker, ids[1]); assert.equal(top(), 'battle'); assert.equal(App.stack.length, 1)
})
test('place: every window opens on the painted place', () => { begin(); for (const k of Object.keys(S().land)) { App.stack = []; App.open('place', { key: k }); clean(); assert.equal(document.querySelectorAll('.view').length, 1, k) } })
test('place: a visitor can be hunted, and a choice appears when the guard can be attacked too', () => {
  begin(); const t = target('attack'); rig((s) => { const v = Object.values(s.creatures).find((c) => c.place === 'visit'); s.land[v.at].visitor = null; v.at = t.key; s.land[t.key].visitor = v.id })
  App.open('place', { key: t.key }); press('what:hunt'); press('march'); assert.equal(S().fight.what, 'hunt')
})
test('place: empty land is walked into without a fight, then asks for a guard', () => {
  begin(); const t = target('attack'); rig((s) => { const g = s.creatures[t.foe]; Object.assign(g, { place: 'stock', owner: null, at: null, plan: null, price: 60 }); s.land[t.key].guard = null })
  App.open('place', { key: t.key }); press('march'); assert.equal(S().land[t.key].owner, 'me'); assert.equal(S().fight, null); assert.equal(top(), 'place'); assert.ok(all('guard:').length)
})
test('place: no way in is explained, never left blank', () => {
  begin(); const reach = G().reach('me'), far = Object.keys(S().land).find((k) => S().land[k].owner !== 'me' && !reach.includes(k))
  App.open('place', { key: far }); clean(); assert.equal(find('march'), null); assert.match(text(), /next to your land|doesn.t touch|out of reach/i)
  const t = target('attack'); App.close(); rig((s) => { s.sides.me.marches = 0 }); App.open('place', { key: t.key }); clean(); assert.match(text(), /no marches left/i)
  App.close(); rig((s) => { s.sides.me.marches = 3; s.land[t.key].fought = s.day }); App.open('place', { key: t.key }); clean(); assert.match(text(), /already.*today/i)
  App.close(); rig((s) => { s.land[t.key].fought = 0; for (const c of G().owned('me')) c.rested = 9 }); App.open('place', { key: t.key }); clean(); assert.match(text(), /tired|nobody/i); assert.ok(!find('march') || find('march').disabled)
})
test('place: my land takes a guard with a plan I choose', () => {
  begin(); const k = G().land('me')[0], c = G().owned('me')[0]; App.open('place', { key: k }); press(`guard:${c.id}`)
  for (const [i, m] of ['trick', 'trick', 'trick'].entries()) press(`plan:${i}:${m}`); assert.ok(find('post').disabled, 'three the same is not allowed'); press('plan:1:block'); press('post')
  assert.equal(c.at, k); assert.deepEqual([...c.plan], ['trick', 'block', 'trick']); App.stack = []; App.open('place', { key: k }); clean(); press('plan:2:strike'); press('post'); assert.deepEqual([...c.plan], ['trick', 'block', 'strike'])
  press('recall'); assert.equal(c.place, 'vault')
})
test('place: a creature handed over from its own window is already chosen', () => { begin(); const k = G().land('me')[1], c = G().owned('me')[2]; App.open('place', { key: k, pick: c.id }); clean(); press('post'); assert.equal(c.at, k) })
test('place: wall and lure say what they cost and why they are blocked', () => {
  begin(); const k = G().land('me').find((x) => !S().land[x].visitor); App.open('place', { key: k }); clean(); assert.match(find('wall').textContent, /50/); assert.match(find('lure').textContent, /30/)
  rig((s) => { s.sides.me.tokens = 10 }); assert.ok(find('wall').disabled); assert.match(find('wall').textContent, /40 more/); assert.ok(find('lure').disabled)
  rig((s) => { s.sides.me.tokens = 200 }); press('wall'); assert.ok(S().land[k].wall); assert.ok(find('wall').disabled); press('lure'); assert.ok(find('lure').disabled); assert.equal(S().sides.me.tokens, 120)
})

// --- battle.js and night.js ---
const intoFight = (what = 'attack', id) => { const t = target(what); assert.ok(App.act('march', id ?? G().awake('me')[0].id, t.key, what).ok); App.stack = []; App.open('battle'); clean(); return t }
test('battle: three rounds, a tell before the last, and a reason at the end', () => {
  begin(); const t = intoFight(), plan = [...S().creatures[t.foe].plan]; assert.equal(find('close'), null, 'you cannot walk out of a fight'); assert.equal(find('done'), null)
  for (const m of War.MOVES) assert.match(find(`move:${m}`).textContent, new RegExp(UI.MOVE[m]))
  press('move:strike'); assert.ok(!/will not|won.t/i.test(find('tell')?.textContent ?? '')); press('move:block'); const tell = S().fight.tell; assert.ok(find('tell').textContent.includes(UI.MOVE[tell])); assert.notEqual(tell, plan[2])
  press('move:trick'); const f = S().fight; assert.ok(f.done); assert.equal(find('move:strike'), null); assert.ok(text().includes(f.why.decided.replace(/\s+/g, ' '))); if (f.why.instead) assert.ok(text().includes(f.why.instead)); for (const n of f.s.score) assert.ok(text().includes(String(n)))
  press('done'); assert.equal(S().fight, null)
})
test('battle: every round played shows both moves and the points', () => { begin(); intoFight(); press('move:strike'); const r = S().fight.s.rounds[0], shown = find('round:0').textContent; for (const m of r.moves) assert.ok(shown.includes(UI.MOVE[m])); if (r.points) assert.ok(shown.includes(String(r.points))) })
test('battle: winning land leads straight to choosing its guard', () => {
  begin(); const a = G().awake('me')[0]; a.stats = [12, 12, 12, 60]; const t = intoFight('attack', a.id), foe = S().creatures[t.foe]; fightOut(); assert.ok(S().fight.won); assert.match(text(), new RegExp(UI.landName(t.key))); assert.match(text(), new RegExp(UI.species(foe).name))
  press('done'); assert.equal(S().land[t.key].owner, 'me'); assert.equal(top(), 'place'); assert.equal(App.stack.at(-1).args.key, t.key)
})
test('battle: losing says how long the loser rests, and goes back to the map', () => { begin(); const a = G().awake('me').find((c) => c.species !== 'talaria'); a.stats = [1, 1, 1, 0]; intoFight('attack', a.id); fightOut(); assert.equal(S().fight.won, false); assert.match(text(), new RegExp(`day ${a.rested}`)); press('done'); assert.equal(top(), undefined) })
test('battle: a wall that falls is not reported as land taken', () => { begin(); const t = target('attack'); S().land[t.key].wall = true; const a = G().awake('me')[0]; a.stats = [12, 12, 12, 60]; intoFight('attack', a.id); fightOut(); assert.match(text(), /wall/i); assert.ok(!/is yours|you took/i.test(text())); press('done'); assert.equal(top(), undefined) })
test('battle: Signal Hill offers one look a day', () => {
  begin('neon-grid'); const t = intoFight(), move = S().creatures[t.foe].plan[0]; press('peek'); assert.ok(find('tell').textContent.includes(UI.MOVE[move])); assert.ok(!find('peek') || find('peek').disabled)
  begin('canopy'); intoFight(); assert.equal(find('peek'), null)
})
test('battle: a fight is still there after a reload', () => { begin(); intoFight(); press('move:strike'); App.resume(); clean(); assert.equal(top(), 'battle'); assert.equal(S().fight.s.rounds.length, 1) })
test('battle: the moves and the clock sit under the part that could scroll, and three rounds are always drawn', () => {
  begin(); intoFight(); const slots = () => document.querySelectorAll('.bt-slot')
  for (const m of War.MOVES) assert.ok(find(`move:${m}`).closest('.foot'), m)
  assert.match(document.querySelector('.foot .bt-clock').textContent, /no clock/i)
  assert.equal(slots().length, 3); assert.equal(find('round:0'), null); assert.match(document.querySelector('.bt-say, .tip').textContent, /ahead|beats/i)
  press('move:strike'); assert.equal(slots().length, 3); assert.equal(find('round:0'), slots()[0]); assert.equal(find('round:1'), null); assert.match(document.querySelector('.bt-say').textContent, /need more than \d+/i)
  press('move:block'); assert.equal(slots().length, 3); assert.ok(find('round:1')); press('move:trick'); assert.ok(find('round:2')); assert.equal(find('move:strike'), null); assert.equal(document.querySelector('.bt-clock'), null); assert.ok(find('done').closest('.foot'))
})
/** Stands in for the effects module and remembers what was asked of it. */
const recorder = () => { const calls = []; globalThis.FX = { play: (name, box, o = {}) => { calls.push({ name, box, ...o }); return true }, stop: () => calls.push({ name: 'stop' }) }; return calls }
test('battle: each round asks for one effect, aimed at whoever was hit', () => {
  const calls = recorder(), seen = new Set(), SACRED = ['gaja', 'ananta', 'seraph', 'ophan'], stand = (i) => document.querySelector(`.bt-stage .stand.${i ? 'right' : 'left'}`)
  try {
    for (let seed = 1; seed <= 60; seed++) {
      begin(HOMES[seed % 4], seed); const t = target('attack'), a = G().awake('me')[seed % 4]; App.act('march', a.id, t.key, 'attack'); App.stack = []; App.open('battle'); clean()
      for (let i = 0; i < 3; i++) {
        calls.length = 0; press(`move:${War.MOVES[(seed + i * (1 + (seed % 2))) % 3]}`)
        const f = S().fight, r = f.s.rounds[i], w = r.winner, after = i === 2 && f.won && S().creatures[f.foe].owner === 'me'
        assert.equal(calls.length, after ? 2 : 1, `seed ${seed} round ${i}: ${calls.map((c) => c.name)}`)
        const [c, then] = calls
        if (then) { assert.equal(then.name, S().creatures[f.foe].tier === 'crown' ? 'crown' : 'won'); assert.equal(then.next, true); assert.equal(then.target, stand(1)); seen.add('capture') }
        if (w === null) { assert.equal(c.name, 'stop'); seen.add('nobody'); continue }
        const move = r.moves[w], type = War.domainOf(f.s.sides[w].species, move), sacred = SACRED.includes(f.s.sides[1 - w].species)
        const [name, on] = move === 'block' ? ['block', w] : move === 'strike' || sacred ? [`hit.${type}`, 1 - w] : ['trick', 1 - w]
        assert.equal(c.name, name, `seed ${seed} round ${i}`); assert.ok(c.box.matches('.view') && c.box.isConnected); assert.equal(c.target, stand(on)); assert.equal(c.source, stand(1 - on)); if (name === 'trick') assert.equal(c.type, type)
        seen.add(move === 'trick' && sacred ? 'sacred' : move)
      }
    }
    for (const branch of ['strike', 'block', 'trick', 'sacred', 'nobody', 'capture']) assert.ok(seen.has(branch), `never happened: ${branch}`)
  } finally { delete globalThis.FX }
})
test('battle: a new fight puts the keyboard on a move, not on the once-a-day peek', () => {
  begin('neon-grid'); intoFight(); assert.ok(find('peek'), 'this case needs the peek button'); assert.equal(document.activeElement.dataset.key, 'move:strike')
})
test('battle: only a flying hit makes its target wait before flinching', () => {
  const still = Kit.still, strike = (species) => { begin(); const t = target('attack'), a = G().awake('me')[0]; a.species = species; S().creatures[t.foe].plan = ['trick', 'trick', 'block']; intoFight('attack', a.id); press('move:strike'); return document.querySelector('.bt-stage').matches('.shot') }
  try { Kit.still = () => false; assert.equal(strike('filament'), true, 'flame flies'); assert.equal(strike('kraken'), false, 'water does not') } finally { Kit.still = still }
})
test('battle: the creatures react for a moment, unless motion is off', () => {
  const still = Kit.still
  try {
    Kit.still = () => false; begin(); intoFight(); press('move:strike'); const r = S().fight.s.rounds[0], stage = document.querySelector('.bt-stage')
    assert.ok(stage.matches('.hit') && stage.matches(r.winner === null ? '.w-none' : r.winner === 0 ? '.w-left' : '.w-right'), stage.className)
    Kit.still = () => true; press('move:block'); assert.ok(!document.querySelector('.bt-stage').matches('.hit'))
  } finally { Kit.still = still }
})
const sureWin = (tier) => { const a = G().awake('me')[0]; a.stats = [12, 12, 12, 60]; const t = target('attack'); if (tier) S().creatures[t.foe].tier = tier; intoFight('attack', a.id); return t }
test('battle: what you capture is shown as its card, once', () => {
  const calls = recorder()
  try {
    begin(); sureWin(); fightOut(); assert.ok(S().fight.won); const foe = S().creatures[S().fight.foe], reveal = document.querySelector('.bt-reveal')
    assert.ok(reveal.querySelector('.card')); assert.ok(reveal.textContent.includes(`${UI.species(foe).name}`)); assert.match(reveal.textContent, /is yours/i)
    press('card:ok'); assert.equal(find('card:ok'), null); App.render(); assert.equal(find('card:ok'), null); assert.ok(find('done'))
    calls.length = 0; press('done'); assert.equal(S().fight, null); assert.equal(calls[0].name, 'stop')
    begin('canopy', 9); calls.length = 0; sureWin('crown'); fightOut(); assert.equal(calls.at(-1).name, 'crown'); assert.ok(find('card:ok'), 'a new fight shows its own card')
  } finally { delete globalThis.FX }
})
test('battle: no card for a loss, or for a creature there was no room for', () => {
  begin(); const a = G().awake('me').find((c) => c.species !== 'talaria'); a.stats = [1, 1, 1, 0]; intoFight('attack', a.id); fightOut(); assert.equal(find('card:ok'), null); assert.ok(document.querySelector('.bt-stage').matches('.over.lost'))
  begin(); const spare = Object.values(S().creatures).filter((c) => c.place === 'stock' || c.place === 'visit')
  rig(() => { let n = 0; for (const c of spare) { if (G().working('me').length < 6) Object.assign(c, { owner: 'me', place: 'vault' }); else if (n++ < 3) Object.assign(c, { owner: 'me', place: 'display' }) } })
  assert.equal(G().working('me').length, 6); assert.equal(G().shown('me').length, 3); sureWin(); fightOut(); assert.ok(S().fight.won); assert.match(text(), /sold for \d+ Tokens/); assert.equal(find('card:ok'), null)
})
test('night: the report covers points, Tokens and everything done to me', () => {
  let attacked = 0, lost = 0
  for (let seed = 1; seed <= 12; seed++) {
    begin(HOMES[seed % 4], seed); const mine = G().owned('me'); G().land('me').forEach((k, i) => App.game.act('post', mine[i].id, k))
    for (let d = 0; d < 4; d++) {
      App.endDay(); clean(); assert.equal(top(), 'night'); const { before } = App.stack.at(-1).args, t = text()
      for (const x of UI.SIDES) { assert.ok(t.includes(UI.who(x))); assert.ok(t.includes(String(S().sides[x].points))) }
      for (const r of S().report) if (r.rounds && (r.from === 'me')) { attacked++; assert.ok(t.includes(r.why.decided.replace(/\s+/g, ' ')), 'a fight on my land is explained'); if (r.kind === 'take') { lost++; assert.ok(find(`fight:${r.key}`)) } }
      assert.equal(before.day, S().day - 1); press('next'); assert.equal(top(), undefined)
    }
  }
  assert.ok(attacked > 10 && lost > 3, `${attacked} attacks, ${lost} lost`)
})
test('night: the seventh night leads to the ending, and a new season can start', () => {
  begin('canopy', 3, 'easy'); for (let d = 0; d < 7; d++) { App.endDay(); clean(); if (d < 6) press('next') } assert.ok(S().over); press('next'); assert.equal(top(), 'ending')
  const t = text(); for (const x of UI.SIDES) { assert.ok(t.includes(UI.who(x))); assert.ok(t.includes(String(S().sides[x].points))) } assert.equal(App.played(), 1); assert.equal(App.saved(), null); press('again'); assert.equal(App.game, null)
})
test('season: the tab ranks all four sides with points, land and nights played', () => { begin(); App.endDay(); App.stack = []; App.go('season'); clean(); const t = text(); for (const x of UI.SIDES) assert.ok(t.includes(UI.who(x))); assert.match(t, /night/i); App.leave() })

// --- creatures.js, exchange.js and start.js ---
test('creatures: working and display are separate, with how many places are used', () => { begin(); App.go('creatures'); clean(); assert.equal(all('creature:').length, 4); assert.match(text(), /4 of 6/); assert.match(text(), /0 of 3/) })
test('creatures: a card offers exactly what can be done with it', () => {
  begin(); const c = G().owned('me')[0], open = () => { App.stack = []; App.open('creature', { id: c.id }); clean() }
  open(); assert.ok(find('show') && find('to-guard') && find('sell')); assert.ok(!find('recall') && !find('unshow') && !find('unlist') && !find('tonic') && !find('buy'))
  press('show'); assert.equal(c.place, 'display'); assert.ok(!find('to-guard')); press('unshow'); assert.equal(c.place, 'vault')
  App.game.act('post', c.id, G().land('me')[0]); open(); press('recall'); assert.equal(c.place, 'vault'); c.rested = 9; S().sides.me.tokens = 20; open(); assert.ok(find('tonic').disabled); assert.match(find('tonic').textContent, /20 more/); S().sides.me.tokens = 50; open(); press('tonic'); assert.ok(!G().tired(c.id))
})
test('creatures: sending one to guard lists my land and hands it over', () => { begin(); const c = G().owned('me')[1]; App.open('creature', { id: c.id }); press('to-guard'); assert.equal(all('at:').length, 2); press(`at:${G().land('me')[0]}`); assert.equal(top(), 'place'); assert.equal(App.stack.at(-1).args.pick, c.id) })
test('creatures: selling sets a price in steps and says how likely it is', () => {
  begin(); const c = G().owned('me').find((x) => x.tier === 'common'); App.open('creature', { id: c.id }); press('sell'); const first = text(); assert.match(first, /60/); assert.match(first, /57/); press('price:10'); press('price:10'); assert.match(text(), /80/); press('list'); assert.equal(c.place, 'listed'); assert.equal(c.price, 80); assert.match(text(), /80/); press('unlist'); assert.equal(c.place, 'vault')
})
test('creatures: a rival’s creature can be looked at but not touched, and its plan stays secret', () => { begin(); const c = G().owned('vesper').find((x) => x.plan); App.open('creature', { id: c.id }); clean(); for (const k of ['show', 'to-guard', 'sell', 'recall', 'tonic', 'buy']) assert.equal(find(k), null); assert.equal(document.querySelectorAll('.plan').length, 0) })
test('exchange: four for sale, and buying one moves it to me', () => {
  begin(); App.go('exchange'); clean(); assert.equal(all('stock:').length, 4); S().sides.me.tokens = 1000; const c = Object.values(S().creatures).find((x) => x.place === 'stock'); App.render(); press(`stock:${c.id}`); assert.equal(top(), 'creature'); press('buy'); assert.equal(c.owner, 'me'); assert.equal(S().sides.me.tokens, 1000 - UI.price(c))
})
test('exchange: too poor says how much is missing', () => { begin(); S().sides.me.tokens = 5; const c = Object.values(S().creatures).find((x) => x.place === 'stock'); App.open('creature', { id: c.id }); clean(); assert.ok(find('buy').disabled); assert.match(find('buy').textContent, new RegExp(`${c.price - 5} more`)) })
test('exchange: items explain themselves and offer only places they work', () => {
  begin(); S().sides.me.tokens = 200; App.go('exchange'); for (const n of ['lure', 'tonic', 'wall']) assert.ok(find(`item:${n}`)); press('item:wall'); assert.equal(top(), 'item'); assert.equal(all('use:').length, 2); press(`use:${G().land('me')[0]}`); assert.ok(S().land[G().land('me')[0]].wall)
  App.stack = []; App.go('exchange'); press('item:tonic'); assert.equal(all('use:').length, 0); assert.match(text(), /nobody|none|no one/i)
})
test('start: choose a home and rivals, then play; easy comes first until a season is finished', () => {
  App.leave(); clean(); assert.equal(all('home:').length, 4); assert.equal(find('level:easy').getAttribute('aria-pressed'), 'true'); assert.equal(find('resume'), null); press('home:canopy'); press('level:full'); press('begin'); assert.equal(S().sides.me.home, 'canopy'); assert.equal(S().level, 'full'); assert.equal(top(), undefined)
  App.leave(); clean(); press('resume'); assert.equal(S().sides.me.home, 'canopy'); localStorage.setItem('cw-turf-played', '1'); App.leave(); assert.equal(find('level:full').getAttribute('aria-pressed'), 'true')
})
test('start: a season saved under other rules is not offered', () => { begin(); const s = JSON.parse(localStorage.getItem('cw-turf-season')); localStorage.setItem('cw-turf-season', JSON.stringify({ ...s, build: 'old' })); App.leave(); clean(); assert.equal(find('resume'), null) })

// --- all of it together ---
test('season: whole seasons through the buttons alone, reloading every day', () => {
  let taken = 0, hunted = 0
  for (const [i, home] of HOMES.entries()) {
    press(`home:${home}`); press(i % 2 ? 'level:full' : 'level:easy'); press('begin')
    while (!S().over) {
      const day = S().day
      for (let n = 0; n < 3; n++) {
        const best = G().targets('me').flatMap((t) => G().awake('me').map((c) => ({ t, p: G().odds(c.id, t.key, t.what) }))).sort((a, b) => b.p - a.p)[0]; if (!best || best.p < 0.5) break
        press(`terr:${best.t.key}`); press(`open:${best.t.key}`); if (find(`what:${best.t.what}`)) press(`what:${best.t.what}`); press('march')
        if (top() === 'battle') { fightOut([0, 1, 2].map((r) => War.MOVES[(r + day + n) % 3])); if (S().fight.won) best.t.what === 'hunt' ? hunted++ : taken++; press('done') }
        while (top()) { if (top() === 'place' && find('post') && !find('post').disabled && !S().land[App.stack.at(-1).args.key].guard && all('guard:').length) { press(all('guard:')[0].dataset.key); if (!find('post').disabled) press('post') } if (find('close')) press('close'); else break }
      }
      for (const k of G().land('me')) if (!S().land[k].guard && G().owned('me').some((c) => c.place === 'vault')) { press(`terr:${k}`); press(`open:${k}`); const v = all('guard:').find((b) => S().creatures[b.dataset.key.slice(6)].place === 'vault'); press(v.dataset.key); press('post'); while (find('close')) press('close') }
      const before = JSON.stringify(S()); App.resume(); clean(); assert.equal(JSON.stringify(S()), before, 'a reload changes nothing')
      press('end-day'); if (S().day === day && !S().over) press('end-day'); assert.equal(top(), 'night'); press('next')
    }
    assert.equal(top(), 'ending'); press('again')
  }
  assert.ok(taken >= 10 && hunted >= 2, `${taken} taken, ${hunted} hunted`)
})
test('season: Escape closes a window but never a fight', () => { begin(); App.open('place', { key: G().land('me')[0] }); key('Escape'); assert.equal(top(), undefined); const t = target('attack'); App.act('march', G().awake('me')[0].id, t.key, 'attack'); App.render(); key('Escape'); assert.equal(top(), 'battle') })

// --- the quiet exchange (M5.1) ---
const stockOne = (tokens = 1000) => { begin(); App.go('exchange'); S().sides.me.tokens = tokens; App.render(); return Object.values(S().creatures).find((x) => x.place === 'stock') }
const purse = () => document.querySelector('.foot .creatures-purse')
const atSize = (w, h, fn) => { const old = [globalThis.innerWidth, globalThis.innerHeight]; globalThis.innerWidth = w; globalThis.innerHeight = h; try { fn() } finally { [globalThis.innerWidth, globalThis.innerHeight] = old } }

test('quiet: nothing on the market breathes until you open it', () => {
  stockOne()
  const tiles = [...all('stock:')]; assert.equal(tiles.length, 4)
  assert.ok(document.querySelector('.exchange-stock'), 'the two-column grid')
  for (const b of tiles) assert.equal(b.querySelectorAll('canvas[data-alive]').length, 0)
  tiles[0].click(); assert.equal(document.querySelectorAll('.veil canvas[data-alive]').length, 1)
})
test('quiet: buy and your Tokens stay in view under the card', () => {
  const c = stockOne(200); press(`stock:${c.id}`)
  assert.ok(document.querySelector('.foot [data-key="buy"]'), 'buy is in the foot'); assert.ok(!document.querySelector('.scroll [data-key="buy"]'))
  assert.match(purse().textContent, /You have\s*200/)
})
test('quiet: paying says what it cost and drops one coin, once', () => {
  const c = stockOne(1000), cost = c.price; press(`stock:${c.id}`); press('buy')
  assert.equal(c.owner, 'me'); assert.equal(top(), 'creature'); assert.equal(find('buy'), null)
  assert.match(purse().textContent, new RegExp(`Paid ${cost}\\..*You have\\s*${1000 - cost}`))
  assert.ok(purse().matches('.exchange-paid'))
  App.render(); assert.ok(!purse().matches('.exchange-paid'), 'the coin does not drop again on a redraw'); assert.match(purse().textContent, /Paid/)
})
test('quiet: a creature you just bought is not said to have marched', () => {
  const c = stockOne(); press(`stock:${c.id}`); press('buy'); assert.match(document.querySelector('.creatures-doing').textContent, /Ready tomorrow/); assert.doesNotMatch(text(), /Marched today/)
})
test('quiet: a creature of yours has no purse and no foot', () => {
  begin(); App.open('creature', { id: G().owned('me')[0].id }); assert.equal(document.querySelector('.foot'), null)
})
test('quiet: the card fits the screen it is on, and does not jump after buying', () => {
  for (const [w, h, s] of [[390, 844, 3], [375, 667, 2.5], [320, 568, 2], [375, 548, 2], [340, 800, 2.5]]) atSize(w, h, () => {
    const c = stockOne(); press(`stock:${c.id}`)
    const zoom = () => document.querySelector('.veil .card').style.cssText // what Kit.h sets; the stand-in has no style attribute
    assert.equal(zoom(), `--s:${s}`, `${w}x${h}`); press('buy'); assert.equal(zoom(), `--s:${s}`)
  })
})
test('quiet: using an item drops the coin into the counter at the top, once', () => {
  stockOne(200); press('item:wall'); press(`use:${G().land('me')[0]}`)
  const top_ = () => document.querySelector('.top .purse')
  assert.equal(S().sides.me.tokens, 150); assert.ok(top_().matches('.exchange-paid'))
  App.render(); assert.ok(!top_().matches('.exchange-paid'))
})
