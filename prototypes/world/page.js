/* The world map page. Classic script; expects WORLD, WORLD_PNG, Kit and WorldMap. */
(function () {
  'use strict'
  const { h } = Kit
  const W = WORLD.size[0], H = WORLD.size[1], BLEED = WORLD.bleed
  const FW = W + 2 * BLEED, FH = H + 2 * BLEED
  const cells = WorldMap.decode(WORLD.cells, W, H)
  const terrs = WORLD.territories
  const ownersByT = terrs.map((t) => WORLD.demo[t.key] || null)
  const nameOf = (key) => terrs.find((t) => t.key === key).name
  const COL = { k: '#0d0a1a', w: '#fffdf0' }
  let sel = -1, view = 'map', showOwners = true, showNames = true, scale = 2
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let reduced = motion.matches, t0 = performance.now(), raf = 0
  function paintBanner(c, rows, owner) {
    const pal = { ...COL, a: owner.colour, b: owner.dark }
    rows.forEach((r, y) => [...r].forEach((ch, x) => {
      if (pal[ch]) { c.fillStyle = pal[ch]; c.fillRect(x, y, 1, 1) }
    }))
  }
  const banners = {}
  for (const [key, owner] of Object.entries(WORLD.owners)) {
    banners[key] = owner.banner.map((rows) => {
      const cv = document.createElement('canvas')
      cv.width = rows[0].length
      cv.height = rows.length
      paintBanner(cv.getContext('2d'), rows, owner)
      return cv
    })
  }
  const bannerIcon = (key, scalePx = 1.5) => {
    const src = banners[key][0], cv = h('canvas', { width: src.width, height: src.height, 'aria-hidden': 'true', style: `width:${src.width * scalePx}px;height:${src.height * scalePx}px` })
    cv.getContext('2d').drawImage(src, 0, 0)
    return cv
  }
  // Cloud shadows: mask composited with a fixed checkerboard, one canvas per parity.
  const clouds = WORLD.clouds.map((rows, i) => {
    const cw = Math.max(...rows.map((r) => r.length)), ch = rows.length
    const variants = [0, 1].map((parity) => {
      const cv = document.createElement('canvas')
      cv.width = cw; cv.height = ch
      const c = cv.getContext('2d')
      c.fillStyle = '#000'
      rows.forEach((r, y) => [...r].forEach((ch2, x) => { if (ch2 === '#') c.fillRect(x, y, 1, 1) }))
      const ck = document.createElement('canvas')
      ck.width = cw; ck.height = ch
      const k = ck.getContext('2d')
      k.fillStyle = 'rgba(10,8,24,.42)'
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (((x + y) & 1) === parity) k.fillRect(x, y, 1, 1)
      c.globalCompositeOperation = 'destination-in'
      c.drawImage(ck, 0, 0)
      return cv
    })
    return { cw, ch, variants, y: [22, 120, 220][i] ?? 22, start: [0, 70, 140][i] ?? 0 }
  })
  const img = new Image()
  img.src = WORLD_PNG
  const stage = h('div', { class: 'stage' })
  stage.style.background = WORLD.sea
  const canvas = h('canvas', { class: 'map', width: FW, height: FH })
  const native = h('canvas', { width: FW, height: FH }) // everything is drawn here at one pixel per pixel, then enlarged
  const overlay = h('div', { class: 'labels' })
  stage.append(canvas, overlay)
  const ctx = native.getContext('2d'), screen = canvas.getContext('2d')
  const outlineCv = h('canvas', { width: FW, height: FH })
  const octx = outlineCv.getContext('2d')
  let outlineKey = '', selPixels = [], selKey = -2
  function ensureOutlines() {
    const key = ownersByT.join('|')
    if (key === outlineKey) return
    outlineKey = key
    octx.clearRect(0, 0, FW, FH)
    for (const p of WorldMap.outline(cells, W, H, ownersByT)) {
      const x = (p.i % W) + BLEED, y = Math.floor(p.i / W) + BLEED
      const o = WORLD.owners[p.owner]
      if (p.ring === 1) { octx.fillStyle = o.colour; octx.fillRect(x, y, 1, 1) }
      else { octx.fillStyle = o.dark; octx.fillRect(x, y, 1, 1) }
    }
  }
  function ensureSelection() {
    if (sel === selKey) return
    selKey = sel
    selPixels = []
    if (sel < 0) return
    const owners = terrs.map((_, i) => (i === sel ? 'sel' : null))
    for (const p of WorldMap.outline(cells, W, H, owners)) selPixels.push(p)
  }
  function draw(ms) {
    ctx.imageSmoothingEnabled = false
    if (img.complete && img.naturalWidth) {
      const f = reduced ? 0 : Math.floor(ms / 260) % WORLD.frames
      ctx.drawImage(img, f * FW, 0, FW, FH, 0, 0, FW, FH)
    } else {
      ctx.fillStyle = WORLD.sea
      ctx.fillRect(0, 0, FW, FH)
    }
    if (!reduced) {
      for (const c of clouds) {
        const span = FW + c.cw
        const x = ((c.start + Math.floor(ms / 390)) % span) - c.cw
        ctx.drawImage(c.variants[(x + c.y) & 1], x, c.y)
      }
    }
    if (showOwners) {
      ensureOutlines()
      ctx.drawImage(outlineCv, 0, 0)
      terrs.forEach((t, i) => {
        const key = ownersByT[i]
        if (!key) return
        const frame = reduced ? 0 : (Math.floor(ms / 520) + i) % 2
        ctx.drawImage(banners[key][frame], t.flag[0] + BLEED, t.flag[1] + BLEED)
      })
    }
    if (sel >= 0) {
      ensureSelection()
      const blink = !reduced && Math.floor(ms / 390) % 2 === 1
      for (const { i, ring } of selPixels) {
        ctx.fillStyle = (ring === 1) === blink ? COL.k : COL.w
        ctx.fillRect((i % W) + BLEED, Math.floor(i / W) + BLEED, 1, 1)
      }
    }
  }
  // Everything moves on multiples of 130 ms, so nothing is redrawn in between.
  let drawn = ''
  function loop(now) {
    raf = 0
    if (document.hidden) return
    const beat = reduced ? 0 : Math.floor((now - t0) / 130)
    const key = [beat, reduced, sel, showOwners, canvas.width, img.complete].join()
    if (key !== drawn) {
      drawn = key
      draw(beat * 130)
      screen.imageSmoothingEnabled = false
      screen.drawImage(native, 0, 0, canvas.width, canvas.height)
    }
    raf = requestAnimationFrame(loop)
  }
  const start = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(loop) }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { t0 = performance.now(); start() }
  })
  motion.addEventListener('change', (e) => { reduced = e.matches; t0 = performance.now() })
  img.addEventListener('load', () => start())
  // Labels over the canvas.
  const labelButtons = terrs.map((t, i) => {
    const region = WORLD.regions[t.region].name
    const key = ownersByT[i]
    const held = key ? `held by ${WORLD.owners[key].name}` : 'wild'
    const span = h('span', {}, t.name)
    const btn = h('button', { type: 'button', class: 'terr', 'aria-label': `${t.name}, ${region}, ${held}`, onclick: () => select(i) }, span)
    btn._span = span
    overlay.append(btn)
    return btn
  })
  function layout() {
    const r = stage.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) return
    const dpr = window.devicePixelRatio || 1
    scale = WorldMap.fit(r.width, r.height, dpr, W, H)
    const wCss = FW * scale, hCss = FH * scale
    const snap = (v) => Math.round(v * dpr) / dpr
    const left = snap((r.width - wCss) / 2), top = snap((r.height - hCss) / 2)
    const box = `left:${left}px;top:${top}px;width:${wCss}px;height:${hCss}px`
    // Enlarge by a whole number first and let the browser take off the rest: even pixels at any size.
    const zoom = Math.max(1, Math.ceil(scale * dpr - 0.001)), whole = Math.abs(scale * dpr - zoom) < 0.001
    if (canvas.width !== FW * zoom) { canvas.width = FW * zoom; canvas.height = FH * zoom }
    canvas.style.cssText = `${box};image-rendering:${whole ? 'pixelated' : 'auto'}`
    overlay.style.cssText = box
    const size = Math.max(44, 22 * scale)
    const font = Math.max(13, Math.round(8.7 * scale))
    const sh = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]
      .map(([dx, dy]) => `${dx * scale}px ${dy * scale}px 0 #0d0a1a`).join(',')
    terrs.forEach((t, i) => {
      const bx = (t.at[0] + BLEED) * scale - size / 2
      const by = (t.at[1] + BLEED) * scale - size / 2
      const btn = labelButtons[i]
      btn.style.cssText = `left:${bx}px;top:${by}px;width:${size}px;height:${size}px`
      const sp = btn._span
      sp.style.cssText = `left:${(t.label[0] + BLEED) * scale - bx}px;top:${(t.label[1] + BLEED) * scale - by}px;font-size:${font}px;text-shadow:${sh}`
    })
  }
  new ResizeObserver(layout).observe(stage)
  stage.addEventListener('click', (e) => {
    if (e.target.closest('button')) return // a label pressed by keyboard has already chosen
    const r = canvas.getBoundingClientRect()
    const nx = (e.clientX - r.left) / scale - BLEED
    const ny = (e.clientY - r.top) / scale - BLEED
    select(WorldMap.pick(cells, W, H, nx, ny))
  })
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sel >= 0) select(-1) })
  // Panel.
  const panel = h('section', { class: 'panel', 'aria-live': 'polite' })
  let ownersBtn, namesBtn
  const countFor = (key) => ownersByT.filter((o) => o === key).length
  const ownerTag = (key) => (key ? h('span', { class: 'own' }, bannerIcon(key), WORLD.owners[key].name) : h('span', {}, 'Wild'))
  ownersBtn = h('button', { type: 'button', class: 'btn tog', 'aria-pressed': String(showOwners), onclick: () => {
    showOwners = !showOwners
    ownersBtn.setAttribute('aria-pressed', String(showOwners))
  } }, 'Owners')
  namesBtn = h('button', { type: 'button', class: 'btn tog', 'aria-pressed': String(showNames), onclick: () => {
    showNames = !showNames
    namesBtn.setAttribute('aria-pressed', String(showNames))
    overlay.style.display = showNames ? '' : 'none'
  } }, 'Names')
  const legend = h('div', { class: 'legend' },
    Object.entries(WORLD.owners).map(([key, o]) => h('span', { class: 'leg' }, bannerIcon(key), h('span', {}, o.name), h('span', { class: 'leg-n' }, `×${countFor(key)}`))),
    h('span', { class: 'leg' }, h('span', {}, 'Wild'), h('span', { class: 'leg-n' }, `×${countFor(null)}`)),
    h('span', { class: 'toggles' }, ownersBtn, namesBtn))
  function renderPanel() {
    if (sel < 0) { panel.replaceChildren(legend); return }
    const t = terrs[sel], key = ownersByT[sel]
    const near = [['Next to', t.ways], ['Bridge to', t.bridges], ['Ferry to', t.ferry ? [t.ferry] : []]]
      .filter(([, to]) => to.length).map(([how, to]) => `${how} ${to.map(nameOf).join(', ')}.`).join(' ')
    const kids = [
      h('div', { class: 'prow' }, h('h2', {}, t.name), h('span', {}, WORLD.regions[t.region].name), h('span', { 'aria-hidden': 'true' }, '·'), ownerTag(key)),
      h('p', {}, t.line),
      h('p', { class: 'muted' }, near)
    ]
    panel.replaceChildren(...kids)
  }
  // List view.
  const listview = h('div', { class: 'listview', hidden: true })
  const listButtons = []
  for (const [rkey, region] of Object.entries(WORLD.regions)) {
    const holding = terrs.map((t, i) => ({ t, i })).filter((x) => x.t.region === rkey)
    if (!holding.length) continue
    listview.append(h('h2', {}, region.name))
    const ul = h('ul', { class: 'list' })
    for (const { t, i } of holding) {
      const btn = h('button', { type: 'button', class: 'line', onclick: () => select(i) },
        h('span', { class: 'grow' }, t.name), ownerTag(ownersByT[i]))
      listButtons[i] = btn
      ul.append(h('li', {}, btn))
    }
    listview.append(ul)
  }
  function markList() {
    listButtons.forEach((b, i) => {
      if (!b) return
      if (i === sel) b.setAttribute('aria-current', 'true')
      else b.removeAttribute('aria-current')
    })
  }
  function select(i) {
    sel = i
    renderPanel()
    markList()
  }
  // Header.
  const mapBtn = h('button', { type: 'button', 'aria-pressed': 'true', onclick: () => setView('map') }, 'Map')
  const listBtn = h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => setView('list') }, 'List')
  const header = h('header', { class: 'top world-top' }, h('h1', {}, 'The World'),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'View' }, mapBtn, listBtn))
  function setView(v) {
    view = v
    stage.hidden = v !== 'map'
    listview.hidden = v !== 'list'
    mapBtn.setAttribute('aria-pressed', String(v === 'map'))
    listBtn.setAttribute('aria-pressed', String(v === 'list'))
    if (v === 'map') { layout(); requestAnimationFrame(layout) }
  }
  const app = h('div', { class: 'app' }, header, stage, listview, panel)
  document.body.append(app)
  renderPanel()
  layout()
  start()
})()
