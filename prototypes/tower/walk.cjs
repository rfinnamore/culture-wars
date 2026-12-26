// Walks through the page as a brand-new player in a real browser, by touch, and measures every screen: words on it, and creatures against what they stand in.
// Usage: node prototypes/tower/walk.cjs [WIDTHxHEIGHT] [folder for pictures] [home] [nosave]     nosave: in a window that refuses to save, like a preview inside another app.     Needs playwright-core and Chromium: set PLAYWRIGHT and CHROMIUM if they aren't here. PAGE=https://... walks the published one.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/data/brightspace-mcp/node_modules/playwright-core'), fs = require('fs'), path = require('path')
const [size = '390x844', out = '', home = 'canopy', nosave = ''] = process.argv.slice(2), [width, height] = size.split('x').map(Number)
const MOST_WORDS = 45 // on one screen, the names of places on the map and what is printed on a card left out
const FILLS = [50, 100] // a portrait: how much of its frame's height the creature takes up, in percent
const STANDS = [10, 35] // a creature in a landscape: how much of the scene's height

const measure = () => {
  const seen = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
  // While the lesson points at something, the rest is dark: only what is lit and what is said has to be read.
  const hole = document.querySelector('.lesson:not(.open) .lesson-hole:not([hidden])')?.getBoundingClientRect(), lit = (el, r) => !hole?.width || !!el.closest('.lesson') || (r.left >= hole.left - 1 && r.right <= hole.right + 1 && r.top >= hole.top - 1 && r.bottom <= hole.bottom + 1)
  let words = 0; const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const el = walk.currentNode.parentElement; if (!el || /SCRIPT|STYLE/.test(el.tagName) || el.closest('[inert],.sr,.tmap-terr,.card') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const g = document.createRange(); g.selectNodeContents(walk.currentNode); if ([...g.getClientRects()].some((r) => seen(r) && lit(el, r))) words += (walk.currentNode.textContent.match(/[A-Za-z’']{2,}/g) || []).length
  }
  const tall = (cv) => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let a = 999, b = -1; for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[4 * (y * cv.width + x) + 3] > 60) { a = Math.min(a, y); b = Math.max(b, y) } return ((b - a + 1) * cv.getBoundingClientRect().height) / cv.height }
  const portraits = [], standing = []
  for (const cv of document.querySelectorAll('canvas[role=img]')) {
    const r = cv.getBoundingClientRect(); if (cv.closest('[inert]') || !seen(r) || r.bottom > innerHeight || r.top < 0) continue
    const scene = cv.closest('.tw-view'), card = cv.closest('.card'), pic = cv.closest('.crow .pic,.pal-art'), view = cv.closest('.view')
    if (scene) standing.push(Math.round((100 * tall(cv)) / scene.getBoundingClientRect().height)); else if (card) portraits.push(Math.round((100 * tall(cv)) / (card.getBoundingClientRect().height * 75 / 178))); else if (pic || view) portraits.push(Math.round((100 * tall(cv)) / (pic || view).getBoundingClientRect().height))
  }
  const cut = [...document.querySelectorAll('button,h2,.lesson-say p')].filter((b) => seen(b.getBoundingClientRect()) && !b.closest('[inert]') && ((x) => x.scrollWidth > x.clientWidth + 2)(b.matches('.lbtn') ? b.firstElementChild : b) && getComputedStyle(b).position !== 'absolute').map((b) => b.textContent.trim().slice(0, 30))
  return { words, portraits, standing, cut }
}

;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/data/pw-browsers/chromium-1255/chrome-linux64/chrome', args: ['--no-sandbox', '--allow-file-access-from-files'] })
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: width < 900 ? 3 : 1, hasTouch: true })).newPage(), wrong = [], rows = []
  page.on('pageerror', (e) => wrong.push(`error: ${e.message}`)); page.on('console', (m) => m.type() === 'error' && wrong.push(`console: ${m.text()}`))
  if (nosave) await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError') } }))
  if (out) { fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true }) }
  let n = 0, words = 0
  const look = async (name) => {
    await page.waitForTimeout(260); const m = await page.evaluate(measure); n++; words += m.words
    rows.push(`${String(n).padStart(2)} ${name.padEnd(22)} ${String(m.words).padStart(3)} words${m.portraits.length ? `  portraits ${m.portraits.slice(0, 4)}` : ''}${m.standing.length ? `  standing ${m.standing}` : ''}`)
    if (m.words > MOST_WORDS) wrong.push(`${name}: ${m.words} words`); for (const x of m.portraits) if (x < FILLS[0] || x > FILLS[1]) wrong.push(`${name}: a portrait fills ${x}%`); for (const x of m.standing) if (x < STANDS[0] || x > STANDS[1]) wrong.push(`${name}: a creature is ${x}% of the scene`); for (const x of m.cut) wrong.push(`${name}: cut off "${x}"`)
    if (out) await page.screenshot({ path: path.join(out, `${String(n).padStart(2, '0')}-${name.replace(/[^a-z0-9]+/gi, '-')}.png`) })
  }
  const tap = (key) => page.locator(`[data-key="${key}"]`).tap({ timeout: 5000 })
  await page.goto(process.env.PAGE || `file://${path.join(__dirname, 'index.html')}`); await look('front door')
  await page.waitForTimeout(1200); await tap('slot:2'); await look('a robe'); await tap('play'); await page.locator('[data-key="you"]').fill('Ryan'); await look('who are you'); await tap('ashore')
  await tap(`pal:${home}`); await look('companion'); await tap('take-pal')
  // The lesson: do what it says, and only that.
  const began = Date.now(); let taps = 0, idle = 0, before = '', same = 0, was = ''
  while (await page.evaluate(() => Lesson.on)) {
    await page.waitForTimeout(120)
    const at = await page.evaluate(() => { const vis = (s) => { const e = document.querySelector(s); return !!e && !e.closest('[hidden]') && e.getBoundingClientRect().width > 0 }; return { id: `${Lesson.ch}.${Lesson.i}`, hole: vis('.lesson-hole') && !document.querySelector('.lesson.open'), say: vis('.lesson-say') && !document.querySelector('.lesson.open') && document.querySelector('.lesson-say').getBoundingClientRect().width > 0, free: !!document.querySelector('.lesson.open') && vis('.lesson-say'), line: document.querySelector('.lesson-say p')?.textContent, fight: !!App.game?.state.fight, done: App.game?.state.fight?.done, card: vis('[data-key="card:ok"]'), grad: vis('[data-key="graduate"]'), round: App.game?.state.fight?.s.rounds.length } })
    const id = `${at.id} ${at.line || ''}`.slice(0, 40), now = `${id} ${at.round} ${at.done} ${at.card}`
    same = now === was ? same + 1 : 0; was = now; if (same > 90) { wrong.push(`stuck at ${id}`); await look('STUCK'); break }
    if ((at.hole || at.say || at.free || at.grad) && id !== before) { before = id; await look(`lesson ${id}`) }
    if (at.grad) { await tap('graduate'); taps++; idle = 0; continue }
    if (at.hole) { await page.locator('.lesson-hole').tap({ timeout: 3000 }).catch(() => {}); taps++; idle = 0; continue }
    if (at.say) { await page.locator('.lesson-say').tap({ timeout: 3000 }).catch(() => {}); taps++; idle = 0; continue }
    if (at.card) { await page.waitForTimeout(1500); await look(`card ${at.id}`); await tap('card:ok'); taps++; idle = 0; continue }
    if (at.done) { await look(`fight over ${at.id}`); await page.locator('[data-key="done"]').tap(); taps++; idle = 0; continue }
    if (at.fight && at.free) { // no more help: answer its habit
      const move = await page.evaluate(() => ({ strike: 'block', block: 'trick', trick: 'strike' })[UI.nature(App.game.state.creatures[App.game.state.fight.foe]).instinct[App.game.state.fight.s.rounds.length]]); await page.waitForTimeout(700); await tap(`move:${move}`); taps++; idle = 0; continue
    }
    if (at.fight && !at.done && idle > 8) { const move = await page.evaluate(() => ({ strike: 'block', block: 'trick', trick: 'strike' })[UI.nature(App.game.state.creatures[App.game.state.fight.foe]).instinct[App.game.state.fight.s.rounds.length]]); await tap(`move:${move}`); taps++; idle = 0; continue }
    if (at.free && at.id.startsWith('3.')) {
      if (await page.locator('[data-key="name:0"]').count()) { await tap('name:0'); taps++; idle = 0; continue }
      for (const k of ['add:sulphur', 'add:sulphur', 'add:salt']) await tap(k); await look('lab mixing'); await tap('brew'); taps += 4; idle = 0; continue
    }
    if (++idle > 60) { wrong.push(`stuck at ${id}`); await look('STUCK'); break }
  }
  const took = Math.round((Date.now() - began) / 1000)
  if (!wrong.some((x) => x.startsWith('stuck'))) {
    await look('day one'); for (const p of ['farm', 'forest', 'lake', 'lab', 'apothecary']) { await tap(`go:${p}`); await look(p); await tap('close') }
    await tap('go:lab'); await tap('lab:book'); await look('lab book'); await tap('lab:shelf'); await look('lab shelf'); await tap('close'); await tap('go:apothecary'); await tap('shop:creatures'); await look('creatures for sale'); await tap('close')
    await tap('go:war'); await look('map'); await page.evaluate(() => App.open('place', { key: App.game.get.land('me')[0] })); await look('my land'); await tap('close')
    await page.evaluate(() => App.open('place', { key: App.game.get.targets('me')[0].key })); await look('their land'); await tap('close')
    await tap('tab:creatures'); await look('creatures'); await page.locator('[data-key^="creature:"]').first().tap(); await look('one creature'); await tap('close')
    await tap('tab:home'); await tap('end-day'); if (await page.locator('[data-key="end-day"]').count()) await tap('end-day'); await look('night'); await tap('next'); await tap('tab:season'); await look('season')
    if (nosave) await page.evaluate(() => App.leave()); else await page.reload()
    await look('coming back'); await tap('play'); await look('day two')
  }
  console.log(rows.join('\n')); console.log(`${size} ${home}: ${n} screens, ${Math.round(words / n)} words on average. Lesson: ${taps} taps, ${took} s for a machine.`)
  console.log(wrong.length ? `WRONG:\n${wrong.join('\n')}` : 'Nothing wrong.'); await browser.close(); process.exit(wrong.length ? 1 : 0)
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1) })
