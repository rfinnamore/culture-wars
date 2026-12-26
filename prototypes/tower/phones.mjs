// Several phones in one shared world: real pages in a real browser, the real SQL on a throwaway Postgres. Usage: node prototypes/tower/phones.mjs [folder for pictures]
// Needs playwright-core and Chromium, as walk.cjs does. LIVE=https://... CODE=... plays on the published page and the hosted database instead, and skips what needs a hand on the clock.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/opt/data/brightspace-mcp/node_modules/playwright-core')
const out = process.argv[2], LIVE = process.env.LIVE, CODE = process.env.CODE || 'localtestworld000001', wait = (ms) => new Promise((go) => { setTimeout(go, ms) })
if (out) { rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true }) }
let db = null
if (!LIVE) { const { startDb } = await import('../../tests/db/harness.ts'); db = await startDb({ until: '0' }); await db.pool.query(readFileSync(new URL('../../supabase/wizards/world.sql', import.meta.url), 'utf8')); await db.pool.query('insert into wizards.worlds (code, build) values ($1, $2)', [CODE, (await import('./build.mjs')).WORLD_BUILD]) }
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/data/pw-browsers/chromium-1255/chrome-linux64/chrome', args: ['--no-sandbox', '--allow-file-access-from-files'] }), wrong = []

/** Answers the page's calls the way the hosted database does: as somebody who isn't signed in. */
async function answer(phone, route) {
  const name = route.request().url().split('/rpc/')[1], body = route.request().postDataJSON()
  if (phone.dark) return route.abort()
  const c = await db.pool.connect(), keys = Object.keys(body)
  try {
    await c.query('begin'); await c.query('set local role anon')
    const r = await c.query(`select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`, keys.map((k) => (k === 'p_args' ? JSON.stringify(body[k]) : body[k]))); await c.query('commit')
    if (phone.deaf && name === 'wizards_move') { phone.deaf--; return route.abort() } // it arrived, but the answer never comes back
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(r.rows[0].r) })
  } catch (e) { await c.query('rollback'); return route.fulfill({ status: 400, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ message: e.message }) }) } finally { c.release() }
}
async function phone(label, { width = 390, height = 844, nosave = false } = {}) {
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, timezoneId: 'America/Toronto' })).newPage(), me = { label, page, dark: false, deaf: 0 }
  page.on('pageerror', (e) => wrong.push(`${label}: ${e.message}`))
  if (nosave) await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError') } }))
  if (!LIVE) await page.route('**/rest/v1/rpc/**', (r) => (r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }) : answer(me, r)))
  me.tap = (k) => page.locator(`[data-key="${k}"]`).first().tap({ timeout: 6000 }); me.see = (k, ms = 9000) => page.locator(`[data-key="${k}"]`).first().waitFor({ timeout: ms }); me.is = (fn, ...a) => page.evaluate(fn, ...a)
  me.shot = async (name) => {
    await page.waitForTimeout(450) // windows fade in
    const cut = await page.evaluate(() => { const bar = document.querySelector('nav.tabs'), top = bar?.childNodes.length ? bar.getBoundingClientRect().top : innerHeight; return [...document.querySelectorAll('.tmap-panel button,.tmap-panel p,.title-panel *,.foot button')].filter((e) => { const r = e.getBoundingClientRect(); return r.height && !e.closest('[inert]') && (r.bottom > (e.closest('.foot') ? innerHeight : top) + 1 || r.right > innerWidth + 1) }).map((e) => e.textContent.slice(0, 24)) })
    if (cut.length) wrong.push(`${label}, ${name}: cut off ${cut.slice(0, 3)}`)
    if (out) await page.screenshot({ path: `${out}/${name}.png` })
  }; me.until = (fn, ms = 12000) => page.waitForFunction(fn, null, { timeout: ms })
  me.state = () => page.evaluate(() => {
    const you = App.game.state.rules.world.you + 1, { tally, eve, rules, sides, time, ...s } = JSON.parse(JSON.stringify(App.game.state)), bare = (l) => l.map(({ text, at, ...r }) => r)
    for (const f of Object.values(s.fights)) delete f.at
    return JSON.stringify({ ...s, report: bare(s.report), past: bare(s.past), sides: Object.fromEntries(Object.entries(sides).map(([k, { name, ...v }]) => [k, v])) }).replaceAll('"me"', `"p${you}"`)
  })
  await page.goto(`${LIVE || `file://${fileURLToPath(new URL('index.html', import.meta.url))}`}#w=${CODE}`); return me
}
async function join(p, slot, name, home) { await p.tap(`slot:${slot}`); await p.tap('play'); await p.page.locator('[data-key="you"]').fill(name); await p.tap('ashore'); await p.tap(`pal:${home}`); await p.shot(`${p.label}-companion`); await p.tap('take-pal'); await p.see('lesson:skip'); await p.page.waitForTimeout(300); await p.tap('lesson:skip'); await p.until(() => World.active()) }
const agree = async (list, when) => {
  for (let n = 0; ; n++) { await wait(700); const quiet = (await Promise.all(list.map((p) => p.is(() => World.waiting())))).every((x) => !x), all = await Promise.all(list.map((p) => p.state())); if (quiet && all.every((x) => x === all[0])) return console.log(`same on ${list.length} phones: ${when}`); if (n > 20) { const a = JSON.parse(all[0]), b = JSON.parse(all.find((x) => x !== all[0]) || all[0]); throw new Error(`phones differ after "${when}": ${Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))}, waiting ${await Promise.all(list.map((p) => p.is(() => World.waiting())))}`) } }
}
const moves = async () => (await db.pool.query('select count(*)::int n from wizards.moves')).rows[0].n
const errors = []
try {
  const a = await phone('ryan'), b = await phone('sam', { width: 320, height: 568 }); await a.see('play'); await a.until(() => !!World.info); await a.shot('01-empty-title')
  await join(a, 1, 'Ryan', 'canopy'); await a.shot('02-ryan-home'); await b.page.reload(); await b.until(() => World.info?.players.length === 1); await b.page.waitForTimeout(1200); await b.shot('03-sam-title')
  await join(b, 2, 'Sam', 'canopy'); assert.equal(await b.is(() => App.game.get.owned('me').find((c) => c.pal).name), 'Fern'); await a.until(() => Object.keys(App.game.state.people).length === 2); await a.shot('04-ryan-sees-sam')
  const c = await phone('mia', { nosave: true }); await c.until(() => World.info?.players.length === 2); await c.tap('slot:3'); await c.tap('play'); await c.page.locator('[data-key="you"]').fill('Mia'); await c.tap('ashore'); assert.ok(await c.page.locator('[data-key="pal:canopy"]').isDisabled(), 'both Canopy homes are taken'); await c.shot('05-mia-companion'); await c.tap('pal:geothermal'); await c.tap('take-pal'); await c.see('lesson:skip'); await c.page.waitForTimeout(300); await c.tap('lesson:skip'); await c.until(() => World.active())
  const all = [a, b, c]; await agree(all, 'three people came ashore')
  await Promise.all(all.map((p) => p.is(() => { const free = App.game.get.owned('me').filter((x) => x.place === 'vault'); App.act('gather', free[0].id); App.act('master', 'tonic'); App.act('show', free[1].id); App.act('unshow', free[1].id); App.render() }))); await agree(all, 'twelve moves at the same moment')
  const dear = await Promise.all(all.map((p) => p.is(() => { const c = Object.values(App.game.state.creatures).filter((x) => x.place === 'stock' && x.price <= 60)[0]; return c ? (App.act('buy', c.id), c.id) : null }))); await agree(all, 'everybody buys the same creature'); if (dear[0]) assert.equal((await Promise.all(all.map((p) => p.is((id) => App.game.state.creatures[id].owner === 'me', dear[0])))).filter(Boolean).length, 1, 'one creature, one owner')
  // a fight by touch, while the others keep moving
  const spot = await a.is(() => { const t = App.game.get.targets('me').find((x) => x.what === 'attack' && x.foe); App.open('place', { key: t.key }); return t.key }); await a.shot('06-their-land'); await a.tap('march'); await a.see('move:strike'); await a.shot('07-fight'); await b.until(`World.active() && App.game.get.shut('${spot}')`); await b.is((k) => { App.go('map'); App.ui.sel = k; App.render() }, spot); await b.shot('08-sam-map')
  for (const m of ['strike', 'block', 'trick']) { await a.tap(`move:${m}`); await b.is(() => { const c = App.game.get.owned('me').find((x) => x.place === 'vault' && !x.marched && !App.game.get.away(x.id)); if (c) { App.act('show', c.id); App.act('unshow', c.id); App.render() } }); await a.page.waitForTimeout(900) }
  if (await a.page.locator('[data-key="card:ok"]').count()) await a.tap('card:ok'); await a.tap('done'); await agree(all, 'a fight, with others moving in between')
  // two people march on the same land at the same moment: one fights, the other is let go
  await b.is(() => App.go('home')); const same = await a.is(() => App.game.get.targets('me').filter((x) => x.what === 'attack' && x.foe).map((x) => x.key)), theirs = await b.is((keys) => App.game.get.targets('me').map((x) => x.key).find((k) => keys.includes(k)) || null, same)
  if (theirs) {
    const go = (k) => { const c = App.game.get.awake('me')[0]; if (!c) return false; const r = App.act('march', c.id, k, 'attack'); if (r.ok) { App.stack = []; App.open('battle') } return r.ok }
    const went = await Promise.all([a.is(go, theirs), b.is(go, theirs)]); await wait(2500); const left = await Promise.all([a, b].map((p) => p.is(() => [!!App.game.state.fight, App.stack.at(-1)?.name === 'battle'])))
    if (went[0] && went[1]) { assert.equal(left.filter((x) => x[0]).length, 1, 'one fight'); console.log('two marches on one land: one fight') } for (const [fight, open] of left) assert.equal(fight, open, 'a fight window without a fight')
    for (const p of [a, b]) for (let i = 0; i < 4; i++) { await p.is(() => { const f = App.game.state.fight; if (f) App.act(f.done ? 'finish' : 'move', 'strike'); App.stack = []; App.render() }); await p.page.waitForTimeout(500) } await agree(all, 'two people wanted the same land')
  }
  if (db) {
    b.dark = true; await b.is(() => { const c = App.game.get.owned('me').find((x) => x.place === 'vault' && !x.marched); App.act('list', c.id, 60); App.render() }); await b.page.waitForTimeout(5000); await b.is(() => App.go('home')); await b.shot('09-sam-no-signal'); assert.equal(await b.is(() => World.waiting()), 1)
    await a.is(() => { App.act('master', 'ward'); const c = App.game.get.owned('me').find((x) => x.place === 'vault' && !x.marched && !App.game.get.away(x.id)); if (c) App.act('explore', c.id) }); b.dark = false; await agree(all, 'Sam lost the signal and came back')
    const n = await moves(); c.deaf = 1; await c.is(() => { const x = App.game.get.owned('me').find((y) => y.place === 'vault' && !y.marched && !App.game.get.away(y.id)); App.act('show', x.id) }); await agree(all, 'an answer got lost'); assert.equal(await moves(), n + 1, 'the move counts once')
    await a.is(() => { App.open('apothecary', { tab: 'creatures' }) }); await a.shot('10-sams-creature-for-sale'); await a.is(() => { App.stack = []; App.render() })
    // night, three seconds from now, while everybody watches
    const dusk = () => db.pool.query("update wizards.seasons set nights = (select array_agg(clock_timestamp() + interval '3 seconds' + (d - x.gone) * interval '1 day' order by d) from generate_series(0, 6) d) from (select $1::int gone) x where n = (select max(n) from wizards.seasons)", [night++]); let night = 0
    const again = async (list) => { for (const p of list) { await p.page.reload(); await p.until(() => World.info?.players.length === 3) } }
    await dusk(); await again([a, b]); await a.tap('play'); await b.tap('play'); for (const p of [a, b]) await p.until(() => World.active()); await a.see('next', 15000); await b.see('next', 15000); await a.shot('11-night'); assert.equal(await a.is(() => App.game.state.day), 2); await agree([a, b], 'night fell'); await a.tap('next'); await b.tap('next')
    await a.is(() => { const c = App.game.get.awake('me')[0]; if (c) App.act('gather', c.id); App.go('season') }); await a.shot('12-season-tab'); await agree([a, b], 'day two')
    // Sam leaves for the title and comes back while a move is still on its way
    b.dark = true; const n2 = await moves(); await b.is(() => { App.act('master', 'lure'); const c = App.game.get.owned('me').find((x) => x.place === 'vault' && !x.marched && !App.game.get.away(x.id)); App.act('show', c.id); App.leave() }); b.dark = false; await b.page.waitForTimeout(1200); await b.tap('play'); await b.until(() => World.active()); await agree([a, b], 'Sam left and came back with moves on the way'); assert.ok(await moves() > n2, 'they arrived')
    // the lesson again, while the world goes on
    await b.is(() => { Lesson.start(0) }); await a.is(() => { const c = App.game.get.owned('me').find((x) => x.place === 'vault' && !x.marched && !App.game.get.away(x.id)); App.act('show', c.id); App.act('unshow', c.id) }); await b.page.waitForTimeout(5500); await b.is(() => App.render()); await b.tap('lesson:skip'); await b.until(() => World.active()); await agree([a, b], 'the lesson again, while Ryan plays')
    const d = await phone('ryans-ipad', { width: 820, height: 1180 }); await d.until(() => World.info?.players.length === 3); await d.tap('slot:1'); await d.page.waitForTimeout(500); await d.shot('13-ipad-title'); await d.tap('play'); await d.until(() => World.active()); await agree([a, b, d], 'the same player on a second device'); await d.shot('14-ipad-home')
    night = 7; await db.pool.query("update wizards.seasons set nights = (select array_agg(clock_timestamp() + (d - 7) * interval '1 day' order by d) from generate_series(0, 6) d)"); await again([a, b]); await a.page.waitForTimeout(1200); await a.shot('15-title-season-over'); await b.tap('slot:2'); await a.tap('slot:1'); await a.tap('play'); await a.until(() => World.active() && App.game.state.day === 1); await b.page.waitForTimeout(6500); await b.tap('play'); await b.until(() => World.active()); await agree([a, b], 'a new season for everybody'); assert.equal(await a.is(() => World.info.season.n), 2)
  }
} catch (e) { errors.push(e.message.split('\n').slice(0, 6).join('\n')) } finally { await browser.close(); await db?.stop() }
if (wrong.length) errors.push(`page errors: ${[...new Set(wrong)].slice(0, 6).join(' | ')}`)
console.log(errors.length ? `WRONG:\n${errors.join('\n')}` : 'Nothing wrong.'); process.exit(errors.length ? 1 : 0)
