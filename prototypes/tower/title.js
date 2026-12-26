/* The title screen: the painted night, everything in it that moves, and five wizards to pick from. Classic script; exports Title. Used by door.js. */
(function () {
  'use strict'
  const { h } = UI, W = 900, MID = 450, FEET = 400, MOON_TOP = 238, GAP = 36 // the same numbers as in title.py; GAP: from one wizard to the next
  const INK = { W: '#fffdf0', h: '#8488e2', i: '#50e6f2', E: '#4b4179', F: '#8173b4', f: '#2c2a6e', r: '#ffd65a', v: '#74bb4c', x: '#c0e070', I: '#191529', k: '#0d0a1a', l: '#ffe57d' }
  const pics = {}, pic = (name) => { if (!pics[name]) { pics[name] = new Image(); pics[name].src = ART[name] } return pics[name] }
  const wave = (n, k) => { const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }
  const STARS = Array.from({ length: 34 }, (_, i) => [Math.floor(wave(i, 1) * W), Math.floor(wave(i, 2) * 225), Math.floor(wave(i, 3) * 40)])
  const CLOUDS = [[[0, 3, 46], [8, 0, 26], [14, -2, 12], [30, 2, 40]], [[0, 0, 30], [12, 2, 52], [40, -1, 18]]]
  const shadows = {}
  /** A robe nobody wears yet: a shadow with eyes. */
  function shadow(robe) {
    const src = pic(`wizard-${robe}-mid`); if (shadows[robe] || !src.complete || !src.naturalWidth) return shadows[robe] || null
    const cv = h('canvas', { width: src.naturalWidth, height: src.naturalHeight }), g = cv.getContext('2d'); g.drawImage(src, 0, 0)
    const d = g.getImageData(0, 0, cv.width, cv.height), eye = (o, y) => y < 15 && d.data[o] === 255 && d.data[o + 1] === 214 && d.data[o + 2] === 90, top = (x, y) => y === 0 || d.data[4 * ((y - 1) * cv.width + x) + 3] < 99, out = new Uint8ClampedArray(d.data)
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) { const o = 4 * (y * cv.width + x); if (d.data[o + 3] < 99 || eye(o, y)) continue; const c = top(x, y) ? [74, 75, 171] : [25, 21, 41]; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2] }
    d.data.set(out); g.putImageData(d, 0, 0); return (shadows[robe] = cv)
  }

  let live = null // { stage, sky, cast, chosen, s, w, h, feet }
  /** cast: [{ robe, taken, label, name, key }]. chosen: which one. pick(i). panel: what stands at the bottom. */
  function stage({ cast, chosen, pick, panel }) {
    const sky = h('canvas', { class: 'title-sky', 'aria-hidden': 'true' })
    const logo = h('h1', { class: 'title-logo' }, h('img', { src: ART['title-logo'], alt: MODE.title, draggable: 'false' }))
    const spots = cast.map((c, i) => h('button', { type: 'button', class: 'title-spot', 'data-key': c.key, 'aria-pressed': String(i === chosen), 'aria-label': c.label, onclick: () => pick(i) }, h('span', {}, c.name)))
    const foot = h('div', { class: 'title-panel' }, panel), el = h('div', { class: `overture ${live ? '' : 'first'}` }, sky, logo, spots, foot)
    live = { el, sky, logo, spots, foot, cast, chosen, drawn: '' }
    new ResizeObserver(() => layout()).observe(el); new ResizeObserver(() => layout()).observe(foot)
    if (!stage.running) { stage.running = true; requestAnimationFrame(loop) }
    return el
  }
  function layout() {
    const t = live, r = t.el.getBoundingClientRect(), low = t.foot.getBoundingClientRect().height; if (!r.width || !r.height) return
    const dpr = globalThis.devicePixelRatio || 1, s = Math.max(1, Math.floor(Math.min(r.width / 190, r.height / 318) * dpr + 0.02) / dpr)
    t.s = s; t.w = Math.ceil(r.width / s); t.h = Math.ceil(r.height / s); t.feet = Math.floor((r.height - low) / s) - 15; t.drawn = ''
    const left = Math.round(r.width / 2 / s) // the middle, in drawn pixels
    t.left = left; t.sky.width = t.w; t.sky.height = t.h; t.sky.style.cssText = `width:${t.w * s}px;height:${t.h * s}px`
    const room = MOON_TOP - (FEET - t.feet), size = [182, 68], over = Math.min(r.width / s - 8, size[0]) / size[0] // the logo hangs between the top of the screen and the moon
    t.logo.style.cssText = `width:${size[0] * s * over}px;top:${Math.max(5, Math.min(room * 0.62 - size[1] / 2, room - size[1] - 4)) * s}px`
    t.spots.forEach((b, i) => { b.style.cssText = `left:${(left - 90 + i * GAP) * s}px;top:${(t.feet - 42) * s}px;width:${GAP * s}px;height:${56 * s}px` })
  }
  function paint(beat) {
    const t = live, g = t.sky.getContext('2d'), ox = t.left - MID, oy = t.feet - FEET, night = pic('title-night'), px = (x, y, c, w = 1, k = 1) => { g.fillStyle = INK[c]; g.fillRect(x, y, w, k) }
    g.imageSmoothingEnabled = false; g.fillStyle = '#191529'; g.fillRect(0, 0, t.w, t.h); g.fillStyle = '#0f2e25'; g.fillRect(0, t.feet + 20, t.w, t.h)
    if (night.complete && night.naturalWidth) g.drawImage(night, ox, oy)
    for (const [x, y, at] of STARS) { const on = (beat + at) % 40; if (on < 3 && Math.hypot(x - MID, y - 288) > 66) { px(x + ox, y + oy, 'W'); if (on === 1) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px(x + ox + i, y + oy + j, 'h') } }
    const fall = beat % 74; if (fall < 7 && beat > 20) for (let i = 0; i < 9; i++) px(t.left + 70 - fall * 9 + i * 2, Math.max(6, MOON_TOP + oy - 60) + fall * 4 - i, i < 3 ? 'W' : 'h')
    CLOUDS.forEach((rows, n) => { const span = 330, x = ((n * 190 + beat * (n ? 0.22 : 0.34)) % span) - span / 2 - 30, y = (n ? 322 : 254) + oy; for (const [dx, dy, w] of rows) for (let i = 0; i < w; i++) for (let j = 0; j < 2; j++) if ((Math.floor(x) + dx + i + dy + j) & 1) px(Math.floor(t.left + x) + dx + i, y + dy + j, n ? 'E' : 'F') })
    if (beat % 23 < 2) px(ox + MID - 77, oy + 317, 'l', 2, 5) // somebody walks past a window
    t.cast.forEach((c, i) => {
      const on = i === t.chosen, full = c.taken || on, src = full ? pic(`wizard-${c.robe}-mid`) : shadow(c.robe); if (!src || (src.complete === false)) return
      const cx = t.left - 72 + i * GAP, up = on ? 5 : 0, bob = (Math.floor(beat / 4) + i) % 3 === 0 ? 1 : 0, w = src.width || src.naturalWidth || 30, k = src.height || src.naturalHeight || 35, x = cx - (w >> 1), y = t.feet - k + 1 - up
      if (on) { for (let j = -3; j < 5; j++) for (let q = -17; q <= 17; q++) if ((q / 17) ** 2 + (j / 4.4) ** 2 < 1 && ((q + j + beat) & 1 || (q / 12) ** 2 + (j / 3) ** 2 < 1)) px(cx + q, t.feet + j - 1, (q + j) & 1 ? 'v' : 'x') }
      else { g.fillStyle = 'rgba(13,10,26,.5)'; g.fillRect(cx - 9, t.feet, 20, 2) }
      g.drawImage(src, x, y - bob)
      if (full) { const n = (beat + i * 3) % 6; if (n < 4) for (const [a, b] of [[-3, 0], [3, 0], [0, -3], [0, 3]].slice(0, 1 + n)) px(x + 4 + a, y - bob + 5 + b, 'i') }
    })
    for (let i = 0; i < 9; i++) { const a = beat / 26 + i * 2.1; if ((beat + i * 7) % 24 < 15) px(Math.round(t.left - 100 + i * 25 + Math.sin(a) * 11), Math.round(t.feet - 6 + Math.cos(a * 1.3 + i) * 9), i % 3 ? 'x' : 'l') }
  }
  function loop(now) {
    if (live && live.el.isConnected) {
      if (!live.s) layout()
      const beat = Kit.still() ? 9 : Math.floor(now / 130), key = `${beat} ${Object.values(pics).filter((x) => x.complete).length}`
      if (live.s && key !== live.drawn) { live.drawn = key; paint(beat) }
    }
    requestAnimationFrame(loop)
  }
  /** The seven nights of a season as seven moons. Gold ones are behind you. */
  function moons(n) {
    const cv = h('canvas', { width: 7 * 12, height: 11, class: 'title-moons', role: 'img', 'aria-label': `${n} of 7 nights` }), g = cv.getContext('2d')
    for (let i = 0; i < 7; i++) for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {
      const d = Math.hypot(x, y), past = i < n; if (d > 5.3) continue
      const dent = (x === -1 && y === -2) || (x === 2 && (y === 1 || y === 0)) || (x === -2 && y === 2)
      g.fillStyle = d > 4.4 ? '#0d0a1a' : dent ? (past ? '#c58038' : '#2c2a6e') : x + y > 3 ? (past ? '#eab656' : '#2c2a6e') : past ? '#ffe57d' : '#4b4179'; g.fillRect(i * 12 + 5 + x, 5 + y, 1, 1)
    }
    return cv
  }
  globalThis.Title = { stage, moons }
})()
