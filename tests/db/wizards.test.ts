// The friends' shared world: the list of moves behind it. Usage: node --test tests/db/wizards.test.ts
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import { startDb } from './harness.ts'

const CODE = 'testworldtestworld01', OTHER = 'otherworldotherwor02', BUILD = '0123456789ab'
let db: Awaited<ReturnType<typeof startDb>>
before(async () => { db = await startDb({ until: '0' }); await db.pool.query(readFileSync('supabase/wizards/world.sql', 'utf8')) })
after(() => db.stop())
beforeEach(async () => { await db.pool.query('truncate wizards.worlds restart identity cascade'); await db.pool.query('insert into wizards.worlds (code, build) values ($1, $3), ($2, $3)', [CODE, OTHER, BUILD]) })

/** Calls a function as a phone would: signed out. */
async function anon(sql: string, args: unknown[] = []) {
  const c = await db.pool.connect()
  try { await c.query('begin'); await c.query('set local role anon'); const r = await c.query(sql, args); await c.query('commit'); return r.rows[0] } catch (e) { await c.query('rollback'); throw e } finally { c.release() }
}
type Reply = { said: string; now: number; players: { slot: number; seat: number; name: string }[]; season: { id: number; n: number; seed: number; build: string; nights: number[] } | null; moves: { seq: number; at: number; seat: number; name: string; args: unknown[]; tag: string }[] }
const look = async (code = CODE, season: number | null = null, seen = 0): Promise<Reply> => (await anon('select public.wizards_look($1, $2, $3) r', [code, season, seen])).r
const join = async (slot: number, seat: number, name = `Friend ${slot}`, build = BUILD, code = CODE): Promise<Reply> => (await anon('select public.wizards_join($1, $2, $3, $4, $5) r', [code, slot, name, seat, build])).r
let tags = 0
const move = async (season: number, seen: number, slot: number, name = 'gather', args: unknown = ['c1'], { day = 1, build = BUILD, tag = `tag${String(++tags).padStart(9, '0')}`, code = CODE } = {}): Promise<Reply> =>
  (await anon('select public.wizards_move($1, $2, $3, $4, $5, $6, $7, $8, $9) r', [code, season, seen, day, build, slot, name, JSON.stringify(args), tag])).r
/** Moves the season's nights, so that `past` of them are behind us. */
const nights = (past: number) => db.pool.query("update wizards.seasons set nights = (select array_agg(now() + (d - $1 + 0.5) * interval '1 day' order by d) from generate_series(0, 6) d)", [past])

test('the first friend starts a season, and nights fall at nine in the evening in Toronto', async () => {
  assert.equal((await look()).season, null)
  const said = await join(2, 4, '  Sam   Lee '); assert.equal(said.said, 'ok'); assert.deepEqual(said.moves, []); const r = await look(); assert.deepEqual(r.players, [{ slot: 2, seat: 4, name: 'Sam Lee' }]); assert.equal(r.season!.n, 1); assert.equal(r.season!.nights.length, 7)
  assert.deepEqual(r.moves.map(({ seq, seat, name, args }) => ({ seq, seat, name, args })), [{ seq: 1, seat: 4, name: 'arrive', args: [{ name: 'Sam Lee', slot: 2 }] }])
  for (const n of r.season!.nights) assert.equal(new Date(n).toLocaleTimeString('en-GB', { timeZone: 'America/Toronto' }), '21:00:00')
  assert.ok(r.season!.nights[0] - r.now >= 3 * 3600e3 - 1000 && r.season!.nights[0] - r.now < 27 * 3600e3 + 1000)
})
test('nights stay at nine when the clocks change', async () => {
  const { rows } = await db.pool.query("select ((date '2027-03-10' + d) + time '21:00') at time zone 'America/Toronto' as t from generate_series(0, 6) d")
  assert.ok(rows.every((x: { t: Date }) => x.t.toLocaleTimeString('en-GB', { timeZone: 'America/Toronto' }) === '21:00:00'))
})
test('a robe and a home belong to one person', async () => {
  await join(1, 1); assert.equal((await join(1, 2)).said, 'taken'); assert.equal((await join(2, 1)).said, 'seat'); assert.equal((await join(2, 2)).said, 'ok'); assert.equal((await join(3, 3, 'x')).said, 'no'); assert.equal((await join(3, 3, '<b>hi</b>')).said, 'no'); assert.equal((await join(6, 3)).said, 'no'); assert.equal((await join(3, 7)).said, 'no')
  assert.equal((await join(3, 3, 'Late', 'ffffffffffff')).said, 'build'); assert.equal((await look()).players.length, 2)
})
test('a move goes on the list once, and only from somebody who has seen everything before it', async () => {
  const s = (await join(1, 1)).season!.id; await join(2, 2)
  assert.equal((await move(s, 1, 1)).said, 'stale'); const r = await move(s, 2, 1, 'march', ['c1', 'kilnmouth', 'attack'], { tag: 'sametagsametag' }); assert.equal(r.said, 'ok'); assert.deepEqual(r.moves.map((m) => [m.seq, m.seat, m.name]), [[3, 1, 'march']])
  const twice = await move(s, 2, 1, 'march', ['c1', 'kilnmouth', 'attack'], { tag: 'sametagsametag' }); assert.equal(twice.said, 'ok'); assert.equal((await look()).moves.length, 3)
  assert.equal((await move(s, 3, 1, 'gather', ['c1'], { day: 2 })).said, 'stale'); assert.equal((await move(s, 3, 1, 'gather', ['c1'], { build: 'ffffffffffff' })).said, 'build')
  for (const [slot, name, args] of [[3, 'gather', ['c1']], [1, 'arrive', [{}]], [1, 'endDay', []], [1, 'lapse', []], [1, 'gather', {}], [1, 'gather', ['x'.repeat(500)]]] as const) assert.equal((await move(s, 3, slot, name, args)).said, 'no', name)
  assert.equal((await move(s, 3, 1, 'gather', ['c1'], { tag: 'BAD TAG' })).said, 'no'); assert.equal((await look()).moves.length, 3); assert.deepEqual((await look(CODE, s, 2)).moves.map((m) => m.seq), [3])
})
test('worlds can’t see or touch each other, and a wrong code opens nothing', async () => {
  const s = (await join(1, 1)).season!.id; await join(1, 1, 'Stranger', BUILD, OTHER)
  assert.equal((await move(s, 1, 1, 'gather', ['c1'], { code: OTHER })).said, 'over'); assert.deepEqual((await look(OTHER)).players.map((p) => p.name), ['Stranger']); assert.equal((await look()).moves.length, 1)
  for (const code of ['', 'nope', 'x'.repeat(20), null]) await assert.rejects(anon('select public.wizards_look($1)', [code]), /no such world/)
})
test('a phone can only use the four functions', async () => {
  for (const sql of ['select * from wizards.worlds', 'select * from wizards.moves', 'insert into wizards.worlds (code) values (\'aaaaaaaaaaaaaaaaaa\')', "select wizards.view(1, null, 0, 'ok')", 'select wizards.start_season(1, \'0123456789ab\')', "select wizards.append(1, now(), 1, 'buy', '[]', 'aaaaaaaa')"]) await assert.rejects(anon(sql), /permission denied/, sql)
  const { rows } = await db.pool.query("select p.proname, p.prosecdef, p.proconfig from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute') order by 1")
  assert.deepEqual(rows.map((r: { proname: string }) => r.proname), ['wizards_again', 'wizards_join', 'wizards_look', 'wizards_move']); assert.ok(rows.every((r: { proconfig: string[] }) => r.proconfig.includes('search_path=pg_catalog, pg_temp')))
  assert.equal((await db.pool.query("select count(*)::int n from pg_tables where schemaname = 'wizards' and not rowsecurity")).rows[0].n, 0)
})
test('after the seventh night nothing moves, and one new season starts for everybody', async () => {
  const s = (await join(1, 1)).season!.id; await join(2, 5); await nights(6); assert.equal((await move(s, 2, 1, 'gather', ['c1'], { day: 7 })).said, 'ok'); assert.equal((await anon('select public.wizards_again($1, $2, $3) r', [CODE, s, BUILD])).r.season.id, s, 'not before it is over')
  await nights(7); assert.equal((await move(s, 3, 1, 'gather', ['c1'], { day: 8 })).said, 'over')
  const all = await Promise.all(Array.from({ length: 8 }, () => anon('select public.wizards_again($1, $2, $3) r', [CODE, s, BUILD]))); assert.equal(new Set(all.map((x) => x.r.season.id)).size, 1)
  const r = await look(); assert.equal(r.season!.n, 2); assert.notEqual(r.season!.id, s); assert.deepEqual(r.moves.map((m) => [m.name, m.seat]), [['arrive', 1], ['arrive', 5]]); assert.equal((await move(s, 3, 1)).said, 'over')
})
test('five phones at once: no gaps, no doubles, moments never go backwards', async () => {
  for (const x of [1, 2, 3, 4]) await join(x, x); const s = (await look()).season!.id; let stale = 0
  const phone = async (slot: number) => { let seen = 0; for (let i = 0; i < 20; i++) { const tag = `phone${slot}move${i}x`; for (;;) { const r = await move(s, seen, slot, 'gather', [i], { tag }); seen = r.moves.at(-1)?.seq ?? seen; if (r.said === 'ok') break; assert.equal(r.said, 'stale'); stale++ } } }
  await Promise.all([...[1, 2, 3, 4].map(phone), (async () => { assert.equal((await join(5, 6)).said, 'ok'); await phone(5) })()])
  const { moves } = await look(); assert.equal(moves.length, 105); assert.deepEqual(moves.map((m) => m.seq), moves.map((_, i) => i + 1)); assert.ok(moves.every((m, i) => !i || m.at >= moves[i - 1].at)); assert.ok(stale > 10, `only ${stale} collisions`)
  for (const slot of [1, 2, 3, 4]) assert.deepEqual(moves.filter((m) => m.seat === slot && m.name === 'gather').map((m) => m.args[0]), Array.from({ length: 20 }, (_, i) => i))
})
test('nine o’clock between two looks at the clock: a move is on the day it was checked for', async () => {
  const s = (await join(1, 1)).season!.id; let ok = 0
  for (let i = 0; i < 120; i++) {
    await db.pool.query("update wizards.seasons set nights = (select array_agg(clock_timestamp() + ($1::int % 12) * interval '0.4 milliseconds' + interval '1 millisecond' + d * interval '1 day' order by d) from generate_series(0, 6) d)", [i])
    const r = await move(s, 1 + ok, 1, 'gather', [i], { day: 1 }); if (r.said !== 'ok') { assert.equal(r.said, 'stale'); continue }
    ok++; assert.ok(r.moves.at(-1)!.at < r.season!.nights[0], `move ${i} was checked for day 1 and stamped on day 2`)
  }
})
test('a page with old rules can’t start a season, and long lists come in pages', async () => {
  assert.equal((await join(1, 1, 'Old', 'aaaaaaaaaaaa')).said, 'build'); assert.equal((await look()).season, null); const s = (await join(1, 1)).season!.id
  await nights(7); assert.equal((await anon('select public.wizards_again($1, $2, $3) r', [CODE, s, 'aaaaaaaaaaaa'])).r.said, 'build'); assert.equal((await look()).season!.id, s)
  await db.pool.query("insert into wizards.moves select $1, i, now(), 1, 'gather', '[]', 'fill' || i from generate_series(2, 1300) i", [s]); let seen = 0, pages = 0; for (;;) { const r = await look(CODE, s, seen); if (!r.moves.length) break; pages++; assert.equal(r.moves[0].seq, seen + 1); seen = r.moves.at(-1)!.seq } assert.equal(seen, 1300); assert.equal(pages, 3)
})
test('two people want the same robe at the same moment', async () => {
  const all = await Promise.all([1, 2, 3, 4, 5, 6].map((seat) => join(1, seat, `Friend ${seat}`))); assert.equal(all.filter((r) => r.said === 'ok').length, 1); assert.equal((await look()).players.length, 1); assert.equal((await db.pool.query('select count(*)::int n from wizards.seasons')).rows[0].n, 1)
})
