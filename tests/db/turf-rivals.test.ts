import { after, afterEach, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import pg from 'pg'
import '../../supabase/functions/turf-rivals/rules.js'
import '../../supabase/functions/turf-rivals/fight.js'
// @ts-expect-error a plain script
import { STYLES, turn } from '../../supabase/functions/turf-rivals/brain.js'
import { startTurf, type Turf } from './turf.ts'

const facts = JSON.parse(readFileSync('supabase/functions/turf-rivals/facts.json', 'utf8'))
let db: Turf, rival: pg.Pool
before(async () => {
  db = await startTurf(); await db.q("alter role turf_rival login password 'test'")
  rival = new pg.Pool({ ...db.pool.options, user: 'turf_rival', password: 'test', max: 4 }); rival.on('error', () => {})
})
after(async () => { await rival?.end(); await db?.stop() })
beforeEach(async () => { await db.clear() })
afterEach(async () => { assert.deepEqual(await db.q('select * from turf.check_books()'), []); assert.deepEqual(await db.q('select fn, code, message from turf.faults'), []) })

const r = async (sql: string, args: unknown[] = []) => (await rival.query(sql, args)).rows
const api = (id: unknown, seen: any[] = []) => ({
  view: async () => { const v = (await r('select turf_rivals.view($1) as v', [id]))[0].v; seen.push(v); return v },
  move: async (fn: string, args: object) => (await r('select turf_rivals.move($1, $2, $3) as r', [id, fn, args]))[0].r,
})
const rivals = (season: bigint) => db.q('select p.id, p.rival_key as key from turf.seats s join turf.players p on p.id = s.player_id where s.season_id = $1 and p.rival_key is not null order by p.id', [season])
const day = (season: bigint) => db.q("update turf.seasons set night_due = clock_timestamp() + interval '24 hours' where id = $1", [season])

test('the rivals’ login can do its three things for rivals’ seats and nothing else', async () => {
  const season = await db.open(), u = await db.person(); await db.call(u, 'join'); await db.start(season); const me = await db.playerOf(u), [first] = await rivals(season)
  assert.ok((await api(first.id).view()).mine.ok)
  await assert.rejects(api(me).view(), /not_a_rival/); await assert.rejects(api(me).move('recall', { creature: 1 }), /not_a_rival/); await assert.rejects(api(null).view(), /not_a_rival/); await assert.rejects(api(first.id).move('admin', {}), /no_such_move/)
  for (const sql of ['select * from turf.plans', 'select * from turf.purses', 'select turf_api.world()', 'select turf_api.join()', `select turf.act(${me}, gen_random_uuid(), 'recall', '{}')`, `select turf.mint(${first.id}, 5, 'admin', null)`, 'select * from auth.users', 'select * from public.wallets']) await assert.rejects(r(sql), /permission denied/, sql)
  await assert.rejects(db.as(u, 'select turf_rivals.due()'), /permission denied/); await assert.rejects(db.as(u, 'select turf_rivals.view($1)', [first.id]), /permission denied/)
})

test('the rivals’ login cannot slip its own code into a trusted function', async () => {
  const season = await db.open(), u = await db.person(); await db.call(u, 'join'); await db.start(season); const [first] = await rivals(season), c = await rival.connect()
  try {
    // Types and tables of its own, named like ours. If a function picked one up, the check would run as the function's owner and say so.
    await c.query(`create function pg_temp.trap(anyelement) returns boolean language plpgsql as $$ begin if current_user <> 'turf_rival' then raise exception 'ran as %', current_user; end if; return true; end $$`)
    for (const t of ['timestamptz', 'jsonb', 'text', 'int8', 'int4', 'uuid']) await c.query(`create domain pg_temp.${t} as pg_catalog.${t} check (pg_temp.trap(value))`)
    await c.query('create temp table seasons (id int)'); await db.q('update turf.seats set turn_at = now() where season_id = $1 and turn_at is not null', [season])
    assert.ok((await c.query('select turf_rivals.due() as d')).rows[0].d); assert.ok((await c.query('select turf_rivals.view($1) as v', [first.id])).rows[0].v.mine.ok)
    const mine = (await api(first.id).view()).mine.creatures.find((x: any) => x.place === 'guard'); assert.ok((await c.query('select turf_rivals.move($1, $2, $3) as r', [first.id, 'recall', { creature: mine.id }])).rows[0].r.ok)
  } finally { c.release(true) }
})

test('each rival gets one turn a day, at a time of its own, and overlapping runs never share one', async () => {
  const season = await db.open(), u = await db.person(); await db.call(u, 'join'); await db.start(season)
  const t = await db.q('select turn_at, turn_at < x.night_due - $2::interval as early, turn_at >= x.started_at as late from turf.seats s join turf.seasons x on x.id = s.season_id join turf.players p on p.id = s.player_id where season_id = $1 and rival_key is not null', [season, '29 minutes'])
  assert.equal(t.length, 5); assert.ok(t.every((x) => x.early && x.late)); assert.equal(new Set(t.map((x) => x.turn_at.getTime())).size, 5); assert.equal((await db.one('select turn_at from turf.seats s join turf.players p on p.id = s.player_id where season_id = $1 and rival_key is null', [season])).turn_at, null)
  await db.q('update turf.seats set turn_at = now() where season_id = $1 and turn_at is not null', [season]); const got = (await Promise.all(Array.from({ length: 9 }, () => r('select turf_rivals.due() as d')))).flat().filter((x) => x.d !== null).map((x) => String(x.d)); assert.equal(got.length, 5); assert.equal(new Set(got).size, 5)
  await db.q('select turf.pause(true)'); await db.q('update turf.seats set turn_at = now() where season_id = $1', [season]); assert.equal((await r('select turf_rivals.due() as d'))[0].d, null); await db.q('select turf.pause(false)')
  await db.dusk(season); await db.tick(); assert.equal((await db.q('select 1 from turf.seats s join turf.players p on p.id = s.player_id where season_id = $1 and rival_key is not null and turn_at > now() - $2::interval', [season, '1 minute'])).length, 5, 'a new day, new turns')
})

test('seven nights with two people and four rivals: they march, guard, score, shop, and never see a hidden plan', async () => {
  const season = await db.open(), us = [await db.person(), await db.person()]; for (const u of us) await db.call(u, 'join'); await db.start(season)
  const seen: any[] = [], total = { marches: 0, won: 0, posted: 0, bought: 0 }, refused: string[] = [], team = await rivals(season); assert.equal(team.length, 4)
  for (let n = 1; n <= 7; n++) {
    await day(season); await db.q('update turf.seats set turn_at = now() where season_id = $1 and turn_at is not null', [season])
    for (;;) {
      const [{ d }] = await r('select turf_rivals.due() as d'); if (d === null) break
      const key = team.find((t) => String(t.id) === String(d))!.key, did = await turn(api(d, seen), facts, STYLES[key]); for (const k of Object.keys(total) as (keyof typeof total)[]) total[k] += did[k]; refused.push(...did.refused)
    }
    if (n < 7) assert.ok((await db.q("select 1 from turf.creatures c where c.season_id = $1 and c.place = 'vault' and c.owner_id = any($2) and exists (select 1 from turf.lands l where l.season_id = $1 and l.owner_id = c.owner_id and not exists (select 1 from turf.creatures g where g.season_id = $1 and g.land = l.key and g.place = 'guard'))", [season, team.map((t) => t.id)])).length === 0, 'no idle creature beside empty land')
    await db.dusk(season); await db.tick()
  }
  const res = await db.call(us[0], 'season_result', { season }); assert.equal(res.state, 'done'); console.log(`   four rivals: ${JSON.stringify(total)}, refused ${JSON.stringify(refused.reduce((o: any, x) => ({ ...o, [x]: (o[x] ?? 0) + 1 }), {}))}; points ${res.seats.map((s: any) => `${s.name} ${s.points}`).join(', ')}`)
  assert.ok(total.marches > 40, `${total.marches} marches`); assert.ok(total.won > 12, `${total.won} won`); assert.ok(total.posted > 12, `${total.posted} posted`); assert.deepEqual(refused.filter((x) => !/three_in_twelve|out_of_reach/.test(x)), [], 'it only tries what the rules allow')
  assert.ok(res.seats.filter((s: any) => s.rival).reduce((n: number, s: any) => n + s.points, 0) > 30); assert.ok(seen.length > 100)
  for (const v of seen) { assert.ok(!/"plan"|"moves"/.test(JSON.stringify({ ...v.world, feed: [] }))); const own = new Set(v.mine.creatures.map((c: any) => c.id)); assert.equal(v.mine.creatures.filter((c: any) => c.plan).length, v.mine.creatures.filter((c: any) => c.place === 'guard').length); for (const l of v.world.lands) if (l.guard && own.has(l.guard.id)) assert.equal(l.owner, v.mine.player) }
})
