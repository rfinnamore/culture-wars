import { after, afterEach, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { startDb } from './harness.ts'

let db: Awaited<ReturnType<typeof startDb>>
before(async () => { db = await startDb() })
after(async () => { await db?.stop() })
afterEach(async () => {
  assert.deepEqual((await db.pool.query('select * from private.check_books()')).rows, [])
})

const BIG = 10n ** 12n
const run = (sql: string, args: unknown[] = []) => db.pool.query(sql, args)
const join = (u: string, c: bigint) => db.as(u, 'select join_clan($1)', [c])
const fortify = (u: string, h: bigint, max: bigint | null = BIG) => db.as(u, 'select fortify($1, $2) n', [h, max]).then((r) => r[0].n as bigint)
const siege = (u: string, h: bigint) => db.as(u, 'select start_siege($1)', [h])
const strip = (u: string, h: bigint, max: bigint | null = BIG) => db.as(u, 'select strip_layer($1, $2) n', [h, max]).then((r) => r[0].n as bigint)
const layers = async (h: bigint) => (await db.one('select private.layers($1, clock_timestamp()) n', [h])).n
const treasury = async (c: bigint) => (await db.one('select treasury t from clans where id = $1', [c])).t as bigint
const events = async (c: bigint) => (await run('select kind from events where clan_id = $1 order by id', [c])).rows.map((r) => r.kind as string)
const skip = (h: bigint, mins: number) => run(`update sieges set started_at = started_at - $2 * interval '1 minute',
  ends_at = ends_at - $2 * interval '1 minute', next_strip_at = next_strip_at - $2 * interval '1 minute' where asset_id = $1`, [h, mins])

/** Hubs in a line, each touching the next. */
async function line(n: number, rent = 0n) {
  const ids: bigint[] = []
  for (let i = 0; i < n; i++) ids.push(await db.asset({ price: 100n, rent }))
  for (let i = 1; i < n; i++) await run('insert into hub_edges values ($1, $2)', [ids[i - 1], ids[i]])
  return ids
}
const give = (ids: bigint[], u: string | null) =>
  run('update assets set owner_id = $2, last_paid = 100, rent_from = clock_timestamp() where id = any($1)', [ids, u])
const holds = async (ids: bigint[]) => (await run('select asset_id from stronghold_hubs where asset_id = any($1)', [ids])).rows.length

/** Attackers own a hub touching the defender's hub. */
async function front() {
  const [lead, grunt, owner] = [await db.user(), await db.user(), await db.user()]
  const [atk, def] = [await db.clan(lead), await db.clan(owner)]
  await join(grunt, atk)
  await db.as(lead, 'select donate_clan(200)')
  const [near, hub] = await line(2)
  await give([near], grunt); await give([hub], owner)
  return { lead, grunt, owner, atk, def, near, hub }
}

test('a stronghold is 5 connected hubs of one clan, and nothing less', async () => {
  const [a, b, x] = [await db.user(), await db.user(), await db.user()]
  const clan = await db.clan(a)
  await db.clan(x)
  const ids = await line(6)
  await give(ids.slice(0, 3), a); await give(ids.slice(3, 5), b)
  assert.equal(await holds(ids), 0, 'b is not in the clan yet')
  await join(b, clan)
  assert.equal(await holds(ids), 5)
  await give([ids[5]], b)
  assert.equal(await holds(ids), 6)
  await give([ids[2]], x)
  assert.equal(await holds(ids), 0, 'a rival in the middle splits it')
  await give([ids[2]], a)
  await run('update assets set retired_at = now(), owner_id = null where id = $1', [ids[2]])
  assert.equal(await holds(ids), 0, 'so does a retired hub')
})

test('stronghold rent is 10% more when claimed, and gone once the block is broken', async () => {
  const [a, buyer] = [await db.user(), await db.user()]
  const clan = await db.clan(a)
  const ids = await line(5, 240n)
  await give(ids, a)
  const age = () => run("update assets set rent_from = clock_timestamp() - interval '12 hours' where id = any($1)", [ids])
  await age()
  assert.equal((await db.as(a, 'select claim_rent() n'))[0].n, 5n * 132n)
  await age()
  const before = await db.balance(a)
  await db.buy(buyer, ids[2])
  assert.equal(await db.balance(a), before + 95n + 132n, 'the sale pays the bonus: the block stood until then')
  assert.equal((await db.as(a, 'select claim_rent() n'))[0].n, 4n * 120n)
  assert.deepEqual(await events(clan), ['clan_created', 'stronghold_broken'])
})

test('the purchase that completes a stronghold is announced once', async () => {
  const a = await db.user()
  const clan = await db.clan(a)
  const ids = await line(6)
  await give(ids.slice(0, 4), a)
  await db.buy(a, ids[4]); await db.buy(a, ids[5])
  assert.deepEqual(await events(clan), ['clan_created', 'stronghold_formed'])
  // Taking a hub that finishes your block while breaking a rival's announces both.
  const b = await db.user(); const rival = await db.clan(b)
  const more = await line(4); await give(more, b)
  await run('insert into hub_edges values ($1, $2)', [ids[1], more[0]])
  await db.buy(b, ids[1])
  assert.deepEqual((await events(rival)).slice(-1), ['stronghold_formed'])
  assert.deepEqual((await events(clan)).slice(-1), ['stronghold_broken'])
})

test('only the owner and their clan can fortify; layers cost 10%, block buyers, cap at 5 and crumble', async () => {
  const { lead, owner, hub, def } = await front()
  const mate = await db.user(); await join(mate, def)
  await assert.rejects(fortify(lead, hub), /not_your_hub/)
  await assert.rejects(fortify(await db.user(), hub), /not_your_hub/)
  await assert.rejects(fortify(owner, hub, 9n), /price_changed/)
  await assert.rejects(fortify(owner, hub, null), /price_required/)
  assert.equal(await fortify(owner, hub), 10n)
  assert.equal(await fortify(mate, hub), 10n)
  assert.equal(await db.balance(mate), 990n)
  await assert.rejects(db.buy(lead, hub), /fortified/)
  await assert.rejects(db.buy(mate, hub), /fortified/)
  for (let i = 0; i < 3; i++) await fortify(owner, hub)
  await assert.rejects(fortify(owner, hub), /max_layers/)
  await run("update hub_layers set expires_at = clock_timestamp() where asset_id = $1", [hub])
  await db.buy(lead, hub)
  const card = await db.asset({ market: 'war' }); await db.buy(owner, card)
  await assert.rejects(fortify(owner, card), /not_a_hub/)
  await assert.rejects(fortify(owner, await db.asset()), /not_your_hub/)
  await assert.rejects(fortify(owner, 999999n), /asset_unavailable/)
})

test('who can start a siege, where, and what it costs', async () => {
  const { lead, grunt, owner, atk, hub, near } = await front()
  await assert.rejects(siege(lead, hub), /not_fortified/)
  await fortify(owner, hub)
  await assert.rejects(siege(grunt, hub), /not_officer/)
  await assert.rejects(siege(owner, hub), /own_clan/)
  await assert.rejects(siege(await db.user(), hub), /not_in_clan/)
  const far = await db.user(); await db.clan(far); await db.as(far, 'select donate_clan(100)')
  await assert.rejects(siege(far, hub), /not_adjacent/)
  await assert.rejects(strip(grunt, hub), /no_siege/)
  await siege(lead, hub)
  assert.equal(await treasury(atk), 150n)
  await assert.rejects(siege(lead, hub), /already_besieging/)
  await db.as(lead, 'select withdraw_clan(150)')
  await skip(hub, 241)
  await assert.rejects(strip(grunt, hub), /no_siege/, 'it ran out after 4 hours')
  await assert.rejects(siege(lead, hub), /treasury_short/)
  await db.as(lead, 'select donate_clan(50)')
  await run('update assets set retired_at = now(), owner_id = null where id = $1', [near])
  await assert.rejects(siege(lead, hub), /not_adjacent/, 'a retired hub is no foothold')
})

test('a siege strips one layer per 15 minutes; winning opens the hub to anyone and bars rebuilding for an hour', async () => {
  const { lead, grunt, owner, atk, hub } = await front()
  await fortify(owner, hub); await fortify(owner, hub)
  await siege(lead, hub)
  await assert.rejects(strip(grunt, hub), /siege_wait/)
  await skip(hub, 15)
  await assert.rejects(strip(owner, hub), /no_siege/)
  await assert.rejects(strip(grunt, hub, 9n), /price_changed/)
  assert.equal(await strip(grunt, hub), 10n)
  await assert.rejects(strip(lead, hub), /siege_wait/)
  await fortify(owner, hub) // defenders can answer
  assert.equal(await layers(hub), 2)
  for (let i = 0; i < 2; i++) { await skip(hub, 15); await strip(lead, hub) }
  assert.equal(await layers(hub), 0)
  await assert.rejects(fortify(owner, hub), /breached/)
  await assert.rejects(strip(lead, hub), /no_siege/)
  assert.deepEqual((await events(atk)).slice(-4), ['siege_started', 'siege_stripped', 'siege_stripped', 'siege_won'])
  const stranger = await db.user()
  await db.buy(stranger, hub)
  await assert.rejects(fortify(stranger, hub), /breached/)
  await run("update assets set breached_until = breached_until - interval '1 hour' where id = $1", [hub])
  await fortify(stranger, hub)
})

test('several clans can besiege one hub, and a sale closes leftover sieges', async () => {
  const { lead, owner, hub } = await front()
  const ally = await db.user(); await db.clan(ally); await db.as(ally, 'select donate_clan(100)')
  const side = await db.asset(); await give([side], ally)
  await run('insert into hub_edges values (least($1::bigint, $2), greatest($1, $2))', [side, hub])
  await fortify(owner, hub)
  await fortify(owner, hub); await fortify(owner, hub)
  await siege(ally, hub); await skip(hub, 241) // ran out: must not be marked won or sold later
  await siege(ally, hub); await siege(lead, hub) // a friendly siege is not a shield
  await skip(hub, 15); await strip(ally, hub)
  await assert.rejects(strip(lead, hub), /siege_wait/, 'one layer per 15 minutes for the hub, not per clan')
  await run('delete from hub_layers where asset_id = $1', [hub])
  await db.buy(ally, hub)
  const outcomes = async () => (await run('select outcome o from sieges where asset_id = $1 order by id', [hub])).rows.map((r) => r.o)
  assert.deepEqual(await outcomes(), [null, 'sold', 'sold'])
  await fortify(ally, hub); await siege(lead, hub); await skip(hub, 15); await strip(lead, hub)
  assert.deepEqual(await outcomes(), [null, 'sold', 'sold', 'won'])
})

test('racing attackers and defenders: one strip per turn, never over the cap', async () => {
  const { lead, grunt, owner, hub } = await front()
  for (let i = 0; i < 4; i++) await fortify(owner, hub)
  await siege(lead, hub); await skip(hub, 15)
  const r = await Promise.allSettled([
    ...Array.from({ length: 10 }, (_, i) => strip(i % 2 ? lead : grunt, hub)),
    ...Array.from({ length: 10 }, () => fortify(owner, hub)),
  ])
  assert.equal(r.slice(0, 10).filter((x) => x.status === 'fulfilled').length, 1)
  const added = r.slice(10).filter((x) => x.status === 'fulfilled').length
  assert.ok(added >= 1 && added <= 2)
  assert.equal(await layers(hub), 4 + added - 1)
  for (const x of r) if (x.status === 'rejected') assert.match(x.reason.message, /siege_wait|max_layers/)
})

test('war crossfire: sieges, layers, sales, rent and treasuries at once never deadlock', async () => {
  await run('update economy_config set strip_minutes = 0, siege_cost = 1, breach_minutes = 0, stronghold_min_hubs = 2')
  const users = await Promise.all(Array.from({ length: 9 }, () => db.user()))
  const clans = [await db.clan(users[0]), await db.clan(users[1]), await db.clan(users[2])]
  for (let i = 3; i < 9; i++) { await join(users[i], clans[i % 3]); await db.as(users[i % 3], 'select set_clan_role($1, $2)', [users[i], 'officer']) }
  for (let i = 0; i < 3; i++) await db.as(users[i], 'select donate_clan(300)')
  const hubs = await line(9, 5000000n)
  await run('update assets set base_price = 1, list_price = 1 where id = any($1)', [hubs])
  for (let i = 0; i < 9; i++) await give([hubs[i]], users[i])
  const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]
  const ok = /already_owner|insufficient_tokens|fortified|not_your_hub|max_layers|own_clan|not_adjacent|already_besieging|no_siege|treasury_short/
  const moves = [
    (u: string) => fortify(u, hubs[users.indexOf(u)]), (u: string) => fortify(u, pick(hubs)), (u: string) => siege(u, pick(hubs)), (u: string) => siege(u, pick(hubs)),
    (u: string) => strip(u, pick(hubs)), (u: string) => strip(u, pick(hubs)), (u: string) => db.buy(u, pick(hubs)), (u: string) => db.as(u, 'select claim_rent()'),
    (u: string) => db.as(u, 'select donate_clan(3)'), (u: string) => db.as(u, 'select withdraw_clan(2)'),
  ]
  const r = await Promise.allSettled(Array.from({ length: 900 }, (_, i) => moves[i % moves.length](pick(users))))
  for (const x of r) if (x.status === 'rejected') assert.match(x.reason.message, ok)
  const n = Object.fromEntries((await run('select kind, count(*)::int n from events where asset_id = any($1) group by 1', [hubs])).rows.map((e) => [e.kind, e.n]))
  assert.ok(n.hub_fortified > 10 && n.siege_started > 10 && (n.siege_stripped ?? 0) + (n.siege_won ?? 0) > 5, `too quiet to prove anything: ${JSON.stringify(n)}`)
  await assert.rejects(run('update economy_config set siege_hours = 1, strip_minutes = 60'), /siege_leaves_time/)
})

test('players cannot write war tables, call internals, or act signed out', async () => {
  const u = await db.user()
  for (const sql of ["insert into hub_layers (asset_id, expires_at) values (1, now())", 'delete from hub_layers', 'delete from sieges',
    'update sieges set ends_at = now()', 'update assets set breached_until = null', 'select private.layers(1, now())', 'select private.lock_hub(1)']) {
    await assert.rejects(db.as(u, sql), /permission denied/, sql)
  }
  for (const sql of ['select fortify(1, 1)', 'select start_siege(1)', 'select strip_layer(1, 1)', 'select * from stronghold_hubs', 'select * from sieges']) {
    await assert.rejects(db.as(null, sql), /permission denied/, sql)
  }
})
