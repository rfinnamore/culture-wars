import { after, afterEach, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import '../../prototypes/war/rules.js'
import '../../prototypes/turf/fight.js'
// @ts-expect-error a plain script
import { COPIES, copies, FILE, sql } from '../../scripts/make-turf-facts.mjs'
import { HOMES, startTurf, type Turf } from './turf.ts'

const { War, Fight } = globalThis as any
let db: Turf
before(async () => { db = await startTurf() })
after(async () => { await db?.stop() })
beforeEach(async () => { await db.clear() })
afterEach(async () => {
  assert.deepEqual(await db.q('select * from turf.check_books()'), [])
  assert.deepEqual(await db.q('select fn, code, message from turf.faults'), [])
})
const people = (n: number) => Promise.all(Array.from({ length: n }, () => db.person()))
const mine = async (who: string) => (await db.call(who, 'mine')).creatures as any[]

test('the facts migration and the rivals’ copies match the prototype files', () => {
  assert.equal(readFileSync(FILE, 'utf8'), sql()); for (const [name, body] of Object.entries(copies())) assert.equal(readFileSync(new URL(name, COPIES), 'utf8'), body, name)
})

test('twenty people join at once: six seats, one grant each, fourteen told it is full', async () => {
  await db.open()
  const all = await people(20), r = await Promise.all(all.map((u) => db.call(u, 'join')))
  assert.equal(r.filter((x) => x.ok).length, 6); assert.deepEqual(r.filter((x) => x.ok).map((x) => x.home).sort(), HOMES)
  assert.equal(r.filter((x) => x.why === 'full').length, 14)
  for (const [i, u] of all.entries()) {
    const m = await db.call(u, 'mine')
    if (!r[i].ok) { assert.equal(m.why, 'not_joined'); continue }
    assert.equal(m.tokens, 60); assert.equal(m.creatures.length, 4); assert.equal(m.home, r[i].home)
    assert.equal(m.creatures.filter((c: any) => c.tier === 'rare').length, 1); assert.equal(m.creatures.filter((c: any) => c.tier === 'common').length, 3)
    assert.equal(new Set(m.creatures.map((c: any) => c.species)).size, 4); assert.ok(m.creatures.every((c: any) => c.given && c.place === 'vault'))
  }
})

test('one person joining twenty times at once gets one seat and one grant', async () => {
  await db.open()
  const u = await db.person(), r = await Promise.all(Array.from({ length: 20 }, () => db.call(u, 'join')))
  assert.ok(r.every((x) => x.ok)); assert.equal(new Set(r.map((x) => x.home)).size, 1)
  const m = await db.call(u, 'mine'); assert.equal(m.tokens, 60); assert.equal(m.creatures.length, 4)
})

test('strangers, signed-out visitors and edited profiles get nothing', async () => {
  const guest = await db.person(), stranger = await db.person(false)
  assert.equal((await db.call(guest, 'join')).why, 'no_season')
  const season = await db.open()
  const [{ provider_id }] = await db.q('select provider_id from auth.identities where user_id = $1', [guest])
  // Players can edit this column themselves, so claiming a guest's id there must not help.
  await db.q('update auth.users set raw_user_meta_data = $2 where id = $1', [stranger, { provider_id, sub: provider_id }])
  for (const fn of ['join', 'world', 'mine']) assert.equal((await db.call(stranger, fn)).why, 'not_invited')
  assert.equal((await db.move(stranger, 'show', { creature: 1 })).why, 'not_joined')
  for (const fn of ['join', 'world', 'mine']) await assert.rejects(db.call(null, fn), /permission denied/)
  assert.equal((await db.q('select 1 from turf.players where user_id = $1', [stranger])).length, 0)
  await db.call(guest, 'join'); await db.start(season)
  assert.equal((await db.call(await db.person(), 'join')).why, 'already_started'); assert.ok((await db.call(guest, 'join')).ok)
})

test('one guest is one player, whatever login they come back with', async () => {
  await db.open(); const u = await db.person(); await db.call(u, 'join')
  const other = await db.user(); await db.q('update auth.identities set user_id = $2 where user_id = $1', [u, other])
  assert.equal((await db.call(other, 'join')).why, 'other_login'); assert.equal((await db.q('select 1 from turf.seats s join turf.seasons x on x.id = s.season_id where x.state = $1', ['open'])).length, 1)
})

test('opening guards are the least rare, a season keeps the dials it opened with, and an open one can be called off', async () => {
  let season = await db.open(); const u = await db.person(); await db.call(u, 'join'); const me = await db.playerOf(u), c = await mine(u)
  await db.q("update turf.creatures set species = case when id = $2 then species else 'ammit' end, tier = case when id = $2 then 'crown' else 'common' end where owner_id = $1", [me, c[0].id]) // the only native is a Crown
  await db.start(season); assert.equal((await mine(u)).find((x) => x.id === c[0].id).place, 'vault')
  await db.clear(); season = await db.open(); await db.q("update turf.dials set value = 90 where key = 'start_tokens'"); const v = await db.person(); await db.call(v, 'join'); assert.equal((await db.call(v, 'mine')).tokens, 60)
  await db.q("update turf.dials set value = 60 where key = 'start_tokens'"); await db.q("update turf.seasons set state = 'done' where id = $1", [season]); assert.ok(await db.open())
})

test('a broken catch-up says nothing about why', async () => {
  const season = await db.open(), u = await db.person(); await db.call(u, 'join'); await db.start(season); const [{ d }] = await db.q("select pg_get_functiondef('turf.catch_up'::regproc) as d")
  await db.q("create or replace function turf.catch_up(p_season turf.seasons, p_at timestamptz) returns turf.seasons language plpgsql as $$ begin raise exception 'plan is strike, block, trick'; end $$")
  await assert.rejects(db.move(u, 'show', { creature: 1 }), (e: Error) => e.message === 'broken'); await db.q(d)
})

test('names come from Discord, cleaned', async () => {
  await db.open()
  const name = async (data: object) => { const u = await db.person(true, data); await db.call(u, 'join'); return (await db.call(u, 'mine')).name }
  assert.equal(await name({ full_name: 'plain', custom_claims: { global_name: 'Shown' } }), 'Shown')
  assert.equal(await name({ full_name: '  a\u202Eb\nc  ' }), 'a b c'); assert.equal(await name({}), 'Player'); assert.equal((await name({ name: 'x'.repeat(50) })).length, 32)
})

test('a started season: rivals in the free seats, two standing guards each, a full world', async () => {
  const season = await db.open(), us = await people(2)
  for (const u of us) await db.call(u, 'join')
  await db.start(season); await assert.rejects(db.start(season), /not_open/)
  const w = await db.call(us[0], 'world')
  assert.deepEqual(w.seats.map((s: any) => s.home).sort(), HOMES); assert.equal(w.seats.filter((s: any) => s.rival).length, 4); assert.equal(w.season.night, 1)
  assert.equal(w.lands.length, 24); assert.ok(w.lands.every((l: any) => l.guard)); assert.equal(w.lands.filter((l: any) => l.visitor).length, 5); assert.equal(w.market.length, 6)
  for (const s of w.seats) {
    const own = w.lands.filter((l: any) => l.owner === s.player); assert.equal(own.length, 2)
    assert.ok(own.every((l: any) => l.guard.stood === 0 && l.guard.tier === 'common'), 'nobody has their Rare put at risk for them')
  }
  assert.ok(w.lands.filter((l: any) => !l.owner).every((l: any) => l.key !== 'the-gate' || l.guard.tier !== 'common'))
  const due = await db.one("select extract(hour from night_due at time zone 'America/Toronto')::int as h, night_due - started_at >= interval '12 hours' as far, night_due - started_at < interval '36 hours' as near from turf.seasons where id = $1", [season])
  assert.deepEqual(due, { h: 21, far: true, near: true })
  const names = await db.q("select species, name from turf.creatures where place <> 'gone' group by 1, 2 having count(*) > 1"); assert.deepEqual(names, [])
})

test('posting, plans, recall and display follow the rules', async () => {
  const season = await db.open(), [u, v] = await people(2)
  await db.call(u, 'join'); await db.call(v, 'join')
  const first = (await mine(u))[0].id
  assert.equal((await db.move(u, 'show', { creature: first })).why, 'not_started')
  await db.start(season)
  const no = async (fn: string, args: object, why: string) => assert.equal((await db.move(u, fn, args as any)).why, why, `${fn} ${JSON.stringify(args)}`)
  let c = await mine(u); const guards = c.filter((x) => x.place === 'guard'), vault = c.filter((x) => x.place === 'vault'), [a, b] = guards.map((g) => g.land), theirs = (await mine(v))[0]
  await no('post', { creature: theirs.id, land: a }, 'not_yours'); await no('post', { creature: 999999, land: a }, 'not_yours'); await no('post', { creature: null, land: a }, 'not_yours')
  await no('post', { creature: vault[0].id, land: 'the-gate' }, 'not_your_land'); await no('post', { creature: vault[0].id, land: 'nowhere' }, 'not_your_land'); await no('post', { creature: vault[0].id, land: null }, 'not_your_land')
  for (const plan of [['strike', 'strike', 'strike'], ['strike', 'block'], ['strike', 'block', 'bite'], [], ['strike', null, 'block'], ['strike', 'block', 'trick', 'block']]) await no('post', { creature: vault[0].id, land: a, plan }, 'bad_plan')
  await no('set_plan', { creature: vault[0].id, plan: ['strike', 'block', 'trick'] }, 'not_guarding'); await no('set_plan', { creature: guards[0].id, plan: null }, 'bad_plan')
  await no('recall', { creature: vault[0].id }, 'not_guarding'); await no('unshow', { creature: vault[0].id }, 'not_on_display')
  // A new guard sends the old one home and starts from today; a new plan on the same land keeps it standing.
  let r = await db.move(u, 'post', { creature: guards[0].id, land: a }); assert.equal(r.stood, 0)
  r = await db.move(u, 'post', { creature: vault[0].id, land: a, plan: ['trick', 'trick', 'block'] }); assert.equal(r.stood, 1); assert.deepEqual(r.plan, ['trick', 'trick', 'block'])
  c = await mine(u); assert.equal(c.find((x) => x.id === guards[0].id).place, 'vault'); assert.equal(c.find((x) => x.id === guards[0].id).plan, null)
  assert.ok((await db.move(u, 'post', { creature: guards[1].id, land: a })).ok); c = await mine(u)
  assert.equal(c.find((x) => x.id === guards[1].id).land, a); assert.equal((await db.call(u, 'world')).lands.find((l: any) => l.key === b).guard, null)
  assert.ok((await db.move(u, 'set_plan', { creature: guards[1].id, plan: ['block', 'block', 'trick'] })).ok); assert.ok((await db.move(u, 'recall', { creature: guards[1].id })).ok)
  for (const x of [vault[0], vault[1], guards[0]]) assert.ok((await db.move(u, 'show', { creature: x.id })).ok)
  await no('show', { creature: guards[1].id }, 'display_full'); await no('post', { creature: vault[0].id, land: a }, 'wrong_place')
  assert.ok((await db.move(u, 'unshow', { creature: vault[0].id })).ok)
  assert.equal((await db.call(v, 'world')).seats.find((s: any) => s.display.length).display.length, 2)
  assert.equal(Number((await db.one('select count(*) from turf.plans p join turf.creatures x on x.id = p.creature_id where x.place not in ($1, $2)', ['guard', 'visit'])).count), 0, 'only guards and visitors have plans')
})

test('the vault holds six, and a paused season refuses moves but can be read', async () => {
  const season = await db.open(), u = await db.person(); await db.call(u, 'join'); await db.start(season)
  const me = await db.playerOf(u); let c = await mine(u)
  await db.move(u, 'show', { creature: c[0].id })
  await db.q("select turf.new_creature('omen', 'common', $1, $2, 'vault') from generate_series(1, 3)", [me, season])
  assert.equal((await db.move(u, 'unshow', { creature: c[0].id })).why, 'vault_full')
  await db.q("update turf.seasons set state = 'paused' where id = $1", [season])
  assert.equal((await db.move(u, 'show', { creature: c[1].id })).why, 'paused'); assert.equal((await db.call(u, 'world')).season.state, 'paused')
})

test('the same request does the thing once, and an id cannot be used for something else', async () => {
  const season = await db.open(), u = await db.person(); await db.call(u, 'join'); await db.start(season)
  const c = await mine(u), id = randomUUID(), g = c.find((x) => x.place === 'guard')
  const r = await Promise.all(Array.from({ length: 12 }, () => db.move(u, 'post', { creature: g.id, land: g.land }, id)))
  assert.equal(new Set(r.map((x) => JSON.stringify(x))).size, 1, 'one random plan, not twelve'); assert.ok(r[0].ok)
  assert.equal((await db.move(u, 'recall', { creature: g.id }, id)).why, 'request_reused'); assert.equal((await db.call(u, 'recall', { request: null, creature: g.id })).why, 'bad_request')
})

test('a fault undoes the move, says only "broken", and the same request can be tried again', async () => {
  const season = await db.open(), u = await db.person(); await db.call(u, 'join'); await db.start(season)
  const g = (await mine(u)).find((x) => x.place === 'guard'), id = randomUUID(), before = await mine(u)
  await db.q("create function turf.trip() returns trigger language plpgsql as $$ begin raise exception 'secret detail'; end $$; create trigger trip before delete on turf.plans for each row execute function turf.trip()")
  assert.deepEqual(await db.move(u, 'recall', { creature: g.id }, id), { ok: false, why: 'broken' }); assert.deepEqual(await mine(u), before)
  await db.q('drop trigger trip on turf.plans; drop function turf.trip()')
  const f = await db.one('select message, args from turf.faults'); assert.match(f.message, /secret detail/); assert.ok(!('plan' in f.args)); await db.q('delete from turf.faults')
  assert.ok((await db.move(u, 'recall', { creature: g.id }, id)).ok)
})

test('coming back: Tokens and creatures are topped up, never doubled, and display pieces go back to work first', async () => {
  let season = await db.open(); const u = await db.person(); await db.call(u, 'join'); await db.start(season)
  const me = await db.playerOf(u); let c = await mine(u)
  await db.q('select turf.mint($1, 40, $2, $3)', [me, 'admin', season]); await db.clear()
  assert.equal((await db.move(u, 'post', { creature: c[0].id, land: 'the-gate' })).why, 'no_season')
  for (const x of c.slice(0, 3)) assert.ok((await db.move(u, 'show', { creature: x.id })).ok, 'the display can change between seasons')
  season = await db.open(); await db.call(u, 'join')
  let m = await db.call(u, 'mine'); assert.equal(m.tokens, 100); assert.deepEqual(m.creatures.map((x: any) => x.id), c.map((x) => x.id)); assert.ok(m.creatures.every((x: any) => x.place === 'vault'))
  await db.clear(); await db.q("update turf.creatures set owner_id = null, place = 'gone' where id = any($1)", [[c[0].id, c[1].id]])
  await db.q("select turf.post(t, 'purse', -90, 'admin', $1), turf.post(t, 'burn', 90, 'admin') from (select gen_random_uuid() as t) x", [me])
  await db.open(); await db.call(u, 'join'); m = await db.call(u, 'mine')
  assert.equal(m.tokens, 60); assert.equal(m.creatures.length, 4); assert.ok(m.creatures.slice(2).every((x: any) => x.tier === 'common' && x.given))
})

test('stats, plans and chance match the prototype', async () => {
  const species = await db.q('select key, stats from turf.species_facts'), natures = await db.q('select key, up, down, instinct from turf.nature_facts')
  const got = await db.q('select s.key as s, n.key as n, t.key as t, turf.stats_of(s.key, n.key, t.key) as v from turf.species_facts s, turf.nature_facts n, turf.tier_facts t')
  assert.equal(got.length, 16 * 12 * 4)
  for (const g of got) {
    const base = species.find((x) => x.key === g.s).stats, n = natures.find((x) => x.key === g.n)
    assert.deepEqual(g.v, Fight.strong(base.map((v: number, i: number) => v + Number(i === n.up - 1) - Number(i === n.down - 1)), g.t))
  }
  for (const n of natures) {
    const plans = await db.q('select turf.habit_plan($1) as p from generate_series(1, 400)', [n.key]); assert.ok(plans.every((x) => War.goodPlan(x.p)))
    const near = plans.filter((x) => x.p.filter((m: string, i: number) => m !== n.instinct[i]).length <= 1).length; assert.ok(near > 240 && near < 330, `${n.key}: ${near} of 400 near the habit`)
  }
  const rolls = (await db.q('select turf.roll(6) as r, count(*)::int as n from generate_series(1, 6000) group by 1 order by 1')); assert.deepEqual(rolls.map((x) => x.r), [0, 1, 2, 3, 4, 5]); assert.ok(rolls.every((x) => x.n > 850 && x.n < 1150))
  const tiers = Object.fromEntries((await db.q(`select turf.visitor_tier('arclight', '{"wild_rare_pct": 38}') as t, count(*)::int as n from generate_series(1, 4000) group by 1`)).map((x) => [x.t, x.n / 40]))
  assert.ok(Math.abs(tiers.common - 62) < 4 && Math.abs(tiers.rare - 26) < 4 && Math.abs(tiers.epic - 9) < 3 && Math.abs(tiers.crown - 3) < 2, JSON.stringify(tiers))
  assert.deepEqual(await db.q("select turf.next_night('2027-03-13 22:00-05', 21) - '2027-03-13 22:00-05'::timestamptz as gap").then((r) => ({ ...r[0].gap })), { hours: 22 }, 'the night the clocks change is still 21:00')
})

test('browsers reach the listed functions and nothing else', async () => {
  const fns = await db.q(`select n.nspname || '.' || p.proname as f, r.rolname as r from pg_proc p join pg_namespace n on n.oid = p.pronamespace, pg_roles r
    where n.nspname like 'turf%' and r.rolname in ('anon', 'authenticated', 'service_role') and has_function_privilege(r.oid, p.oid, 'execute') order by 1`)
  assert.deepEqual(fns, ['buy', 'feed', 'join', 'march', 'mine', 'peek', 'play_round', 'post', 'recall', 'season_result', 'set_plan', 'show', 'unshow', 'use_item', 'world'].map((f) => ({ f: `turf_api.${f}`, r: 'authenticated' })))
  assert.deepEqual(await db.q("select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'turf' and c.relkind = 'r' and not c.relrowsecurity"), [])
  assert.deepEqual(await db.q("select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'turf_api'"), [], 'no tables or views beside the functions')
  assert.deepEqual(await db.q("select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname like 'turf%' and coalesce(proconfig::text, '') <> '{\"search_path=pg_catalog, pg_temp\"}'"), [], 'an empty path would still look in the caller’s temporary schema first')
  const u = await db.person()
  for (const t of await db.q("select tablename as t from pg_tables where schemaname = 'turf'")) await assert.rejects(db.as(u, `select * from turf.${t.t}`), /permission denied/)
  await assert.rejects(db.q("update turf.ledger set amount = 1"), /never changed/); await assert.rejects(db.q('delete from turf.ledger'), /never changed/)
  await assert.rejects(db.q("update turf.dials set value = 99 where key = 'pay'"), /check/)
})

test('nobody is ever told another player’s Tokens, Vault or plans', async () => {
  const season = await db.open(), us = await people(3)
  for (const u of us) await db.call(u, 'join'); await db.start(season)
  for (const u of us) { const c = await mine(u); for (const x of c) await db.move(u, 'post', { creature: x.id, land: c.find((y) => y.land)!.land }) }
  for (const u of us) await db.call(u, 'world')
  const vault = await db.q("select c.id, p.user_id from turf.creatures c join turf.players p on p.id = c.owner_id where c.place = 'vault' and c.season_id = $1", [season])
  let worlds = 0
  for (const h of db.heard) {
    if (h.fn !== 'world') continue
    worlds++; assert.ok(!/"(plan|moves|tokens|balance|given|user_id|discord_id)"/.test(h.text))
  }
  assert.ok(worlds > 5)
  for (const u of us) {
    const w = await db.call(u, 'world'), ids = new Set([...JSON.stringify(w).matchAll(/"id": ?"?(\d+)/g)].map((m) => m[1]))
    for (const v of vault) assert.ok(!ids.has(String(v.id)), 'a creature in a Vault showed up in the public world')
    const own = (await db.q('select c.id from turf.creatures c join turf.players p on p.id = c.owner_id where p.user_id = $1', [u])).map((x) => Number(x.id))
    assert.ok((await mine(u)).every((c) => own.includes(c.id)))
  }
})

test('crossfire: joins, moves and season changes at once leave one tidy world', async () => {
  let done = 0
  for (let round = 0; round < 4; round++) {
    await db.clear(); const season = await db.open(), us = await people(8)
    await Promise.all([...us.map((u) => db.call(u, 'join')), ...us.slice(0, 4).map((u) => db.move(u, 'show', { creature: 1 }))])
    await db.start(season)
    const seated = []; for (const u of us) { const m = await db.call(u, 'mine'); if (m.ok) seated.push({ u, c: m.creatures.map((x: any) => x.id), lands: m.creatures.filter((x: any) => x.land).map((x: any) => x.land) }) }
    assert.equal(seated.length, 6)
    const shots = seated.flatMap((s) => Array.from({ length: 25 }, (_, i) => {
      const creature = s.c[i % 4], land = s.lands[i % 2]
      return [() => db.move(s.u, 'post', { creature, land }), () => db.move(s.u, 'show', { creature }), () => db.move(s.u, 'unshow', { creature }), () => db.move(s.u, 'recall', { creature }), () => db.call(s.u, 'world')][i % 5]
    }))
    const r = await Promise.all(shots.sort(() => Math.random() - 0.5).map((f) => f())); done += r.filter((x) => x.ok && !x.season).length
    assert.ok(r.every((x) => x.why !== 'broken'))
    assert.deepEqual(await db.q("select owner_id from turf.creatures where owner_id is not null group by 1 having count(*) filter (where place = 'display') > 3 or count(*) filter (where place in ('vault', 'guard', 'listed')) > 6"), [])
    assert.deepEqual(await db.q("select id from turf.creatures c where (place in ('guard', 'visit')) <> exists (select 1 from turf.plans p where p.creature_id = c.id) and place <> 'gone'"), [])
  }
  assert.ok(done > 150, `only ${done} moves went through`)
})
