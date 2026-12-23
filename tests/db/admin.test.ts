import { after, afterEach, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { startDb } from './harness.ts'

let db: Awaited<ReturnType<typeof startDb>>
before(async () => { db = await startDb() })
after(async () => { await db?.stop() })
afterEach(async () => {
  assert.deepEqual((await db.pool.query('select * from private.check_books()')).rows, [])
})

const retire = (user: string | null, id: bigint | null) => db.as(user, 'select admin_retire($1)', [id])
const asset = (id: bigint) => db.one('select owner_id, retired_at from assets where id = $1', [id])

test('only admins can retire, and players cannot make themselves admin', async () => {
  const player = await db.user()
  const id = await db.asset({ market: 'memes' })
  await db.buy(player, id)
  await assert.rejects(retire(player, id), /not_admin/)
  await assert.rejects(retire(null, id), /permission denied/)
  await assert.rejects(db.as(player, 'update profiles set is_admin = true'), /permission denied/)
  await assert.rejects(db.as(player, 'insert into profiles (id, username, is_admin) values (gen_random_uuid(), $1, true)', ['x']), /permission denied/)
  assert.deepEqual(await asset(id), { owner_id: player, retired_at: null })
  assert.equal(await db.balance(player), 900n)
})

test('a signup cannot claim admin through its Discord profile data', async () => {
  const id = (await db.one(`insert into auth.users values (gen_random_uuid(), '{"provider":"discord"}',
    '{"full_name":"finnalips","is_admin":true}') returning id`)).id
  assert.equal((await db.one('select is_admin from profiles where id = $1', [id])).is_admin, false)
})

test('retiring refunds the price paid plus rent owed, once, and removes the asset', async () => {
  const [admin, owner, other] = [await db.admin(), await db.user(), await db.user()]
  const id = await db.asset({ price: 300n, rent: 240n })
  await db.buy(owner, id)
  await db.pool.query("update assets set rent_from = rent_from - interval '6 hours' where id = $1", [id])
  await retire(admin, id)

  assert.equal(await db.balance(owner), 1000n + 60n)
  assert.equal(await db.balance(admin), 1000n)
  const row = await asset(id)
  assert.equal(row.owner_id, null)
  assert.ok(row.retired_at)
  assert.deepEqual((await db.pool.query(
    "select account, user_id, amount, reason from ledger where asset_id = $1 and txn_id = (select txn_id from ledger where asset_id = $1 and reason = 'retire' limit 1) order by id", [id])).rows, [
    { account: 'wallet', user_id: owner, amount: 300n, reason: 'retire' },
    { account: 'mint', user_id: null, amount: -300n, reason: 'retire' },
    { account: 'wallet', user_id: owner, amount: 60n, reason: 'rent' },
    { account: 'mint', user_id: null, amount: -60n, reason: 'rent' },
  ])
  await assert.rejects(db.buy(other, id), /asset_unavailable/)
  await assert.rejects(retire(admin, id), /asset_unavailable/)
  await assert.rejects(retire(admin, 999999n), /asset_unavailable/)
  await assert.rejects(retire(admin, null), /asset_unavailable/)
  assert.equal(await db.balance(owner), 1060n)
})

test('retiring an unowned asset moves no Tokens', async () => {
  const id = await db.asset({ market: 'memes' })
  await retire(await db.admin(), id)
  assert.ok((await asset(id)).retired_at)
  assert.equal((await db.one('select count(*) n from ledger where asset_id = $1', [id])).n, 0n)
})

test('ten simultaneous retires refund once', async () => {
  const [admin, owner] = [await db.admin(), await db.user()]
  const id = await db.asset({ price: 500n })
  await db.buy(owner, id)
  const r = await Promise.allSettled(Array.from({ length: 10 }, () => retire(admin, id)))
  assert.equal(r.filter((x) => x.status === 'fulfilled').length, 1)
  for (const x of r) if (x.status === 'rejected') assert.match(x.reason.message, /asset_unavailable/)
  assert.equal(await db.balance(owner), 1000n)
})
