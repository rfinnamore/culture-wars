// Presses the real buttons of the wizard's home in a stand-in browser. Usage: node --test prototypes/tower/test_tower.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { beforeEach, test } from 'node:test'
import vm from 'node:vm'
import { install } from '../turf/ui/dom.mjs'
import { MODE, SCRIPTS, globals } from './build.mjs'

install(); Object.assign(globalThis, globals()); vm.runInThisContext(MODE)
for (const url of SCRIPTS) vm.runInThisContext(readFileSync(url, 'utf8'), { filename: url.pathname })
const { App, UI } = globalThis, HOMES = ['neon-grid', 'geothermal', 'canopy', 'solar-dunes']
const find = (k) => document.querySelector(`[data-key="${k}"]`), all = (s) => document.querySelectorAll(`[data-key^="${s}"]`), text = () => document.body.textContent.replace(/\s+/g, ' ')
const clean = () => { const bad = text().match(/.{0,40}(undefined|NaN|\[object|null|=>).{0,20}/); assert.ok(!bad, bad?.[0]); for (const b of document.querySelectorAll('button')) assert.ok((b.textContent + (b.getAttribute('aria-label') ?? '')).trim(), `no name: ${b.getAttribute('data-key')}`) }
const press = (k) => { const b = find(k); assert.ok(b, `no button "${k}" in: ${text().slice(0, 400)}`); assert.ok(!b.disabled, `"${k}" is disabled: ${b.textContent}`); assert.ok(!b.blocked(), `"${k}" is behind a window`); b.click(); clean() }
const S = () => App.game.state, G = () => App.game.get, me = () => S().sides.me, top = () => App.stack.at(-1)?.name
const begin = (home = 'canopy', seed = 11, level = 'full') => { App.begin({ home, seed, level }); clean() }
const rig = (fn) => { fn(S()); App.render(); clean() }, free = () => G().owned('me').filter((c) => c.place === 'vault' && !G().away(c.id) && !c.marched)
const quiet = (fn) => { const keep = globalThis.TurfBot.turn; globalThis.TurfBot.turn = () => {}; try { fn() } finally { globalThis.TurfBot.turn = keep } }
const night = () => { press('tab:home'); press('end-day'); if (top() !== 'night') press('end-day'); assert.equal(top(), 'night') }
beforeEach(() => { let n = 1; Math.random = () => (n = (n * 48271) % 2147483647) / 2147483647; localStorage.clear(); App.use(null); App.ui = { tab: 'home' }; App.leave() })

/** Signs in as a new player and picks a companion. */
/** Picks one of the five on the title screen and goes in. */
const go = (slot) => { press(`slot:${slot}`); press('play') }
const join = (home = 'canopy', slot = 1, name = 'Ryan') => { App.render(); go(slot); const el = find('you'); el.value = name; el.dispatchEvent({ type: 'input', target: el }); press('ashore'); press(`pal:${home}`); press('take-pal') }
const { Lesson, Door } = globalThis, BEAT = { strike: 'block', block: 'trick', trick: 'strike' }
/** One tap by somebody who only does what the lesson says. pick(round, plan): the move when it doesn't say. */
const tapOn = (pick) => {
  const now = Lesson.now(), f = S()?.fight
  if (find('graduate')) return press('graduate')
  if (now?.key) { assert.ok(find(typeof now.key === 'function' ? now.key() : now.key), `step ${Lesson.ch}.${Lesson.i} points at nothing: ${typeof now.key === 'function' ? now.key() : now.key}`); find('lesson:go').click(); return clean() }
  if (f && !f.done) return press(`move:${pick(f.s.rounds.length, S().creatures[f.foe].plan)}`)
  if (find('card:ok')) return press('card:ok')
  if (f?.done) return press('done')
  if (now.free) { if (find('name:0')) return press('name:0'); for (const k of ['add:sulphur', 'add:sulphur', 'add:salt']) press(k); return press('brew') }
  find('lesson:next').click(); clean()
}
const finishLesson = (pick = (r, plan) => BEAT[plan[r]]) => { let n = 0; while (Lesson.on) { assert.ok(n++ < 90, `stuck at ${Lesson.ch}.${Lesson.i}`); tapOn(pick) } return n }

test('a new player: sign in, name, robe, companion, lesson, then a real season with that companion', () => {
  for (const home of HOMES) {
    localStorage.clear(); App.leave(); join(home); assert.equal(Lesson.on, true); assert.equal(App.saved(), null, 'the lesson is never a saved season'); const taps = finishLesson(); assert.ok(taps < 60, `${taps} taps`)
    const own = G().owned('me'), pal = own.filter((c) => c.pal); assert.equal(pal.length, 1); assert.equal(pal[0].name, Door.PALS[home][1]); assert.equal(own.length, 6); assert.equal(me().tokens, 60); assert.equal(me().flasks.length, 0); assert.ok(Object.values(me().bag).every((n) => n === 0)); assert.equal(S().day, 1); assert.equal(S().sides.me.home, home); assert.equal(S().level, 'easy'); assert.ok(App.saved())
  }
})
test('sign-in: a name has to be a name', () => { App.render(); go(1); press('ashore'); assert.match(text(), /2 to 16/); const el = find('you'); for (const bad of ['x', '<b>a</b>', 'a'.repeat(17)]) { el.value = bad; el.dispatchEvent({ type: 'input', target: el }); press('ashore'); assert.equal(Door.player(), null) } assert.ok(!find('take-pal')) })
test('lesson: the first fight can’t be lost, whatever the last move is, with any companion', () => { for (const home of HOMES) for (const lastMove of ['strike', 'block', 'trick']) { localStorage.clear(); App.leave(); join(home); let n = 0; while (Lesson.ch === 0 && n++ < 30) { if (S().fight?.done) assert.equal(S().fight.won, true, `${home} ${lastMove}`); tapOn(() => lastMove) } assert.equal(Lesson.ch, 1) } })
test('lesson: losing the second fight starts it again, and it can still be won', () => { for (const home of HOMES) { localStorage.clear(); App.leave(); join(home); let lost = 0, fights = 0; const n = finishLesson((r, plan) => { if (Lesson.ch !== 1) return BEAT[plan[r]]; if (r === 0) fights++; if (fights > 2) return BEAT[plan[r]]; lost++; return { strike: 'trick', trick: 'block', block: 'strike' }[plan[r]] }); assert.ok(lost >= 6, `${home}: ${lost}`); assert.ok(n < 90) } })
test('lesson: skipping at any step starts the same real season', () => { for (let steps = 0; steps < 34; steps++) { localStorage.clear(); App.leave(); join('geothermal'); for (let i = 0; i < steps && Lesson.on; i++) tapOn((r, plan) => BEAT[plan[r]]); if (!Lesson.on) break; find('lesson:skip').click(); clean(); assert.equal(Lesson.on, false); assert.equal(G().owned('me').length, 6); assert.equal(me().tokens, 60); assert.equal(S().day, 1); assert.equal(UI.guest, null); press('go:farm'); press('close') } })
test('lesson: a reload carries on at the same chapter', () => { join('neon-grid'); for (let ch = 0; ch < 6; ch++) { Door.save({ lesson: ch }); App.leave(); assert.equal(Lesson.on, false); press('play'); assert.equal(Lesson.ch, ch); let n = 0; const at = Lesson.ch; while (Lesson.on && Lesson.ch === at && n++ < 40) tapOn((r, plan) => BEAT[plan[r]]); assert.ok(n < 40, `chapter ${ch}`) } })
test('lesson: playing it again later gives nothing and goes back to the season', () => { join('canopy'); finishLesson(); press('go:farm'); press('send'); press('close'); const was = JSON.stringify(S()); press('tab:season'); press('lesson:again'); assert.equal(Lesson.on, true); finishLesson(); assert.equal(JSON.stringify(S()), was) })
test('first season: nobody has touched anything before the player does', () => { join('canopy'); find('lesson:skip').click(); const p = Door.player(); for (let seed = 1; seed <= 60; seed++) { App.begin({ seed, home: p.home, level: 'easy', rules: { ...globalThis.MODE.rules, calm: true, craft: { pal: p.pal } } }); assert.equal(G().owned('me').length, 6); assert.equal(G().land('me').length, 2); assert.equal(S().acted.length, 0) } })
test('a window that can’t save still plays from the front door to a real season', () => {
  const keep = globalThis.localStorage, denied = () => { throw new Error('denied') }
  try {
    for (const broken of [null, { getItem: denied, setItem: denied, removeItem: denied, clear() {} }, { getItem: () => null, setItem: denied, removeItem() {}, clear() {} }]) {
      globalThis.localStorage = broken; for (const x of [1, 2, 3, 4, 5]) App.wipe(x, 'cw-tower-player')
      App.ui = { tab: 'home' }; App.leave(); assert.match(text(), /can’t save/); join('canopy'); assert.equal(Lesson.on, true); finishLesson(); assert.equal(G().owned('me').find((c) => c.pal).name, 'Moss'); press('go:farm'); press('hint:farm'); press('close')
      const was = JSON.stringify(S()); App.leave(); press('play'); assert.equal(JSON.stringify(S()), was)
    }
  } finally { globalThis.localStorage = keep; for (const x of [1, 2, 3, 4, 5]) App.wipe(x, 'cw-tower-player') }
})
test('five profiles: each friend has their own season, and erasing one leaves the others alone', () => {
  const was = {}; HOMES.forEach((home, i) => { App.leave(); join(home, i + 1, `Friend ${i + 1}`); find('lesson:skip').click(); for (let d = 0; d < i; d++) { night(); press('next') } was[i + 1] = JSON.stringify(S()) })
  App.leave(); assert.equal(document.querySelectorAll('.title-spot').length, 5); for (const n of [1, 2, 3, 4]) assert.ok(text().includes(`Friend ${n}`)); assert.match(text(), /Day 4 with/); press('slot:5'); assert.match(text(), /This robe is free/); assert.ok(!find('wipe'))
  for (const x of [3, 1, 4, 2]) { go(x); assert.equal(JSON.stringify(S()), was[x]); assert.equal(Door.player().name, `Friend ${x}`); App.leave() }
  press('slot:2'); press('wipe'); assert.match(text(), /Sure\? Erase Friend 2/); press('slot:1'); press('slot:2'); assert.doesNotMatch(text(), /Sure/); press('wipe'); press('wipe'); assert.doesNotMatch(text(), /Friend 2/); assert.match(text(), /This robe is free/); go(3); assert.equal(JSON.stringify(S()), was[3])
  App.leave(); assert.equal(find('slot:3').getAttribute('aria-pressed'), 'true', 'whoever played last is picked')
})
test('somebody who stops half way through joining picks up there', () => { App.render(); go(4); press('back'); assert.ok(find('play')); go(4); const el = find('you'); el.value = 'Sam'; el.dispatchEvent({ type: 'input', target: el }); press('ashore'); press('back'); assert.match(text(), /Sam/); assert.match(text(), /Just arrived/); press('play'); assert.ok(find('take-pal')) })
test('no style name on this page takes over one of the shared screens', () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8'), bare = (css) => new Set([...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?:^|[},])\s*\.([\w-]+)\s*(?=[{,])/g)].map((m) => m[1]))
  const mine = bare(read('tower.css')), inside = new Set([...['ui.css', 'battle.css', 'place.css', 'night.css', 'creatures.css', 'exchange.css'].map((f) => read(`../turf/ui/${f}`)).join('\n').matchAll(/\.([\w-]+)/g)].map((m) => m[1]))
  assert.deepEqual([...mine].filter((x) => inside.has(x) && !['toasts'].includes(x)), [])
})
test('places explain themselves once, and again when asked', () => { begin(); press('go:lake'); assert.ok(find('hint:lake')); press('hint:lake'); assert.ok(!find('hint:lake')); press('close'); press('go:lake'); assert.ok(!find('hint:lake')); press('ask:lake'); assert.ok(find('hint:lake')) })
test('every place in the sketch opens, and the road leads to the map', () => { begin(); for (const p of ['lake', 'forest', 'lab', 'apothecary', 'farm']) { press(`go:${p}`); assert.equal(top(), p); press('close') } press('go:war'); assert.equal(App.ui.tab, 'map') })
test('farm: who I send stands there, brings its own material home, and the night says so', () => {
  begin(); press('go:farm'); const id = all('pick:')[0].dataset.key.slice(5), kind = G().kind(id); press(`pick:${id}`); press('send'); assert.ok(G().away(id)); assert.ok(!find(`pick:${id}`)); assert.ok(document.querySelector('.tw-at canvas')); press('close')
  quiet(night); assert.equal(me().bag[kind], 2); assert.match(text(), /\+2 from /)
})
test('trips run out, with the reason on the button', () => { begin(); press('go:farm'); press('send'); press('send'); if (find('send')) { assert.ok(find('send').disabled); assert.match(find('send').textContent, /No trips left/) } assert.match(text(), /Trips 0/) })
test('forest: only creatures that are awake, and what follows home is mine', () => {
  begin(); const [a, b] = free(); rig(() => { b.rested = 5; S().rules.craft.forest.find = 100 }); press('go:forest'); assert.ok(!find(`pick:${b.id}`)); press(`pick:${a.id}`); press('send'); const n = G().owned('me').length; quiet(() => { press('close'); night() }); assert.equal(G().owned('me').length, n + 1); assert.match(text(), /came home too/)
})
test('lake: tired today, ready tomorrow', () => { begin(); press('go:lake'); assert.match(text(), /Nobody needs it today/); press('close'); const [a] = free(); rig(() => { a.rested = 5 }); press('go:lake'); press(`pick:${a.id}`); press('send'); press('close'); quiet(night); assert.equal(G().tired(a.id), false); assert.match(text(), /is rested/) })
test('lab: fill two flasks and brew; the wrong pair makes nothing; a flask can be emptied', () => {
  begin(); rig(() => Object.assign(me().bag, { sap: 2, salt: 1, sulphur: 1 })); press('go:lab'); assert.ok(find('brew').disabled); press('add:sulphur'); press('add:salt'); assert.match(text(), /Never tried/); assert.match(find('brew').textContent, /Mix it and see/); press('flask:0'); press('add:sap'); assert.match(text(), /Tonic. Wakes a tired creature/); press('brew')
  assert.deepEqual([me().bag.tonic, me().bag.sap, me().bag.salt, me().bag.sulphur], [1, 1, 0, 1]); assert.match(text(), /You made a Tonic/); assert.ok(find('add:salt').disabled)
})
test('lab: one material can’t fill both flasks unless there are two of it', () => { begin(); rig(() => { me().bag.sap = 1 }); press('go:lab'); press('add:sap'); assert.ok(find('add:sap').disabled) })
const KIND = ['quicksilver', 'sulphur', 'sap', 'salt'], MIXES = () => KIND.flatMap((a, i) => KIND.slice(i).flatMap((b, j) => [[a, b], ...KIND.slice(i + j).map((c) => [a, b, c])])).filter((m) => m.length > 2 || !Object.values(S().rules.craft.recipes).some((r) => r.slice().sort().join() === m.slice().sort().join()))
/** Mixes by hand until something glows. */
const discover = () => { let flat = 0; for (const m of MIXES()) { for (const k of m) press(`add:${k}`); press('brew'); if (/It glows/.test(text())) return { m, flat }; flat++; assert.match(text(), /Flat. Not that one/) } assert.fail('found nothing') }
test('lab: a secret potion is found by trying, named by me, kept in my book and made again', () => {
  begin(); rig(() => { for (const k of KIND) me().bag[k] = 99 }); press('go:lab'); const { m, flat } = discover(); assert.match(text(), /Name it/); const what = me().flasks[0].what
  press('name:1'); const name = S().names[what].name; assert.ok(text().includes(name)); press('lab:book'); assert.equal(document.querySelectorAll('.tw-flat span[role]').length, flat); press(`secret:${m.slice().sort().join('+')}`); assert.match(find('brew').textContent, new RegExp(`Brew ${name}`)); press('brew'); assert.equal(me().flasks.length, 2); if (flat) { const dull = Object.entries(me().book).find(([, v]) => !v)[0].split('+'); for (const k of dull) press(`add:${k}`); assert.ok(find('brew').disabled) }
})
test('lab: my own name for it, and a bad one is refused in words', () => { begin(); rig(() => { for (const k of KIND) me().bag[k] = 99 }); press('go:lab'); discover(); const type = (v) => { const el = find('name-text'); el.value = v; el.dispatchEvent({ type: 'input', target: el }) }; type('<b>'); press('name-own'); assert.match(text(), /3 to 18 letters/); type('Ryan’s Ruin'.replace('’', "'")); press('name-own'); assert.equal(Object.values(S().names)[0].name, "Ryan's Ruin") })
test('lab: a helper stands there and signs the flask; the flask is given to somebody and does its bit', () => {
  begin(); const [a, b] = free(); rig(() => { Object.assign(me().bag, { sap: 1, salt: 1 }); b.rested = 5 }); press('go:lab'); press('helper'); press(`help:${a.id}`); press('help'); assert.ok(!all('help:').length); assert.match(text(), /Helping/); press('lab:book'); press('recipe:tonic'); press('brew'); press('lab:shelf'); assert.ok(text().includes(`“${a.name}”`)); const f = me().flasks[0]; f.by.touch = { attack: 3 }; App.render(); press(`bottle:${f.id}`); press(`give:${b.id}`); assert.equal(G().tired(b.id), false); assert.equal(b.boost.attack, 3); assert.equal(top(), 'lab'); press('close'); App.open('creature', { id: b.id }); clean(); assert.match(text(), /Next: attack \+3/)
})
test('Apothecary: signed and secret flasks are sold and bought with their maker’s name', () => {
  begin(); const by = { name: 'Old Moss', species: 'hart', tier: 'rare', kind: 'sap', touch: { farm: 1 } }; rig((s) => { me().tokens = 200; me().flasks.push({ id: 'A', what: 'tonic', by }); s.names.brave = { by: 'vesper', name: 'Pale Moth', day: 1 }; s.offers.push({ id: 'V', seller: 'vesper', good: 'brave', price: 45, day: 1, flask: { id: 'B', what: 'brave', by } }) })
  press('go:apothecary'); assert.match(text(), /Pale Moth/); assert.match(text(), /Old Moss/); press('offer:V'); press('take'); assert.equal(me().flasks.length, 2); press('shop:sell'); press('sell:A'); press('offer'); assert.equal(S().offers.at(-1).flask.id, 'A'); press(`back:${S().offers.at(-1).id}`); assert.equal(me().flasks.length, 2)
  press('close'); press('go:lab'); press('lab:shelf'); press('bottle:B'); const c = all('give:')[0].dataset.key.slice(5); press(`give:${c}`); assert.equal(S().creatures[c].boost.attack, 6); assert.equal(S().creatures[c].boost.farm, 1)
})
test('nothing on screen or in the save gives a recipe away', () => { begin(); press('go:lab'); assert.doesNotMatch(JSON.stringify(S()), /\+(salt|sap|sulphur)/); assert.doesNotMatch(document.body.textContent, /bloom|scent|brave|renown/) })
test('lab: a known tower brews two, chosen once', () => { begin(); rig(() => Object.assign(me().bag, { sap: 1, salt: 1 })); press('go:lab'); press('lab:shelf'); press('master:tonic'); press('master'); assert.ok(!find('master:ward')); press('lab:book'); press('recipe:tonic'); assert.match(find('brew').textContent, /Brew 2 Tonics/); press('brew'); assert.equal(me().bag.tonic, 2) })
test('potions are used from the lab, from a creature and from a land, and cost no Tokens', () => {
  begin(); const [a, b] = free(), land = G().land('me'), before = me().tokens; rig(() => { a.rested = 4; Object.assign(me().bag, { tonic: 1, ward: 2, lure: 1 }) }); press('go:lab'); press('lab:shelf'); press('use:tonic'); press(`use:${a.id}`); assert.equal(G().tired(a.id), false); press('use:ward'); press(`use:${land[0]}`); assert.equal(S().land[land[0]].wall, true); press('close')
  App.open('place', { key: land[1] }); clean(); assert.match(find('wall').textContent, /Use a Ward · 1/); press('wall'); assert.equal(me().bag.ward, 0); press('close'); rig(() => { b.rested = 4 }); App.open('creature', { id: b.id }); clean(); assert.ok(find('tonic').disabled); assert.match(find('tonic').textContent, /Brew one in the Lab/); assert.equal(me().tokens, before)
})
test('Apothecary: buy what I lack', () => { begin(); rig((s) => { s.offers = [{ id: 'q', seller: 'vesper', good: 'ward', price: 50, day: 1 }, { id: 'z', seller: 'marrow', good: 'tonic', price: 70, day: 1 }] }); press('go:apothecary'); press('offer:z'); assert.ok(find('take').disabled); assert.match(find('take').textContent, /10 Tokens short/); press('offer:q'); press('take'); assert.equal(me().bag.ward, 1); assert.equal(me().tokens, 10); assert.ok(!find('offer:q')) })
test('Apothecary: sell what I made, change the price within limits, take it back', () => {
  begin(); rig(() => { me().bag.tonic = 2 }); press('go:apothecary'); press('shop:sell'); press('sell:tonic'); press('more'); press('offer'); assert.equal(S().offers.find((o) => o.seller === 'me').price, 45); for (let i = 0; i < 20 && !find('less').disabled; i++) press('less'); press('offer'); assert.equal(S().offers.filter((o) => o.seller === 'me').at(-1).price, 20)
  assert.equal(me().bag.tonic, 0); press(all('back:')[0].dataset.key); assert.equal(me().bag.tonic, 1)
})
test('Apothecary: a rival buys from me and the night says who', () => { begin(); rig((s) => { s.offers = [{ id: 'mine', seller: 'me', good: 'sap', price: 10, day: 1 }] }); const keep = globalThis.TurfBot.turn; let once = true; globalThis.TurfBot.turn = (g, side) => { if (once && side !== 'me') { once = false; g.play(side, 'take', 'mine') } }; try { night() } finally { globalThis.TurfBot.turn = keep } assert.match(text(), /paid 10 for your sap/) })
test('creatures can still be bought, and the vault counts to 25', () => { begin(); rig(() => { me().tokens = 900 }); press('go:apothecary'); press('shop:creatures'); press(all('stock:')[0].dataset.key); press('buy'); press('close'); press('close'); press('tab:creatures'); assert.match(text(), /7 of 25/); assert.ok(document.querySelectorAll('.creatures-empty').length <= 3) })
test('whoever is out can’t be put on guard, sold or shown, and says where it is', () => { begin(); press('go:farm'); const id = all('pick:')[0].dataset.key.slice(5); press(`pick:${id}`); press('send'); press('close'); App.open('creature', { id }); clean(); for (const k of ['to-guard', 'sell', 'show', 'tonic']) assert.ok(!find(k), k); assert.match(text(), /on the farm/); App.stack = []; App.open('place', { key: G().land('me')[0] }); clean(); assert.ok(!find(`guard:${id}`)) })
test('land says what it gives, and the Great Work adds up', () => { for (const home of HOMES) { begin(home); App.open('place', { key: G().land('me')[0] }); clean(); assert.match(text(), /Gives/); press('close'); press('tab:season'); assert.match(text(), /Your Great Work/) } })
test('what tonight promises is what the night adds, for everybody', () => { begin('geothermal'); quiet(() => { for (let d = 0; d < 3; d++) { const want = UI.SIDES.map((x) => S().sides[x].points + UI.tonight(x)); night(); assert.deepEqual(UI.SIDES.map((x) => S().sides[x].points), want); press('next') } }) })
test('a saved season comes back exactly', () => { begin('solar-dunes'); press('go:farm'); press('send'); press('close'); night(); press('next'); rig(() => {}); const was = JSON.stringify(S()); App.leave(); App.resume(); assert.equal(JSON.stringify(S()), was) })
test('whole seasons by pressing whatever can be pressed', () => {
  let seed = 5; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n, seen = new Set()
  for (const home of HOMES) {
    begin(home, 40 + rnd(50), rnd(2) ? 'easy' : 'full'); let steps = 0; rig((x) => { Object.assign(me().bag, { sap: 6, salt: 6, sulphur: 6, quicksilver: 6 }); x.names.brave = { by: 'vesper', name: 'Pale Moth', day: 1 }; for (const id of ['r1', 'r2', 'r3']) me().flasks.push({ id, what: 'brave', by: null }) })
    while (!S().over && steps++ < 1500) { const list = document.querySelectorAll('button').filter((b) => !b.disabled && !b.blocked() && !['leave', 'score', 'lesson:again'].includes(b.dataset.key) && !b.dataset.key.startsWith('lesson:')), b = list[rnd(list.length)]; seen.add(b.dataset.key.split(':')[0]); b.click(); clean() }
    while (!S().over) { while (S().fight) { const m = find('move:strike') || find('card:ok') || find('done'); m.click() } App.stack = []; App.render(); night(); if (!S().over) press('next') }
    clean(); for (const [x, v] of Object.entries(S().sides)) assert.equal(v.tokens, 60 + Object.values(S().books[x]).reduce((a, q) => a + q, 0)); assert.ok(Object.values(me().bag).every((n) => n >= 0))
  }
  for (const k of ['go', 'send', 'add', 'brew', 'help', 'bottle', 'shop', 'sell', 'offer', 'march', 'move', 'post', 'end-day']) assert.ok(seen.has(k), `never pressed ${k}`)
})
