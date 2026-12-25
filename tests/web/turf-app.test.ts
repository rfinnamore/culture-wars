// Presses the real app's buttons in a stand-in browser, against the real database functions.
import { after, afterEach, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import vm from 'node:vm'
// @ts-expect-error a plain script
import { install } from '../../prototypes/turf/ui/dom.mjs'
// @ts-expect-error a plain script
import { DIR, files } from '../../scripts/make-turf-web.mjs'
// @ts-expect-error a plain script
import { STYLES, turn } from '../../supabase/functions/turf-rivals/brain.js'
import { startTurf, type Turf } from '../db/turf.ts'
import { createNet } from '../../web/src/turf/net.ts'
import { WHY } from '../../web/src/turf/words.ts'

const G = globalThis as any, T = '../../web/src/turf/', json = (f: string) => JSON.parse(readFileSync(new URL(f, DIR), 'utf8')), facts = json('facts.json'), realTimeout = setTimeout
let db: Turf, App: any, who: string | null = null, cut = 0, slow = 0
const document = () => G.document, find = (k: string) => document().querySelector(`[data-key="${k}"]`), all = (k: string) => document().querySelectorAll(`[data-key^="${k}"]`), text = () => document().body.textContent.replace(/\s+/g, ' ')
const clean = () => { const bad = text().match(/.{0,40}(undefined|NaN|\[object|Invalid|null|=>).{0,20}/); assert.ok(!bad, bad?.[0]); for (const b of document().querySelectorAll('button')) assert.ok((b.textContent + (b.getAttribute('aria-label') ?? '')).trim(), `a button without a name: ${b.getAttribute('data-key')}`) }
const settle = async () => { for (let i = 0; i < 400 && (document().querySelector('.busy') || waiting); i++) await new Promise((r) => realTimeout(r, 5)); await new Promise((r) => realTimeout(r, 5)); clean() }
const press = async (k: string) => { const b = find(k); assert.ok(b, `no button "${k}" in: ${text().slice(0, 400)}`); assert.ok(!b.disabled, `"${k}" is disabled: ${b.textContent}`); assert.ok(!b.blocked(), `"${k}" is behind a window`); b.click(); await settle() }
let waiting = 0

before(async () => {
  db = await startTurf(); install()
  // @ts-expect-error a plain script
  const { BANNERS } = await import('../../web/src/turf/banners.js'); const world = json('world.json')
  Object.assign(G, { FACTS: facts, MANIFEST: json('manifest.json'), SPRITES: json('sprites.json'), WORLD: { ...world, owners: { ...world.owners, ...BANNERS } }, WORLD_PNG: '', ART: Object.fromEntries(readdirSync(new URL('art/', DIR)).map((f) => [f.slice(0, -4), f])) })
  for (const f of ['rules.js', 'fight.js', 'drawing.js', 'icons.js', 'map-maths.js']) vm.runInThisContext(readFileSync(new URL(f, DIR), 'utf8'), { filename: f })
  for (const f of ['kit', 'app', 'start', 'map', 'place', 'battle', 'night', 'creatures', 'exchange']) await import(`${T}${f}.js`)
  App = G.App
  const ask = async (fn: string, args: object) => {
    waiting++
    try {
      if (cut === 1) { cut = 0; throw new Error('lost on the way there') }
      if (slow) await new Promise((r) => realTimeout(r, slow))
      const r = await db.call(who, fn, args as Record<string, unknown>)
      if (cut === 2) { cut = 0; throw new Error('lost on the way back') }
      if (cut === 9) throw new Error('no connection')
      return JSON.parse(JSON.stringify(r))
    } finally { waiting-- }
  }
  await App.start({ ...createNet(ask, 1), signedIn: async () => (cut === 8 ? null : who !== null), signIn() {}, signOut() { who = null } })
})
after(async () => { await db?.stop() })
beforeEach(async () => { await db.clear(); cut = slow = 0; who = null; localStorage.clear(); for (const k of ['map', 'guard', 'moves']) App.saw(k); await App.refresh(); App.stack = []; App.ui = { tab: 'map' }; App.render() })
afterEach(async () => { assert.deepEqual(await db.q('select * from turf.check_books()'), []); assert.deepEqual(await db.q('select fn, code, message from turf.faults'), []) })

/** A running season I sit in, with other people and rivals. */
async function play(others = 0) {
  const id = await db.open(), me = await db.person(true, { full_name: 'Ryan' }), them: string[] = []
  await db.call(me, 'join'); for (let i = 0; i < others; i++) { const u = await db.person(true, { full_name: `Friend ${i + 1}` }); await db.call(u, 'join'); them.push(u) }
  await db.start(id); await db.q("update turf.seasons set night_due = now() + interval '20 hours' where id = $1", [id])
  who = me; await App.refresh(); clean(); assert.equal(App.where, 'playing'); return { id, me, them, player: await db.playerOf(me) }
}
const St = () => App.game.state, Get = () => App.game.get
const strong = async (p: bigint, stats = [30, 30, 30, 90]) => { await db.q('update turf.creatures set stats = $2 where owner_id = $1', [p, stats]); await App.refresh() }
const target = (what = 'attack') => Get().targets('me').find((t: any) => t.what === what && t.foe)
const fightOut = async () => { for (const m of ['strike', 'block', 'trick']) if (find(`move:${m}`)) await press(`move:${m}`) }

test('the shared files are true copies', () => { for (const [name, body] of Object.entries(files() as Record<string, Buffer>)) assert.ok(body.equals(readFileSync(new URL(name, DIR))), `${name}: run node scripts/make-turf-web.mjs`) })

test('every reason the server can give has its own words', () => {
  const codes = new Set<string>(); for (const f of readdirSync('supabase/migrations').filter((x) => x.includes('_turf_'))) for (const m of readFileSync(`supabase/migrations/${f}`, 'utf8').matchAll(/(?:refuse|turf\.no)\('([a-z_]+)'\)/g)) codes.add(m[1])
  assert.ok(codes.size > 45); assert.deepEqual([...codes].filter((c) => !WHY[c]), [])
})

test('from the sign-in page to a seat to the first day', async () => {
  assert.ok(find('sign-in')); who = await db.person(false); await App.refresh(); clean(); assert.match(text(), /not on the list/); assert.ok(!find('join'))
  who = await db.person(true, { full_name: 'Ryan' }); await App.refresh(); assert.match(text(), /No season is on/)
  const id = await db.open(); await App.refresh(); assert.match(text(), /0 of 6 seats/); await press('join'); assert.match(text(), /You have a seat/); assert.match(text(), /1 of 6 seats/); assert.match(text(), /Ryan/)
  await db.start(id); await App.refresh(); clean(); assert.equal(all('terr:').length, 24); assert.match(document().querySelector('.top').textContent, /Day 1/)
  who = await db.person(); await App.refresh(); assert.match(text(), /on without you/)
  who = null; await App.refresh(); assert.ok(find('sign-in')); assert.equal(App.game, null)
})

test('the map says who holds what, under six different banners', async () => {
  await play(1); const owners = new Set(St().SIDES.map((s: string) => G.UI.owner(s).colour)); assert.equal(owners.size, 6)
  for (const b of all('terr:')) { const l = St().land[b.dataset.key.slice(5)]; assert.ok(b.getAttribute('aria-label').includes(l.owner === null ? 'wild' : l.owner === 'me' ? 'yours' : G.UI.who(l.owner))) }
  assert.ok(St().SIDES.some((s: string) => G.UI.who(s) === 'Friend 1'))
})

test('attack, win, and choose a guard for the new land', async () => {
  const s = await play(); await strong(s.player); const t = target(), foe = St().creatures[t.foe]
  await press(`terr:${t.key}`); assert.match(find(`open:${t.key}`).textContent, /Attack/); await press(`open:${t.key}`); assert.match(text(), /in 10/); assert.match(text(), /is tired until (tomorrow|[A-Z][a-z]{2}) \d\d:\d\d/)
  await press('march'); assert.equal(App.stack.at(-1).name, 'battle'); assert.ok(!find('close')); assert.match(document().querySelector('.bt-clock').textContent, /[23]:\d\d/)
  await press('move:strike'); assert.equal(St().fight.s.rounds.length, 1); await press('move:block'); assert.match(find('tell').textContent, /it will not (Strike|Block|Trick)/); await press('move:trick')
  assert.match(text(), /You win/); assert.match(text(), new RegExp(`${G.UI.landName(t.key)} is yours`)); await press('card:ok'); await press('done'); assert.equal(App.stack.at(-1).name, 'place'); assert.equal(St().land[t.key].owner, 'me'); assert.equal(St().creatures[foe.id].owner, 'me')
  const free = Get().owned('me').find((c: any) => c.place === 'vault'); await press(`guard:${free.id}`); await press('plan:0:trick'); await press('post'); const g = St().creatures[free.id]; assert.equal(g.at, t.key); assert.equal(g.plan[0], 'trick'); assert.match(text(), /from tomorrow/)
  assert.equal(Get().marchesLeft(), 2)
})

test('the points promised for tonight are the points scored', async () => {
  const s = await play(); const free = Get().owned('me').find((c: any) => c.place === 'vault'), key = Get().land('me')[0]; await App.act('post', free.id, key); App.render() // a guard posted today must not be counted
  const want = Object.fromEntries(St().SIDES.map((x: string) => [x, G.UI.tonight(x)])); assert.ok(want.me >= 1); await db.dusk(s.id); await db.tick(); await App.refresh(); clean()
  for (const x of St().SIDES) assert.equal(St().sides[x].points, want[x])
  assert.equal(App.stack.at(-1).name, 'night'); assert.match(text(), /Night 1/); assert.match(text(), /Your land paid/); await press('next'); assert.equal(App.stack.length, 0); await App.refresh(); App.render(); assert.equal(App.stack.length, 0, 'the report opens once')
})

test('a reload in the middle of a fight picks it up again, tell and all', async () => {
  await play(); const t = target(); App.open('place', { key: t.key }); await press('march'); await press('move:strike'); await press('move:strike'); const tell = St().fight.tell
  App.finish(); assert.equal(St().fight, null); await App.refresh(); App.render(); clean(); assert.equal(App.stack.at(-1).name, 'battle'); assert.equal(St().fight.s.rounds.length, 2); assert.equal(St().fight.tell, tell); await press('move:strike'); assert.ok(find('done'))
})

test('the clock: when it runs out the fight is shown as lost, whoever notices first', async () => {
  const s = await play(); const t = target(); App.open('place', { key: t.key }); await press('march'); await press('move:strike')
  await db.q("update turf.fights set deadline = now() - interval '2 seconds' where season_id = $1", [s.id]); St().fight.deadline = Date.now() - 2000
  await new Promise((r) => realTimeout(r, 3050)); App.beat(); await settle(); assert.match(text(), /You lose/); assert.match(text(), /clock ran out/); await press('done'); assert.equal(App.stack.length, 0); assert.match(text(), /tried|gold edge|No marches|Nobody/)
})

test('a fight that ended on another phone, or whose last answer got lost, ends here too', async () => {
  const s = await play(); const go = async () => { App.stack = []; App.open('place', { key: target().key }); await press('march'); await press('move:strike') }
  await go(); const id = St().fight.id; for (const [i, m] of ['block', 'trick'].entries()) await db.move(s.me, 'play_round', { fight: id, round: i + 2, move: m }); await App.refresh(); clean(); assert.equal(St().fight.done, true); assert.equal(St().fight.s.rounds.length, 3); if (find('card:ok')) await press('card:ok'); await press('done')
  await go(); await db.move(s.me, 'play_round', { fight: St().fight.id, round: 2, move: 'trick' }); await press('move:block'); assert.match(text(), /already played that round/); assert.equal(St().fight.s.rounds.length, 2, 'the server’s rounds count'); await fightOutFrom(3)
  if (find('card:ok')) await press('card:ok'); await press('done'); await db.q('update turf.creatures set rests_until = null where owner_id = $1', [s.player]); await App.refresh(); App.stack = []; App.render(); await go(); await db.q("select turf.settle(x, $2, now(), true) from turf.seasons x where x.id = $1", [s.id, St().fight.id]); await db.q("update turf.seasons set state = 'done', night_due = null, ended_at = now() where id = $1", [s.id]); await App.refresh(); App.render(); clean(); assert.notEqual(App.stack.at(-1)?.name, 'battle', 'a season that ended meanwhile never leaves a window that can’t be closed')
})
const fightOutFrom = async (round: number) => { for (let i = round; i <= 3; i++) await press('move:trick') }

test('a pause gives an open fight a new clock, and running out here never plays a move', async () => {
  const s = await play(); App.open('place', { key: target().key }); await press('march'); await press('move:strike'); await db.q('select turf.pause(true)'); const tick = async () => { await new Promise((r) => realTimeout(r, 3050)); App.beat(); await settle() }
  St().fight.deadline = Date.now() - 5000; await tick(); assert.equal(St().fight.done, false); await db.q('select turf.pause(false)'); St().fight.deadline = Date.now() - 5000; await tick()
  assert.equal(St().fight.done, false); assert.equal(St().fight.s.rounds.length, 1); assert.ok(St().fight.deadline > Date.now() + 100000); assert.equal((await db.q('select 1 from turf.rounds r join turf.fights f on f.id = r.fight_id where f.season_id = $1', [s.id])).length, 1); await press('move:block')
})

test('a phone that wakes without a line is not signed out, and timers never pile up questions', async () => {
  await play(); cut = 8; await App.refresh(); clean(); assert.equal(App.where, 'playing'); assert.equal(all('terr:').length, 24); cut = 0; const was = who; who = null; await App.refresh(); assert.ok(find('sign-in')); who = was; await App.refresh(); clean(); assert.equal(all('terr:').length, 24, 'the map is back although nothing changed')
  let asks = 0; const read = App.net.read; App.net.read = (...a: any[]) => { asks++; return read(...a) }; slow = 60; St().due = Date.now() - 60000; const real = Date.now; Date.now = () => real() + 5000; try { for (let i = 0; i < 20; i++) { App.beat(); App.poll() } } finally { Date.now = real }
  await settle(); await settle(); slow = 0; App.net.read = read; assert.equal(asks, 2, 'one look at the world and one at mine')
})

test('winning without hearing back says so, and fills in later', async () => {
  const s = await play(); await strong(s.player); App.open('place', { key: target().key }); await press('march'); await press('move:strike'); await press('move:block'); const read = App.net.read; App.net.read = async () => ({ ok: false, why: 'offline' })
  await press('move:trick'); assert.match(text(), /You win/); assert.match(text(), /looking at the map/); assert.ok(!/no free place|wall falls/.test(text())); App.net.read = read; await App.refresh(); clean(); assert.match(text(), /is yours/)
})

test('a creature that wakes shows up by itself', async () => {
  const s = await play(); const c = Get().awake('me')[0]; await db.q("update turf.creatures set rests_until = now() + interval '400 milliseconds' where id = $1", [c.id]); await App.refresh(); assert.ok(!Get().awake('me').some((x: any) => x.id === c.id)); await press('tab:creatures'); assert.match(find(`creature:${c.id}`).textContent, /Tired/)
  await new Promise((r) => realTimeout(r, 450)); App.poll(); await settle(); assert.ok(!/Tired/.test(find(`creature:${c.id}`).textContent)); void s
})

test('a lost reply is asked for again and nothing happens twice', async () => {
  const s = await play(); const t = target(); App.open('place', { key: t.key }); cut = 2; await press('march'); assert.ok(St().fight); cut = 1; await press('move:strike'); cut = 2; await press('move:block')
  assert.equal(St().fight.s.rounds.length, 2); assert.equal((await db.q('select 1 from turf.marches where player_id = $1', [s.player])).length, 1)
  await press('move:trick'); await press(find('card:ok') ? 'card:ok' : 'done'); if (find('done')) await press('done'); App.stack = []; App.render()
  cut = 9; const r = await App.act('recall', Get().owned('me').find((c: any) => c.place === 'guard').id); cut = 0; assert.equal(r.why, 'offline'); assert.match(text(), /No connection/)
})

test('pressing twice, or a slow line, sends one move', async () => {
  const s = await play(); const t = target(); App.open('place', { key: t.key }); slow = 40; const b = find('march'); b.click(); b.click(); find('march')?.click(); await new Promise((r) => realTimeout(r, 30)); await settle(); await settle(); slow = 0
  assert.equal((await db.q('select 1 from turf.marches where player_id = $1', [s.player])).length, 1)
})

test('items, buying and display work from their own screens, and say why when they can’t', async () => {
  const s = await play(); await press('tab:exchange'); const stock = Object.values(St().creatures).filter((c: any) => c.place === 'stock') as any[]; assert.equal(all('stock:').length, 6)
  await db.q("delete from turf.plans where creature_id in (select id from turf.creatures where season_id = $1 and place = 'visit')", [s.id]); await db.q("update turf.creatures set place = 'gone', land = null, leaves_after = null where season_id = $1 and place = 'visit'", [s.id]) // so there is room for a lure
  await db.q("select turf.mint($1, 1000, 'admin', null)", [s.player]); await App.refresh(); clean()
  const x = stock[0]; await press(`stock:${x.id}`); await press('buy'); assert.match(text(), new RegExp(`Paid ${x.price}`)); assert.equal(St().creatures[x.id].owner, 'me'); assert.equal(St().tokens, 1060 - x.price); assert.equal(Get().why(x.id), 'arrived'); await press('close')
  await press('item:wall'); await press(`use:${Get().land('me')[0]}`); assert.equal(St().tokens, 1010 - x.price); await press('item:lure'); const open = all('use:')[0]; await press(open.dataset.key); await press('item:lure'); assert.match(text(), /today’s Lure|every place|no land/i); await press('close')
  const tired = Get().owned('me').find((c: any) => c.place === 'vault' && c.id !== x.id); await db.q("update turf.creatures set rests_until = now() + interval '30 hours' where id = $1", [tired.id]); await App.refresh(); await press('tab:creatures'); assert.match(find(`creature:${tired.id}`).textContent, /Tired until/)
  await press(`creature:${tired.id}`); await press('tonic'); assert.ok(!Get().tired(tired.id)); await press('show'); assert.equal(St().creatures[tired.id].place, 'display'); await press('unshow'); await press('close'); assert.equal(St().creatures[tired.id].place, 'vault')
})

test('what others do shows up: a raid while it runs, and in the news after', async () => {
  const s = await play(1), them = s.them[0], foe = await db.playerOf(them), key = Get().land('me')[0]; await db.q('update turf.lands set owner_id = null where season_id = $1 and owner_id = $2', [s.id, foe]) // no land, so everything is in reach
  await db.q('update turf.creatures set stats = $2 where owner_id = $1', [foe, [30, 30, 30, 90]]); const c = (await db.q("select id from turf.creatures where owner_id = $1 and place = 'vault'", [foe]))[0]
  const f = (await db.move(them, 'march', { creature: c.id, land: key, what: 'attack' })).fight; await App.refresh(); clean(); assert.match(text(), new RegExp(`Friend 1 is attacking ${G.UI.landName(key)} now`))
  App.open('place', { key }); await press('recall'); assert.match(text(), /There is a fight going on/); await press('close'); for (const [i, m] of ['strike', 'block', 'trick'].entries()) await db.move(them, 'play_round', { fight: f.id, round: i + 1, move: m })
  await App.refresh(); clean(); assert.notEqual(St().land[key].owner, 'me'); await press('tab:season'); assert.match(text(), new RegExp(`Friend 1’s .+ took ${G.UI.landName(key)} from you and kept`)); await db.dusk(s.id); await db.tick(); await App.refresh(); clean(); assert.match(text(), /What happened to you.*took/)
})

test('paused, the last five minutes and nightfall are all said in words', async () => {
  const s = await play(); await db.q('select turf.pause(true)'); await App.refresh(); clean(); assert.match(text(), /paused/); await db.q('select turf.pause(false)')
  await db.q("update turf.seasons set night_due = now() + interval '3 minutes' where id = $1", [s.id]); await App.refresh(); clean(); assert.match(text(), /Night is about to fall/); assert.equal(Get().targets('me').length, 0)
  App.open('place', { key: Get().reach('me')[0] }); clean(); assert.match(text(), /Night is about to fall/)
})

test('what the app thinks is possible is what the server allows, for a whole season with rivals', async () => {
  const s = await play(1); let marches = 0, wins = 0, paid = 0; const facts2 = facts
  for (let day = 1; day <= 7; day++) {
    await db.q("update turf.seasons set night_due = now() + interval '20 hours' where id = $1", [s.id]); await db.q("update turf.marches set at = at - interval '13 hours' where season_id = $1", [s.id])
    for (const r of await db.q('select p.id, p.rival_key as key from turf.seats x join turf.players p on p.id = x.player_id where x.season_id = $1 and p.rival_key is not null', [s.id])) await turn({ view: async () => (await db.one('select turf_rivals.view($1) as v', [r.id])).v, move: async (fn: string, args: object) => (await db.one('select turf_rivals.move($1, $2, $3) as r', [r.id, fn, args])).r }, facts2, STYLES[r.key])
    await App.refresh(); clean(); if (find('next')) await press('next')
    for (let i = 0; i < 3; i++) {
      const team = Get().awake('me'), list = Get().targets('me').flatMap((t: any) => team.map((c: any) => ({ t, c, p: Get().odds(c.id, t.key, t.what) }))).sort((a: any, b: any) => b.p - a.p); if (!list.length || Get().marchesLeft() === 0) break
      const { t, c } = list[0]; App.stack = []; App.open('place', { key: t.key, what: t.what }); clean(); await press(`send:${c.id}`); await press('march'); marches++
      if (St().fight) { await fightOut(); if (St().fight.won) wins++; if (find('card:ok')) await press('card:ok'); await press('done') } App.stack = []; App.render()
    }
    for (const key of Get().land('me').filter((k: string) => !St().land[k].guard)) { const c = Get().owned('me').find((x: any) => x.place === 'vault'); if (!c) break; App.open('place', { key }); await press(`guard:${c.id}`); await press('post'); await press('close') }
    for (const tab of ['creatures', 'exchange', 'season', 'map']) await press(`tab:${tab}`)
    paid = Get().land('me').length * 10; const want = Object.fromEntries(St().SIDES.map((x: string) => [x, St().sides[x].points + G.UI.tonight(x)])); await db.dusk(s.id); await db.tick(); await App.refresh(); clean()
    for (const x of St().SIDES) assert.equal(St().sides[x].points, want[x], `points on night ${day}`); assert.deepEqual(await db.q('select * from turf.check_books()'), [])
    assert.match(text(), new RegExp(`Night ${day}`)); assert.equal(St().history.at(-1).points.me, St().sides.me.points)
  }
  assert.ok(marches >= 5, `${marches} marches`) // few, when the rivals leave it one creature
  assert.equal(/Your land paid/.test(text()), St().pay[7] > 0); assert.equal(St().pay[7], paid, 'the last night pays too'); await press('next'); for (let i = 0; i < 100 && /Counting/.test(text()); i++) await settle(); assert.match(text(), /(You win|wins) the season/); assert.match(text(), new RegExp(`Fights won: ${wins} of `)); await press('again'); assert.match(text(), /The next one opens soon/); await press('ended'); await press('again')
  await db.open(); await App.refresh(); clean(); assert.match(text(), /0 of 6 seats/); await press('join'); assert.match(text(), /You have a seat/)
  const st = (await db.q('select 1 from turf.seasons where id = $1', [s.id])).length; assert.equal(st, 1)
})
