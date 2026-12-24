// Packs the card and window samples into one offline file. Usage: node prototypes/look/build.mjs (after paint.py)
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const at = (p) => new URL(p, import.meta.url), read = (p) => readFileSync(at(p), 'utf8'), b64 = (p) => readFileSync(at(p)).toString('base64')
const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c')
const art = Object.fromEntries(readdirSync(at('art')).filter((f) => f.endsWith('.png')).sort().map((f) => [f.slice(0, -4), `data:image/png;base64,${b64(`art/${f}`)}`]))
const all = JSON.parse(read('../roster/sprites.js').trim().replace(/^window\.SPRITES = /, '').replace(/;$/, '')), sprites = {}
for (const k of ['sphinx', 'seraph', 'hart', 'omen', 'ammit']) sprites[k] = { v: { '0000': all[k].v['0000'] }, b: { '0000': all[k].b['0000'] } }
const font = `@font-face{font-family:"Jersey 10";font-weight:400 700;font-display:block;src:url(data:font/woff2;base64,${b64('../menus/fonts/jersey-10-latin-400-normal.woff2')}) format("woff2")}`
const scripts = ['../menus/kit.js', '../war/icons.js', '../war/rules.js', '../turf/fight.js', 'page.js'].map(read)
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>The new look</title>
<link rel="icon" href="data:,">
<style>${[font, read('../menus/shell.css'), read('page.css')].join('\n')}</style></head><body>
<script>globalThis.MANIFEST=${json(JSON.parse(read('../roster/manifest.json')))};globalThis.SPRITES=${json(sprites)};const ART=${json(art)}</script>
${scripts.map((s) => `<script>\n${s}</script>`).join('\n')}
</body></html>
`
writeFileSync(at('index.html'), html)
console.log(`index.html ${(html.length / 1024).toFixed(0)} KB`)
