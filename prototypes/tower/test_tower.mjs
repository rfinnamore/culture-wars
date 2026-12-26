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
beforeEach(() => { let n = 1; Math.random = () => (n = (n * 48271) % 2147483647) / 2147483647; localStorage.clear(); App.leave() })

test('the front page says what each home gives, and starts at home', () => { App.render(); for (const w of ['quicksilver', 'sulphur', 'sap', 'salt']) assert.match(text(), new RegExp(`Gives ${w}`)); press('home:geothermal'); press('begin'); assert.equal(App.ui.tab, 'home'); assert.equal(S().rules.craft.room, 25); assert.equal(G().owned('me').length, 6) })
test('every place in the sketch opens, and the road leads to the map', () => { begin(); for (const p of ['lake', 'forest', 'lab', 'apothecary', 'farm']) { press(`go:${p}`); assert.equal(top(), p); press('close') } press('go:war'); assert.equal(App.ui.tab, 'map') })
test('farm: who I send stands there, brings its own material home, and the night says so', () => {
  begin(); press('go:farm'); const id = all('pick:')[0].dataset.key.slice(5), kind = G().kind(id); press(`pick:${id}`); press('send'); assert.ok(G().away(id)); assert.match(text(), /Here today/); assert.ok(!find(`pick:${id}`)); press('close'); assert.match(find('go:farm').textContent, /1 here/)
  quiet(night); assert.equal(me().bag[kind], 2); assert.match(text(), new RegExp(`brought 2 ${kind} from the farm`))
})
test('trips run out, with the reason on the button', () => { begin(); press('go:farm'); press('send'); press('send'); if (find('send')) { assert.ok(find('send').disabled); assert.match(find('send').textContent, /No trips left/) } assert.match(text(), /No trips left today/) })
test('forest: only creatures that are awake, and what follows home is mine', () => {
  begin(); const [a, b] = free(); rig(() => { b.rested = 5; S().rules.craft.forest.find = 100 }); press('go:forest'); assert.ok(!find(`pick:${b.id}`)); press(`pick:${a.id}`); press('send'); const n = G().owned('me').length; quiet(() => { press('close'); night() }); assert.equal(G().owned('me').length, n + 1); assert.match(text(), /followed it home. It is yours/)
})
test('lake: tired today, ready tomorrow', () => { begin(); press('go:lake'); assert.match(text(), /Nobody needs it/); press('close'); const [a] = free(); rig(() => { a.rested = 5 }); press('go:lake'); press(`pick:${a.id}`); press('send'); press('close'); quiet(night); assert.equal(G().tired(a.id), false); assert.match(text(), /ready again/) })
test('lab: fill two flasks and brew; the wrong pair makes nothing; a flask can be emptied', () => {
  begin(); rig(() => Object.assign(me().bag, { sap: 2, salt: 1, sulphur: 1 })); press('go:lab'); assert.ok(find('brew').disabled); press('add:sulphur'); press('add:salt'); assert.match(text(), /never tried this/); assert.match(find('brew').textContent, /Mix it and see/); press('flask:0'); press('add:sap'); assert.match(text(), /make a Tonic/); press('brew')
  assert.deepEqual([me().bag.tonic, me().bag.sap, me().bag.salt, me().bag.sulphur], [1, 1, 0, 1]); assert.match(text(), /You brewed a Tonic/); assert.ok(find('add:salt').disabled)
})
test('lab: one material can’t fill both flasks unless there are two of it', () => { begin(); rig(() => { me().bag.sap = 1 }); press('go:lab'); press('add:sap'); assert.ok(find('add:sap').disabled) })
const KIND = ['quicksilver', 'sulphur', 'sap', 'salt'], MIXES = () => KIND.flatMap((a, i) => KIND.slice(i).flatMap((b, j) => [[a, b], ...KIND.slice(i + j).map((c) => [a, b, c])])).filter((m) => m.length > 2 || !Object.values(S().rules.craft.recipes).some((r) => r.slice().sort().join() === m.slice().sort().join()))
/** Mixes by hand until something glows. */
const discover = () => { let flat = 0; for (const m of MIXES()) { for (const k of m) press(`add:${k}`); press('brew'); if (/It glows/.test(text())) return { m, flat }; flat++; assert.match(text(), /goes flat/) } assert.fail('found nothing') }
test('lab: a secret potion is found by trying, named by me, kept in my book and made again', () => {
  begin(); rig(() => { for (const k of KIND) me().bag[k] = 99 }); press('go:lab'); assert.match(text(), /potions nobody will tell you about/); const { m, flat } = discover(); assert.match(text(), /Name it/); assert.equal(document.querySelectorAll('.tw-flat span[role]').length, flat); const what = me().flasks[0].what
  press('name:1'); const name = S().names[what].name; assert.ok(text().includes(name)); press(`secret:${m.slice().sort().join('+')}`); assert.match(find('brew').textContent, new RegExp(`Brew ${name}`)); press('brew'); assert.equal(me().flasks.length, 2); if (flat) { const dull = Object.entries(me().book).find(([, v]) => !v)[0].split('+'); for (const k of dull) press(`add:${k}`); assert.ok(find('brew').disabled) }
})
test('lab: my own name for it, and a bad one is refused in words', () => { begin(); rig(() => { for (const k of KIND) me().bag[k] = 99 }); press('go:lab'); discover(); const type = (v) => { const el = find('name-text'); el.value = v; el.dispatchEvent({ type: 'input', target: el }) }; type('<b>'); press('name-own'); assert.match(text(), /3 to 18 letters/); type('Ryan’s Ruin'.replace('’', "'")); press('name-own'); assert.equal(Object.values(S().names)[0].name, "Ryan's Ruin") })
test('lab: a helper stands there and signs the flask; the flask is given to somebody and does its bit', () => {
  begin(); const [a, b] = free(); rig(() => { Object.assign(me().bag, { sap: 1, salt: 1 }); b.rested = 5 }); press('go:lab'); press(`help:${a.id}`); press('help'); assert.ok(!all('help:').length); assert.match(text(), /is helping today/); press('recipe:tonic'); press('brew'); assert.match(text(), new RegExp(`Made by “${a.name}”`)); const f = me().flasks[0]; f.by.touch = { attack: 3 }; press(`bottle:${f.id}`); press(`give:${b.id}`); assert.equal(G().tired(b.id), false); assert.equal(b.boost.attack, 3); assert.equal(top(), 'lab'); press('close'); App.open('creature', { id: b.id }); clean(); assert.match(text(), /next attack starts 3 closer/)
})
test('Apothecary: signed and secret flasks are sold and bought with their maker’s name', () => {
  begin(); const by = { name: 'Old Moss', species: 'hart', tier: 'rare', kind: 'sap', touch: { farm: 1 } }; rig((s) => { me().tokens = 200; me().flasks.push({ id: 'A', what: 'tonic', by }); s.names.brave = { by: 'vesper', name: 'Pale Moth', day: 1 }; s.offers.push({ id: 'V', seller: 'vesper', good: 'brave', price: 45, day: 1, flask: { id: 'B', what: 'brave', by } }) })
  press('go:apothecary'); assert.match(text(), /Pale Moth/); assert.match(text(), /Old Moss/); press('offer:V'); press('take'); assert.equal(me().flasks.length, 2); press('shop:sell'); press('sell:A'); press('offer'); assert.equal(S().offers.at(-1).flask.id, 'A'); press(`back:${S().offers.at(-1).id}`); assert.equal(me().flasks.length, 2)
  press('close'); press('go:lab'); press('bottle:B'); const c = all('give:')[0].dataset.key.slice(5); press(`give:${c}`); assert.equal(S().creatures[c].boost.attack, 6); assert.equal(S().creatures[c].boost.farm, 1)
})
test('nothing on screen or in the save gives a recipe away', () => { begin(); press('go:lab'); assert.doesNotMatch(JSON.stringify(S()), /\+(salt|sap|sulphur)/); assert.doesNotMatch(document.body.textContent, /bloom|scent|brave|renown/) })
test('lab: a known tower brews two, chosen once', () => { begin(); rig(() => Object.assign(me().bag, { sap: 1, salt: 1 })); press('go:lab'); press('master:tonic'); press('master'); assert.ok(!find('master:ward')); press('recipe:tonic'); assert.match(find('brew').textContent, /Brew 2 Tonics/); press('brew'); assert.equal(me().bag.tonic, 2) })
test('potions are used from the lab, from a creature and from a land, and cost no Tokens', () => {
  begin(); const [a, b] = free(), land = G().land('me'), before = me().tokens; rig(() => { a.rested = 4; Object.assign(me().bag, { tonic: 1, ward: 2, lure: 1 }) }); press('go:lab'); press('use:tonic'); press(`use:${a.id}`); assert.equal(G().tired(a.id), false); press('use:ward'); press(`use:${land[0]}`); assert.equal(S().land[land[0]].wall, true); press('close')
  App.open('place', { key: land[1] }); clean(); assert.match(find('wall').textContent, /Use a Ward · 1/); press('wall'); assert.equal(me().bag.ward, 0); press('close'); rig(() => { b.rested = 4 }); App.open('creature', { id: b.id }); clean(); assert.ok(find('tonic').disabled); assert.match(find('tonic').textContent, /Brew a Tonic/); assert.equal(me().tokens, before)
})
test('Apothecary: buy what I lack', () => { begin(); rig((s) => { s.offers = [{ id: 'q', seller: 'vesper', good: 'ward', price: 50, day: 1 }, { id: 'z', seller: 'marrow', good: 'tonic', price: 70, day: 1 }] }); press('go:apothecary'); press('offer:z'); assert.ok(find('take').disabled); assert.match(find('take').textContent, /10 more Tokens/); press('offer:q'); press('take'); assert.equal(me().bag.ward, 1); assert.equal(me().tokens, 10); assert.ok(!find('offer:q')) })
test('Apothecary: sell what I made, change the price within limits, take it back', () => {
  begin(); rig(() => { me().bag.tonic = 2 }); press('go:apothecary'); press('shop:sell'); press('sell:tonic'); press('more'); press('offer'); assert.equal(S().offers.find((o) => o.seller === 'me').price, 45); for (let i = 0; i < 20 && !find('less').disabled; i++) press('less'); press('offer'); assert.equal(S().offers.filter((o) => o.seller === 'me').at(-1).price, 20)
  assert.equal(me().bag.tonic, 0); press(all('back:')[0].dataset.key); assert.equal(me().bag.tonic, 1)
})
test('Apothecary: a rival buys from me and the night says who', () => { begin(); rig((s) => { s.offers = [{ id: 'mine', seller: 'me', good: 'sap', price: 10, day: 1 }] }); const keep = globalThis.TurfBot.turn; let once = true; globalThis.TurfBot.turn = (g, side) => { if (once && side !== 'me') { once = false; g.play(side, 'take', 'mine') } }; try { night() } finally { globalThis.TurfBot.turn = keep } assert.match(text(), /bought your sap for 10 Tokens/) })
test('creatures can still be bought, and the vault counts to 25', () => { begin(); rig(() => { me().tokens = 900 }); press('go:apothecary'); press('shop:creatures'); press(all('stock:')[0].dataset.key); press('buy'); press('close'); press('close'); press('tab:creatures'); assert.match(text(), /7 of 25/); assert.ok(document.querySelectorAll('.creatures-empty').length <= 3) })
test('whoever is out can’t be put on guard, sold or shown, and says where it is', () => { begin(); press('go:farm'); const id = all('pick:')[0].dataset.key.slice(5); press(`pick:${id}`); press('send'); press('close'); App.open('creature', { id }); clean(); for (const k of ['to-guard', 'sell', 'show', 'tonic']) assert.ok(!find(k), k); assert.match(text(), /on the farm/); App.stack = []; App.open('place', { key: G().land('me')[0] }); clean(); assert.ok(!find(`guard:${id}`)) })
test('land says what it gives, and the Great Work adds up', () => { for (const home of HOMES) { begin(home); App.open('place', { key: G().land('me')[0] }); clean(); assert.match(text(), /for the Great Work/); press('close'); press('tab:season'); assert.match(text(), /Your Great Work/) } })
test('what tonight promises is what the night adds, for everybody', () => { begin('geothermal'); quiet(() => { for (let d = 0; d < 3; d++) { const want = UI.SIDES.map((x) => S().sides[x].points + UI.tonight(x)); night(); assert.deepEqual(UI.SIDES.map((x) => S().sides[x].points), want); press('next') } }) })
test('a saved season comes back exactly', () => { begin('solar-dunes'); press('go:farm'); press('send'); press('close'); night(); press('next'); rig(() => {}); const was = JSON.stringify(S()); App.leave(); press('resume'); assert.equal(JSON.stringify(S()), was) })
test('whole seasons by pressing whatever can be pressed', () => {
  let seed = 5; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n, seen = new Set()
  for (const home of HOMES) {
    begin(home, 40 + rnd(50), rnd(2) ? 'easy' : 'full'); let steps = 0; rig(() => Object.assign(me().bag, { sap: 6, salt: 6, sulphur: 6, quicksilver: 6 }))
    while (!S().over && steps++ < 1500) { const list = document.querySelectorAll('button').filter((b) => !b.disabled && !b.blocked() && !['leave', 'score'].includes(b.dataset.key)), b = list[rnd(list.length)]; seen.add(b.dataset.key.split(':')[0]); b.click(); clean() }
    while (!S().over) { while (S().fight) { const m = find('move:strike') || find('card:ok') || find('done'); m.click() } App.stack = []; App.render(); night(); if (!S().over) press('next') }
    clean(); for (const [x, v] of Object.entries(S().sides)) assert.equal(v.tokens, 60 + Object.values(S().books[x]).reduce((a, q) => a + q, 0)); assert.ok(Object.values(me().bag).every((n) => n >= 0))
  }
  for (const k of ['go', 'send', 'add', 'brew', 'help', 'bottle', 'shop', 'sell', 'offer', 'march', 'move', 'post', 'end-day']) assert.ok(seen.has(k), `never pressed ${k}`)
})
