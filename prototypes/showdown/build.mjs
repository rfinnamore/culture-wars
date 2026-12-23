import { readFileSync, writeFileSync } from 'node:fs'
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

// Embed only the sprite variants used by the 68 founders.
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
  return `@font-face{font-family:"Pixelify Sans";font-style:normal;font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${data}) format("woff2")}`
}
const fonts = [
  fontFace(400, 'pixelify-sans-latin-400-normal.woff2'),
  fontFace(600, 'pixelify-sans-latin-600-normal.woff2'),
].join('\n')

const css = [read(join(menus, 'shell.css')), read(join(here, 'style.css')), fonts].join('\n')
const scripts = [
  globals,
  read(join(menus, 'kit.js')),
  read(join(here, 'rules.js')),
  read(join(here, 'app.js')),
].map((code) => `<script>\n${code.replace(/<\/script/gi, '<\\/script')}\n</script>`).join('\n')

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>Showdown · Culture Wars</title>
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
console.log(`showdown: wrote index.html (${Buffer.byteLength(html)} bytes, ${Object.keys(sprites).length} species, ${[...used.values()].reduce((n, s) => n + s.size, 0)} sprite variants)`)
