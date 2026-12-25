import { after, afterEach, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { startTurf, type Turf } from './turf.ts'

const PLAN = ['strike', 'block', 'trick'], MOVES = PLAN
let db: Turf
before(async () => { db = await startTurf() })
after(async () => { await db?.stop() })
beforeEach(async () => { await db.clear() })
const tidy = async () => {
  assert.deepEqual(await db.q('select * from turf.check_books()'), []); assert.deepEqual(await db.q('select fn, code, message from turf.faults'), [])
  assert.deepEqual(await db.q("select c.id from turf.creatures c where (place in ('guard', 'visit')) <> exists (select 1 from turf.plans p where p.creature_id = c.id)"), [])
  assert.deepEqual(await db.q("select c.id from turf.creatures c join turf.lands l on l.season_id = c.season_id and l.key = c.land where c.place = 'guard' and c.owner_id is distinct from l.owner_id"), [])
  assert.deepEqual(await db.q("select owner_id from turf.creatures where owner_id is not null group by 1 having count(*) filter (where place = 'display') > 3 or count(*) filter (where place in ('vault', 'guard', 'listed')) > 6"), [])
}
afterEach(tidy)

async function season(n = 2) {
  const id = await db.open(), us: string[] = []
  for (let i = 0; i < n; i++) { const u = await db.person(); await db.call(u, 'join'); us.push(u) }
  await db.start(id); return { id, us, me: await Promise.all(us.map((u) => db.playerOf(u))) }
}
type S = Awaited<ReturnType<typeof season>>
const row = (s: { id: bigint }) => db.one('select * from turf.seasons where id = $1', [s.id]) as Promise<any>
const creature = (id: any) => db.one('select * from turf.creatures where id = $1', [id]) as Promise<any>
const points = async (s: S, i: number) => (await db.one('select points from turf.seats where season_id = $1 and player_id = $2', [s.id, s.me[i]])).points as number
const purse = async (s: S, i: number) => Number((await db.one('select balance from turf.purses where player_id = $1', [s.me[i]])).balance)
const night = async (s: S) => { await db.dusk(s.id); await db.tick() }
const guards = (s: S, i: number) => db.q("select * from turf.creatures where owner_id = $1 and place = 'guard' order by id", [s.me[i]]) as Promise<any[]>
const vault = (s: S, i: number) => db.q("select * from turf.creatures where owner_id = $1 and place = 'vault' order by id", [s.me[i]]) as Promise<any[]>
const rich = (s: S, i: number, n = 1000) => db.q("select turf.mint($1, $2, 'admin', $3)", [s.me[i], n, s.id])

test('a guard scores its legend at home and 1 elsewhere, only after standing a night, and grows only when awake', async () => {
  const s = await season(), [a, b] = await guards(s, 0), [c, d] = await vault(s, 0), own = (await db.q('select key from turf.lands where season_id = $1 and owner_id = $2 order by key', [s.id, s.me[0]])).map((r) => r.key)
  await db.q('update turf.creatures set legend = 3, best_legend = 3 where id = $1', [a.id]); await db.q("update turf.creatures set legend = 2, best_legend = 2, rests_until = now() + interval '9 days' where id = $1", [b.id])
  await night(s); assert.equal(await points(s, 0), 5); assert.equal((await creature(a.id)).legend, 4); assert.equal((await creature(a.id)).best_legend, 4); assert.equal((await creature(b.id)).legend, 2, 'tired, so it scores but does not grow')
  await db.move(s.us[0], 'post', { creature: c.id, land: a.land }); await db.move(s.us[0], 'recall', { creature: b.id }); await night(s); assert.equal(await points(s, 0), 5, 'posted today, and an empty land')
  await night(s); const grown = c.tier === 'rare' ? 2 : 1; assert.equal(await points(s, 0), 5 + grown)
  const foreign = (await db.one("select key from turf.species_facts f where not turf.fits(f.key, $1) limit 1", [own[0]])).key; await db.q("update turf.creatures set species = $2, legend = 4, best_legend = 4 where id = $1", [c.id, foreign])
  const before = await points(s, 0); await night(s); assert.equal(await points(s, 0), before + 1); assert.equal((await creature(c.id)).legend, 4)
  await db.q("update turf.creatures set legend = 4, best_legend = 4 where id = $1", [a.id]); await db.move(s.us[0], 'post', { creature: a.id, land: b.land }); await night(s); await night(s); assert.equal((await creature(a.id)).legend, 4, 'a Common stops at 4'); void d
})

test('land pays its owner whether or not it is guarded, by the season’s own dial', async () => {
  const s = await season(), [a, b] = await guards(s, 0); await db.move(s.us[0], 'recall', { creature: a.id }); await db.move(s.us[0], 'recall', { creature: b.id })
  await db.q("update turf.dials set value = 15 where key = 'pay'"); await night(s); await db.q("update turf.dials set value = 10 where key = 'pay'"); assert.equal(await purse(s, 0), 80)
})

test('a night runs once however often it is asked for, and late nights run in order as if on time', async () => {
  const s = await season(), first = (await row(s)).night_due.getTime(); await db.dusk(s.id)
  await Promise.all([db.tick(), db.tick(), db.tick(), db.tick(), db.move(s.us[0], 'recall', { creature: 0 }), db.move(s.us[1], 'recall', { creature: 0 })])
  let r = await row(s); assert.equal(r.night, 2); assert.equal(await purse(s, 0), 80); assert.ok(r.night_due.getTime() - Date.now() > 0); void first
  await db.dusk(s.id); await db.forward(s.id, 86400); await db.move(s.us[0], 'recall', { creature: 0 }) // nobody came by for a whole extra night
  r = await row(s); assert.equal(r.night, 4); assert.equal(await purse(s, 0), 120)
  const n = await db.q('select night, fell_at, ran_at from turf.nights where season_id = $1 order by night', [s.id]); assert.deepEqual(n.map((x) => x.night), [1, 2, 3]); assert.ok(n[2].fell_at > n[1].fell_at); assert.ok(n[2].ran_at.getTime() - n[1].fell_at.getTime() > 80000000, 'stamped with the time it was due')
})

test('a post that waited for the lock through nightfall counts as tomorrow’s', async () => {
  const s = await season(), [g] = await guards(s, 0), [c] = await vault(s, 0), lock = await db.pool.connect()
  await db.q("update turf.seasons set night_due = clock_timestamp() + interval '400 milliseconds' where id = $1", [s.id]); await lock.query('begin'); await lock.query('select 1 from turf.seasons where id = $1 for no key update', [s.id])
  const waiting = db.move(s.us[0], 'post', { creature: c.id, land: g.land }); await new Promise((r) => setTimeout(r, 700)); await lock.query('commit'); lock.release()
  assert.equal((await waiting).stood, 2); assert.equal((await row(s)).night, 2); assert.ok((await points(s, 0)) >= 2, 'the old guard was still there at nightfall')
})

test('an open fight whose clock ran out is settled before the night, as of its deadline', async () => {
  const s = await season(), [c] = await vault(s, 0), key = (await db.one('select key from turf.lands where season_id = $1 and owner_id is null and turf.reaches($1, $2, key) limit 1', [s.id, s.me[0]])).key
  await db.q("update turf.seasons set night_due = clock_timestamp() + interval '6 minutes' where id = $1", [s.id]); assert.ok((await db.move(s.us[0], 'march', { creature: c.id, land: key, what: 'attack' })).fight)
  await db.dusk(s.id); await db.tick(); const f = await db.q('select kind, night from turf.feed where season_id = $1 and kind in ($2, $3) order by id', [s.id, 'hold', 'night']); assert.deepEqual(f, [{ kind: 'hold', night: 1 }, { kind: 'night', night: 1 }])
})

test('visitors stay two nights, never more than six unless lured, and Founders turn up at their own rarity', async () => {
  const s = await season(); const seen = new Set<string>()
  await db.q("insert into turf.creatures (species, name, nature, parts, tier, stats, founder, place, legend, best_legend) select f.key, 'Founder ' || f.key, 'stoic', '0000', t.key, turf.stats_of(f.key, 'stoic', t.key), row_number() over (), 'gone', t.legend, t.legend from turf.species_facts f, turf.tier_facts t")
  for (let n = 1; n < 7; n++) {
    await night(s); const v = await db.q("select id, leaves_after, founder, tier, species, land from turf.creatures where season_id = $1 and place = 'visit'", [s.id]); assert.ok(v.length <= 6 && v.length >= 3, `${v.length} visitors`); assert.ok(v.every((x) => x.leaves_after > n && x.leaves_after <= n + 2))
    assert.equal((await db.q("select 1 from turf.creatures where season_id = $1 and place = 'stock'", [s.id])).length, 6); for (const x of v) seen.add(String(x.id))
  }
  const many = await Promise.all(Array.from({ length: 60 }, () => db.q('select founder, tier from turf.creatures where id = (select turf.add_visitor(x, l.key, 7, now()) from turf.seasons x, turf.lands l where x.id = $1 and l.season_id = x.id and not exists (select 1 from turf.creatures c where c.season_id = x.id and c.land = l.key and c.place = $2) limit 1)', [s.id, 'visit']).catch(() => []))); void many
  assert.ok(seen.size > 12); const twice = await db.q("select founder from turf.creatures where founder is not null group by 1 having count(*) > 1"); assert.deepEqual(twice, [])
  await db.q('update turf.creatures set founder = null where founder is not null')
})

test('items: what they cost, what they do, and their limits', async () => {
  const s = await season(), [u] = s.us, [g, h] = await guards(s, 0), [c, d] = await vault(s, 0), use = (item: any, more: object = {}) => db.move(u, 'use_item', { item, most: 999, ...more })
  await rich(s, 0); let has = await purse(s, 0)
  assert.equal((await use('potion')).why, 'bad_request'); assert.equal((await db.move(u, 'use_item', { item: 'wall', land: g.land, most: 49 })).why, 'price_is_higher'); assert.equal((await db.move(u, 'use_item', { item: 'wall', land: g.land, most: null })).why, 'price_is_higher'); assert.equal((await use('wall', { land: 'the-gate' })).why, 'not_your_land')
  assert.equal((await use('wall', { land: g.land })).paid, 50); assert.equal((await use('wall', { land: g.land })).why, 'had_a_wall'); assert.ok((await use('wall', { land: h.land })).ok); has -= 100
  await db.q('update turf.lands set owner_id = $2 where season_id = $1 and key in (select key from turf.lands where season_id = $1 and owner_id is null order by key limit 1)', [s.id, s.me[0]]); const third = (await db.one('select key from turf.lands where season_id = $1 and owner_id = $2 and not walled', [s.id, s.me[0]])).key; await db.q("update turf.creatures set owner_id = $3 where season_id = $1 and land = $2 and place = 'guard'", [s.id, third, s.me[0]])
  assert.equal((await use('wall', { land: third })).why, 'used_this_season')
  assert.equal((await use('tonic', { creature: c.id })).why, 'not_tired'); await db.q("update turf.creatures set rests_until = now() + interval '2 days' where id = any($1)", [[c.id, d.id]])
  assert.equal((await use('tonic', { creature: c.id })).paid, 40); has -= 40; assert.equal((await creature(c.id)).rests_until, null); assert.equal((await use('tonic', { creature: d.id })).why, 'used_today')
  await db.q("delete from turf.plans where creature_id in (select id from turf.creatures where season_id = $1 and place = 'visit')", [s.id]); await db.q("update turf.creatures set place = 'gone', land = null, leaves_after = null where season_id = $1 and place = 'visit'", [s.id])
  assert.equal((await use('lure', { land: g.land })).paid, 30); has -= 30; assert.equal((await use('lure', { land: h.land })).why, 'used_today'); assert.equal(await purse(s, 0), has)
  await night(s); assert.ok((await db.one("select 1 as x from turf.creatures where season_id = $1 and land = $2 and place = 'visit'", [s.id, g.land]))?.x, 'the lure worked'); assert.equal((await use('lure', { land: g.land })).why, 'has_a_visitor')
  assert.ok((await use('tonic', { creature: d.id })).ok, 'a new day'); await db.q("select turf.burn($1, balance, 'admin', $2) from turf.purses where player_id = $1", [s.me[0], s.id]); await db.q("update turf.creatures set rests_until = now() + interval '2 days' where id = $1", [c.id]); await night(s)
  await db.q("select turf.burn($1, balance, 'admin', $2) from turf.purses where player_id = $1", [s.me[0], s.id]); await db.q("update turf.creatures set rests_until = now() + interval '2 days' where id = $1", [c.id]); assert.equal((await use('tonic', { creature: c.id })).why, 'not_enough_tokens'); assert.ok((await creature(c.id)).rests_until, 'nothing happened')
})

test('a land lured, taken and lured again in one day gets one visitor, and the night still falls', async () => {
  const s = await season(), key = 'the-well'; await rich(s, 0); await rich(s, 1); await db.q("delete from turf.plans where creature_id in (select id from turf.creatures where season_id = $1 and place = 'visit')", [s.id]); await db.q("update turf.creatures set place = 'gone', land = null, leaves_after = null where season_id = $1 and place = 'visit'", [s.id])
  await db.q("delete from turf.plans where creature_id in (select id from turf.creatures where season_id = $1 and land = $2)", [s.id, key]); await db.q("update turf.creatures set place = 'gone', land = null, stood = null where season_id = $1 and land = $2", [s.id, key])
  const lure = (i: number) => db.move(s.us[i], 'use_item', { item: 'lure', land: key, most: 30 }), hold = (i: number) => db.q('update turf.lands set owner_id = $3 where season_id = $1 and key = $2', [s.id, key, s.me[i]])
  await hold(0); assert.ok((await lure(0)).ok); await hold(1); assert.equal((await db.call(s.us[1], 'world')).lands.find((l: any) => l.key === key).lured, true); assert.equal((await lure(1)).why, 'already_lured')
  await db.q("insert into turf.uses (season_id, night, at, player_id, what, land) values ($1, 1, now(), $2, 'lure', $3)", [s.id, s.me[1], key]) // even if it did happen
  await night(s); assert.equal((await row(s)).night, 2); assert.equal((await db.q("select 1 from turf.creatures where season_id = $1 and land = $2 and place = 'visit'", [s.id, key])).length, 1)
  for (let i = 0; i < 5; i++) await night(s); await db.q("delete from turf.plans where creature_id in (select id from turf.creatures where season_id = $1 and place = 'visit')", [s.id]); await db.q("update turf.creatures set place = 'gone', land = null, leaves_after = null where season_id = $1 and place = 'visit'", [s.id])
  assert.equal((await db.move(s.us[1], 'use_item', { item: 'lure', land: key, most: 30 })).why, 'last_day')
})

test('the market lets go of what it has had longest, whatever its age, and nobody is told who bought what', async () => {
  const s = await season(), old = (await vault(s, 0))[0]; await db.q("update turf.creatures set created_at = now() - interval '1 year' where id = $1", [old.id]); await db.q('select turf.let_go(x, $2) from turf.seasons x where x.id = $1', [s.id, old.id])
  await night(s); assert.equal((await creature(old.id)).place, 'stock'); await rich(s, 0); assert.ok((await db.move(s.us[0], 'buy', { creature: old.id, most: 999 })).ok); assert.ok(!(await db.call(s.us[1], 'world')).feed.some((x: any) => x.player === Number(s.me[0]) && x.kind === 'sold'))
})

test('a short pause just before night does not cost the day', async () => {
  const s = await season(); await db.q("update turf.seasons set night_due = clock_timestamp() + interval '5 minutes' where id = $1", [s.id]); const due = (await row(s)).night_due; await db.q('select turf.pause(true)'); await db.q('select turf.pause(false)'); assert.deepEqual((await row(s)).night_due, due)
})

test('a Tonic buys a second march, and only one', async () => {
  const s = await season(), [u] = s.us, [c] = await vault(s, 0); await rich(s, 0); const keys = (await db.q('select key from turf.lands where season_id = $1 and owner_id is null and turf.reaches($1, $2, key) order by key', [s.id, s.me[0]])).map((r) => r.key)
  const go = async (k: string) => { const r = await db.move(u, 'march', { creature: c.id, land: k, what: 'attack' }); for (let i = 1; r.fight && i <= 3; i++) await db.move(u, 'play_round', { fight: r.fight.id, round: i, move: MOVES[i - 1] }); return r.why }
  assert.equal(await go(keys[0]), undefined); assert.equal(await go(keys[1]), 'tired'); assert.ok((await db.move(u, 'use_item', { item: 'tonic', creature: c.id, most: 40 })).ok); assert.equal(await go(keys[1]), undefined)
  await db.q('update turf.creatures set rests_until = null where id = $1', [c.id]); assert.equal(await go(keys[0]), 'already_marched')
})

test('the market: the price agreed, room for it, and no march until tomorrow; two buyers, one creature', async () => {
  const s = await season(), [u, v] = s.us, stock = await db.q("select * from turf.creatures where season_id = $1 and place = 'stock' order by price, id", [s.id]), x = stock[0]
  await rich(s, 0); await rich(s, 1); assert.equal((await db.move(u, 'buy', { creature: x.id, most: x.price - 1 })).why, 'price_is_higher'); assert.equal((await db.move(u, 'buy', { creature: (await vault(s, 1))[0].id, most: 999 })).why, 'not_for_sale')
  const r = await Promise.all([db.move(u, 'buy', { creature: x.id, most: 999 }), db.move(v, 'buy', { creature: x.id, most: 999 })]); assert.equal(r.filter((a) => a.ok).length, 1); assert.equal(r.filter((a) => a.why === 'not_for_sale').length, 1)
  const who = r[0].ok ? 0 : 1, key = (await db.one('select key from turf.lands where season_id = $1 and owner_id is null and turf.reaches($1, $2, key) limit 1', [s.id, s.me[who]])).key
  assert.equal(await purse(s, who), 1060 - x.price); assert.equal((await db.move(s.us[who], 'march', { creature: x.id, land: key, what: 'attack' })).why, 'just_arrived'); assert.equal((await creature(x.id)).given, false)
  await db.q("select turf.new_creature('hart', 'common', $1, $2, 'vault') from generate_series(1, 6 - (select count(*)::int from turf.creatures where owner_id = $1))", [s.me[0], s.id]); await db.q("select turf.new_creature('hart', 'common', $1, $2, 'display') from generate_series(1, 3)", [s.me[0], s.id])
  const has = await purse(s, 0), y = stock[1]; assert.equal((await db.move(u, 'buy', { creature: y.id, most: 999 })).why, 'no_room'); assert.equal(await purse(s, 0), has); assert.equal((await creature(y.id)).place, 'stock')
})

test('whoever owns nothing at all is joined by one Common; hiding creatures on display earns nothing', async () => {
  const s = await season(), strip = (i: number, keep: number) => db.q("with gone as (select id from turf.creatures where owner_id = $1 order by id offset $2), p as (delete from turf.plans where creature_id in (select id from gone)) update turf.creatures set owner_id = null, place = 'gone', land = null, stood = null where id in (select id from gone)", [s.me[i], keep])
  await strip(0, 0); await strip(1, 1); await db.q("delete from turf.plans p using turf.creatures c where c.id = p.creature_id and c.owner_id = $1", [s.me[1]]); await db.q("update turf.creatures set place = 'display', land = null, stood = null where owner_id = $1", [s.me[1]])
  await night(s); const mine = await vault(s, 0); assert.equal(mine.length, 1); assert.equal(mine[0].tier, 'common'); assert.equal(mine[0].given, true); assert.equal((await vault(s, 1)).length, 0)
})

test('the brake: nothing moves, no night is lost, and an open fight gets a fresh clock', async () => {
  const s = await season(), [u] = s.us, [c] = await vault(s, 0), key = (await db.one('select key from turf.lands where season_id = $1 and owner_id is null and turf.reaches($1, $2, key) limit 1', [s.id, s.me[0]])).key
  const { fight } = await db.move(u, 'march', { creature: c.id, land: key, what: 'attack' }); await db.q('select turf.pause(true)'); await assert.rejects(db.q('select turf.pause(true)'), /nothing_to_do/)
  await db.dusk(s.id); await db.forward(s.id, 200000); await db.tick(); assert.equal((await row(s)).night, 1); assert.equal((await db.move(u, 'play_round', { fight: fight.id, round: 1, move: 'strike' })).why, 'paused')
  await db.q('select turf.pause(false)'); const r = await row(s); assert.equal(r.night, 1); assert.ok(r.night_due.getTime() > Date.now() + 500000); assert.ok((await db.move(u, 'play_round', { fight: fight.id, round: 1, move: 'strike' })).ok)
})

/** Plays like a person would: march where the odds look fine, guard what you own, buy something now and then. */
async function playDay(s: S, i: number) {
  const u = s.us[i], w = await db.call(u, 'world'), me = Number(s.me[i]); let fights = 0
  if (w.market?.length && Math.random() < 0.4) { const c = w.market[Math.floor(Math.random() * w.market.length)]; await db.move(u, 'buy', { creature: c.id, most: 999 }) }
  for (const c of (await db.call(u, 'mine')).creatures.filter((x: any) => x.place !== 'display').sort(() => Math.random() - 0.5)) {
    const own = w.lands.filter((l: any) => l.owner === me), open = w.lands.filter((l: any) => l.owner !== me && !l.closed).sort(() => Math.random() - 0.5)
    for (const l of open.slice(0, own.length ? 24 : 3)) {
      const r = await db.move(u, 'march', { creature: c.id, land: l.key, what: l.visitor && Math.random() < 0.3 ? 'hunt' : 'attack' }); if (r.why === 'out_of_reach') continue
      if (r.fight) { fights++; for (let k = 1; k <= 3; k++) await db.move(u, 'play_round', { fight: r.fight.id, round: k, move: MOVES[Math.floor(Math.random() * 3)] }) } break
    }
  }
  const m = await db.call(u, 'mine'), free = m.creatures.filter((x: any) => x.place === 'vault'), lands = (await db.call(u, 'world')).lands.filter((l: any) => l.owner === me && !l.guard)
  for (const l of lands) { const c = free.pop(); if (c) await db.move(u, 'post', { creature: c.id, land: l.key }) }
  for (const c of m.creatures) await db.move(u, 'use_item', { item: 'tonic', creature: c.id, most: 40 }); if (lands[0]) await db.move(u, 'use_item', { item: 'wall', land: lands[0].key, most: 50 })
  return fights
}

test('a whole season, all six at once every day, each night run several times; then the next one', async () => {
  const s = await season(6); let fights = 0
  for (let day = 1; day <= 7; day++) {
    await db.q("update turf.seasons set night_due = now() + interval '24 hours' where id = $1", [s.id]) // a whole day, whatever time it is where this runs
    fights += (await Promise.all(s.us.map((_, i) => playDay(s, i)))).reduce((a, b) => a + b); await tidy()
    // Work out tonight's points and pay from the board, separately from the code that pays them.
    const due = Object.fromEntries((await db.q(`select t.player_id as p, coalesce((select sum(case when turf.fits(c.species, c.land) then c.legend else 1 end) from turf.creatures c where c.owner_id = t.player_id and c.place = 'guard' and c.stood < $2), 0)::int as pts,
      (select count(*)::int * 10 from turf.lands l where l.season_id = $1 and l.owner_id = t.player_id) as pay from turf.seats t where t.season_id = $1`, [s.id, day])).map((r) => [r.p, r])), had = await Promise.all(s.me.map((_, i) => Promise.all([points(s, i), purse(s, i)])))
    await db.dusk(s.id); await Promise.all([db.tick(), db.tick(), db.tick(), db.move(s.us[0], 'recall', { creature: 0 })]); await tidy()
    for (const [i, p] of s.me.entries()) { assert.equal(await points(s, i), had[i][0] + due[String(p)].pts, `points, night ${day}`); assert.equal(await purse(s, i), had[i][1] + due[String(p)].pay, `pay, night ${day}`) }
  }
  assert.ok(fights > 40, `only ${fights} fights`); const r = await row(s); assert.equal(r.state, 'done'); assert.equal(r.night_due, null); assert.equal((await db.move(s.us[0], 'recall', { creature: 0 })).why, 'no_season')
  const result = await db.call(s.us[0], 'season_result', { season: s.id }), seats = result.seats; assert.equal(result.nights.length, 7); assert.deepEqual(seats.map((x: any) => x.rank), [1, 2, 3, 4, 5, 6]); for (let i = 1; i < 6; i++) assert.ok(seats[i - 1].points >= seats[i].points)
  for (const x of seats) assert.equal(result.nights.reduce((n: number, y: any) => n + y.points[x.player], 0), x.points)
  assert.ok(!/token|pay|balance/i.test(JSON.stringify(result)))
  const w = await db.call(s.us[0], 'world'); assert.equal(w.last_season, Number(s.id)); const ids: number[] = w.feed.map((x: any) => x.id); for (;;) { const more = (await db.call(s.us[0], 'feed', { before: ids.at(-1) })).feed; if (!more.length) break; ids.push(...more.map((x: any) => x.id)) }
  assert.equal(ids.length, Number((await db.one('select count(*) as n from turf.feed where season_id = $1', [s.id])).n)); const log = (await db.call(s.us[0], 'mine')).tokens_log; assert.ok(log.some((x: any) => x.reason === 'pay')); assert.ok(log.length <= 40)
  const left = await db.q("select place, count(*)::int as n, count(season_id)::int as tied, count(rests_until)::int as tired from turf.creatures where owner_id = any($1) group by 1", [s.me]); assert.ok(left.every((x) => ['vault', 'display'].includes(x.place) && x.tied === 0 && x.tired === 0)); assert.equal((await db.q("select 1 from turf.creatures where season_id = $1 and place <> 'gone'", [s.id])).length, 0)
  const kept = await Promise.all(s.us.map((u) => db.call(u, 'mine'))), next = await db.open(); await Promise.all(s.us.map((u) => db.call(u, 'join'))); await db.start(next)
  for (const [i, u] of s.us.entries()) { const m = await db.call(u, 'mine'); assert.equal(m.tokens, Math.max(60, kept[i].tokens)); for (const c of kept[i].creatures) assert.ok(m.creatures.some((x: any) => x.id === c.id)); assert.ok(m.creatures.length >= 4); assert.ok(m.creatures.every((x: any) => x.legend <= 4)) }
  assert.equal((await db.call(s.us[0], 'world')).lands.filter((l: any) => l.owner).length, 12)
})

test('a season with rivals: their purses burn, their creatures go wild, and people keep theirs', async () => {
  const s = await season(1); const f = (await db.one("select id from turf.creatures where season_id = $1 and owner_id <> $2 and place = 'vault' limit 1", [s.id, s.me[0]])).id; await db.q('update turf.creatures set founder = 3, legend = 7, best_legend = 7 where id = $1', [f])
  await db.q("update turf.seasons set dials = dials || '{\"carry_pct\": 50}' where id = $1", [s.id]); for (let i = 0; i < 7; i++) await night(s)
  assert.equal((await db.one("select sum(balance)::int as n from turf.purses w join turf.players p on p.id = w.player_id where p.rival_key is not null")).n, 0); assert.equal(await purse(s, 0), 100, 'half of 200, by the dial'); assert.equal((await vault(s, 0)).length, 4)
  const g = await creature(f); assert.equal(g.place, 'gone'); assert.equal(g.season_id, null); assert.equal(g.founder, 3); assert.ok(g.legend <= 4); assert.equal(g.best_legend, 7); await db.q('update turf.creatures set founder = null where id = $1', [f])
  assert.equal((await db.one("select count(*)::int as n from turf.creatures c join turf.players p on p.id = c.owner_id where p.rival_key is not null")).n, 0); const next = await db.open(); await db.start(next); assert.equal((await db.one("select count(*)::int as n from turf.purses w join turf.players p on p.id = w.player_id where p.rival_key is not null and balance = 60")).n, 6)
})
