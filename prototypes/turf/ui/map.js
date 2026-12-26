/* The map tab. One element, made once and reused; drawing starts from world/page.js. Classic script; registers App.tabs.map. */
(function () {
  'use strict'
  const { h } = Kit
  const W = WORLD.size[0], H = WORLD.size[1], BLEED = WORLD.bleed
  const FW = W + 2 * BLEED, FH = H + 2 * BLEED
  const cells = WorldMap.decode(WORLD.cells, W, H)
  const terrs = WORLD.territories
  const COL = { k: '#0d0a1a', w: '#fffdf0', g: '#ffd65a' }
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let reduced = motion.matches

  let root = null, stage, canvas, native, overlay, panel
  let ctx, screen, octx, outlineCv, outlineKey = '', selKey = '', selPixels = []
  let targetKey = '', targetPixels = []
  let ownersByT = [], marchKeys = [], selIdx = -1, version = 0, wasConnected = false
  let labelButtons = []
  let t0 = performance.now(), raf = 0
  let scale = 2, drawn = ''

  const sideKey = (side) => (side === 'me' ? 'you' : side)
  const ownerLabel = (side) => (!side || side === 'wild' ? 'Wild' : UI.who(side))

  function paintBanner(c, rows, owner) {
    const pal = { k: '#0d0a1a', w: '#fffdf0', a: owner.colour, b: owner.dark }
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { c.fillStyle = pal[ch]; c.fillRect(x, y, 1, 1) } }))
  }
  const banners = {}
  /** A side's flag, two frames. Painted once for each colour, because a shared world has other people in it. */
  const bannerOf = (key) => {
    const owner = WORLD.owners[key]
    return (banners[key + owner.colour] ??= owner.banner.map((rows) => {
      const cv = document.createElement('canvas')
      cv.width = rows[0].length; cv.height = rows.length
      paintBanner(cv.getContext('2d'), rows, owner)
      return cv
    }))
  }
  const clouds = WORLD.clouds.map((rows, i) => {
    const cw = Math.max(...rows.map((r) => r.length)), ch = rows.length
    const variants = [0, 1].map((parity) => {
      const cv = document.createElement('canvas'), c = cv.getContext('2d')
      cv.width = cw; cv.height = ch
      c.fillStyle = '#000'
      rows.forEach((r, y) => [...r].forEach((ch2, x) => { if (ch2 === '#') c.fillRect(x, y, 1, 1) }))
      const ck = document.createElement('canvas'), k = ck.getContext('2d')
      ck.width = cw; ck.height = ch; k.fillStyle = 'rgba(10,8,24,.42)'
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (((x + y) & 1) === parity) k.fillRect(x, y, 1, 1)
      c.globalCompositeOperation = 'destination-in'; c.drawImage(ck, 0, 0)
      return cv
    })
    return { cw, ch, variants, y: [22, 120, 220][i] ?? 22, start: [0, 70, 140][i] ?? 0 }
  })
  const img = new Image()
  img.src = WORLD_PNG

  // Paint one UI.rows drawing, one pixel per pixel, with UI.INK.
  function stamp(c, name, x, y) {
    UI.rows(name).forEach((r, yy) => [...r].forEach((ch, xx) => {
      if (UI.INK[ch]) { c.fillStyle = UI.INK[ch]; c.fillRect(x + xx, y + yy, 1, 1) }
    }))
  }

  function ensureOutlines() {
    const key = ownersByT.map((k) => (k ? k + WORLD.owners[k].colour : '')).join('|')
    if (key === outlineKey) return
    outlineKey = key
    octx.clearRect(0, 0, FW, FH)
    for (const p of WorldMap.outline(cells, W, H, ownersByT)) {
      const x = (p.i % W) + BLEED, y = Math.floor(p.i / W) + BLEED
      const o = WORLD.owners[p.owner]
      octx.fillStyle = p.ring === 1 ? o.colour : o.dark
      octx.fillRect(x, y, 1, 1)
    }
  }
  function ensureSelection() {
    const key = selIdx
    if (key === selKey) return
    selKey = key
    selPixels = []
    if (key < 0) return
    const owners = terrs.map((_, i) => (i === key ? 'sel' : null))
    for (const p of WorldMap.outline(cells, W, H, owners)) selPixels.push(p)
  }
  function ensureTargets() {
    const key = marchKeys.join('|')
    if (key === targetKey) return
    targetKey = key
    targetPixels = []
    if (!marchKeys.length) return
    const set = new Set(marchKeys), owners = terrs.map((t) => (set.has(t.key) ? t.key : null)) // each place gets its own edge, even beside another
    for (const p of WorldMap.outline(cells, W, H, owners)) targetPixels.push(p.i)
  }

  function draw(ms) {
    const s = App.game.state
    ctx.imageSmoothingEnabled = false
    if (img.complete && img.naturalWidth) {
      const f = reduced ? 0 : Math.floor(ms / 260) % WORLD.frames
      ctx.drawImage(img, f * FW, 0, FW, FH, 0, 0, FW, FH)
    } else {
      ctx.fillStyle = WORLD.sea; ctx.fillRect(0, 0, FW, FH)
    }
    if (!reduced) {
      for (const c of clouds) {
        const span = FW + c.cw
        const x = ((c.start + Math.floor(ms / 390)) % span) - c.cw
        ctx.drawImage(c.variants[(x + c.y) & 1], x, c.y)
      }
    }
    ensureOutlines()
    ctx.drawImage(outlineCv, 0, 0)
    terrs.forEach((t, i) => {
      const key = ownersByT[i]
      if (!key) return
      const l = s.land[t.key]
      const frame = reduced ? 0 : (Math.floor(ms / 520) + i) % 2
      if (l.guard) ctx.globalAlpha = 1
      else ctx.globalAlpha = 0.5 // owned land with no guard: flag at half opacity
      ctx.drawImage(bannerOf(key)[frame], t.flag[0] + BLEED, t.flag[1] + BLEED)
    })
    ctx.globalAlpha = 1
    ensureTargets()
    // Gold dashes that walk along the edge. The gaps leave the owner's colour in view.
    const step = reduced ? 0 : Math.floor(ms / 260)
    ctx.fillStyle = COL.g
    for (const i of targetPixels) { const x = i % W, y = Math.floor(i / W); if ((x + y + step) % 8 < 5) ctx.fillRect(x + BLEED, y + BLEED, 1, 1) }
    const bob = reduced ? 0 : Math.floor(ms / 520) % 2
    terrs.forEach((t) => {
      const l = s.land[t.key]
      if (l.visitor) {
        const vx = 2 * t.at[0] - t.flag[0] - 12 + BLEED
        const vy = t.flag[1] + 2 + BLEED + bob
        const v = s.creatures[l.visitor]
        if (v) stamp(ctx, 'visitor', vx, vy)
      }
      if (l.wall) stamp(ctx, 'wall', t.flag[0] + 2 + BLEED, t.flag[1] + 16 + BLEED)
    })
    if (selIdx >= 0) {
      ensureSelection()
      const blink = !reduced && Math.floor(ms / 390) % 2 === 1
      for (const { i, ring } of selPixels) {
        ctx.fillStyle = (ring === 1) === blink ? COL.k : COL.w
        ctx.fillRect((i % W) + BLEED, Math.floor(i / W) + BLEED, 1, 1)
      }
    }
  }

  function layout() {
    if (!stage) return
    const r = stage.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) return
    const dpr = window.devicePixelRatio || 1
    scale = WorldMap.fit(r.width, r.height, dpr, W, H)
    const wCss = FW * scale, hCss = FH * scale
    const snap = (v) => Math.round(v * dpr) / dpr
    const left = snap((r.width - wCss) / 2), top = snap((r.height - hCss) / 2)
    const box = `left:${left}px;top:${top}px;width:${wCss}px;height:${hCss}px`
    const zoom = Math.max(1, Math.ceil(scale * dpr - 0.001)), whole = Math.abs(scale * dpr - zoom) < 0.001
    if (canvas.width !== FW * zoom) { canvas.width = FW * zoom; canvas.height = FH * zoom }
    canvas.style.cssText = `${box};image-rendering:${whole ? 'pixelated' : 'auto'}`
    overlay.style.cssText = box
    const size = Math.max(44, 22 * scale)
    const font = Math.max(13, Math.round(8.7 * scale))
    const sh = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]
      .map(([dx, dy]) => `${dx * scale}px ${dy * scale}px 0 #0d0a1a`).join(',')
    terrs.forEach((t, i) => {
      const bx = (t.at[0] + BLEED) * scale - size / 2, by = (t.at[1] + BLEED) * scale - size / 2
      const btn = labelButtons[i]
      btn.style.cssText = `left:${bx}px;top:${by}px;width:${size}px;height:${size}px`
      btn.firstChild.style.cssText = `left:${(t.label[0] + BLEED) * scale - bx}px;top:${(t.label[1] + BLEED) * scale - by}px;font-size:${font}px;text-shadow:${sh}`
    })
  }

  function selectKey(key) {
    App.ui.sel = key || null
    App.ui.arm = false
    App.render()
  }

  function make() {
    stage = h('div', { class: 'tmap-stage' })
    stage.style.background = WORLD.sea
    canvas = h('canvas', { class: 'tmap-map', width: FW, height: FH })
    native = h('canvas', { width: FW, height: FH })
    overlay = h('div', { class: 'tmap-labels' })
    stage.append(canvas, overlay)
    ctx = native.getContext('2d'); screen = canvas.getContext('2d')
    outlineCv = h('canvas', { width: FW, height: FH }); octx = outlineCv.getContext('2d')
    labelButtons = terrs.map((t, i) => {
      const btn = h('button', { type: 'button', class: 'tmap-terr', 'data-key': `terr:${t.key}`, onclick: () => selectKey(t.key) }, h('span', {}, t.name))
      overlay.append(btn)
      return btn
    })
    new ResizeObserver(layout).observe(stage)
    stage.addEventListener('click', (e) => {
      if (e.target.closest('button')) return
      const r = canvas.getBoundingClientRect()
      const nx = (e.clientX - r.left) / scale - BLEED
      const ny = (e.clientY - r.top) / scale - BLEED
      const i = WorldMap.pick(cells, W, H, nx, ny)
      selectKey(i >= 0 ? terrs[i].key : null)
    })
    panel = h('section', { class: 'tmap-panel', 'aria-live': 'polite' })
    root = h('div', { class: 'tmap' }, stage, panel)
    motion.addEventListener('change', (e) => { reduced = e.matches; t0 = performance.now() })
    img.addEventListener('load', () => { version++ })
  }

  function marchesWord(n) { return `${n} ${n === 1 ? 'march' : 'marches'}` }

  function updatePanel(s, get) {
    const selKeyNow = App.ui.sel && terrs.some((t) => t.key === App.ui.sel) ? App.ui.sel : null
    let info
    if (!selKeyNow) {
      const awake = get.awake('me'), targets = get.targets('me'), marches = s.sides.me.marches
      let line
      if (marches <= 0) line = 'No marches left. Check your guards, then end the day.'
      else if (!awake.length) line = 'Nobody is awake. End the day.'
      else if (!targets.length) line = 'Nothing left to march on today. End the day.'
      else line = 'Pick a place with a gold edge to march on.'
      const bare = get.land('me').find((k) => !s.land[k].guard), best = UI.SIDES.slice(1).sort((a, b) => UI.tonight(b) - UI.tonight(a))[0]
      const score = `Tonight your guards score ${UI.tonight('me')}. ${UI.who(best)}’s score ${UI.tonight(best)}.`
      const tip = UI.tip('map', 'Gold edges are places you can march on. You get three marches a day.')
      info = UI.quiet ? h('div', { class: 'tmap-info' }, h('p', { class: 'tmap-line' }, bare ? `${UI.landName(bare)} has no guard` : marches > 0 && awake.length && targets.length ? 'Pick a gold edge' : 'All done here'),
        h('div', { class: 'tmap-race', role: 'img', 'aria-label': UI.SIDES.map((x) => `${UI.who(x)} ${UI.tonight(x)} tonight`).join(', ') }, UI.SIDES.map((x) => h('span', { class: x === 'me' ? 'mine' : '' }, UI.flag(x, 1.5), `+${UI.tonight(x)}`))))
        : tip ? h('div', { class: 'tmap-info' }, tip) : h('div', { class: 'tmap-info' }, h('p', {}, line), h('p', { class: 'tmap-score' }, score),
        bare && h('p', { class: 'muted' }, `${UI.landName(bare)} has no guard.`))
    } else {
      const l = s.land[selKeyNow], guard = l.guard ? s.creatures[l.guard] : null, visitor = l.visitor ? s.creatures[l.visitor] : null
      const ownerEl = !l.owner || l.owner === 'wild'
        ? h('span', { class: 'tmap-own' }, 'Wild')
        : h('span', { class: 'tmap-own' }, UI.flag(l.owner, 1.5), ownerLabel(l.owner))
      let detail
      if (l.owner === 'me') detail = guard ? get.tonight && !get.standing(guard.id) ? UI.say(`${UI.species(guard).name} guards it, counts from tomorrow`, `${UI.species(guard).name}, starts tomorrow`) : `${UI.species(guard).name} guards it, ${UI.plural(get.fits(guard.id, selKeyNow) ? guard.legend : 1, 'point')} tonight` : 'No guard'
      else detail = guard ? UI.say(`${UI.species(guard).name} on guard, starts ${get.edge(selKeyNow, 'attack')} ahead`, `${UI.species(guard).name}, ${get.edge(selKeyNow, 'attack')} ahead`) : 'No guard'
      const ts = get.targets('me').filter((t) => t.key === selKeyNow)
      let act = 'Look'
      if (l.owner === 'me') act = 'Guard'
      else if (ts.some((t) => t.what === 'attack')) act = 'Attack'
      else if (ts.some((t) => t.what === 'hunt')) act = 'Hunt'
      info = h('div', { class: 'tmap-info' },
        h('div', { class: 'tmap-head' }, h('h2', {}, UI.landName(selKeyNow)), ownerEl),
        UI.quiet ? h('p', { class: 'tmap-one' }, detail, visitor && h('span', { class: 'muted' }, ` · wild ${UI.species(visitor).name}`)) : h('p', {}, detail),
        !UI.quiet && visitor && h('p', { class: 'muted' }, `A wild ${UI.species(visitor).name} is here`),
        h('div', { class: 'tmap-open' }, UI.button(act, { kind: act === 'Attack' || act === 'Hunt' || (act === 'Guard' && !guard) ? 'gold' : 'steel', key: `open:${selKeyNow}`, onclick: () => { App.ui.arm = false; App.open('place', { key: selKeyNow }) } })))
    }
    const marches = s.sides.me.marches
    const canNow = marches <= 0 || !get.awake('me').length || !get.targets('me').length
    const armed = !!App.ui.arm
    const endBtn = UI.quiet && globalThis.World?.dusk() || UI.button(armed ? `Sure? ${marchesWord(marches)} left` : 'End the day', {
      kind: canNow ? 'gold' : 'steel', key: 'end-day',
      onclick: () => {
        if (canNow || App.ui.arm) { App.ui.arm = false; App.endDay(); return }
        App.ui.arm = true
        App.render()
      }
    })
    panel.replaceChildren(info, h('div', { class: 'tmap-end' }, endBtn))
  }

  function update() {
    const s = App.game.state, get = App.game.get
    ownersByT = terrs.map((t) => { const o = s.land[t.key].owner; return o && o !== 'wild' ? sideKey(o) : null })
    const targets = (s.sides.me.marches > 0 && get.awake('me').length > 0) ? get.targets('me') : []
    marchKeys = [...new Set(targets.map((t) => t.key))]
    const targetSet = new Set(marchKeys)
    selIdx = App.ui.sel ? terrs.findIndex((t) => t.key === App.ui.sel) : -1
    if (selIdx < 0) selIdx = -1
    labelButtons.forEach((btn, i) => {
      const t = terrs[i], l = s.land[t.key], o = l.owner
      const held = !o || o === 'wild' ? 'wild' : o === 'me' ? 'yours' : `held by ${ownerLabel(o)}`
      let label = `${t.name}, ${WORLD.regions[t.region].name}, ${held}`
      if (targetSet.has(t.key)) label += ', you can march here'
      const v = l.visitor ? s.creatures[l.visitor] : null
      if (v) label += `, a wild ${UI.species(v).name} is visiting`
      btn.setAttribute('aria-label', label)
    })
    updatePanel(s, get)
    version++
    if (root.isConnected) layout()
  }

  // Everything moves on multiples of 130 ms; a state change bumps version so the next frame redraws.
  function loop(now) {
    raf = 0
    const connected = root.isConnected
    if (connected && !wasConnected) layout()
    wasConnected = connected
    if (connected) {
      const beat = reduced ? 0 : Math.floor((now - t0) / 130)
      const key = [beat, reduced, selIdx, ownersByT.join('|'), marchKeys.join('|'), version, canvas.width, img.complete].join()
      if (key !== drawn) {
        drawn = key
        draw(beat * 130)
        screen.imageSmoothingEnabled = false
        screen.drawImage(native, 0, 0, canvas.width, canvas.height)
      }
    }
    raf = requestAnimationFrame(loop)
  }

  App.tabs.map = () => {
    if (!root) { make(); raf = requestAnimationFrame(loop) }
    update()
    return root
  }
})()
