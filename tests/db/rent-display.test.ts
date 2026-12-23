// The rent on the Collect button is worked out in the browser. It has to match what the database pays.
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { startDb } from './harness.ts'
import { rentDue } from '../../web/src/lib/rent.ts'

let db: Awaited<ReturnType<typeof startDb>>
before(async () => { db = await startDb() })
after(async () => { await db?.stop() })

test('displayed rent equals private.rent_due at every age, price and Stronghold state', async () => {
  const user = await db.user()
  const cfg = await db.one('select rent_cap_hours, stronghold_bonus_bps from economy_config')
  const config = { rent_cap_hours: Number(cfg.rent_cap_hours), stronghold_bonus_bps: Number(cfg.stronghold_bonus_bps) } as Parameters<typeof rentDue>[2]
  const now = Date.parse('2027-03-01T12:00:00Z')
  let checked = 0
  for (const rent of [1, 7, 10, 25, 45, 50, 333]) {
    const id = await db.asset({ price: 100n, rent: BigInt(rent) })
    await db.pool.query('update assets set owner_id = $1, last_paid = 100, rent_from = now() where id = $2', [user, id])
    for (const seconds of [-5, 0, 1, 59, 3600, 8640, 43199, 43200, 86399, 86400, 86401, 500000]) {
      const from = new Date(now - seconds * 1000).toISOString()
      await db.pool.query('update assets set rent_from = $1 where id = $2', [from, id])
      const due = Number((await db.one('select private.rent_due(a, $2::timestamptz) as due from assets a where id = $1', [id, new Date(now).toISOString()])).due)
      const hub = { id: String(id), owner_id: user, rent_per_day: rent, rent_from: from } as Parameters<typeof rentDue>[0]
      assert.equal(rentDue(hub, now, config, []), due, `${rent} a day after ${seconds} s`)
      checked += 1
    }
  }
  assert.equal(checked, 84)
  const hub = { id: '1', owner_id: user, rent_per_day: 45, rent_from: new Date(now - 86400_000).toISOString() } as Parameters<typeof rentDue>[0]
  assert.equal(rentDue(hub, now, config, [{ asset_id: '1', clan_id: '1', block: '1' }]), Math.floor(45 * (1 + config!.stronghold_bonus_bps / 10000)))
})
