// Plays the effects chosen in picks.js with pixelfx. Callers never wait: play() and stop() return at once.
import { createFrame, clearFrame, createFx, composite } from './pixelfx/core/index.js'
import { PICKS, TYPES } from './picks.js'
import * as doubleSlash from './pixelfx/fx/melee/double-slash.js'
import * as zapHit from './pixelfx/fx/lightning/zap-hit.js'
import * as fireball from './pixelfx/fx/fire/fireball.js'
import * as splash from './pixelfx/fx/water/splash.js'
import * as thorns from './pixelfx/fx/nature/thorns.js'
import * as smite from './pixelfx/fx/holy/smite.js'
import * as featherBurst from './pixelfx/fx/holy/feather-burst.js'
import * as clawSwipe from './pixelfx/fx/melee/claw-swipe.js'
import * as bluntHit from './pixelfx/fx/impacts/blunt-hit.js'
import * as poof from './pixelfx/fx/spawn/poof.js'
import * as collectBurst from './pixelfx/fx/pickups/collect-burst.js'
import * as eclipse from './pixelfx/fx/shadow/eclipse.js'

const MODULES = {
  'melee/double-slash': doubleSlash, 'lightning/zap-hit': zapHit, 'fire/fireball': fireball,
  'water/splash': splash, 'nature/thorns': thorns, 'holy/smite': smite, 'holy/feather-burst': featherBurst,
  'melee/claw-swipe': clawSwipe, 'impacts/blunt-hit': bluntHit, 'spawn/poof': poof,
  'pickups/collect-burst': collectBurst, 'shadow/eclipse': eclipse
}

let current = null, queued = null, raf = 0
const now = () => performance.now()

function calm() {
  return document.hidden || document.body.classList.contains('still') ||
    (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
}

function rectOf(el) { return (el.querySelector?.('canvas') || el).getBoundingClientRect() }

function point(el, where, boxRect, top) {
  const r = rectOf(el), feet = r.bottom - 1
  const yv = where === 'chest' ? feet - 22 : where === 'middle' ? feet - 24 : feet
  return { x: (r.left + r.width / 2 - boxRect.left) / 3, y: (yv - top) / 3 }
}

function advance(fx, sec) {
  for (let d = sec; d > 1e-9; d -= 1 / 60) fx.update(Math.min(1 / 60, d))
}

function paint(c, elapsed) {
  const { pick, fx, frame, img, ctx, canvas } = c
  const t = (pick.from || 0) + (elapsed / 1000) * (pick.rate || 1)
  advance(fx, t - c.fxT)
  c.fxT = t
  if (c.travel) {
    const k = Math.min(1, elapsed / c.travel.ms)
    fx.options.x = c.travel.from.x + (c.travel.to.x - c.travel.from.x) * k
    fx.options.y = c.travel.from.y + (c.travel.to.y - c.travel.from.y) * k
  }
  if (elapsed >= pick.ms - 200) fx.stop()
  clearFrame(frame)
  fx.draw(frame)
  composite(frame, img.data, null)
  ctx.putImageData(img, 0, 0)
  canvas.style.zIndex = !pick.behind && elapsed < (pick.travel || 0) + 200 ? 2 : -1
}

function end() {
  if (raf) { cancelAnimationFrame(raf); raf = 0 }
  const c = current
  current = null
  if (c) c.canvas.remove()
  const q = queued
  queued = null
  if (q) start(q)
}

function tick() {
  raf = 0
  const c = current
  if (!c) return
  const t = now()
  const elapsed = t - c.start
  if (elapsed >= c.pick.ms || !c.box.isConnected || document.hidden) return end()
  c.canvas.style.zIndex = !c.pick.behind && elapsed < (c.pick.travel || 0) + 200 ? 2 : -1
  if (t - c.last >= 1000 / 30 - 0.5) { paint(c, elapsed); c.last = t }
  raf = requestAnimationFrame(tick)
}

function start({ pick, box, target, source, type }) {
  const canvas = document.createElement('canvas')
  canvas.className = 'fx'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.width = Math.ceil(box.clientWidth / 3)
  canvas.height = Math.ceil(box.clientHeight / 3)
  Object.assign(canvas.style, {
    position: 'absolute', left: '0', bottom: '0', pointerEvents: 'none', imageRendering: 'pixelated',
    width: `${canvas.width * 3}px`, height: `${canvas.height * 3}px`, zIndex: pick.behind ? -1 : 2
  })
  box.style.isolation = 'isolate'
  box.append(canvas)
  const boxRect = box.getBoundingClientRect(), top = boxRect.bottom - canvas.height * 3
  const tr = rectOf(target), sr = source ? rectOf(source) : null
  const dir = !sr || tr.left + tr.width / 2 >= sr.left + sr.width / 2 ? 1 : -1
  const base = point(pick.on === 'source' ? (source || target) : target, pick.on === 'source' ? 'feet' : (pick.on || 'feet'), boxRect, top)
  const to = { x: base.x + (pick.dx || 0) * dir, y: base.y }
  const from = pick.travel ? point(source || target, 'chest', boxRect, top) : to
  const opts = { ...pick.opts, x: from.x, y: from.y, flip: dir < 0 }
  if (pick.lift) opts.height = 22
  for (const k of pick.colour || []) opts[k] = TYPES[type || pick.type]
  const fx = createFx(MODULES[pick.fx], opts)
  const fxT = pick.from || 0
  advance(fx, fxT)
  const frame = createFrame(canvas.width, canvas.height)
  const img = new ImageData(canvas.width, canvas.height)
  const ctx = canvas.getContext('2d')
  const t0 = now()
  const c = {
    canvas, ctx, frame, img, pick, fx, box, start: t0, fxT, last: t0,
    travel: pick.travel ? { ms: pick.travel, from, to } : null
  }
  current = c
  paint(c, 0)
  raf = requestAnimationFrame(tick)
}

export function play(name, box, { target, source, type, next } = {}) {
  const pick = PICKS[name]
  if (!pick || !MODULES[pick.fx] || !box || !target || !box.isConnected || calm()) return false
  const req = { pick, box, target, source, type }
  if (next && current) { queued = req; return true }
  if (!next) queued = null
  if (current) stop()
  start(req)
  return true
}

export function stop() {
  if (raf) { cancelAnimationFrame(raf); raf = 0 }
  queued = null
  if (current) { current.canvas.remove(); current = null }
}
