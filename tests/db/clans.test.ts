import { after, afterEach, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { startDb } from './harness.ts'

let db: Awaited<ReturnType<typeof startDb>>
before(async () => { db = await startDb() })
after(async () => { await db?.stop() })
afterEach(async () => {
  assert.deepEqual((await db.pool.query('select * from private.check_books()')).rows, [])
})

const treasury = async (id: bigint) => (await db.one('select treasury from clans where id = $1', [id])).treasury as bigint
const role = async (u: string) => (await db.one('select role from clan_members where user_id = $1', [u]))?.role
const { create, join, leave, setRole, kick, donate, withdraw, disband } = {
  create: async (u: string, name?: string) => db.clan(u, name),
  join: (u: string, c: bigint) => db.as(u, 'select join_clan($1)', [c]),
  leave: (u: string) => db.as(u, 'select leave_clan()'),
  setRole: (u: string, who: string, r: string) => db.as(u, 'select set_clan_role($1, $2)', [who, r]),
  kick: (u: string, who: string) => db.as(u, 'select kick_member($1)', [who]),
  donate: (u: string, n: bigint | null) => db.as(u, 'select donate_clan($1)', [n]),
  withdraw: (u: string, n: bigint | null) => db.as(u, 'select withdraw_clan($1)', [n]),
  disband: (u: string) => db.as(u, 'select disband_clan()'),
}
const skipWait = (u: string) => db.pool.query("update profiles set left_clan_at = left_clan_at - interval '24 hours' where id = $1", [u])

test('creating a clan costs 100, makes a leader, and refuses bad or taken names', async () => {
  const [a, b, poor] = [await db.user(), await db.user(), await db.user('email')]
  await db.as(a, "select create_clan('abC', '  The Firm ')")
  assert.equal(await db.balance(a), 900n)
  assert.equal(await role(a), 'leader')
  assert.deepEqual(await db.one("select tag, name from clans where tag = 'ABC'"), { tag: 'ABC', name: 'The Firm' })
  const bad = (sql: string, error: RegExp) => assert.rejects(db.as(b, sql), error, sql)
  await bad("select create_clan('ABC', 'Other')", /clan_taken/)
  await bad("select create_clan('XYZ', 'THE FIRM')", /clan_taken/)
  for (const tag of ["'A'", "'ABCDE'", "'A-B'", "''", 'null']) await bad(`select create_clan(${tag}, 'Fine')`, /bad_clan_tag/)
  for (const name of ["'x'", "'   x   '", 'null', "repeat('x', 33)", "E'The\\u200B Firm'", "E'a\\nb'", "E'\\u3000\\u3000'", "E'a\\u061Cb'"]) await bad(`select create_clan('OK', ${name})`, /bad_clan_name/)
  await db.as(b, "select create_clan('SP', 'São Paulo 🔥')")
  await assert.rejects(db.as(a, "select create_clan('NEW', 'Second')"), /already_in_clan/)
  await assert.rejects(db.as(poor, "select create_clan('BRK', 'Broke')"), /insufficient_tokens/)
  assert.equal(await role(poor), undefined)
  assert.equal(await db.balance(b), 900n)
})

test('joining, leaving and the 24 hour wait', async () => {
  const [a, b, c] = [await db.user(), await db.user(), await db.user()]
  const [one, two] = [await create(a), await create(b)]
  await join(c, one)
  await assert.rejects(join(c, two), /already_in_clan/)
  await assert.rejects(leave(a), /leader_cannot_leave/)
  await leave(c)
  await assert.rejects(leave(c), /not_in_clan/)
  await assert.rejects(join(c, two), /clan_wait/)
  await assert.rejects(create(c), /clan_wait/)
  await skipWait(c)
  await join(c, two)
  await kick(b, c)
  await assert.rejects(join(c, one), /clan_wait/)
  await assert.rejects(join(await db.user(), 999999n), /clan_missing/)
})

test('a clan never goes over its limit, even when everyone joins at once', async () => {
  const id = await create(await db.user())
  const users = await Promise.all(Array.from({ length: 30 }, () => db.user()))
  const r = await Promise.allSettled(users.map((u) => join(u, id)))
  assert.equal(r.filter((x) => x.status === 'fulfilled').length, 19)
  for (const x of r) if (x.status === 'rejected') assert.match(x.reason.message, /clan_full/)
})

test('one player joining two clans at once ends up in one', async () => {
  const clans = [await create(await db.user()), await create(await db.user())]
  for (let i = 0; i < 10; i++) {
    const u = await db.user()
    const r = await Promise.allSettled(clans.map((c) => join(u, c)))
    assert.equal(r.filter((x) => x.status === 'fulfilled').length, 1)
    for (const x of r) if (x.status === 'rejected') assert.match(x.reason.message, /already_in_clan/)
  }
})

test('roles: who can promote, kick and withdraw', async () => {
  const [lead, off, mem, out] = [await db.user(), await db.user(), await db.user(), await db.user()]
  const id = await create(lead)
  await join(off, id); await join(mem, id)
  await setRole(lead, off, 'officer')
  await setRole(lead, off, 'officer') // already one: no second feed entry
  assert.equal((await db.one("select count(*) n from events where kind = 'clan_promoted' and clan_id = $1", [id])).n, 1n)
  await donate(mem, 300n)
  await assert.rejects(setRole(off, mem, 'officer'), /not_leader/)
  await assert.rejects(setRole(lead, out, 'officer'), /not_a_member/)
  await assert.rejects(setRole(lead, mem, 'king'), /bad_role/)
  await assert.rejects(setRole(lead, lead, 'member'), /not_a_member/)
  await assert.rejects(withdraw(mem, 1n), /not_officer/)
  await assert.rejects(withdraw(out, 1n), /not_in_clan/)
  await assert.rejects(kick(mem, off), /not_officer/)
  await assert.rejects(kick(off, lead), /not_officer/)
  await assert.rejects(kick(lead, lead), /not_a_member/)
  await withdraw(off, 100n)
  assert.equal(await db.balance(off), 1100n)
  await kick(off, mem)
  await setRole(lead, off, 'leader')
  assert.deepEqual([await role(lead), await role(off)], ['officer', 'leader'])
  await assert.rejects(disband(lead), /not_leader/)
  await leave(lead)
  assert.equal(await treasury(id), 200n)
})

test('treasury amounts are checked and disbanding refunds the leader', async () => {
  const [a, b] = [await db.user(), await db.user()]
  const id = await create(a)
  await join(b, id)
  for (const n of [0n, -5n, null]) {
    await assert.rejects(donate(b, n), /bad_amount/)
    await assert.rejects(withdraw(a, n), /bad_amount/)
  }
  await assert.rejects(donate(b, 1001n), /insufficient_tokens/)
  await donate(b, 400n)
  await assert.rejects(withdraw(a, 401n), /treasury_short/)
  await disband(a)
  assert.equal(await db.balance(a), 900n + 400n)
  assert.equal(await db.balance(b), 600n)
  assert.equal(await role(b), undefined)
  await assert.rejects(join(await db.user(), id), /clan_missing/)
  await assert.rejects(join(b, await create(await db.user())), /clan_wait/)
})

test('simultaneous withdrawals never overdraw', async () => {
  const [a, b] = [await db.user(), await db.user()]
  const id = await create(a)
  await join(b, id); await setRole(a, b, 'officer')
  await donate(a, 500n)
  const r = await Promise.allSettled(Array.from({ length: 20 }, (_, i) => withdraw(i % 2 ? a : b, 100n)))
  assert.equal(r.filter((x) => x.status === 'fulfilled').length, 5)
  for (const x of r) if (x.status === 'rejected') assert.match(x.reason.message, /treasury_short/)
  assert.equal(await treasury(id), 0n)
})

test('players cannot write clan tables or call the internals', async () => {
  const u = await db.user()
  await create(u)
  for (const sql of ['update clans set treasury = 999', "update clan_members set role = 'leader'", 'delete from clan_members',
    "insert into events (kind) values ('clan_created')", 'update profiles set left_clan_at = null',
    'select private.lock_my_clan()', "select private.note('clan_created')",
    "select private.post(gen_random_uuid(), 'wallet', 5, 'rent', auth.uid())"]) {
    await assert.rejects(db.as(u, sql), /permission denied/, sql)
  }
  for (const fn of ["create_clan('AA', 'Anon')", 'join_clan(1)', 'leave_clan()', 'donate_clan(1)', 'withdraw_clan(1)', 'disband_clan()']) {
    await assert.rejects(db.as(null, `select ${fn}`), /permission denied/, fn)
  }
})
