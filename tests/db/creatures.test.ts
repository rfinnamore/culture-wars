// The 68 cards become creatures in place. Nothing anyone owns, paid or is owed may change.
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GENOME, startDb } from './harness.ts'

type Db = Awaited<ReturnType<typeof startDb>>
const FIRST = '20261225'
const SEED = 'supabase/migrations/20261225000200_seed_creatures.sql'
const manifest = JSON.parse(readFileSync('prototypes/roster/manifest.json', 'utf8'))
const founders = JSON.parse(readFileSync('prototypes/roster/founders.json', 'utf8')).founders
const oldCards = [...readFileSync('supabase/migrations/20261223000400_seed_cards.sql', 'utf8')
  .matchAll(/\('card', '(\w+)', '([^']+)', '((?:''|[^'])+)', '(\w+)', (\d+)/g)]
  .map(([, market, slug, name, rarity, price]) => ({ market, slug, name: name.replaceAll("''", "'"), rarity, price: BigInt(price) }))

const rows = async (db: Db, sql: string) => (await db.pool.query(sql)).rows
const CLOCK = "timestamptz '2027-03-01 12:00Z'"
/** Everything the change must leave alone. Prices are read at one fixed moment, so decay cannot hide a difference. */
const snapshot = async (db: Db) => ({
  assets: await rows(db, `select id, kind, market_id, rarity, base_price, list_price, price_set_at, last_paid, rent_per_day, rent_from,
    owner_id, retired_at, country_code, lat, lon, breached_until, private.price_at(a, ${CLOCK}, 500) as price from assets a order by id`),
  hubNames: await rows(db, "select id, slug, name from assets where kind = 'hub' order by id"),
  markets: await rows(db, 'select id, pool, last_payout_on from markets order by id'),
  ...Object.fromEntries(await Promise.all(['profiles', 'wallets', 'asset_sales', 'ledger', 'clans', 'clan_members', 'events', 'hub_edges', 'hub_layers', 'sieges', 'economy_config']
    .map(async (table) => [table, await rows(db, `select * from ${table} t order by t::text`)]))),
})

let db: Db, before_: Awaited<ReturnType<typeof snapshot>>, ann: string, bob: string, card: bigint, retired: bigint
before(async () => {
  db = await startDb({ seeds: true, until: FIRST })
  ;[ann, bob] = [await db.user(), await db.user()]
  const boss = await db.admin()
  const id = async (slug: string) => (await db.one('select id from assets where slug = $1', [slug])).id as bigint
  ;[card, retired] = [await id('very-demure'), await id('npc-meme')]
  await db.buy(ann, card); await db.buy(bob, card); await db.buy(ann, await id('lagos')); await db.buy(bob, retired)
  await db.as(boss, 'select admin_retire($1)', [retired])
  const clan = await db.clan(ann)
  await db.as(ann, 'select donate_clan(60)')
  await db.as(bob, 'select join_clan($1)', [clan])
  await db.pool.query("update assets set price_set_at = price_set_at - interval '3 days' where id = $1", [card])
  before_ = await snapshot(db)
  await db.migrate()
})
after(async () => { await db?.stop() })

test('owners, prices, sales, pools, wallets, clans and the map are untouched', async () => {
  assert.deepEqual(await snapshot(db), before_)
  assert.deepEqual(await rows(db, 'select * from private.check_books()'), [])
})

test('every card is the creature the published rule gives it', async () => {
  const live = await rows(db, "select id, market_id, slug, name, rarity, base_price, genome, biome from assets where kind = 'card'")
  assert.equal(live.length, 68)
  const old = new Map((await rows(db, 'select asset_id, old_slug, old_name from private.creature_conversion')).map((r) => [r.asset_id, r]))
  assert.equal(old.size, 68)
  const spot = new Map<string, number>()
  for (const market of new Set(oldCards.map((c) => c.market))) {
    oldCards.filter((c) => c.market === market).sort((a, b) => Number(b.price - a.price) || (a.slug < b.slug ? -1 : 1)).forEach((c, i) => spot.set(c.slug, i + 1))
  }
  for (const c of live) {
    const was = old.get(c.id)!, seed = oldCards.find((o) => o.slug === was.old_slug)!
    assert.equal(was.old_name, seed.name)
    assert.deepEqual([c.market_id, c.rarity, c.base_price], [seed.market, seed.rarity, seed.price])
    const f = founders.find((x: { pool: string; place: number }) => x.pool === c.market_id && x.place === spot.get(seed.slug))
    assert.equal(c.name, f.name)
    assert.deepEqual(c.genome, { v: 1, species: f.species, parts: f.parts, mutation: f.mutation, nature: f.nature, note: f.note })
    assert.equal(c.biome, null)
    assert.match(c.slug, /^[a-z]+(-[a-z0-9]+)+$/)
    assert.ok(c.slug.startsWith(`${f.species}-`))
  }
  assert.equal(new Set(live.map((c) => c.name)).size, 68)
})

test('species live in their own habitat pools, and no religion card became Ammit or Ares', async () => {
  const pools = await rows(db, "select market_id, genome->>'species' as species, count(*)::int as n from assets where kind = 'card' group by 1, 2")
  const names = Object.fromEntries((await rows(db, 'select id, name from markets')).map((m) => [m.id, m.name]))
  for (const p of pools) {
    const biome = manifest.biomes[manifest.species[p.species].biome]
    assert.ok([`${biome} Dawn`, `${biome} Dusk`].includes(names[p.market_id]), `${p.species} in ${names[p.market_id]}`)
  }
  assert.equal(new Set(Object.values(names)).size, 8)
  assert.deepEqual([...new Set(pools.filter((p) => p.market_id === 'religions').map((p) => p.species))].sort(), ['sirocco', 'sphinx'])
  const total = new Map<string, number>()
  for (const p of pools) total.set(p.species, (total.get(p.species) ?? 0) + p.n)
  assert.equal(total.size, 16)
  for (const [species, n] of total) assert.ok(n === 4 || n === 5, `${species}: ${n}`)
})

test('ten hubs per habitat', async () => {
  assert.deepEqual(await rows(db, "select biome, count(*)::int as n from assets where kind = 'hub' group by 1 order by 1"),
    ['canopy', 'geothermal', 'neon-grid', 'solar-dunes'].map((biome) => ({ biome, n: 10 })))
})

test('nothing players can read, and nothing in the migration, names an old card', async () => {
  const seen = JSON.stringify([await db.as(ann, 'select slug, name, genome from assets'), await db.as(ann, 'select name from markets')])
  const sql = readFileSync(SEED, 'utf8'), pools = new Set(oldCards.map((c) => c.market))
  for (const { slug, name } of oldCards) {
    for (const text of [`"${slug}"`, `"${name}"`]) assert.ok(!seen.includes(text), text)
    if (!pools.has(slug)) assert.ok(!sql.includes(`'${slug}'`), slug)
    assert.ok(!sql.includes(`'${name.replaceAll("'", "''")}'`), name)
  }
  await assert.rejects(db.as(ann, 'select * from private.creature_conversion'), /permission denied/)
  await assert.rejects(db.as(null, 'select genome from assets'), /permission denied/)
  for (const change of ["update assets set genome = null", "update assets set biome = 'canopy'", "insert into private.creature_conversion values (1, 'x', 'x')"]) {
    await assert.rejects(db.as(ann, change), /permission denied/, change)
  }
})

test('malformed creatures and habitats are refused', async () => {
  const good = { ...GENOME }, hub = (await db.one("select id from assets where slug = 'toronto'")).id
  const { note, ...short } = good
  const bad: unknown[] = [null, 'x', 7, true, [], {}, [good], short, { ...good, extra: 1 }, { ...good, v: 2 }, { ...good, v: '1' }, { ...good, v: null },
    { ...good, species: 'dragon' }, { ...good, species: null }, { ...good, nature: 'greedy' }, { ...good, nature: ['stoic'] }, { ...good, note: 2 }, { ...good, note: 0.5 }, { ...good, note: '0' }, { ...good, note: null },
    { ...good, parts: '0002' }, { ...good, parts: '000' }, { ...good, parts: '00000' }, { ...good, parts: '0000\n' }, { ...good, parts: 0 }, { ...good, parts: null }, { ...good, parts: 'glitch' },
    { ...good, mutation: 'void' }, { ...good, mutation: 'void', parts: 'void' }, { ...good, mutation: null }, { ...good, mutation: 'glitch' }, { ...good, mutation: 'glitch', parts: 'glitch' }, { ...good, species: 'omen', mutation: 'glitch' }]
  for (const genome of bad) {
    const text = JSON.stringify(genome)
    await assert.rejects(db.pool.query('update assets set genome = $1::jsonb where id = $2', [text, card]), /assets_genome_valid/, text)
    assert.equal((await db.one('select private.genome_ok($1::jsonb) as ok', [text])).ok, false, text)
  }
  assert.equal((await db.one('select private.genome_ok(null) as ok')).ok, false)
  for (const genome of [good, { ...good, species: 'omen', mutation: 'glitch', parts: 'glitch' }, { ...good, mutation: 'shiny', parts: '1011', note: 1 }]) {
    assert.equal((await db.one('select private.genome_ok($1::jsonb) as ok', [JSON.stringify(genome)])).ok, true)
  }
  await assert.rejects(db.pool.query('update assets set genome = null where id = $1', [card]), /assets_creature_has_genome/)
  await assert.rejects(db.pool.query("update assets set biome = 'canopy' where id = $1", [card]), /assets_biome_hubs_only/)
  await assert.rejects(db.pool.query('update assets set genome = $1 where id = $2', [good, hub]), /assets_genome_creatures_only/)
  await assert.rejects(db.pool.query("update assets set biome = 'swamp' where id = $1", [hub]), /assets_biome_known/)
  await assert.rejects(db.pool.query('update assets set biome = null where id = $1', [hub]), /assets_hub_has_biome/)
})

test('a converted creature keeps its history, resells, pays dividends and can be retired', async () => {
  const [boss, cat] = [await db.admin(), await db.user()]
  const { genome, name } = await db.one('select genome, name from assets where id = $1', [card])
  const paid = await db.buy(cat, card)
  const sales = await rows(db, `select buyer_id, seller_id, price from asset_sales where asset_id = ${card} order by id`)
  assert.deepEqual(sales.map((s) => [s.buyer_id, s.seller_id]), [[ann, null], [bob, ann], [cat, bob]])
  assert.equal(sales[2].price, paid)
  await db.pool.query("update markets set last_payout_on = null; select private.pay_dividends()")
  await db.as(boss, 'select admin_retire($1)', [card])
  assert.deepEqual(await db.one('select genome, name from assets where id = $1', [card]), { genome, name })
  assert.deepEqual(await rows(db, 'select * from private.check_books()'), [])
})

test('an unexpected catalogue stops the change and leaves everything as it was', async () => {
  const surprises = {
    'a missing card': "delete from assets where slug = 'the-2010s'",
    'an extra card': "insert into assets (kind, market_id, slug, name, base_price, list_price) values ('card', 'memes', 'new-meme', 'New', 5, 5)",
    'an extra hub': "insert into assets (kind, slug, name, base_price, list_price, rent_per_day) values ('hub', 'atlantis', 'Atlantis', 100, 100, 10)",
    'a renamed hub': "update assets set slug = 'lagos-2' where slug = 'lagos'",
    'a card in another pool': "update assets set market_id = 'eras' where slug = 'very-demure'",
  }
  const odd = await startDb({ seeds: true, until: FIRST })
  try {
    await odd.migrate('20261225000200')
    const sql = readFileSync(SEED, 'utf8')
    for (const [what, change] of Object.entries(surprises)) {
      const c = await odd.pool.connect()
      try {
        await c.query('begin'); await c.query(change); await c.query('savepoint ready')
        await assert.rejects(c.query(sql), undefined, what)
        await c.query('rollback to savepoint ready')
        assert.equal((await c.query('select count(*)::int as n from assets where genome is not null or biome is not null')).rows[0].n, 0, what)
      } finally { await c.query('rollback'); c.release() }
    }
    await odd.migrate('20261225000300')
    await assert.rejects(odd.pool.query(sql), undefined, 'running it twice')
  } finally { await odd.stop() }
})
