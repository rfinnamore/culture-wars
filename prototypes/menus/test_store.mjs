import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const founders = JSON.parse(readFileSync(join(here, '../roster/founders.json'), 'utf8'))
const manifest = JSON.parse(readFileSync(join(here, '../roster/manifest.json'), 'utf8'))
const seedCardsSql = readFileSync(join(root, 'supabase/migrations/20261223000400_seed_cards.sql'), 'utf8')
const seedSlugs = [...seedCardsSql.matchAll(
  /\(\s*'card'\s*,\s*'[^']*'\s*,\s*'([^']*)'\s*,\s*'((?:\\.|''|[^'])*)'\s*,\s*'[^']*'\s*,\s*\d+\s*,\s*\d+\s*\)/g
)].map((m) => m[1])

await import(pathToFileURL(join(here, 'store.js')).href)
const createStore = globalThis.createStore
assert.equal(typeof createStore, 'function')

const NOW = 1766500000000
const MINUTE = 60000
const HOUR = 3600000
const DAY = 86400000

const clone = (x) => JSON.parse(JSON.stringify(x))
const snap = (store) => JSON.stringify(store.state)

function assertMoney(store) {
  const s = store.state
  assert.ok(Number.isInteger(s.wallet), 'wallet is an integer')
  assert.ok(s.wallet >= 0, 'wallet is never negative')
  for (const c of Object.values(s.clans)) {
    assert.ok(Number.isInteger(c.treasury), 'treasury is an integer')
    assert.ok(c.treasury >= 0, 'treasury is never negative')
  }
}

function expectFail(store, name, args, error) {
  const before = snap(store)
  const res = store.act(name, ...args)
  assert.equal(res.ok, false, `${name} should fail`)
  assert.equal(typeof res.error, 'string')
  assert.ok(res.error.length > 0)
  if (error !== undefined) assert.equal(res.error, error)
  assert.equal(snap(store), before, `${name} must not change state on failure`)
  assertMoney(store)
  return res
}

function expectOk(store, name, args) {
  const before = snap(store)
  const res = store.act(name, ...args)
  assert.equal(res.ok, true, `${name} failed: ${res.error}`)
  assert.equal(typeof res.message, 'string')
  assert.ok(res.message.length > 0 || name === 'readActivity' || name === 'skip')
  assertMoney(store)
  return { res, before }
}

const store = (scene = 'new', now = NOW) => createStore(clone(founders), clone(manifest), scene, now)

function leaderFixture() {
  const s = store('veteran')
  const clan = s.get.myClan()
  clan.members.find((m) => m.player === 'you').role = 'leader'
  clan.members.find((m) => m.player === 'p1').role = 'officer'
  return s
}

function unownedCreature(s) {
  return Object.values(s.state.creatures).find((c) => c.owner !== 'you' && !c.retired)
}

function unownedHub(s) {
  return Object.values(s.state.hubs).find((h) => h.owner !== 'you')
}

// ---------------------------------------------------------------- scenes and shape

for (const scene of ['new', 'veteran', 'war', 'empty', 'offline', 'loading']) {
  const a = store(scene)
  const b = store(scene)
  assert.deepEqual(a.state, b.state, `${scene} is deterministic`)
  assert.equal(a.state.me, 'you')
  assert.equal(a.state.now, NOW)
  assert.deepEqual(a.state.config, {
    bumpBps: 2500,
    feeBps: 500,
    poolBps: 300,
    decayBps: 500,
    strongholdMin: 5,
    strongholdBonusBps: 1000,
    maxLayers: 5,
    layerHours: 24,
    layerBps: 1000,
    siegeCost: 50,
    siegeHours: 4,
    stripMinutes: 15,
    breachMinutes: 60,
    clanCost: 100,
    clanMax: 20,
    clanWaitHours: 24
  })

  assert.equal(Object.keys(a.state.players).length, 10)
  assert.ok(a.state.players.you)
  for (const id of Object.keys(a.state.players)) {
    assert.equal(a.state.players[id].id, id)
    assert.equal(typeof a.state.players[id].name, 'string')
  }
  assert.deepEqual(Object.keys(a.state.creatures), Array.from({ length: 68 }, (_, i) => 'c' + (i + 1)))
  for (const c of Object.values(a.state.creatures)) {
    for (const key of ['id', 'species', 'name', 'biome', 'pool', 'rarity', 'nature', 'parts', 'mutation', 'note', 'stats', 'basePrice', 'price', 'owner', 'retired', 'history']) {
      assert.ok(key in c, `creature has ${key}`)
    }
    assert.equal(c.retired, false)
    assert.ok(Array.isArray(c.history))
  }
  assert.equal(Object.keys(a.state.hubs).length, 40)
  for (const h of Object.values(a.state.hubs)) {
    for (const key of ['slug', 'name', 'country', 'lat', 'lon', 'biome', 'rent', 'basePrice', 'price', 'owner', 'rentDue', 'layers', 'breachedUntil', 'siege']) {
      assert.ok(key in h, `hub has ${key}`)
    }
    assert.ok(Array.isArray(h.layers))
  }
  assert.equal(a.state.edges.length, 80)
  assert.equal(Object.keys(a.state.pools).length, 8)
  for (const p of Object.values(a.state.pools)) {
    assert.equal(typeof p.key, 'string')
    assert.equal(typeof p.biome, 'string')
    assert.ok(p.exchange === 'dawn' || p.exchange === 'dusk')
    assert.ok(Number.isInteger(p.tokens))
  }
  const poolTokens = Object.values(a.state.pools).map((p) => p.tokens)
  if (scene === 'empty') {
    assert.ok(poolTokens.every((t) => t === 0), `${scene} pools start empty`)
  } else {
    assert.ok(poolTokens.every((t) => t >= 40 && t <= 480), `${scene} pools start with 40 to 480 Tokens`)
    assert.equal(new Set(poolTokens).size, poolTokens.length, `${scene} pool starting Tokens are all different`)
  }
  assert.equal(a.state.clanWaitUntil, null)
  assertMoney(a)
}

{
  const s = store('new')
  assert.equal(s.state.wallet, 1000)
  assert.equal(s.state.online, true)
  assert.equal(s.state.loading, false)
  assert.equal(s.state.isAdmin, false)
  assert.equal(Object.keys(s.state.clans).length, 3)
  assert.equal(s.get.myClan(), null)
  for (const clan of Object.values(s.state.clans)) {
    assert.ok(clan.members.length >= 3 && clan.members.length <= 5, 'new scene clans have 3 to 5 members')
    assert.ok(clan.members.every((m) => m.player !== 'you'), 'new scene clans are all other players')
  }
  assert.equal(s.state.activity.length, 0)
  assert.equal(s.get.mine('creatures').length, 0)
  assert.equal(s.get.mine('hubs').length, 0)
  const assets = [...Object.values(s.state.creatures), ...Object.values(s.state.hubs)]
  const ownedByOthers = assets.filter((x) => x.owner && x.owner !== 'you').length
  assert.ok(ownedByOthers / assets.length > 0.55 && ownedByOthers / assets.length < 0.65, 'about 60% owned by others')
  assert.ok(assets.every((x) => x.owner !== 'you'))
}

{
  const s = store('empty')
  assert.equal(s.state.wallet, 1000)
  assert.equal(Object.keys(s.state.clans).length, 0)
  assert.equal(s.state.activity.length, 0)
  assert.ok(Object.values(s.state.creatures).every((c) => c.owner === null))
  assert.ok(Object.values(s.state.hubs).every((h) => h.owner === null))
}

{
  const s = store('veteran')
  assert.equal(s.state.wallet, 640)
  assert.equal(s.state.online, true)
  assert.equal(s.state.loading, false)
  assert.equal(s.state.isAdmin, false)
  const mine = s.get.mine('creatures')
  assert.equal(mine.length, 7)
  assert.deepEqual(new Set(mine.map((c) => c.biome)), new Set(['neon-grid', 'canopy', 'geothermal', 'solar-dunes']))
  assert.ok(mine.some((c) => c.mutation === 'shiny'))
  assert.ok(mine.some((c) => c.mutation === 'glitch'))
  assert.ok(mine.some((c) => c.rarity === 'crown'))
  const hubs = s.get.mine('hubs')
  assert.equal(hubs.length, 4)
  assert.ok(hubs.every((h) => h.rentDue > 0))
  assert.equal(s.get.myRole(), 'officer')
  assert.equal(s.get.myClan().members.length, 6)
  assert.equal(s.state.activity.length, 9)
  assert.equal(s.state.activity.filter((a) => !a.read).length, 4)
  assert.equal(s.state.activity.filter((a) => a.loss).length, 2)
  assert.ok(s.state.activity.filter((a) => a.loss).every((a) => !a.read))
  const rivals = Object.values(s.state.clans).filter((c) => c.id !== s.get.myClan().id)
  assert.equal(rivals.length, 3)
  for (const c of Object.values(s.state.clans)) {
    assert.ok(['leader', 'officer', 'member'].includes(c.members[0].role))
    assert.ok(typeof c.colour === 'string')
    assert.ok(c.treasury >= 0)
  }
}

{
  const s = store('war')
  const base = store('veteran')
  assert.equal(s.state.wallet, base.state.wallet)
  assert.equal(s.state.isAdmin, true)
  assert.equal(s.state.online, true)
  assert.equal(s.state.loading, false)
  assert.equal(s.state.activity.length, 9)
  const strong = s.get.strongholds()
  assert.equal(strong.size, 5)
  const myClanId = s.get.myClan().id
  for (const [slug, clanId] of strong) {
    assert.equal(clanId, myClanId)
    assert.equal(s.state.hubs[slug].owner, 'you')
  }
  const myHubs = s.get.mine('hubs')
  const underSiege = myHubs.find((h) => h.siege && h.siege.clan !== myClanId && h.layers.length === 3)
  assert.ok(underSiege, 'one of our hubs is under siege with 3 layers')
  const target = Object.values(s.state.hubs).find((h) => h.owner && h.owner !== 'you' && h.layers.length === 2 && h.siege && h.siege.clan === myClanId && h.siege.nextStripAt <= s.state.now)
  assert.ok(target, 'a rival hub next to ours has 2 layers with our siege ready')
  assert.ok(s.get.touches(target.slug))
  assert.ok(Object.values(s.state.hubs).some((h) => h.breachedUntil && h.breachedUntil > s.state.now))
}

{
  const s = store('offline')
  assert.equal(s.state.online, false)
  assert.equal(s.state.wallet, 640)
  assert.equal(s.get.mine('creatures').length, 7)
}

{
  const s = store('loading')
  assert.equal(s.state.loading, true)
  assert.equal(s.state.online, true)
  assert.equal(s.state.wallet, 640)
  assert.equal(s.get.mine('creatures').length, 7)
}

// no old card slug words leak into state
{
  assert.equal(seedSlugs.length, 68, 'seed migration has 68 card slugs')
  const words = new Set()
  for (const slug of seedSlugs) {
    if (slug.length >= 5) words.add(slug.toLowerCase())
    for (const w of slug.toLowerCase().split(/[^a-z0-9]+/)) if (w.length >= 5) words.add(w)
  }
  for (const scene of ['new', 'veteran', 'war', 'empty', 'offline', 'loading']) {
    const json = JSON.stringify(store(scene).state).toLowerCase()
    for (const w of words) {
      const re = new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b')
      assert.equal(re.test(json), false, `${scene} state contains old card slug word ${w}`)
    }
  }
}

// ---------------------------------------------------------------- get

{
  const s = store('veteran')
  assert.equal(s.get.name('you'), 'You')
  assert.equal(typeof s.get.name('p1'), 'string')
  assert.equal(s.get.name('missing'), null)
  assert.equal(s.get.clanOf('you').id, s.get.myClan().id)
  assert.equal(s.get.clanOf('missing'), null)
  assert.equal(s.get.myRole(), 'officer')
  assert.equal(s.get.shares('politicians'), 10)
  assert.equal(s.get.shares('parties'), 8)
  const retiredStore = store('war')
  const poolKey = retiredStore.state.creatures.c1.pool
  const poolShares = Object.values(retiredStore.state.creatures).filter((c) => c.pool === poolKey && !c.retired).length
  assert.equal(retiredStore.get.shares(poolKey), poolShares)
  expectOk(retiredStore, 'retire', ['c1'])
  assert.equal(retiredStore.get.shares(poolKey), poolShares - 1)
  const hubs = s.get.mine('hubs')
  assert.equal(hubs.length, 4)
  assert.equal(s.get.layerCount(hubs[0].slug), 0)
  assert.equal(s.get.layerCost('london'), Math.ceil((s.state.hubs.london.price * 1000) / 10000))
  const expectedRent = hubs.reduce((sum, h) => sum + Math.floor(h.rentDue), 0)
  assert.equal(s.get.rentTotal(), expectedRent)
  const expectedHoldings = s.get.mine('creatures').reduce((sum, c) => sum + c.price, 0) + hubs.reduce((sum, h) => sum + h.price, 0)
  assert.equal(s.get.holdings('you'), expectedHoldings)
  assert.ok(s.get.touches('istanbul'))
  assert.equal(s.get.touches('tokyo'), false)
  assert.deepEqual(s.get.mine('other'), [])
}

{
  const s = store('empty')
  s.state.clans.cl9 = { id: 'cl9', tag: 'TEST', name: 'Test Clan', colour: '#5cc8ff', treasury: 0, members: [{ player: 'p1', role: 'leader' }, { player: 'you', role: 'member' }] }
  for (const slug of ['london', 'paris', 'rome', 'berlin']) s.state.hubs[slug].owner = 'p1'
  assert.equal(s.get.strongholds().size, 0, 'four connected hubs are not a Stronghold')
  s.state.hubs.madrid.owner = 'p1'
  const strong = s.get.strongholds()
  assert.equal(strong.size, 5, 'five connected hubs form a Stronghold')
  for (const slug of ['london', 'paris', 'rome', 'berlin', 'madrid']) assert.equal(strong.get(slug), 'cl9')
  s.state.hubs.tokyo.owner = 'p1'
  const still = s.get.strongholds()
  assert.equal(still.size, 5, 'a disconnected fifth hub is not included')
  assert.equal(still.has('tokyo'), false)

  const split = store('empty')
  split.state.clans.cl9 = { id: 'cl9', tag: 'TEST', name: 'Test Clan', colour: '#5cc8ff', treasury: 0, members: [{ player: 'p1', role: 'leader' }] }
  for (const slug of ['london', 'paris', 'rome', 'berlin', 'tokyo']) split.state.hubs[slug].owner = 'p1'
  assert.equal(split.get.strongholds().size, 0, 'a split group is not a Stronghold')
}

{
  const s = store('war')
  const strong = s.get.strongholds()
  const myId = s.get.myClan().id
  const expectedRent = Object.values(s.state.hubs)
    .filter((h) => h.owner === 'you')
    .reduce((sum, h) => {
      const base = Math.floor(h.rentDue || 0)
      const bonus = strong.get(h.slug) === myId ? Math.floor((base * 1000) / 10000) : 0
      return sum + base + bonus
    }, 0)
  assert.equal(s.get.rentTotal(), expectedRent)
  assert.ok(expectedRent > s.get.mine('hubs').reduce((sum, h) => sum + h.rentDue, 0), 'Stronghold rent includes the bonus')
  const beforeWallet = s.state.wallet
  expectOk(s, 'claimRent', [])
  assert.equal(s.state.wallet, beforeWallet + expectedRent)
  assert.equal(s.get.rentTotal(), 0)
  assert.ok(s.get.mine('hubs').every((h) => h.rentDue === 0))
  expectFail(s, 'claimRent', [], 'Nothing to collect yet.')
}

// ---------------------------------------------------------------- buyCreature

{
  const s = store('new')
  const c = unownedCreature(s)
  const price = c.price
  const poolBefore = s.state.pools[c.pool].tokens
  const beforeWallet = s.state.wallet
  const seller = c.owner
  expectOk(s, 'buyCreature', [c.id, price])
  assert.equal(s.state.wallet, beforeWallet - price)
  assert.equal(c.owner, 'you')
  assert.equal(c.price, Math.ceil((price * 12500) / 10000))
  assert.deepEqual(c.history[0], { buyer: 'you', seller, price, at: NOW })
  assert.equal(s.state.pools[c.pool].tokens, poolBefore + Math.floor((price * 300) / 10000))
  assert.equal(s.state.activity[0].kind, 'bought')
  assert.deepEqual(s.state.activity[0].target, { type: 'creature', id: c.id })
  assert.equal(s.state.activity[0].read, false)
  expectFail(s, 'buyCreature', [c.id, 1000000], 'You already own that creature.')

  const c2 = unownedCreature(s)
  expectFail(s, 'buyCreature', [c2.id, c2.price - 1], 'The price changed. Check it again.')
  expectFail(s, 'buyCreature', ['c999', 1000000], 'That creature does not exist.')
  expectFail(s, 'buyCreature', [c2.id, undefined], 'The price changed. Check it again.')

  const short = store('new')
  const c3 = unownedCreature(short)
  short.state.wallet = 0
  expectFail(short, 'buyCreature', [c3.id, c3.price], `You need ${c3.price} more Tokens.`)

  expectFail(store('offline'), 'buyCreature', ['c2', 1000000], "You're offline. Try again in a moment.")
}

// ---------------------------------------------------------------- buyHub

{
  const s = store('new')
  const h = unownedHub(s)
  h.siege = { clan: 'cl2', endsAt: NOW + HOUR, nextStripAt: NOW + MINUTE }
  const price = h.price
  const beforeWallet = s.state.wallet
  expectOk(s, 'buyHub', [h.slug, price])
  assert.equal(s.state.wallet, beforeWallet - price)
  assert.equal(h.owner, 'you')
  assert.equal(h.price, Math.ceil((price * 12500) / 10000))
  assert.equal(h.siege, null)
  assert.equal(s.state.activity[0].kind, 'bought')
  assert.deepEqual(s.state.activity[0].target, { type: 'hub', id: h.slug })
  expectFail(s, 'buyHub', [h.slug, 1000000], 'You already own that hub.')

  const h2 = unownedHub(s)
  expectFail(s, 'buyHub', [h2.slug, h2.price - 1], 'The price changed. Check it again.')
  expectFail(s, 'buyHub', ['nowhere', 1000000], 'That hub does not exist.')

  const short = store('new')
  const h3 = unownedHub(short)
  short.state.wallet = 0
  expectFail(short, 'buyHub', [h3.slug, h3.price], `You need ${h3.price} more Tokens.`)

  const war = store('war')
  expectFail(war, 'buyHub', ['istanbul', 1000000], 'That hub is fortified. Besiege it first.')
  expectFail(store('offline'), 'buyHub', ['madrid', 1000000], "You're offline. Try again in a moment.")
}

// ---------------------------------------------------------------- claimRent

{
  const s = store('veteran')
  const h = s.get.mine('hubs')[0]
  const due = h.rentDue
  const beforeWallet = s.state.wallet
  expectOk(s, 'claimRent', [h.slug])
  assert.equal(s.state.wallet, beforeWallet + due)
  assert.equal(h.rentDue, 0)
  assert.equal(s.state.activity[0].kind, 'rent')
  expectFail(s, 'claimRent', [h.slug], 'Nothing to collect yet.')
  expectFail(s, 'claimRent', ['istanbul'], 'That hub is not yours.')
  expectFail(s, 'claimRent', ['nowhere'], 'That hub does not exist.')
  assert.equal(store('empty').act('claimRent').error, 'Nothing to collect yet.')
}

// ---------------------------------------------------------------- fortify

{
  const s = store('veteran')
  const h = s.state.hubs.london
  const cost = s.get.layerCost('london')
  const beforeWallet = s.state.wallet
  expectOk(s, 'fortify', ['london'])
  assert.equal(s.state.wallet, beforeWallet - cost)
  assert.deepEqual(h.layers, [NOW + 24 * HOUR])
  assert.equal(s.get.layerCount('london'), 1)

  const clan = store('veteran')
  clan.state.hubs.london.owner = 'p1'
  expectOk(clan, 'fortify', ['london'])

  expectFail(s, 'fortify', ['istanbul'], 'You can only fortify a hub your clan holds.')

  const max = store('veteran')
  max.state.hubs.london.layers = [1, 2, 3, 4, 5].map((n) => NOW + n * HOUR)
  expectFail(max, 'fortify', ['london'], 'That hub is already at maximum layers.')
  expectFail(store('war'), 'fortify', ['paris'], 'That hub is breached. Wait for it to settle.')

  const short = store('veteran')
  short.state.wallet = 0
  expectFail(short, 'fortify', ['london'], `You need ${short.get.layerCost('london')} more Tokens.`)
  expectFail(s, 'fortify', ['nowhere'], 'That hub does not exist.')
  expectFail(store('offline'), 'fortify', ['london'], "You're offline. Try again in a moment.")
}

// ---------------------------------------------------------------- startSiege

{
  const s = store('veteran')
  s.state.hubs.moscow.layers = [NOW + 20 * HOUR]
  const beforeTreasury = s.get.myClan().treasury
  expectOk(s, 'startSiege', ['moscow'])
  assert.equal(s.get.myClan().treasury, beforeTreasury - 50)
  assert.deepEqual(s.state.hubs.moscow.siege, {
    clan: s.get.myClan().id,
    endsAt: NOW + 4 * HOUR,
    nextStripAt: NOW + 15 * MINUTE
  })
  assert.equal(s.state.activity[0].kind, 'siege')

  expectFail(store('new'), 'startSiege', ['london'], 'You are not in a clan.')
  const member = store('veteran')
  member.get.myClan().members.find((m) => m.player === 'you').role = 'member'
  member.state.hubs.moscow.layers = [NOW + 20 * HOUR]
  expectFail(member, 'startSiege', ['moscow'], 'Only officers and leaders can start a siege.')

  expectFail(s, 'startSiege', ['istanbul'], 'That hub is not fortified.')

  const own = store('veteran')
  own.state.hubs.london.layers = [NOW + 20 * HOUR]
  expectFail(own, 'startSiege', ['london'], 'That hub belongs to your clan.')

  const neutral = store('veteran')
  neutral.state.hubs.madrid.layers = [NOW + 20 * HOUR]
  expectFail(neutral, 'startSiege', ['madrid'], 'That hub is not held by a rival clan.')

  const far = store('veteran')
  far.state.hubs.tokyo.layers = [NOW + 20 * HOUR]
  expectFail(far, 'startSiege', ['tokyo'], "That hub does not touch your clan's territory.")

  const already = store('war')
  expectFail(already, 'startSiege', ['istanbul'], 'Your clan is already besieging that hub.')

  const short = store('veteran')
  short.state.hubs.moscow.layers = [NOW + 20 * HOUR]
  short.get.myClan().treasury = 10
  expectFail(short, 'startSiege', ['moscow'], 'The treasury needs 40 more Tokens.')

  expectFail(s, 'startSiege', ['nowhere'], 'That hub does not exist.')
  expectFail(store('offline'), 'startSiege', ['moscow'], "You're offline. Try again in a moment.")
}

// ---------------------------------------------------------------- strip

{
  const s = store('war')
  const h = s.state.hubs.istanbul
  const cost = s.get.layerCost('istanbul')
  const firstExpiry = h.layers[0]
  const beforeWallet = s.state.wallet
  expectOk(s, 'strip', ['istanbul'])
  assert.equal(s.state.wallet, beforeWallet - cost)
  assert.deepEqual(h.layers, [NOW + 24 * HOUR])
  assert.ok(!h.layers.includes(firstExpiry))
  assert.equal(h.siege.nextStripAt, NOW + 15 * MINUTE)
  assert.equal(h.siege.clan, s.get.myClan().id)

  expectFail(s, 'strip', ['istanbul'], 'The siege lines are not ready yet.')
  expectOk(s, 'skip', [15])
  expectOk(s, 'strip', ['istanbul'])
  assert.equal(h.layers.length, 0)
  assert.equal(h.siege, null)
  assert.equal(h.breachedUntil, s.state.now + 60 * MINUTE)
  assert.equal(s.state.activity[0].kind, 'breach')

  expectFail(s, 'strip', ['istanbul'], 'Your clan has no siege on that hub.')
  expectFail(store('veteran'), 'strip', ['moscow'], 'Your clan has no siege on that hub.')
  expectFail(store('war'), 'strip', ['london'], 'Your clan has no siege on that hub.')

  const short = store('war')
  short.state.wallet = 0
  expectFail(short, 'strip', ['istanbul'], `You need ${short.get.layerCost('istanbul')} more Tokens.`)

  const unknown = store('war')
  expectFail(unknown, 'strip', ['nowhere'], 'That hub does not exist.')
  expectFail(store('offline'), 'strip', ['istanbul'], "You're offline. Try again in a moment.")
}

// ---------------------------------------------------------------- donate / withdraw

{
  const s = store('veteran')
  const beforeWallet = s.state.wallet
  const beforeTreasury = s.get.myClan().treasury
  expectOk(s, 'donate', [100])
  assert.equal(s.state.wallet, beforeWallet - 100)
  assert.equal(s.get.myClan().treasury, beforeTreasury + 100)
  assert.equal(s.state.activity[0].kind, 'clan')
  expectFail(s, 'donate', [0])
  expectFail(s, 'donate', [-5])
  expectFail(s, 'donate', [10.5])
  expectFail(store('new'), 'donate', [10], 'You are not in a clan.')
  const short = store('veteran')
  short.state.wallet = 10
  expectFail(short, 'donate', [20], 'You need 10 more Tokens.')

  const member = store('veteran')
  member.get.myClan().members.find((m) => m.player === 'you').role = 'member'
  expectOk(member, 'donate', [25])

  const w = store('veteran')
  const wWallet = w.state.wallet
  const wTreasury = w.get.myClan().treasury
  expectOk(w, 'withdraw', [100])
  assert.equal(w.state.wallet, wWallet + 100)
  assert.equal(w.get.myClan().treasury, wTreasury - 100)
  assert.equal(w.state.activity[0].kind, 'clan')
  expectFail(w, 'withdraw', [0])
  expectFail(w, 'withdraw', [-5])
  expectFail(w, 'withdraw', [1.5])
  expectFail(store('new'), 'withdraw', [10], 'You are not in a clan.')
  expectFail(member, 'withdraw', [10], 'Only officers and leaders can withdraw.')
  const wShort = store('veteran')
  wShort.get.myClan().treasury = 10
  expectFail(wShort, 'withdraw', [20], 'The treasury needs 10 more Tokens.')
}

// ---------------------------------------------------------------- createClan

{
  const s = store('new')
  const beforeWallet = s.state.wallet
  expectOk(s, 'createClan', ['abc', 'Alpha Clan'])
  const clans = Object.values(s.state.clans)
  assert.equal(clans.length, 4)
  const clan = clans.find((c) => c.tag === 'ABC')
  assert.equal(clan.tag, 'ABC')
  assert.equal(clan.name, 'Alpha Clan')
  assert.equal(clan.colour, '#ff7ac6')
  assert.equal(clan.treasury, 0)
  assert.deepEqual(clan.members, [{ player: 'you', role: 'leader' }])
  assert.equal(s.state.wallet, beforeWallet - 100)
  assert.equal(s.state.activity[0].kind, 'clan')
  assert.equal(s.get.myRole(), 'leader')

  for (const bad of [['A', 'Good Name'], ['ABCDE', 'Good Name'], ['A-B', 'Good Name'], ['AB', 'A'], ['AB', 'x'.repeat(33)]]) {
    const t = store('new')
    expectFail(t, 'createClan', bad)
  }

  const dup = store('new')
  expectOk(dup, 'createClan', ['ABC', 'Alpha Clan'])
  const s2 = store('new')
  s2.state.clans.cl9 = { id: 'cl9', tag: 'ABC', name: 'Other', colour: '#ff9f5c', treasury: 0, members: [] }
  expectFail(s2, 'createClan', ['abc', 'Fresh Name'], 'That clan tag is already taken.')
  const s3 = store('new')
  s3.state.clans.cl9 = { id: 'cl9', tag: 'XYZ', name: 'Alpha Clan', colour: '#ff9f5c', treasury: 0, members: [] }
  expectFail(s3, 'createClan', ['ABC', 'alpha clan'], 'That clan name is already taken.')

  expectFail(store('veteran'), 'createClan', ['NEW', 'New Clan'], 'You are already in a clan.')
  const wait = store('new')
  wait.state.clanWaitUntil = NOW + HOUR
  expectFail(wait, 'createClan', ['NEW', 'New Clan'])
  const short = store('new')
  short.state.wallet = 99
  expectFail(short, 'createClan', ['NEW', 'New Clan'], 'You need 1 more Tokens.')
  expectFail(store('offline'), 'createClan', ['NEW', 'New Clan'], "You're offline. Try again in a moment.")
  assert.ok(dup.state.clans[Object.keys(dup.state.clans)[0]])
}

// ---------------------------------------------------------------- join / leave

{
  const s = store('veteran')
  expectOk(s, 'leaveClan', [])
  assert.equal(s.get.myClan(), null)
  assert.equal(s.state.clanWaitUntil, NOW + 24 * HOUR)
  expectFail(s, 'joinClan', ['cl2'])
  expectOk(s, 'skip', [24 * 60])
  expectOk(s, 'joinClan', ['cl2'])
  assert.equal(s.get.myClan().id, 'cl2')
  assert.equal(s.get.myRole(), 'member')
  assert.equal(s.state.clanWaitUntil, null)
  assert.equal(s.state.activity[0].kind, 'clan')

  expectFail(store('veteran'), 'joinClan', ['cl2'], 'You are already in a clan.')
  expectFail(store('new'), 'joinClan', ['nope'], 'That clan does not exist.')
  const fresh = store('new')
  expectOk(fresh, 'joinClan', ['cl1'])
  assert.equal(fresh.get.myClan().id, 'cl1')
  assert.equal(fresh.get.myClan().members.length, 4)

  const full = store('new')
  full.state.clans.cl9 = {
    id: 'cl9',
    tag: 'FULL',
    name: 'Full Clan',
    colour: '#5cc8ff',
    treasury: 0,
    members: Array.from({ length: 20 }, (_, i) => ({ player: 'x' + i, role: i === 0 ? 'leader' : 'member' }))
  }
  expectFail(full, 'joinClan', ['cl9'], 'That clan is full.')

  const leader = leaderFixture()
  expectFail(leader, 'leaveClan', [], 'Leaders cannot leave. Disband the clan first.')
  expectFail(store('new'), 'leaveClan', [], 'You are not in a clan.')
}

// ---------------------------------------------------------------- setRole / kick

{
  const s = leaderFixture()
  expectOk(s, 'setRole', ['p2', 'officer'])
  assert.equal(s.get.myClan().members.find((m) => m.player === 'p2').role, 'officer')
  expectOk(s, 'setRole', ['p3', 'leader'])
  assert.equal(s.get.myClan().members.find((m) => m.player === 'p3').role, 'leader')
  assert.equal(s.get.myRole(), 'officer')

  const fail = leaderFixture()
  expectFail(fail, 'setRole', ['p2', 'boss'])
  expectFail(fail, 'setRole', ['p9', 'officer'], 'That player is not in your clan.')
  expectFail(fail, 'setRole', ['you', 'member'])
  expectFail(store('veteran'), 'setRole', ['p2', 'officer'], 'Only the leader can change roles.')
  expectFail(store('new'), 'setRole', ['p2', 'officer'], 'You are not in a clan.')
  assert.ok(fail.state.clans.cl1)

  const k = leaderFixture()
  expectOk(k, 'kick', ['p4'])
  assert.equal(k.get.myClan().members.some((m) => m.player === 'p4'), false)
  const officer = store('veteran')
  expectOk(officer, 'kick', ['p3'])
  assert.equal(officer.get.myClan().members.some((m) => m.player === 'p3'), false)
  const officer2 = store('veteran')
  officer2.get.myClan().members.find((m) => m.player === 'p2').role = 'officer'
  expectFail(officer2, 'kick', ['p2'], 'Officers can only remove members.')
  const plain = store('veteran')
  plain.get.myClan().members.find((m) => m.player === 'you').role = 'member'
  expectFail(plain, 'kick', ['p3'], 'Only leaders and officers can remove players.')
  expectFail(k, 'kick', ['you'])
  expectFail(k, 'kick', ['p9'], 'That player is not in your clan.')
  expectFail(store('new'), 'kick', ['p1'], 'You are not in a clan.')
}

// ---------------------------------------------------------------- disband

{
  const s = leaderFixture()
  const clan = s.get.myClan()
  clan.members = Array.from({ length: 6 }, (_, i) => ({ player: i === 0 ? 'you' : 'p' + i, role: i === 0 ? 'leader' : 'member' }))
  clan.treasury = 100
  const beforeWallet = s.state.wallet
  expectOk(s, 'disband', [])
  assert.equal(s.state.wallet, beforeWallet + 20) // 16 each, remainder 4 to the leader
  assert.equal(s.state.clans.cl1, undefined)
  assert.equal(s.get.myClan(), null)
  assert.equal(s.state.clanWaitUntil, NOW + 24 * HOUR)
  assert.equal(s.state.activity[0].kind, 'clan')

  expectFail(store('veteran'), 'disband', [], 'Only the leader can disband the clan.')
  expectFail(store('new'), 'disband', [], 'You are not in a clan.')
  assert.ok(store('veteran').state.clans.cl1)
}

// ---------------------------------------------------------------- retire

{
  const s = store('war')
  const c = s.state.creatures.c1
  const refund = c.history[0].price
  const beforeWallet = s.state.wallet
  expectOk(s, 'retire', ['c1'])
  assert.equal(c.retired, true)
  assert.equal(s.state.wallet, beforeWallet + refund)
  expectFail(s, 'retire', ['c1'], 'That creature is already retired.')
  expectFail(s, 'retire', ['c999'], 'That creature does not exist.')

  const other = store('war')
  const c2 = other.state.creatures.c2
  const otherWallet = other.state.wallet
  const otherOwner = c2.owner
  assert.notEqual(otherOwner, 'you')
  expectOk(other, 'retire', ['c2'])
  assert.equal(c2.retired, true)
  assert.equal(other.state.wallet, otherWallet)

  expectFail(store('veteran'), 'retire', ['c1'], 'Only an admin can retire a creature.')
  expectFail(store('offline'), 'retire', ['c1'], "You're offline. Try again in a moment.")
}

// ---------------------------------------------------------------- activity / skip

{
  const s = store('veteran')
  assert.equal(s.state.activity.filter((a) => !a.read).length, 4)
  const res = s.act('readActivity')
  assert.deepEqual(res, { ok: true, message: '' })
  assert.ok(s.state.activity.every((a) => a.read))
  assertMoney(s)

  const o = store('offline')
  assert.equal(o.act('readActivity').ok, true)
  assert.ok(o.state.activity.every((a) => a.read))
}

{
  const s = store('veteran')
  const h = s.state.hubs.london
  h.layers = [NOW + 10 * MINUTE, NOW + 20 * MINUTE]
  h.siege = { clan: 'cl2', endsAt: NOW + 5 * MINUTE, nextStripAt: NOW + MINUTE }
  expectOk(s, 'skip', [15])
  assert.equal(s.state.now, NOW + 15 * MINUTE)
  assert.deepEqual(h.layers, [NOW + 20 * MINUTE])
  assert.equal(h.siege, null)
  expectOk(s, 'skip', [10])
  assert.equal(h.layers.length, 0)
  expectFail(s, 'skip', [-1])
  assert.equal(s.state.clans.cl1.treasury, 500)
}

// ---------------------------------------------------------------- unknown action and money invariant

{
  const s = store('veteran')
  expectFail(s, 'notAnAction', ['x'], 'Unknown action.')
  expectFail(s, 'buyCreature', [], 'That creature does not exist.')
}

for (const scene of ['new', 'veteran', 'war', 'empty', 'offline', 'loading']) {
  assertMoney(store(scene))
}

console.log('store tests passed')
