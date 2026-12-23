// Packs the roster art review page into one offline file. Usage: node prototypes/roster/page.mjs
import { readFileSync, writeFileSync } from 'node:fs'

const at = (p) => new URL(p, import.meta.url)
const read = (p) => readFileSync(at(p), 'utf8')
const manifest = JSON.parse(read('manifest.json'))
const sprites = JSON.parse(read('sprites.js').replace(/^window\.SPRITES = /, '').replace(/;\s*$/, ''))

const font = (w) => `@font-face{font-family:"Pixelify Sans";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${readFileSync(at(`../menus/fonts/pixelify-sans-latin-${w}-normal.woff2`)).toString('base64')}) format("woff2")}`
const css = [font(400), font(600), read('../menus/shell.css'), read('page.css')].join('\n')
const scripts = [read('../menus/kit.js'), read('page.js')]
const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c')
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Culture Wars: roster</title>
<style>${css}</style></head><body><div id="app"></div>
<script>const MANIFEST=${json(manifest)},SPRITES=${json(sprites)}</script>
${scripts.map((s) => `<script>\n${s}</script>`).join('\n')}
</body></html>
`
writeFileSync(at('index.html'), html)
console.log(`index.html ${(html.length / 1024).toFixed(0)} KB`)
