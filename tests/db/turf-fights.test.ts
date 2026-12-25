import { after, afterEach, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import '../../prototypes/war/rules.js'
import '../../prototypes/turf/fight.js'
import { startTurf, type Turf } from './turf.ts'

const { War, Fight } = globalThis as any
const WEAK = [1, 1, 1, 0], STRONG = [30, 30, 30, 90], PLAN = ['strike', 'block', 'trick']
let db: Turf
before(async () => { db = await startTurf() })
after(async () => { await db?.stop() })
beforeEach(async () => { await db.clear() })
afterEach(async () => {
  assert.deepEqual(await db.q('select * from turf.check_books()'), []); assert.deepEqual(await db.q('select fn, code, message from turf.faults'), [])
  assert.deepEqual(await db.q('select f.id from turf.fights f where (settled_at is null) <> (select count(*) = 2 from turf.fighters x where x.fight_id = f.id)'), [], 'fighters and open fights agree')
  assert.deepEqual(await db.q("select c.id from turf.creatures c where (place in ('guard', 'visit')) <> exists (select 1 from turf.plans p where p.creature_id = c.id)"), [], 'guards and visitors have plans, nobody else')
})

type C = any
/** A running season with n people, their creatures, and nights far enough away that no test meets one. */
async function season(n = 2) {
  const id = await db.open(), us: string[] = []
  for (let i = 0; i < n; i++) { const u = await db.person(); await db.call(u, 'join'); us.push(u) }
  await db.start(id); await db.q("update turf.seasons set night_due = now() + interval '20 hours' where id = $1", [id])
  const me = await Promise.all(us.map((u) => db.playerOf(u)))
  return { id, us, me }
}
const creature = (id: bigint | number) => db.one('select * from turf.creatures where id = $1', [id]) as Promise<C>
const land = (s: { id: bigint }, key: string) => db.one('select * from turf.lands where season_id = $1 and key = $2', [s.id, key]) as Promise<C>
const guardOf = (s: { id: bigint }, key: string) => db.one("select * from turf.creatures where season_id = $1 and land = $2 and place = 'guard'", [s.id, key]) as Promise<C>
/** Everything player i has, awake in the Vault or on guard, with these stats and a species whose rest has no exception. */
async function arm(s: Awaited<ReturnType<typeof season>>, i: number, stats: number[], species = 'omen') {
  await db.q('update turf.creatures set stats = $2, species = $3 where owner_id = $1', [s.me[i], stats, species])
  return (await db.q("select * from turf.creatures where owner_id = $1 and place = 'vault' order by id", [s.me[i]])) as C[]
}
/** Hands a land to player i, guarded by one of theirs with a known plan. */
async function give(s: Awaited<ReturnType<typeof season>>, i: number, key: string, stats: number[], species = 'omen', plan = PLAN) {
  await db.q("delete from turf.plans p using turf.creatures c where c.id = p.creature_id and c.season_id = $1 and c.land = $2 and c.place = 'guard'", [s.id, key])
  await db.q("update turf.creatures set place = case when owner_id is null then 'gone' else 'vault' end, land = null, stood = null where season_id = $1 and land = $2 and place = 'guard'", [s.id, key])
  await db.q('update turf.lands set owner_id = $3 where season_id = $1 and key = $2', [s.id, key, s.me[i]])
  const id = (await db.one("select turf.new_creature($1, 'common', $2, $3, 'guard', $4) as id", [species, s.me[i], s.id, key])).id
  await db.q('update turf.creatures set stats = $2 where id = $1', [id, stats]); await db.q('update turf.plans set moves = $2 where creature_id = $1', [id, plan])
  return id as bigint
}
const nextTo = async (s: Awaited<ReturnType<typeof season>>, i: number) => (await db.q('select distinct k.b from turf.land_links k join turf.lands l on l.key = k.a and l.season_id = $1 join turf.lands t on t.key = k.b and t.season_id = $1 where l.owner_id = $2 and t.owner_id is null order by 1', [s.id, s.me[i]])).map((r) => r.b as string)
const march = (u: string, c: C, key: string, what = 'attack', id = randomUUID()) => db.move(u, 'march', { creature: c.id, land: key, what }, id)
async function fightOut(u: string, fight: any, moves = PLAN) {
  let r: any; for (let i = fight.rounds.length; i < 3; i++) { r = await db.move(u, 'play_round', { fight: fight.id, round: i + 1, move: moves[i] }); assert.ok(r.ok, r.why) }
  return r.fight
}
const lapse = async (u: string) => { await db.q('update turf.fights set deadline = clock_timestamp() - interval \'1 second\' where settled_at is null'); return db.move(u, 'recall', { creature: 0 }) }
const hours = async (id: bigint, from = 'clock_timestamp()') => Number((await db.one(`select extract(epoch from rests_until - ${from}) / 3600 as h from turf.creatures where id = $1`, [id])).h)

test('SQL and the prototype agree on every score, point, myth and rest', async () => {
  const species = Object.keys(War.SPECIES), pick = (l: any[]) => l[Math.floor(Math.random() * l.length)], stat = () => 1 + Math.floor(Math.random() * 11), tiers = Object.keys(Fight.TIERS)
  const cases = [...species.flatMap((a) => species.map((g) => [a, g])), ...species.flatMap((a) => species.map((g) => [a, g]))].flatMap(([a, g]) => Array.from({ length: 24 }, () => ({
    a, g, as: [stat(), stat(), stat(), stat()], gs: [stat(), stat(), stat(), stat()], edge: pick([6, 8, 12, 18]), am: [pick(War.MOVES), pick(War.MOVES), pick(War.MOVES)], gm: pick(War.PLANS), at: pick(tiers), gt: pick(tiers) })))
  const rows = await db.q(`select i, turf.play(x.a, x."as", x.g, x.gs, x.edge, x.am, x.gm) as r, turf.rest_nights(x.a, x.at, x.g, x.gt, true) as w, turf.rest_nights(x.a, x.at, x.g, x.gt, false) as l
    from jsonb_array_elements($1::jsonb) with ordinality j(v, i), jsonb_to_record(j.v) x(a text, g text, "as" int[], gs int[], edge int, am text[], gm text[], at text, gt text)`, [JSON.stringify(cases)])
  assert.equal(rows.length, 12288); let wins = 0
  for (const row of rows) {
    const c = cases[Number(row.i) - 1], start = Fight.begin({ species: c.a, stats: c.as }, { species: c.g, stats: c.gs }, c.edge)
    const s = c.am.reduce((x: any, m: string, i: number) => War.step(x, m, c.gm[i]), start)
    assert.deepEqual(row.r, { start: start.score, score: s.score, rounds: s.rounds }, JSON.stringify(c)); if (s.score[0] > s.score[1]) wins++
    const rest = (score: number[]) => Fight.rest({ ...s, score }, [c.at, c.gt])
    assert.deepEqual(row.w, rest([1, 0])); assert.deepEqual(row.l, [rest([0, 1])[0], 0], 'a guard that holds never tires')
  }
  assert.ok(wins > 2000 && wins < 10000)
})

test('winning an attack: the land and its guard are yours, the land is empty, both rest', async () => {
  const s = await season(), [u] = s.us, [key] = await nextTo(s, 0), foe = await give(s, 1, key, WEAK), c = (await arm(s, 0, STRONG)).find((x) => x.tier === 'common')!
  await db.q('update turf.creatures set legend = 4, best_legend = 4, given = true where id = $1', [foe])
  const { fight } = await march(u, c, key); assert.equal(fight.edge, 18 - ((await db.one('select turf.fits($1, $2) as f', ['omen', key])).f ? 0 : 6)); assert.deepEqual(fight.rounds, [])
  const end = await fightOut(u, fight); assert.equal(end.won, true); assert.equal(end.settled, true)
  assert.equal((await land(s, key)).owner_id, s.me[0]); assert.equal(await guardOf(s, key), undefined)
  const g = await creature(foe); assert.equal(g.owner_id, s.me[0]); assert.equal(g.place, 'vault'); assert.equal(g.legend, 1); assert.equal(g.best_legend, 4); assert.equal(g.given, false); assert.equal((await creature(c.id)).place, 'vault')
  for (const id of [c.id, foe]) assert.ok(Math.abs(await hours(id) - 20) < 0.1, 'a Common is ready at the next nightfall')
  const w = await db.call(s.us[1], 'world'); assert.equal(w.feed[0].kind, 'take'); assert.equal(w.feed[0].rounds.length, 3); assert.equal(w.feed[0].from, Number(s.me[1])); assert.equal(w.lands.find((l: any) => l.key === key).closed, true)
  assert.equal((await db.move(s.us[1], 'post', { creature: foe, land: key })).why, 'not_yours')
})

test('losing an attack: nothing changes hands, the guard gets a new plan and one more side may try', async () => {
  const s = await season(4), [u] = s.us, key = 'the-gate', foe = await give(s, 3, key, STRONG)
  await db.q("update turf.lands set owner_id = null where season_id = $1 and key <> $2 and owner_id = any($3)", [s.id, key, s.me.slice(0, 3)]) // no land, so everywhere is in reach
  const teams = [await arm(s, 0, WEAK), await arm(s, 1, WEAK), await arm(s, 2, WEAK)]
  const a = await fightOut(u, (await march(u, teams[0][0], key)).fight); assert.equal(a.won, false); assert.equal((await creature(foe)).rests_until, null); assert.equal((await land(s, key)).owner_id, s.me[3])
  assert.ok(await hours(teams[0][0].id) > 43, 'losing costs a day more')
  assert.equal((await march(u, teams[0][1], key)).why, 'already_tried')
  await fightOut(s.us[1], (await march(s.us[1], teams[1][0], key)).fight); assert.equal((await march(s.us[2], teams[2][0], key)).why, 'closed_today')
})

test('a surviving guard draws a new plan, unless its owner set one during the fight', async () => {
  const s = await season(), [u, v] = s.us
  let same = 0
  for (let i = 0; i < 40; i++) {
    const [key] = await nextTo(s, 0), foe = await give(s, 1, key, STRONG), [c] = await arm(s, 0, WEAK); await db.q('update turf.creatures set rests_until = null where owner_id = $1', [s.me[0]])
    const { fight, why } = await march(u, c, key); assert.ok(fight, why)
    if (i % 2) assert.ok((await db.move(v, 'set_plan', { creature: foe, plan: ['trick', 'trick', 'block'] })).ok)
    await fightOut(u, fight); const plan = (await db.one('select moves from turf.plans where creature_id = $1', [foe])).moves
    const seen = (await db.call(u, 'world')).feed[0].rounds.map((r: any) => r.moves[1]); assert.deepEqual(seen, PLAN, 'the copied plan was played')
    if (i % 2) assert.deepEqual(plan, ['trick', 'trick', 'block']); else if (plan.join() === PLAN.join()) same++
    await db.q("update turf.marches set night = 7, at = at - interval '2 days' where season_id = $1", [s.id]); await db.q("update turf.lands set owner_id = null where season_id = $1 and key = $2", [s.id, key]); await db.q('delete from turf.plans where creature_id = $1', [foe]); await db.q("update turf.creatures set owner_id = null, place = 'gone', land = null, stood = null where id = $1", [foe])
    assert.ok((await db.one("select turf.new_creature('omen', 'common', null, $1, 'guard', $2) as id", [s.id, key])).id)
  }
  assert.ok(same < 8, `the old plan came back ${same} times in 20`)
})

test('asking about an old fight never shows where its creatures are now', async () => {
  const s = await season(), [u, v] = s.us, [key] = await nextTo(s, 0), foe = await give(s, 1, key, STRONG), [c] = await arm(s, 0, WEAK), { fight } = await march(u, c, key), end = await fightOut(u, fight)
  await db.move(v, 'recall', { creature: foe }); await db.q("update turf.creatures set rests_until = now() + interval '1 day' where id = $1", [foe])
  assert.deepEqual((await db.move(u, 'play_round', { fight: fight.id, round: 1, move: PLAN[0] })).fight, end)
})

test('a captured guard keeps the longer rest, and walking in takes no wall', async () => {
  const s = await season(), [u] = s.us, [key, two] = await nextTo(s, 0), foe = await give(s, 1, key, WEAK), [c, d] = await arm(s, 0, STRONG)
  await db.q("update turf.creatures set rests_until = now() + interval '90 hours' where id = $1", [foe]); await fightOut(u, (await march(u, c, key)).fight); assert.ok(await hours(foe) > 89)
  const other = await give(s, 1, two, WEAK); await db.q('update turf.lands set wall = true, walled = true where season_id = $1 and key = $2', [s.id, two]); await db.move(s.us[1], 'recall', { creature: other })
  assert.equal((await march(u, d, two)).walked, true); const l = await land(s, two); assert.equal(l.wall, false); assert.equal(l.walled, true)
})

test('a wall falls instead of the guard, and closes the land', async () => {
  const s = await season(), [u] = s.us, [key] = await nextTo(s, 0), foe = await give(s, 1, key, WEAK), [c] = await arm(s, 0, STRONG)
  await db.q('update turf.lands set wall = true, walled = true where season_id = $1 and key = $2', [s.id, key])
  assert.equal((await fightOut(u, (await march(u, c, key)).fight)).won, true)
  const l = await land(s, key); assert.equal(l.owner_id, s.me[1]); assert.equal(l.wall, false); assert.equal(l.walled, true); assert.equal((await guardOf(s, key)).id, foe)
  assert.ok(await hours(foe) > 19); const w = await db.call(u, 'world'); assert.equal(w.feed[0].kind, 'wall'); assert.equal(w.lands.find((x: any) => x.key === key).closed, true)
})

test('empty land is walked into, once, without tiring', async () => {
  const s = await season(), [u] = s.us, [key] = await nextTo(s, 0), foe = await give(s, 1, key, WEAK), [c, d] = await arm(s, 0, STRONG)
  assert.ok((await db.move(s.us[1], 'recall', { creature: foe })).ok)
  assert.equal((await march(u, c, key)).walked, true); assert.equal((await land(s, key)).owner_id, s.me[0]); assert.equal((await creature(c.id)).rests_until, null)
  assert.equal((await march(u, c, key)).why, 'already_marched'); assert.equal((await march(u, d, key)).why, 'your_land'); assert.equal((await db.call(u, 'mine')).marches.length, 1)
})

test('hunting: a visitor is won or gets away, once a day, and never blocks an attack on the same land', async () => {
  const s = await season(3), [u, v] = s.us, [key] = await nextTo(s, 0)
  await db.q("delete from turf.plans where creature_id in (select id from turf.creatures where season_id = $1 and place = 'visit')", [s.id]); await db.q("update turf.creatures set place = 'gone', land = null, leaves_after = null where season_id = $1 and place = 'visit'", [s.id])
  const visitor = async (stats: number[]) => { const id = (await db.one("select turf.new_creature('omen', 'rare', null, $1, 'visit', $2, p_leaves => 3) as id", [s.id, key])).id; await db.q('update turf.creatures set stats = $2 where id = $1', [id, stats]); return id as bigint }
  await db.q("update turf.lands set owner_id = null where season_id = $1 and owner_id = $2", [s.id, s.me[1]])
  const [c, d] = await arm(s, 0, STRONG), [e] = await arm(s, 1, WEAK)
  assert.equal((await march(u, c, key, 'hunt')).why, 'no_visitor'); let id = await visitor(WEAK)
  const h = (await march(u, c, key, 'hunt')).fight; assert.equal(h.edge, 8); const other = await march(v, e, key); assert.ok(other.ok, 'an attack on the guard at the same time')
  assert.equal((await fightOut(u, h)).won, true); assert.equal((await creature(id)).owner_id, s.me[0]); assert.ok(await hours(id) > 43, 'a Rare misses a day')
  await fightOut(v, other.fight); await visitor(STRONG); assert.equal((await march(u, d, key, 'hunt')).why, 'hunted_today')
  await db.q('update turf.marches set night = 7 where season_id = $1', [s.id]); id = (await db.one("select id from turf.creatures where season_id = $1 and place = 'visit'", [s.id])).id
  await db.q('update turf.creatures set stats = $2 where id = $1', [d.id, WEAK]); assert.equal((await fightOut(u, (await march(u, d, key, 'hunt')).fight)).won, false)
  const g = await creature(id); assert.equal(g.place, 'visit'); assert.equal(g.rests_until, null); assert.equal((await db.call(u, 'world')).feed[0].kind, 'flee')
})

test('a clock that runs out is a loss, and uses a try only after two rounds', async () => {
  for (const played of [0, 1, 2]) {
    await db.clear(); const s = await season(4), key = 'the-gate', foe = await give(s, 3, key, WEAK)
    await db.q("update turf.lands set owner_id = null where season_id = $1 and owner_id = any($2)", [s.id, s.me.slice(0, 3)])
    const t = [await arm(s, 0, STRONG), await arm(s, 1, STRONG), await arm(s, 2, STRONG)], [u] = s.us
    let { fight } = await march(u, t[0][0], key)
    for (let i = 0; i < played; i++) fight = (await db.move(u, 'play_round', { fight: fight.id, round: i + 1, move: 'strike' })).fight
    await db.q("update turf.fights set deadline = clock_timestamp() - interval '1 minute' where id = $1", [fight.id])
    const late = await db.move(u, 'play_round', { fight: fight.id, round: played + 1, move: 'strike' }); assert.equal(late.why, 'clock_ran_out'); assert.equal(late.fight.won, false); assert.equal(late.fight.lapsed, true); assert.equal(late.fight.rounds.length, played)
    assert.equal((await land(s, key)).owner_id, s.me[3]); assert.equal((await creature(foe)).rests_until, null); assert.ok(await hours(t[0][0].id) > 43)
    assert.equal((await db.one('select settled_at = deadline as on_time from turf.fights where id = $1', [fight.id])).on_time, true)
    assert.equal((await march(u, t[0][1], key)).why, 'already_tried')
    await db.q('update turf.creatures set stats = $2 where id = $1', [foe, [90, 90, 90, 500]])
    await fightOut(s.us[1], (await march(s.us[1], t[1][0], key)).fight)
    const third = await march(s.us[2], t[2][0], key); if (played === 2) assert.equal(third.why, 'closed_today'); else assert.ok(third.ok, `${played} rounds: the land stays open`)
  }
})

test('who may march: three a night, three in twelve hours, reach, rest and the last five minutes', async () => {
  const s = await season(), [u] = s.us, [key] = await nextTo(s, 0), cs = await arm(s, 0, STRONG)
  const why = async (c: any, k: string | null, what: string | null = 'attack') => (await db.move(u, 'march', { creature: c.id, land: k, what })).why
  const own = (await db.q('select key from turf.lands where season_id = $1 and owner_id = $2', [s.id, s.me[0]]))[0].key, far = (await db.q('select key from turf.lands l where season_id = $1 and owner_id is distinct from $2 and not turf.reaches($1, $2, key) limit 1', [s.id, s.me[0]]))[0].key
  assert.equal(await why(cs[0], own), 'your_land'); assert.equal(await why(cs[0], far), 'out_of_reach'); assert.equal(await why(cs[0], 'nowhere'), 'no_such_land'); assert.equal(await why(cs[0], null), 'no_such_land'); assert.equal(await why(cs[0], key, 'buy'), 'bad_request'); assert.equal(await why(cs[0], key, null), 'bad_request')
  assert.equal(await why((await db.q('select id from turf.creatures where owner_id = $1 limit 1', [s.me[1]]))[0], key), 'not_yours')
  await db.q("update turf.creatures set rests_until = now() + interval '1 hour' where id = $1", [cs[0].id]); assert.equal(await why(cs[0], key), 'tired'); await db.q("update turf.creatures set rests_until = now() - interval '1 hour' where id = $1", [cs[0].id])
  await db.q("update turf.seasons set night_due = now() + interval '4 minutes' where id = $1", [s.id]); assert.equal(await why(cs[0], key), 'too_late'); await db.q("update turf.seasons set night_due = now() + interval '20 hours' where id = $1", [s.id])
  const log = (night: number, ago: string) => db.q("insert into turf.marches (season_id, night, at, player_id, creature_id, land, what, walked) select $1, $2, now() - $3::interval, $4, $5, 'dry-court', 'hunt', false from generate_series(1, 3)", [s.id, night, ago, s.me[0], cs[1].id])
  await log(1, '13 hours'); assert.equal(await why(cs[0], key), 'no_marches_left'); await db.q('update turf.marches set night = 7 where season_id = $1', [s.id])
  await log(7, '11 hours'); assert.equal(await why(cs[0], key), 'three_in_twelve_hours'); await db.q("update turf.marches set at = at - interval '2 hours' where season_id = $1", [s.id]); assert.equal(await why(cs[0], key), undefined)
  assert.equal(await why(cs[1], key), 'finish_your_fight')
})

test('while a fight is on, both creatures stay where they are', async () => {
  const s = await season(3), [u, v, x] = s.us, [key] = await nextTo(s, 0), foe = await give(s, 1, key, STRONG), [c] = await arm(s, 0, WEAK); await db.q('update turf.lands set owner_id = null where season_id = $1 and owner_id = $2', [s.id, s.me[2]])
  const own = (await db.q('select key from turf.lands where season_id = $1 and owner_id = $2 order by key', [s.id, s.me[0]]))[0].key, spare = (await db.q("select id from turf.creatures where owner_id = $1 and place = 'vault' limit 1", [s.me[1]]))[0], { fight } = await march(u, c, key)
  for (const [who, fn, args] of [[u, 'post', { creature: c.id, land: own }], [u, 'show', { creature: c.id }], [v, 'recall', { creature: foe }], [v, 'show', { creature: foe }], [v, 'post', { creature: foe, land: key }], [v, 'post', { creature: spare.id, land: key }], [v, 'march', { creature: foe, land: own, what: 'attack' }]] as const) assert.equal((await db.move(who, fn, args)).why, 'in_fight', fn)
  assert.equal((await march(x, (await arm(s, 2, WEAK))[0], key)).why, 'foe_in_fight')
  const w = await db.call(x, 'world'); assert.equal(w.fights.length, 1); assert.equal(w.fights[0].land, key); assert.deepEqual(Object.keys(w.fights[0]).sort(), ['attacker', 'deadline', 'foe', 'land', 'player', 'what'])
  assert.equal((await db.call(v, 'mine')).fight, null); assert.equal((await db.call(u, 'mine')).fight.id, fight.id); assert.equal((await db.move(v, 'play_round', { fight: fight.id, round: 1, move: 'strike' })).why, 'no_fight')
  await lapse(u)
})

test('rounds go in order, repeats give the stored answer, and the tell never lies or changes', async () => {
  const s = await season(), [u] = s.us; let tells = new Set()
  for (let i = 0; i < 24; i++) { // 24 coin flips: all the same once in eight million runs
    const [key] = await nextTo(s, 0), foe = await give(s, 1, key, STRONG), [c] = await arm(s, 0, WEAK); await db.q('update turf.creatures set rests_until = null where owner_id = $1', [s.me[0]]); const f = (await march(u, c, key)).fight.id, play = (round: any, move: any) => db.move(u, 'play_round', { fight: f, round, move })
    assert.equal((await play(2, 'strike')).why, 'wrong_round'); assert.equal((await play(1, 'bite')).why, 'bad_move'); assert.equal((await play(null, 'strike')).why, 'wrong_round')
    const one = await play(1, 'block'); assert.equal(one.fight.tell, null); assert.deepEqual(await play(1, 'block'), one); assert.equal((await play(1, 'trick')).why, 'round_played')
    const two = await play(2, 'block'); assert.ok(['strike', 'block'].includes(two.fight.tell), 'never the move it is about to make'); tells.add(two.fight.tell); for (let k = 0; k < 4; k++) assert.equal((await play(2, 'block')).fight.tell, two.fight.tell)
    await play(3, 'block'); assert.equal((await play(3, 'block')).fight.settled, true); assert.equal((await play(3, 'trick')).why, 'round_played')
    await db.q("update turf.marches set night = 7, at = at - interval '2 days' where season_id = $1", [s.id]); await db.q('delete from turf.plans where creature_id = $1', [foe]); await db.q("update turf.creatures set owner_id = null, place = 'gone', land = null, stood = null where id = $1", [foe]); await db.q('update turf.lands set owner_id = null where season_id = $1 and key = $2', [s.id, key])
  }
  assert.equal(tells.size, 2, 'both tells turn up')
})

test('Signal Hill shows its holder one coming move a night', async () => {
  const s = await season(), [u, v] = s.us
  await db.q("update turf.lands set owner_id = case when key = 'signal-hill' then $2::bigint end where season_id = $1 and (key = 'signal-hill' or owner_id = $2)", [s.id, s.me[0]]); const foe = await give(s, 1, 'switchyard', STRONG), [c] = await arm(s, 0, WEAK)
  const f = (await march(u, c, 'switchyard')).fight.id; await db.move(u, 'play_round', { fight: f, round: 1, move: 'strike' })
  const p = await db.move(u, 'peek', { fight: f }); assert.deepEqual(p.fight.peek, { round: 2, move: 'block' }); assert.equal((await db.move(u, 'peek', { fight: f })).why, 'used_today'); assert.equal((await db.move(v, 'peek', { fight: f })).why, 'no_fight')
  await fightOut(u, p.fight); assert.equal((await creature(foe)).owner_id, s.me[1])
})

test('no room: a captured creature goes on display, then to the market, and nobody is paid', async () => {
  const s = await season(), [u] = s.us; await db.q("select turf.new_creature('hart', 'common', $1, $2, 'vault') from generate_series(1, 2)", [s.me[0], s.id]); await db.q("select turf.new_creature('hart', 'common', $1, $2, 'display') from generate_series(1, 2)", [s.me[0], s.id])
  for (const want of ['display', 'stock', 'founder']) {
    const [key] = await nextTo(s, 0), foe = await give(s, 1, key, WEAK), [c] = await arm(s, 0, STRONG); if (want === 'founder') await db.q('update turf.creatures set founder = 7 where id = $1', [foe]); await db.q('update turf.creatures set rests_until = null where owner_id = $1', [s.me[0]])
    await fightOut(u, (await march(u, c, key)).fight); const g = await creature(foe); assert.equal(g.place, want === 'founder' ? 'gone' : want); assert.equal(g.founder, want === 'founder' ? 7 : null); if (want === 'stock') assert.equal(g.price, 60)
    await db.q("update turf.marches set night = 7, at = at - interval '2 days' where season_id = $1", [s.id])
  }
  assert.equal((await db.call(u, 'mine')).tokens, 60)
})

test('races: the last round, a double tap, a recall, a new plan and the deadline settle a fight once', async () => {
  let wins = 0, lapsed = 0
  for (let i = 0; i < 24; i++) {
    await db.clear(); const s = await season(), [u, v] = s.us, [key] = await nextTo(s, 0), foe = await give(s, 1, key, WEAK), [c] = await arm(s, 0, STRONG)
    const { fight } = await march(u, c, key); for (const r of [1, 2]) await db.move(u, 'play_round', { fight: fight.id, round: r, move: PLAN[r - 1] })
    if (i % 2) await db.q("update turf.fights set deadline = clock_timestamp() + $2 * interval '1 millisecond' where id = $1", [fight.id, (i >> 1) % 6])
    const id = randomUUID(), last = { fight: fight.id, round: 3, move: 'trick' }
    const r = await Promise.all([db.move(u, 'play_round', last, id), db.move(u, 'play_round', last, id), db.move(u, 'play_round', last), db.move(u, 'play_round', { ...last, move: 'block' }), db.move(v, 'recall', { creature: foe }), db.move(v, 'set_plan', { creature: foe, plan: ['block', 'block', 'trick'] }), db.move(v, 'show', { creature: foe }), db.call(v, 'world'), db.move(v, 'march', { creature: foe, land: key, what: 'attack' })])
    if (r.some((x) => x.why === 'broken')) assert.fail(JSON.stringify(r)); assert.deepEqual(r[0], r[1])
    const f = await db.one('select * from turf.fights where id = $1', [fight.id]); if (f.settled_at === null) await lapse(u)
    assert.equal((await db.q('select 1 from turf.feed where season_id = $1', [s.id])).length, 1, 'one ending'); const g = await creature(foe), l = await land(s, key), won = (await db.one('select won from turf.fights where id = $1', [fight.id])).won
    assert.equal(g.owner_id, won ? s.me[0] : s.me[1]); assert.equal(l.owner_id, won ? s.me[0] : s.me[1]); won ? wins++ : lapsed++
  }
  assert.ok(wins >= 8, `${wins} wins`); assert.ok(lapsed >= 1, 'no clock ever ran out, so that race was not tested')
})

test('no answer or error ever carries a plan somebody should not know', async () => {
  db.heard.length = 0
  for (let i = 0; i < 6; i++) {
    await db.clear(); const s = await season(), [u, v] = s.us, [key] = await nextTo(s, 0), foe = await give(s, 1, key, i % 2 ? STRONG : WEAK, 'omen', ['trick', 'block', 'strike']), [c] = await arm(s, 0, i % 2 ? WEAK : STRONG), at = db.heard.length
    const { fight } = await march(u, c, key); await march(v, { id: foe }, key); await db.move(u, 'play_round', { fight: fight.id, round: 3, move: 'strike' }); await db.call(u, 'world'); await db.call(u, 'mine')
    await db.move(u, 'play_round', { fight: fight.id, round: 1, move: 'strike' }); await db.move(u, 'play_round', { fight: fight.id, round: 'x' as any, move: 'strike' }).catch(() => {}); await db.call(v, 'world')
    for (const h of db.heard.slice(at)) {
      if (h.who === u) { assert.ok(!/plan_|"foe_plan"|"moves": ?\["trick", "block", "strike"\]/.test(h.text)); if (h.fn !== 'mine') assert.ok(!/"plan"/.test(h.text), h.text) }
      if (h.fn === 'world') { assert.ok(!/"plan"|"moves"/.test(h.text), 'an open fight shows no rounds in public') }
    }
    const m = await db.call(u, 'mine'); assert.ok(m.creatures.every((x: any) => x.id !== Number(foe))); await fightOut(u, (await db.call(u, 'mine')).fight)
  }
})

test('crossfire: six players marching at once never break the world', async () => {
  let fights = 0, clashes = 0
  for (let round = 0; round < 3; round++) {
    await db.clear(); const s = await season(6)
    for (let wave = 0; wave < 4; wave++) {
      const shots: (() => Promise<any>)[] = []
      for (const [i, u] of s.us.entries()) {
        const cs = await db.q("select id, place, land from turf.creatures where owner_id = $1 and place in ('vault', 'guard')", [s.me[i]]), lands = await db.q('select key, owner_id from turf.lands where season_id = $1 and (owner_id = $2 or turf.reaches($1, $2, key)) order by random()', [s.id, s.me[i]])
        const own = lands.filter((l) => l.owner_id === s.me[i]), far = lands.filter((l) => l.owner_id !== s.me[i])
        shots.push(async () => { for (const c of cs.slice(0, 3)) { const r = await march(u, c, far[Number(c.id) % far.length].key, Number(c.id) % 5 ? 'attack' : 'hunt'); if (['foe_in_fight', 'closed_today', 'in_fight'].includes(r.why!)) clashes++; if (r.fight) { fights++; await fightOut(u, r.fight, [0, 1, 2].map(() => War.MOVES[Math.floor(Math.random() * 3)])) } } })
        for (const c of cs) if (own.length) { shots.push(() => db.move(u, 'post', { creature: c.id, land: own[0].key })); shots.push(() => db.move(u, 'recall', { creature: c.id })) }
        shots.push(() => db.call(u, 'world'))
      }
      const r = (await Promise.all(shots.sort(() => Math.random() - 0.5).map((f) => f()))).filter(Boolean); assert.ok(r.every((x) => x.why !== 'broken'), JSON.stringify(r.find((x) => x.why === 'broken')))
      await db.q("update turf.marches set at = at - interval '1 day', night = 7 where season_id = $1", [s.id]); await db.q('update turf.creatures set rests_until = null where season_id = $1', [s.id])
    }
    assert.deepEqual(await db.q("select owner_id from turf.creatures where owner_id is not null group by 1 having count(*) filter (where place = 'display') > 3 or count(*) filter (where place in ('vault', 'guard', 'listed')) > 6"), [])
    assert.deepEqual(await db.q("select c.id from turf.creatures c join turf.lands l on l.season_id = c.season_id and l.key = c.land where c.place = 'guard' and c.owner_id is distinct from l.owner_id"), [], 'a guard stands on its own side’s land')
  }
  assert.ok(fights > 60, `only ${fights} fights`); assert.ok(clashes > 5, `only ${clashes} clashes`)
})
