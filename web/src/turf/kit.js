// Shared pieces for every turf war screen: cards, rows, buttons, painted places. Drawn as in prototypes/turf/ui/kit.js, fed by the server.
import { left, when } from './words.ts'

const { h, sprite, tok } = Kit
const img = (name, cls) => h('img', { src: ART[name], alt: '', class: cls, draggable: 'false' })
const species = (c) => MANIFEST.species[c.species], nature = (c) => MANIFEST.natures.find((n) => n.key === c.nature)
const place = (key) => WORLD.territories.find((t) => t.key === key), landName = (key) => place(key).name

// Pixel drawings: one letter per pixel, coloured by INK.
const INK = { k: '#0d0a1a', w: '#fffdf0', d: '#ddd2c8', c: '#a0949b', b: '#645a70', g: '#ffd65a', o: '#ff8a2b', r: '#d8404a', p: '#b9a9df', v: '#4b4179', n: '#74bb4c', f: '#1d5434', i: '#50e6f2', B: '#4490d0', D: '#1d3273', O: '#96602f' }
const DRAWN = {
  strike: '.........kkk|........kwdk|.......kwdk.|......kwdk..|.....kwdk...|.k..kwdk....|kgkkwdk.....|.kgkdk......|..kgk.......|.kOkgk......|kOk..k......|kk..........',
  block: 'kkkkkkkkkkkk|kwwwwwBBBBBk|kwBBBBBBBBDk|kwBBggggBBDk|kwBBgwogBBDk|kwBBggogBBDk|kwBBBggBBBDk|.kBBBBBBBDk.|.kBBBBBBDDk.|..kBBBBDDk..|...kBBDDk...|....kkkk....',
  trick: '............|.kkkkkkkkkk.|kpwwpppppppk|kpwppppppppk|kpkkkppkkkpk|kkgggkkgggkk|kpkkkppkkkpk|kppppppppppk|.kpprppppvk.|..kpprrrvk..|...kppvvk...|....kkkk....',
  visitor: '..kkkkkkk..|.kgggggggk.|kgggkkkgggk|kgggkkkgggk|kgggkkkgggk|kgggkkkgggk|kggggggggok|kgggkkkgook|.kggkkkook.|..kooooook.|...kookkk..|....kk.....',
  wall: 'kkkkkkkkkkkk|kddckdddckdk|kccbkcccbkck|kkkkkkkkkkkk|kdkdddckdddk|kckcccbkccck|kkkkkkkkkkkk|kddckdddckdk|kccbkcccbkck|kkkkkkkkkkkk',
  lure: '....kkkk....|...kgggok...|...kgwgok...|....kgok....|..kkkggkkk..|.kwigggiBBk.|.kiiigiiBBk.|.kiiiiiiBBk.|.kiirriiBBk.|.kiirriiBBk.|..kiiiiBBk..|...kkkkkk...',
  tonic: '....kkkk....|....kOOk....|....kddk....|....kwdk....|...kwnnfk...|..kwnnnnfk..|.kwnnwnnnfk.|.knnnnnnnfk.|.knnwnnnnfk.|.knnnnnnffk.|..kffffffk..|...kkkkkk...',
  moon: '....kkkk....|..kkgggk....|.kggggk.....|.kgwgk......|kggggk......|kggggk......|kgggggk....k|kggggggkkkgk|.kggggggggk.|.koggggggok.|..kkoooookk.|....kkkkk...'
}
const pixels = (rows, size) => {
  const w = Math.max(...rows.map((r) => r.length)), cv = h('canvas', { width: w, height: rows.length, 'aria-hidden': 'true', style: `width:${w * size}px;height:${rows.length * size}px;flex:none` }), c = cv.getContext('2d')
  rows.forEach((r, y) => [...r].forEach((p, x) => { if (INK[p]) { c.fillStyle = INK[p]; c.fillRect(x, y, 1, 1) } }))
  return cv
}
/** strike, block, trick, visitor, wall, lure, tonic, moon. Decorative: print the word beside it. zoom = CSS pixels per drawn pixel. */
const icon = (name, zoom = 2) => pixels(DRAWN[name].split('|'), zoom)
/** The same drawing as rows of letters, for painting on the map canvas with UI.INK. */
const rows = (name) => DRAWN[name].split('|')

// Sides: 'me' and five others, people or rivals. Which banner each one flies is decided in model.ts.
const sides = () => App.game.state.SIDES, ownerKey = (side) => App.game.state.sides[side]?.banner ?? 'you', owner = (side) => WORLD.owners[ownerKey(side)]
const who = (side) => App.game.state.sides[side]?.name ?? 'Nobody'
// Times, in the player's own time zone.
const until = (at) => when(at, App.game.now()), nightIn = () => { const { due } = App.game.state; return due === null ? '' : due <= App.game.now() ? 'now' : `in ${left(due - App.game.now())}` }
const flag = (side, zoom = 2) => {
  const o = owner(side), art = o.banner[0], pal = { k: '#0d0a1a', w: '#fffdf0', a: o.colour, b: o.dark }
  const cv = h('canvas', { width: art[0].length, height: art.length, 'aria-hidden': 'true', style: `width:${art[0].length * zoom}px;height:${art.length * zoom}px;flex:none` }), c = cv.getContext('2d')
  art.forEach((r, y) => [...r].forEach((p, x) => { if (pal[p]) { c.fillStyle = pal[p]; c.fillRect(x, y, 1, 1) } }))
  return cv
}

// Words used on more than one screen.
const MOVE = { strike: 'Strike', block: 'Block', trick: 'Trick' }, LOSES = { strike: 'trick', trick: 'block', block: 'strike' } // each move beats this one
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`, tens = (p) => Math.max(0, Math.min(10, Math.round(p * 10)))
/** "wins about 7 times in 10" */
const chance = (p) => (p >= 0.97 ? 'almost always wins' : p <= 0.03 ? 'almost never wins' : `wins about ${tens(p)} ${tens(p) === 1 ? 'time' : 'times'} in 10`)
/** Points a side's guards score tonight if nobody takes them. A guard posted today has to stand a night first. Everybody can see this. */
const tonight = (side) => App.game.get.land(side).reduce((n, k) => { const g = App.game.state.land[k].guard; return n + (g && App.game.get.standing(g) ? (App.game.get.fits(g, k) ? App.game.state.creatures[g].legend : 1) : 0) }, 0)
/** What a creature is doing, in one or two short lines. */
const doing = (c) => {
  const tired = App.game.get.tired(c.id)
  if (c.place === 'guard') return tired ? ['Tired guard', landName(c.at)] : ['Guarding', landName(c.at)]
  if (c.place === 'display') return ['On display']
  if (c.place === 'listed') return ['For sale', `${c.price} Tokens`]
  if (tired) return ['Tired until', until(c.rested)]
  const busy = App.game.get.why(c.id)
  return busy === 'fighting' ? ['Fighting'] : busy ? ['Ready', 'tomorrow'] : ['Ready']
}

const type = (key, label) => h('span', {}, WarIcons.icon(key, 24), `${label} ${WarIcons.NAMES[key]}`)
/** The whole card. Three CSS pixels to a drawn one, 336 px wide (280 on very small phones). zoom: smaller where a whole card must fit the screen. */
function card(c, zoom) {
  const sp = species(c), n = nature(c), T = Fight.TIERS[c.tier], myth = Fight.myth(c.species), most = T.legend + 3, [strike, trick] = War.SPECIES[c.species].domains
  const style = zoom ? `--s:${zoom}` : undefined
  zoom ||= innerWidth < 360 ? 2.5 : 3
  return h('article', { class: `card ${sp.biome}`, style, 'aria-label': `${sp.name}, ${T.name}` },
    img(`card-${sp.biome}`, 'art'), img(`crest-${c.tier}`, 'crest'), h('div', { class: 'title' }, sp.name), h('div', { class: 'who' }, sprite(c, 64 * zoom, true)),
    h('div', { class: 'shelf' }, h('span', {}, `“${c.name}”`), h('span', {}, `${T.name} · ${n.name}`)),
    h('div', { class: 'slab' }, h('div', { class: 'types' }, type(strike, 'Strike'), type(trick, 'Trick')),
      h('dl', { class: 'nums' }, MANIFEST.stats.map((s, i) => h('div', { class: c.stats[i] > sp.stats[i] ? 'up' : '' }, h('dt', {}, s.name), h('dd', {}, c.stats[i])))),
      h('p', { class: 'myth' }, h('b', {}, `${myth.name}. `), myth.text)),
    h('div', { class: 'pips', role: 'img', 'aria-label': `Legend ${c.legend} of ${most}` }, Array.from({ length: most }, (_, i) => img(i < c.legend ? 'legend-on' : 'legend-off'))))
}
/** A creature fills its window, on whole screen pixels: 64 px on a phone with three to the point, 72 with two. */
const tileSize = () => { const d = globalThis.devicePixelRatio || 1; return (48 * Math.max(1, Math.round((4 / 3) * d))) / d }
/** The card at a third of the size, as a button. state = one or two short lines, else what it is doing. */
function tile(c, { state, key, onclick, chosen, grey, still } = {}) {
  const sp = species(c), lines = state || doing(c)
  return h('button', { type: 'button', class: `card small ${sp.biome} ${grey ? 'tired' : ''} ${chosen ? 'chosen' : ''}`, 'data-key': key, onclick, 'aria-label': `${sp.name}, ${Fight.TIERS[c.tier].name}. ${lines.join(' ')}`, 'aria-pressed': chosen === undefined ? undefined : String(!!chosen) },
    img(`card-${sp.biome}`, 'art'), img(`crest-${c.tier}`, 'crest'), h('span', { class: 'title' }, sp.name), h('span', { class: 'who' }, sprite(c, tileSize(), !grey && !still)), h('span', { class: 'state' }, lines.map((x) => h('span', {}, x))))
}
/** A creature as one line of a list. With onclick it is a button. right = anything for the right edge. */
function row(c, { note, right, key, onclick, chosen, grey } = {}) {
  const sp = species(c)
  return h(onclick ? 'button' : 'div', { type: onclick && 'button', class: `crow ${sp.biome} ${chosen ? 'chosen' : ''} ${grey ? 'grey' : ''}`, 'data-key': key, onclick, 'aria-pressed': chosen === undefined ? undefined : String(!!chosen) },
    h('span', { class: 'pic' }, sprite(c, 48)), h('span', { class: 'grow' }, h('b', {}, sp.name), h('small', {}, note || `${Fight.TIERS[c.tier].name} · ${c.name}`)), right && h('span', { class: 'end' }, right))
}

/** Main button. kind: gold (the one thing to do), steel, stone. note = a short second line, such as why it is disabled. */
const button = (label, { kind = 'steel', key, onclick, disabled, note } = {}) => h('button', { type: 'button', class: `lbtn ${kind}`, 'data-key': key, onclick, disabled: !!disabled }, h('span', {}, label, note && h('small', {}, note)))
/** A plain dark panel for lists and facts. */
const box = (title, ...kids) => h('section', { class: 'box' }, title && h('h3', {}, title), kids)
const odds = (p) => h('div', { class: 'odds', 'aria-hidden': 'true' }, Array.from({ length: 10 }, (_, i) => h('i', { class: i < tens(p) ? 'on' : '' })))
/** A painted place with creatures standing in it. at 'right' leaves the landmark in view on the left; 'middle' keeps it between two fighters. */
const view = (key, { left, right, sign = landName(key), at = left ? 'middle' : 'right' } = {}) => h('div', { class: `view at-${at}`, style: `background-image:url(${ART[`scene-${key}`]})` },
  sign && h('div', { class: 'sign' }, sign), left && h('div', { class: 'stand left' }, sprite(left, 144, true)), right && h('div', { class: 'stand right' }, sprite(right, 144, true)))
/** A guard's three moves in order. */
const plan = (moves) => h('span', { class: 'plan', role: 'img', 'aria-label': moves.map((m) => MOVE[m]).join(', then ') }, moves.map((m) => icon(m, 2)))
/** A hint. It stays away once dismissed. */
const tip = (id, text) => (App.seen(id) ? null : h('div', { class: 'tip' }, h('p', {}, text), h('button', { type: 'button', class: 'x', 'data-key': `tip:${id}`, 'aria-label': 'Got it', onclick: () => { App.saw(id); App.render() } }, 'Got it')))

globalThis.UI = { h, sprite, tok, img, icon, rows, INK, sides, owner, ownerKey, who, until, nightIn, flag, species, nature, place, landName, MOVE, LOSES, plural, tens, chance, tonight, doing, card, tile, row, button, box, odds, view, plan, tip }
