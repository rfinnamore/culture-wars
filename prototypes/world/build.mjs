// Packs the world map prototype into one offline file. Usage: node prototypes/world/build.mjs
import { readFileSync, writeFileSync } from 'node:fs'

const at = (p) => new URL(p, import.meta.url)
const read = (p) => readFileSync(at(p), 'utf8')
const readBin = (p) => readFileSync(at(p))

const world = JSON.parse(read('world.json'))
const font = `@font-face{font-family:"Jersey 10";font-weight:400 700;font-display:block;src:url(data:font/woff2;base64,${readBin('../menus/fonts/jersey-10-latin-400-normal.woff2').toString('base64')}) format("woff2")}`
const css = [font, read('../menus/shell.css'), read('page.css')].join('\n')
const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c')
const png = `data:image/png;base64,${readBin('world.png').toString('base64')}`
const scripts = ['../menus/kit.js', 'map.js', 'page.js'].map(read)

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>The World</title>
<link rel="icon" href="data:,">
<style>${css}</style></head><body>
<script>const WORLD=${json(world)},WORLD_PNG="${png}"</script>
${scripts.map((s) => `<script>\n${s}</script>`).join('\n')}
</body></html>
`
writeFileSync(at('index.html'), html)
console.log(`index.html ${(html.length / 1024).toFixed(0)} KB`)
