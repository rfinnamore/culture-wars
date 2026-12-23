import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { startDb } from './harness.ts'

let db: Awaited<ReturnType<typeof startDb>>
before(async () => { db = await startDb({ seeds: true }) })
after(async () => { await db?.stop() })

test('the seeded map is 40 placed hubs in one connected graph', async () => {
  const hubs = (await db.pool.query("select id, slug, base_price, rent_per_day, lat from assets where kind = 'hub'")).rows
  assert.equal(hubs.length, 40)
  for (const h of hubs) {
    assert.ok(h.lat, h.slug)
    assert.equal(h.rent_per_day, h.base_price / 10n, h.slug)
    assert.ok(h.base_price >= 100n && h.base_price <= 500n, h.slug)
  }
  const near = new Map<bigint, bigint[]>(hubs.map((h) => [h.id, []]))
  for (const e of (await db.pool.query('select * from hub_edges')).rows) {
    near.get(e.a_hub_id)!.push(e.b_hub_id) // throws if an edge touches a card
    near.get(e.b_hub_id)!.push(e.a_hub_id)
  }
  for (const h of hubs) assert.ok(near.get(h.id)!.length >= 2, `${h.slug} has fewer than 2 edges`)
  const seen = new Set([hubs[0].id])
  for (const id of seen) for (const n of near.get(id)!) seen.add(n) // sets iterate over late additions
  assert.equal(seen.size, 40)
})

test('cards have no place, half a place is refused, players cannot edit the map', async () => {
  await assert.rejects(db.pool.query("update assets set country_code = 'CA', lat = 1, lon = 1 where kind = 'card'"), /cards_have_no_place/)
  await assert.rejects(db.pool.query("update assets set lat = null where slug = 'toronto'"), /place_is_whole/)
  const u = await db.user()
  assert.ok((await db.as(u, 'select * from hub_edges')).length === 80)
  for (const sql of ['delete from hub_edges', 'insert into hub_edges values (1, 2)', 'update assets set lat = 0']) {
    await assert.rejects(db.as(u, sql), /permission denied/, sql)
  }
  await assert.rejects(db.as(null, 'select * from hub_edges'), /permission denied/)
})
