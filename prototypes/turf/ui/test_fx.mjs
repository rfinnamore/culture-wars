// The effects module against the rules in VISUAL-STYLE.md and SCREENS.md. Usage: node --test prototypes/turf/ui/test_fx.mjs
// No eyes here: what effects look like is checked in a real browser.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { beforeEach, test } from 'node:test'
import { install } from './dom.mjs'

install()
const web = new URL('../../../web/src/fx/', import.meta.url), art = readFileSync(new URL('../../world/art.py', import.meta.url), 'utf8')
const INK = new Set([...art.slice(art.indexOf('INK = {'), art.indexOf('RGB =')).matchAll(/'(#[0-9a-f]{6})'/g)].map((m) => m[1]))
const { PICKS, TYPES, VOLUMES, SACRED } = await import(new URL('picks.js', web))

// A clock and frames under the test's control.
let now = 0, queue = [], nextId = 1, calm = false, drawn = 0, tint = [0, 0], rows = [0, 0] // red and blue summed over what was drawn; row numbers summed, and how many solid pixels
globalThis.performance.now = () => now
globalThis.requestAnimationFrame = (f) => { queue.push({ id: nextId, f }); return nextId++ }
globalThis.cancelAnimationFrame = (id) => { queue = queue.filter((q) => q.id !== id) }
globalThis.matchMedia = (q) => ({ matches: calm && /reduce/.test(q), addEventListener() {}, removeEventListener() {} })
globalThis.ImageData = class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4) } }
const El = document.body.constructor
El.prototype.getContext = function () {
  return { clearRect() {}, putImageData: (img) => {
    let any = false
    for (let i = 0; i < img.data.length; i += 4) {
      const alpha = img.data[i + 3]
      if (!alpha) continue
      any = true; tint[0] += img.data[i]; tint[1] += img.data[i + 2]
      if (alpha === 255) { rows[0] += Math.floor(i / 4 / img.width); rows[1]++ }
    }
    if (any) drawn++
  } }
}

const { play, stop } = await import(new URL('fx.js', web))

/** Runs frames every `step` ms until `ms` have passed. */
const run = (ms, step = 1000 / 60) => { const end = now + ms; while (now < end) { now = Math.min(end, now + step); const due = queue; queue = []; for (const q of due) q.f(now) } }
const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top })
/** A 339 x 216 stage with a creature at each end, like the fight window on a phone. */
function stage() {
  const box = document.createElement('div'), left = document.createElement('div'), right = document.createElement('div')
  box.getBoundingClientRect = () => rect(18, 40, 339, 216); Object.defineProperties(box, { clientWidth: { value: 339 }, clientHeight: { value: 216 } })
  for (const [el, x] of [[left, 18], [right, 205]]) el.getBoundingClientRect = () => rect(x, 92, 144, 150)
  box.append(left, right); document.body.replaceChildren(box)
  return { box, left, right }
}
const canvases = (box) => box.querySelectorAll('canvas.fx')

beforeEach(() => { stop(); now = 1000; queue = []; calm = false; drawn = 0; tint = [0, 0]; rows = [0, 0]; document.hidden = false; document.body.className = '' })

test('every colour comes from the 50', () => {
  assert.equal(INK.size >= 50, true)
  for (const [name, ramp] of Object.entries(TYPES)) for (const c of ramp) assert.ok(INK.has(c), `${name}: ${c}`)
  for (const [name, p] of Object.entries(PICKS)) for (const v of Object.values(p.opts || {})) for (const c of [v].flat()) if (typeof c === 'string') assert.ok(INK.has(c), `${name}: ${c}`)
})

test('every effect takes our colours: each of its colour options is set by the pick', async () => {
  for (const [name, p] of Object.entries(PICKS)) {
    const { meta } = await import(new URL(`pixelfx/fx/${p.fx}.js`, web))
    const ramps = Object.entries(meta.options).filter(([, v]) => (Array.isArray(v) ? v.every((c) => /^#/.test(c)) : typeof v === 'string' && v.startsWith('#'))).map(([k]) => k)
    for (const k of ramps) assert.ok((p.colour || []).includes(k) || k in (p.opts || {}), `${name}: ${k} is still pixelfx's own colour`)
  }
})

test('volumes: nothing outstays its limit, and every type has a hit', () => {
  for (const [name, p] of Object.entries(PICKS)) assert.ok(p.ms > 0 && p.ms + (p.lead || 0) <= VOLUMES[p.volume], `${name}: ${p.ms} ms after ${p.lead || 0} as ${p.volume}`)
  for (const type of Object.keys(TYPES)) assert.ok(PICKS[`hit.${type}`], type)
  for (const name of ['block', 'trick', 'won', 'crown']) assert.ok(PICKS[name], name)
  assert.deepEqual([...SACRED].sort(), ['ananta', 'gaja', 'ophan', 'seraph'])
})

test('the copied folder holds exactly what the picks use, with its licence', () => {
  const dir = new URL('pixelfx/fx/', web), used = new Set(Object.values(PICKS).map((p) => `${p.fx}.js`))
  const have = readdirSync(dir).flatMap((c) => readdirSync(new URL(`${c}/`, dir)).filter((f) => f !== '_lib.js').map((f) => `${c}/${f}`))
  assert.deepEqual(have.sort(), [...used].sort())
  for (const f of ['pixelfx/LICENSE', 'pixelfx/NOTICE.md', 'pixelfx/VERSION.md']) assert.ok(existsSync(new URL(f, web)), f)
})

test('every pick plays both ways across the stage, draws something and cleans up', () => {
  for (const [name, p] of Object.entries(PICKS)) for (const flip of [false, true]) {
    const { box, left, right } = stage(); drawn = 0
    assert.equal(play(name, box, { target: flip ? left : right, source: flip ? right : left }), true, name)
    run(p.ms / 2); assert.equal(canvases(box).length, 1, name)
    run(p.ms); assert.equal(canvases(box).length, 0, `${name} outstays ${p.ms} ms`); assert.equal(queue.length, 0, name)
    assert.ok(drawn > 3, `${name} (flip ${flip}) drew ${drawn} frames`)
  }
})

test('the canvas is three screen pixels to a drawn one, in front first and then behind', () => {
  const { box, left, right } = stage(); play('hit.storm', box, { target: right, source: left }); run(50)
  const [cv] = canvases(box)
  assert.equal(cv.width, 113); assert.equal(cv.height, 72); assert.equal(parseFloat(cv.style.width), 339); assert.equal(parseFloat(cv.style.height), 216); assert.equal(box.style.isolation, 'isolate')
  assert.equal(String(cv.style.zIndex), '2'); run(270); assert.equal(String(cv.style.zIndex), '-1')
  play('hit.flame', box, { target: right, source: left }); run(300); assert.equal(String(canvases(box)[0].style.zIndex), '2', 'still flying'); run(260); assert.equal(String(canvases(box)[0].style.zIndex), '-1')
  play('crown', box, { target: right, source: left }); run(20); assert.equal(String(canvases(box)[0].style.zIndex), '-1')
})

test('a burst big enough to hide a creature goes behind it early, and smoke starts there', () => {
  const { box, left, right } = stage(), z = () => String(canvases(box)[0].style.zIndex)
  play('trick', box, { target: right, source: left }); assert.equal(z(), '-1'); run(200); assert.equal(z(), '-1')
  for (const name of ['hit.law', 'hit.dream']) { play(name, box, { target: right, source: left }); run(PICKS[name].lead + 60); assert.equal(z(), '2', name); run(80); assert.equal(z(), '-1', name) }
})

test('a hit at chest height lands on the chest, not on the floor', () => {
  // Stage drawn 72 rows high; the creature's feet are on row 66, its chest on row 44.
  const { box, left, right } = stage(); play('hit.storm', box, { target: right, source: left }); run(220)
  const middle = rows[0] / rows[1]
  assert.ok(Math.abs(middle - 44) < 9, `the zap is centred on row ${middle.toFixed(0)}`)
})

test('a blow waits for the strike: nothing is drawn during the lead', () => {
  const { box, left, right } = stage(); play('hit.war', box, { target: right, source: left }); run(PICKS['hit.war'].lead - 20); assert.equal(drawn, 0); run(80); assert.ok(drawn > 0)
})

test('it draws no more than about 30 times a second', () => {
  const { box, left, right } = stage(); play('crown', box, { target: right, source: left }); run(1000, 1000 / 120)
  assert.ok(drawn > 15 && drawn <= 32, `${drawn} frames in a second`)
})

test('one thing at a time: a new one replaces, `next` waits its turn', () => {
  const { box, left, right } = stage()
  play('hit.war', box, { target: right, source: left }); run(40); const first = canvases(box)[0]
  play('block', box, { target: left, source: right }); run(40); assert.equal(canvases(box).length, 1); assert.notEqual(canvases(box)[0], first)
  assert.equal(play('won', box, { target: right, source: left, next: true }), true); run(40); assert.equal(canvases(box).length, 1)
  const hit = canvases(box)[0]; run(PICKS.block.lead + PICKS.block.ms); assert.equal(canvases(box).length, 1); assert.notEqual(canvases(box)[0], hit, 'the queued one took over')
  run(PICKS.won.ms + 50); assert.equal(canvases(box).length, 0)
  play('hit.war', box, { target: right, source: left }); play('won', box, { target: right, source: left, next: true }); play('trick', box, { target: right, source: left })
  run(PICKS.trick.lead + PICKS.trick.ms + 50); assert.equal(canvases(box).length, 0, 'a new press drops what was waiting'); assert.equal(queue.length, 0)
  play('hit.war', box, { target: right, source: left }); play('won', box, { target: right, source: left, next: true }); stop(); assert.equal(canvases(box).length, 0); run(2000); assert.equal(canvases(box).length, 0)
  assert.equal(play('won', box, { target: right, source: left, next: true }), true); run(40); assert.equal(canvases(box).length, 1, 'nothing to wait for')
})

test('a type can be given: the trick wears the trickster’s colours', () => {
  const colour = (type) => { const { box, left, right } = stage(); tint = [0, 0]; assert.equal(play('trick', box, { target: right, source: left, type }), true); run(PICKS.trick.ms + 50); return tint }
  const [fire, sea] = [colour('flame'), colour('deep')]
  assert.ok(fire[0] > fire[1], `flame is not warm: ${fire}`); assert.ok(sea[1] > sea[0], `deep is not blue: ${sea}`)
})

test('still means still, and it never throws at a screen that has gone', () => {
  const { box, left, right } = stage(), go = () => play('hit.war', box, { target: right, source: left })
  calm = true; assert.equal(go(), false); calm = false; document.body.className = 'still'; assert.equal(go(), false); document.body.className = ''
  document.hidden = true; assert.equal(go(), false); document.hidden = false
  assert.equal(play('nothing', box, { target: right }), false); assert.equal(play('hit.war', null, { target: right }), false); assert.equal(play('hit.war', box, {}), false)
  assert.equal(canvases(box).length, 0); assert.equal(queue.length, 0)
  assert.equal(go(), true); run(40); box.remove(); run(40); assert.equal(queue.length, 0, 'stops when its box leaves the page')
  const s = stage(); play('hit.war', s.box, { target: s.right, source: s.left }); run(40); document.hidden = true; run(40); assert.equal(canvases(s.box).length, 0); document.hidden = false
  const d = document.createElement('div'); assert.equal(play('hit.war', d, { target: right, source: left }), false, 'a box that is not on the page')
})
