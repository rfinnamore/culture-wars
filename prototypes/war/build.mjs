import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const roster = join(root, 'prototypes', 'roster')
const menus = join(root, 'prototypes', 'menus')

const read = (path) => readFileSync(path, 'utf8')

const manifest = JSON.parse(read(join(roster, 'manifest.json')))
const founders = JSON.parse(read(join(roster, 'founders.json'))).founders

const spriteText = read(join(roster, 'sprites.js')).trim()
const prefix = 'window.SPRITES = '
if (!spriteText.startsWith(prefix) || !spriteText.endsWith(';')) {
  throw new Error('unexpected sprites.js wrapper')
}
const allSprites = JSON.parse(spriteText.slice(prefix.length, -1))

// Embed only the sprite variants used by the founders.
const used = new Map()
for (const f of founders) {
  if (!used.has(f.species)) used.set(f.species, new Set())
  used.get(f.species).add(f.parts)
}
const sprites = {}
for (const [species, codes] of used) {
  const source = allSprites[species]
  if (!source) throw new Error(`missing sprites for species ${species}`)
  sprites[species] = { v: {}, b: {} }
  for (const code of codes) {
    if (!(code in source.v) || !(code in source.b)) {
      throw new Error(`missing sprite ${species}/${code}`)
    }
    sprites[species].v[code] = source.v[code]
    sprites[species].b[code] = source.b[code]
  }
}

const safeJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c')
const globals = [
  `globalThis.MANIFEST = ${safeJson(manifest)};`,
  `globalThis.SPRITES = ${safeJson(sprites)};`,
  `globalThis.FOUNDERS = ${safeJson(founders)};`,
].join('\n')

const fontFace = (weight, file) => {
  const data = readFileSync(join(menus, 'fonts', file)).toString('base64')
  return `@font-face{font-family:"Jersey 10";font-style:normal;font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${data}) format("woff2")}`
}
const fonts = [
  fontFace(400, 'jersey-10-latin-400-normal.woff2'),
  fontFace(600, 'jersey-10-latin-400-normal.woff2'),
].join('\n')

const enginePath = process.env.WAR_ENGINE || join(here, 'engine.js')
let engineText
if (existsSync(enginePath)) {
  engineText = read(enginePath)
} else {
  engineText = `
/* Temporary engine stub: engine.js is not in the tree yet. */
(function () {
  'use strict'
  var RARITY = { common: 50, rare: 70, epic: 90, crown: 120 }
  globalThis.WarBot = {
    chance: function () { return 0.5 },
    night: function () {}
  }
  globalThis.createWar = function (founders, manifest, seed) {
    var state = {
      day: 1, days: 7, over: false, winner: null,
      tokens: { me: 120, red: 120 }, points: { me: 0, red: 0 },
      creatures: {}, hubs: {}, edges: [
        ['london', 'paris'], ['london', 'berlin'], ['paris', 'madrid'], ['paris', 'berlin'],
        ['paris', 'rome'], ['madrid', 'rome'], ['berlin', 'rome'], ['berlin', 'moscow'],
        ['berlin', 'istanbul'], ['rome', 'istanbul'], ['moscow', 'istanbul'], ['rome', 'cairo'],
        ['istanbul', 'cairo']
      ],
      fight: null, report: [],
      tally: { attacks: 0, attacksWon: 0, defences: 0, defencesWon: 0, scouts: 0, guardsBought: 0, guardsLost: 0, moves: { strike: 0, block: 0, trick: 0 } }
    }
    var species = Object.keys(manifest.species), all = []
    for (var s = 0; s < species.length; s++) {
      for (var f = 0; f < founders.length; f++) if (founders[f].species === species[s]) all.push(founders[f])
    }
    var usedSpecies = {}
    for (var i = 0; i < 16; i++) {
      var f2 = all[(i * 7 + seed) % all.length]
      if (!usedSpecies[f2.species]) usedSpecies[f2.species] = f2
    }
    var picked = Object.keys(usedSpecies).map(function (k) { return usedSpecies[k] })
    for (var n = 0; n < picked.length && n < 16; n++) {
      var f3 = picked[n], id = 'w' + (n + 1)
      state.creatures[id] = {
        id: id, species: f3.species, name: f3.name, nature: f3.nature, parts: f3.parts, mutation: f3.mutation,
        stats: f3.stats.slice(), owner: n < 4 ? 'me' : n < 8 ? 'red' : n < 10 ? 'wild' : null,
        price: RARITY[f3.rarity] || 50, post: null, plan: null, spent: false, rested: 1, known: [null, null, null], hand: null
      }
    }
    var names = { london: 'London', paris: 'Paris', madrid: 'Madrid', berlin: 'Berlin', rome: 'Rome', moscow: 'Moscow', istanbul: 'Istanbul', cairo: 'Cairo' }
    var biomes = ['neon-grid', 'canopy', 'geothermal', 'solar-dunes']
    var slugs = Object.keys(names)
    for (var h = 0; h < slugs.length; h++) {
      var slug = slugs[h], owner = h < 3 ? 'me' : h < 6 ? 'red' : null
      state.hubs[slug] = { slug: slug, name: names[slug], biome: biomes[h % 4], owner: owner, walls: owner ? 2 : 1, guard: null, open: null }
    }
    var get = {
      ready: function (owner) { return Object.keys(state.creatures).map(function (k) { return state.creatures[k] }).filter(function (c) { return c.owner === owner && !c.post && !c.spent && !(state.day < c.rested) }) },
      tired: function (id) { var c = state.creatures[id]; return !!c && state.day < c.rested },
      mine: function () { return Object.keys(state.creatures).map(function (k) { return state.creatures[k] }).filter(function (c) { return c.owner === 'me' }) },
      reach: function (owner) { return slugs.filter(function (s) { return state.hubs[s].owner !== owner }) },
      canReach: function (owner, slug) { return state.hubs[slug] && state.hubs[slug].owner !== owner },
      view: function (id) { var c = state.creatures[id]; if (!c) return null; var o = Object.assign({}, c); if (c.owner !== 'me') o.plan = null; return o },
      candidates: function () { return globalThis.War ? globalThis.War.PLANS.slice() : [] }
    }
    var act = function () { return { ok: false, error: 'The engine is still being written.' } }
    return { state: state, get: get, act: act }
  }
})();
`
  console.warn('war: engine.js is missing, using a temporary stub')
}

const css = [fonts, read(join(menus, 'shell.css')), read(join(here, 'style.css'))].join('\n')
const scripts = [
  globals,
  read(join(menus, 'kit.js')),
  read(join(here, 'rules.js')),
  read(join(here, 'icons.js')),
  engineText,
  read(join(here, 'app.js')),
].map((code) => `<script>\n${code.replace(/<\/script/gi, '<\\/script')}\n</script>`).join('\n')

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>War · Culture Wars</title>
<style>
${css}
</style>
</head>
<body>
<div id="app"></div>
${scripts}
</body>
</html>
`

if (/https?:\/\//i.test(html)) {
  throw new Error('index.html must not contain network URLs')
}
if (Buffer.byteLength(html) >= 700 * 1024) {
  throw new Error(`index.html is ${Buffer.byteLength(html)} bytes (limit 700 KB)`)
}

writeFileSync(join(here, 'index.html'), html)
console.log(`war: wrote index.html (${Buffer.byteLength(html)} bytes, ${Object.keys(sprites).length} species, ${[...used.values()].reduce((n, s) => n + s.size, 0)} sprite variants)`)
