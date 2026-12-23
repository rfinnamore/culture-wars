/* Roster art review page. One plain state object; all choices last while open. */
(function () {
  'use strict'
  const h = Kit.h
  const SPECIES = Object.keys(MANIFEST.species)
  const BIOMES = Object.keys(MANIFEST.biomes)
  const PART_ROWS = [['face', 'Face'], ['crest', 'Crest'], ['tail', 'Tail'], ['markings', 'Markings']]
  const MOMENTS = [['idle', 'Idle'], ['idle2', 'Idle 2'], ['bought', 'Bought'], ['taken', 'Taken'], ['payday', 'Payday'], ['lonely', 'Lonely']]
  const GLITCH_SPECIES = new Set(['omen', 'filament'])
  const LIGHT = '#f6efdf'
  const state = { outlines: false, still: false, current: null, picks: {} }

  const freshPick = (key) => ({ parts: '0000', form: 'none', nature: MANIFEST.natures[0].key, moment: 'idle' })
  const pickFor = (key) => state.picks[key] || (state.picks[key] = freshPick(key))
  const who = (key, pick) => ({ species: key, parts: pick.parts, mutation: pick.form })
  const unpack = (code) => code.replace(/(\d+)(\D)/g, (_, n, c) => c.repeat(+n))

  // Outlines only: redraw a tile as one flat light shape, keeping the sprite offset.
  const drawFlat = (cv, key, pick) => {
    const partKey = pick.form === 'glitch' ? 'glitch' : pick.parts
    const cells = [...unpack(SPRITES[key].v[partKey])], c = cv.getContext('2d'), oy = MANIFEST.species[key].floats ? 0 : 2
    c.clearRect(0, 0, cv.width, cv.height)
    c.fillStyle = LIGHT
    cells.forEach((p, i) => { if (p !== '.') c.fillRect(i % 48, Math.floor(i / 48) + oy, 1, 1) })
  }
  const tileSprite = (key, pick, size) => {
    const cv = Kit.sprite(who(key, pick), size, false)
    if (state.outlines) drawFlat(cv, key, pick)
    return cv
  }

  const app = document.getElementById('app')
  const content = h('main')
  let outlineBtn, motionBtn

  outlineBtn = Kit.btn('Outlines only', {
    key: 'outlines', 'aria-pressed': String(state.outlines),
    onclick: () => {
      state.outlines = !state.outlines
      outlineBtn.setAttribute('aria-pressed', String(state.outlines))
      renderPage()
    }
  })
  motionBtn = Kit.btn('Motion on/off', {
    key: 'motion', 'aria-pressed': String(state.still),
    onclick: () => {
      state.still = !state.still
      document.body.classList.toggle('still', state.still)
      motionBtn.setAttribute('aria-pressed', String(state.still))
    }
  })

  const header = h('header', { class: 'head' },
    h('div', {}, h('h1', {}, 'Roster'), h('p', { class: 'muted' }, '16 species. Tap one to try its parts.')),
    h('div', { class: 'row' }, outlineBtn, motionBtn))

  const dialog = h('dialog', { class: 'inspector', 'aria-labelledby': 'insp-title' })
  dialog.addEventListener('close', () => {
    const key = state.current
    renderPage()
    if (!key) return
    const tile = [...content.querySelectorAll('[data-key]')].find((el) => el.getAttribute('data-key') === `tile:${key}`)
    if (tile) tile.focus()
  })

  function renderPage() {
    const strip = h('div', { class: 'strip' }, SPECIES.map((key) => tileSprite(key, pickFor(key), 48)))
    const sections = BIOMES.map((biome) => {
      const keys = SPECIES.filter((key) => MANIFEST.species[key].biome === biome)
      const tiles = keys.map((key) => {
        const sp = MANIFEST.species[key], pick = pickFor(key)
        return h('button', {
          type: 'button', class: 'tile', 'data-key': `tile:${key}`,
          onclick: () => openInspector(key)
        }, tileSprite(key, pick, 144), h('span', { class: 'name' }, sp.name), h('span', { class: 'small muted' }, sp.kind))
      })
      return h('section', { class: 'stack habitat' },
        h('h2', {}, Kit.icon(biome, 20), MANIFEST.biomes[biome]),
        h('div', { class: 'grid' }, tiles))
    })
    content.replaceChildren(
      h('section', { class: 'stack', 'aria-labelledby': 'strip-h' }, h('h2', { id: 'strip-h' }, 'Market size'), strip),
      ...sections)
  }

  function natureStats(sp, natureKey) {
    const n = MANIFEST.natures.find((x) => x.key === natureKey)
    return sp.stats.map((v, i) => Math.max(1, Math.min(10, v + (i === n.up ? 1 : 0) - (i === n.down ? 1 : 0))))
  }

  function renderInspector(opts) {
    const key = state.current, sp = MANIFEST.species[key], pick = pickFor(key)
    const active = document.activeElement
    const oldFocus = active && dialog.contains(active) ? active.getAttribute('data-key') : null
    const scroll = dialog.scrollTop
    const focusKey = (opts && opts.focus) || oldFocus

    const top = h('div', { class: 'insp-top' },
      h('h2', { id: 'insp-title' }, sp.name),
      Kit.btn('Close', { key: 'close', onclick: () => dialog.close() }))

    const hero = Kit.sprite(who(key, pick), 192, true)
    hero.classList.add('hero')
    const stage = h('div', { class: 'stage' },
      Kit.scene(sp.biome),
      hero,
      h('div', { class: 'stage-copy' }, h('span', {}, '48 px'), Kit.sprite(who(key, pick), 48, false)))

    const line = sp.voice[pick.moment] || sp.voice.idle
    const say = Kit.say(sp.name, line)
    const moments = h('div', { class: 'moments' }, MOMENTS.map(([id, label]) => Kit.btn(label, {
      key: `moment:${id}`, 'aria-pressed': String(pick.moment === id),
      onclick: () => { pick.moment = id; renderInspector({ focus: `moment:${id}` }) }
    })))

    const info = h('div', { class: 'well stack info', style: 'gap:6px' },
      h('p', {}, h('b', {}, 'Kind'), sp.kind),
      h('p', {}, h('b', {}, 'Look'), sp.look),
      sp.notes.map((note) => h('p', { class: 'note' }, note)),
      h('p', {}, h('b', {}, 'Role'), sp.role),
      h('p', {}, h('b', {}, 'Temper'), sp.temper))

    const parts = pick.form === 'glitch' && sp.glitch
      ? h('section', { class: 'stack', style: 'gap:8px' },
          h('div', { class: 'part' }, h('h3', {}, 'Parts'),
            sp.glitch.parts.map((name) => h('p', {}, name))),
          h('p', { class: 'note' }, "Fixed set. Parts can't be swapped."))
      : h('section', { class: 'stack', style: 'gap:8px' }, PART_ROWS.map(([part, label], i) =>
          h('div', { class: 'part' }, h('h3', {}, label),
            Kit.segments(label, [['0', sp.parts[part][0]], ['1', sp.parts[part][1]]], pick.parts[i], (id) => {
              pick.parts = pick.parts.slice(0, i) + id + pick.parts.slice(i + 1)
              renderInspector({ focus: `${label}:${id}` })
            }))))

    const formItems = [['none', 'Base'], ['shiny', 'Shiny'], ['albino', 'Albino']]
    if (GLITCH_SPECIES.has(key)) formItems.push(['glitch', 'Glitch'])
    const form = h('section', { class: 'form-row' }, h('h3', {}, 'Form'),
      Kit.segments('Form', formItems, pick.form, (id) => { pick.form = id; renderInspector({ focus: `Form:${id}` }) }),
      sp.noCorruption && h('p', { class: 'note' }, 'No Glitch or Void version, out of respect.'))

    const natureSelect = h('select', {
      'data-key': 'nature',
      onchange: (e) => { pick.nature = e.target.value; renderInspector({ focus: 'nature' }) }
    }, MANIFEST.natures.map((n) => h('option', { value: n.key }, n.name)))
    natureSelect.value = pick.nature
    const nature = MANIFEST.natures.find((n) => n.key === pick.nature)
    const natureRow = h('section', { class: 'nature-row' },
      h('h3', {}, 'Nature'),
      h('label', { class: 'field' }, 'Nature', natureSelect),
      h('p', { class: 'small' }, nature.blurb),
      h('p', { class: 'small muted' }, `${nature.name}: raised ${MANIFEST.stats[nature.up].name}, lowered ${MANIFEST.stats[nature.down].name}.`),
      Kit.stats(natureStats(sp, pick.nature), pick.nature))

    const controls = h('div', { class: 'controls' },
      Kit.btn('Shuffle', {
        key: 'shuffle',
        onclick: () => {
          pick.parts = Array.from({ length: 4 }, () => Math.random() < 0.5 ? '0' : '1').join('')
          pick.nature = MANIFEST.natures[Math.floor(Math.random() * MANIFEST.natures.length)].key
          renderInspector({ focus: 'shuffle' })
        }
      }),
      Kit.btn('Previous', {
        key: 'prev',
        onclick: () => stepSpecies(-1)
      }),
      Kit.btn('Next', {
        key: 'next',
        onclick: () => stepSpecies(1)
      }))

    const body = h('div', { class: 'insp-body' }, stage, say, moments, info, parts, form, natureRow, controls)
    dialog.replaceChildren(top, body)
    dialog.scrollTop = scroll
    if (focusKey) {
      const target = [...dialog.querySelectorAll('[data-key]')].find((el) => el.getAttribute('data-key') === focusKey)
      if (target) target.focus({ preventScroll: true })
    }
  }

  function openInspector(key) {
    state.current = key
    pickFor(key)
    renderInspector()
    if (!dialog.open) dialog.showModal()
  }

  function stepSpecies(delta) {
    const i = SPECIES.indexOf(state.current)
    const key = SPECIES[(i + delta + SPECIES.length) % SPECIES.length]
    state.current = key
    pickFor(key)
    renderInspector({ focus: delta < 0 ? 'prev' : 'next' })
  }

  app.append(header, content)
  document.body.append(dialog)
  renderPage()

  const q = new URLSearchParams(location.search)
  const qspecies = q.get('species')
  if (qspecies && MANIFEST.species[qspecies]) {
    const pick = pickFor(qspecies)
    const qparts = q.get('parts')
    if (qparts && /^[01]{4}$/.test(qparts) && SPRITES[qspecies].v[qparts]) pick.parts = qparts
    const qform = q.get('form')
    if (qform && (qform === 'none' || qform === 'shiny' || qform === 'albino' || (qform === 'glitch' && GLITCH_SPECIES.has(qspecies)))) pick.form = qform
    state.current = qspecies
    renderInspector()
    dialog.showModal()
  }
})()
