import { after, afterEach, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { startDb } from './harness.ts'

let db: Awaited<ReturnType<typeof startDb>>
before(async () => { db = await startDb() })
after(async () => { await db?.stop() })
// The strongest check we have, so it runs after every test.
afterEach(async () => {
  assert.deepEqual((await db.pool.query('select * from private.check_books()')).rows, [])
})

const age = (asset: bigint, interval: string) =>
  db.pool.query(`update assets set price_set_at = price_set_at - $2::interval, rent_from = rent_from - $2::interval where id = $1`, [asset, interval])
/** Pays dividends as if a new day had started. */
const payDay = async () => {
  // Locked in id order like the game does; a plain update takes them in any order and deadlocks against real sales.
  await db.pool.query('with m as (select id from markets order by id for update) update markets set last_payout_on = null from m where markets.id = m.id')
  return (await db.one('select private.pay_dividends() as p')).p as bigint
}
const asset = (id: bigint) => db.one('select *, current_price(assets) as price from assets where id = $1', [id])

test('only Discord signups get starter Tokens', async () => {
  assert.equal(await db.balance(await db.user()), 1000n)
  assert.equal(await db.balance(await db.user('email')), 0n)
})

test('first purchase burns the price; a buyout pays the old owner minus the fee', async () => {
  const [a, b] = [await db.user(), await db.user()]
  const id = await db.asset({ price: 101n })
  assert.equal(await db.buy(a, id), 101n)
  assert.equal(await db.balance(a), 899n)
  assert.equal((await asset(id)).price, 127n) // 126.25 rounded up
  assert.equal(await db.buy(b, id), 127n)
  assert.equal(await db.balance(b), 873n)
  assert.equal(await db.balance(a), 899n + 120n) // fee 6.35 rounded up to 7
  assert.equal((await asset(id)).owner_id, b)
  assert.equal((await db.one('select count(*) n from asset_sales where asset_id = $1', [id])).n, 2n)
})

test('refuses bad buyouts and changes nothing', async () => {
  const [a, b] = [await db.user(), await db.user()]
  const id = await db.asset({ price: 100n })
  await db.buy(a, id)
  await assert.rejects(db.buy(a, id), /already_owner/)
  await assert.rejects(db.buy(b, id, 124n), /price_changed/)
  await assert.rejects(db.buy(b, 999999n), /asset_unavailable/)
  await assert.rejects(db.as(b, 'select buyout($1, null)', [id]), /price_required/)
  await assert.rejects(db.buy(b, await db.asset({ price: 1001n })), /insufficient_tokens/)
  await assert.rejects(db.buy(null, id), /permission denied/)
  assert.equal(await db.balance(b), 1000n)
  assert.equal((await asset(id)).owner_id, a)
})

test('price decays 5% a day and stops at the base price', async () => {
  const [a, b] = [await db.user(), await db.user()]
  const id = await db.asset({ price: 400n })
  await db.buy(a, id)
  assert.equal((await asset(id)).price, 500n)
  await age(id, '1 day')
  assert.equal((await asset(id)).price, 475n)
  assert.equal(await db.buy(b, id, 475n), 475n)
  await age(id, '365 days')
  assert.equal((await asset(id)).price, 400n)
})

test('rent accrues, is capped at 24 hours, and cannot be claimed twice', async () => {
  const [a, b] = [await db.user(), await db.user()]
  const id = await db.asset({ price: 100n, rent: 240n })
  await db.buy(a, id)
  await age(id, '6 hours')
  const claim = async (u: string) => (await db.as(u, 'select claim_rent() as r'))[0].r
  assert.equal(await claim(a), 60n)
  assert.equal(await claim(a), 0n)
  assert.equal(await claim(b), 0n)
  await age(id, '10 days')
  const before = await db.balance(a)
  const price = await db.buy(b, id)
  assert.equal(await db.balance(a) - before, price - (price * 5n + 99n) / 100n + 240n)
})

test('dividends pay per card, burn unowned shares, and run once a day', async () => {
  const [a, b] = [await db.user(), await db.user()]
  const ids = [await db.asset({ market: 'memes', price: 500n }), await db.asset({ market: 'memes', price: 400n }), await db.asset({ market: 'memes', price: 100n })]
  await db.buy(a, ids[0]); await db.buy(a, ids[1]) // pool 15 + 12 = 27
  await db.buy(b, ids[1]) // price 500, pool +15 = 42
  assert.equal((await db.one("select pool from markets where id = 'memes'")).pool, 42n)
  const [ba, bb] = [await db.balance(a), await db.balance(b)]
  assert.equal(await payDay(), 28n) // 14 per card, one unowned
  assert.equal(await db.balance(a), ba + 14n)
  assert.equal(await db.balance(b), bb + 14n)
  assert.equal((await db.one('select private.pay_dividends() as p')).p, 0n)
  assert.equal((await db.one("select pool from markets where id = 'memes'")).pool, 0n)
})

test('trading with your own alt always loses Tokens, even owning the whole market', async () => {
  const [a, b] = [await db.user(), await db.user()]
  const id = await db.asset({ market: 'wash', price: 50n })
  await db.buy(a, id)
  let total = await db.balance(a) + await db.balance(b)
  for (let i = 0; i < 8; i++) {
    await db.buy(i % 2 ? a : b, id)
    await payDay()
    const next = await db.balance(a) + await db.balance(b)
    assert.ok(next < total, `round ${i}: ${total} -> ${next}`)
    total = next
  }
})

test('retiring refunds the owner and removes the asset', async () => {
  const [a, b] = [await db.user(), await db.user()]
  const id = await db.asset({ market: 'edgy', price: 300n })
  await db.buy(a, id)
  await db.pool.query('select private.retire_asset($1)', [id])
  assert.equal(await db.balance(a), 1000n)
  await assert.rejects(db.buy(b, id), /asset_unavailable/)
  await assert.rejects(db.pool.query('select private.retire_asset($1)', [id]), /asset_unavailable/)
})

test('a retired card still counts, so other shares do not grow', async () => {
  const a = await db.user()
  const ids = [await db.asset({ market: 'fixed', price: 100n }), await db.asset({ market: 'fixed', price: 800n })]
  await db.buy(a, ids[1]) // pool 24
  await db.pool.query('select private.retire_asset($1)', [ids[0]])
  assert.equal(await payDay(), 12n)
})

test('price stops at the cap and the asset stays buyable', async () => {
  const [a, b] = [await db.user(), await db.user()]
  await db.pool.query("select private.post(t, 'wallet', 5000000000000, 'starter', u), private.post(t, 'mint', -5000000000000, 'starter') from (select gen_random_uuid() t, unnest($1::uuid[]) u) x", [[a, b]])
  const id = await db.asset({ market: 'max', price: 999999999999n })
  for (const u of [a, b, a]) await db.buy(u, id)
  assert.equal((await asset(id)).price, 1000000000000n)
})

test('players cannot write tables, call system jobs, or read other wallets', async () => {
  const [a, b] = [await db.user(), await db.user()]
  for (const sql of [
    'update wallets set balance = 9999', 'delete from ledger', 'truncate wallets',
    "insert into markets (id, name) values ('x', 'x')", 'update assets set owner_id = null',
    'update economy_config set fee_bps = 0', 'select private.pay_dividends()',
    'select private.retire_asset(1)', "select private.post(gen_random_uuid(), 'wallet', 5, 'rent', auth.uid())",
  ]) await assert.rejects(db.as(a, sql), /permission denied/, sql)
  assert.deepEqual(await db.as(a, 'select user_id from wallets'), [{ user_id: a }])
  assert.equal((await db.as(a, 'select 1 from ledger where user_id = $1', [b])).length, 0)
  await assert.rejects(db.as(null, 'select * from assets'), /permission denied/)
})

test('50 players hit one hub at once: one sale at that price', async () => {
  const id = await db.asset({ price: 100n })
  const users = await Promise.all(Array.from({ length: 50 }, () => db.user()))
  const r = await Promise.allSettled(users.map((u) => db.buy(u, id, 100n)))
  assert.equal(r.filter((x) => x.status === 'fulfilled').length, 1)
  for (const x of r) if (x.status === 'rejected') assert.match(x.reason.message, /price_changed/)
})

test('one player cannot spend the same Tokens twice', async () => {
  const u = await db.user()
  const ids = await Promise.all(Array.from({ length: 20 }, () => db.asset({ price: 300n })))
  const r = await Promise.allSettled(ids.map((id) => db.buy(u, id)))
  assert.equal(r.filter((x) => x.status === 'fulfilled').length, 3)
  assert.equal(await db.balance(u), 100n)
})

test('random crossfire of buyouts, claims, dividends and retirements never deadlocks', async () => {
  const admin = await db.admin()
  const users = await Promise.all(Array.from({ length: 12 }, () => db.user()))
  const ids = await Promise.all(Array.from({ length: 10 }, (_, i) =>
    db.asset(i % 2 ? { market: `m${i % 3}`, price: 10n } : { price: 10n, rent: 5000000n })))
  const clans = [await db.clan(users[0]), await db.clan(users[1])]
  await db.pool.query('update economy_config set clan_wait_hours = 0, strip_minutes = 0, siege_cost = 1, breach_minutes = 0, stronghold_min_hubs = 2')
  const hubs = ids.filter((_, i) => i % 2 === 0)
  for (const a of hubs) for (const b of hubs) if (a < b) await db.pool.query('insert into hub_edges values ($1, $2)', [a, b])
  const ok = /already_owner|insufficient_tokens|asset_unavailable|already_in_clan|not_in_clan|clan_full|clan_missing|leader_cannot_leave|not_leader|not_officer|not_a_member|treasury_short|fortified|not_your_hub|max_layers|own_clan|not_adjacent|already_besieging|no_siege/
  const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]
  let sales = 0
  const jobs = Array.from({ length: 600 }, (_, i) => {
    if (i % 60 === 0) return payDay()
    if (i === 200 || i === 400) return db.as(admin, 'select admin_retire($1)', [ids[i / 200 - 1]]) // a card, a hub
    if (i % 5 === 0) return db.as(pick(users), 'select claim_rent()')
    if (i % 3 === 0) {
      const [sql, args] = pick<[string, unknown[]]>([
        ['join_clan($1)', [pick(clans)]], ['join_clan($1)', [pick(clans)]], ['donate_clan($1)', [5n]], ['donate_clan($1)', [5n]],
        ['withdraw_clan($1)', [7n]], ['leave_clan()', []], ['kick_member($1)', [pick(users)]],
        ['set_clan_role($1, $2)', [pick(users), pick(['leader', 'officer', 'member'])]],
      ])
      return db.as(pick(users), `select ${sql}`, args)
    }
    if (i % 7 === 0) {
      const [sql, args] = pick<[string, unknown[]]>([['fortify($1, $2)', [pick(hubs), 10n ** 12n]], ['start_siege($1)', [pick(hubs)]],
        ['strip_layer($1, $2)', [pick(hubs), 10n ** 12n]], ['strip_layer($1, $2)', [pick(hubs), 10n ** 12n]]])
      return db.as(pick(users), `select ${sql}`, args)
    }
    if (i === 592) return db.as(users[0], 'select disband_clan()')
    return db.buy(pick(users), pick(ids)).then(() => { sales++ })
  })
  for (const x of await Promise.allSettled(jobs)) if (x.status === 'rejected') assert.match(x.reason.message, ok)
  assert.ok(sales > 50, `only ${sales} sales`)
})
