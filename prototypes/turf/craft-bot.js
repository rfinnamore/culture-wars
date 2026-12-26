/* Rivals with a tower: they gather, brew, sell and buy, and fight with TurfBot's brain. Classic script; exports CraftBot. Loading it makes TurfBot.turn use it wherever rules.craft is on. */
(function () {
'use strict'
const TurfBot = globalThis.TurfBot, fight = TurfBot.turn
const FULL = { ...TurfBot.STYLES.me, nerve: 2, floor: -9, walls: false, lures: false } // the bolder brain; potions are used below
const RANK = { common: 0, rare: 1, epic: 2, crown: 3 }

/** gather: none, spare (whoever didn't march or guard) or first (before marching). trade, use and master: whether it does. */
const HABITS = {
  sensible: { gather: 'spare', trade: true, use: true, master: true },
  'gathers first': { gather: 'first', trade: true, use: true, master: true },
  'never gathers': { gather: 'none', trade: true, use: true, master: true },
  'wants variety': { gather: 'spare', trade: true, use: true, master: true, variety: 6 },
  'only the familiar': { gather: 'none', familiar: true, trade: true, use: true, master: true },
  'no tower at all': { gather: 'none', trade: false, use: false, master: false },
  'never trades': { gather: 'spare', trade: false, use: true, master: true },
  'only sells': { gather: 'spare', trade: true, use: false, master: true },
  'masters nothing': { gather: 'spare', trade: true, use: true, master: false },
  'never farms': { gather: 'spare', farm: false, trade: true, use: true, master: true },
  'no forest': { gather: 'spare', forest: false, trade: true, use: true, master: true },
  'no lake': { gather: 'spare', lake: false, trade: true, use: true, master: true },
  'no helper': { gather: 'spare', helper: false, trade: true, use: true, master: true },
  'never experiments': { gather: 'spare', tinker: false, trade: true, use: true, master: true },
  hides: { gather: 'first', trade: true, use: true, master: true, stay: true },
}
for (const m of ['tonic', 'ward', 'lure']) HABITS[`masters ${m}`] = { ...HABITS.sensible, master: m }
const best = (a, b) => RANK[b.tier] - RANK[a.tier] || (a.id < b.id ? -1 : 1)

let g, asks, stats = { tonic: 0, ward: 0, lure: 0, trips: 0, forest: 0, lake: 0, found: 0, tried: 0, sips: 0, helped: 0 }
const prices = new WeakMap() // what each side asks for its goods, for each game
const potions = () => Object.keys(g.state.rules.craft.recipes), recipe = (p) => g.state.rules.craft.recipes[p], bag = (s) => g.state.sides[s].bag, tokens = (s) => g.state.sides[s].tokens
const usual = (good) => g.state.rules.craft.value[good]
const sick = (s) => g.get.owned(s).filter((c) => ['vault', 'guard'].includes(c.place) && g.get.tired(c.id)).sort(best)
const walls = (s) => g.get.land(s).filter((k) => { const l = g.state.land[k]; return l.guard && !l.wall && !l.walled }).sort((a, b) => g.state.creatures[g.state.land[b].guard].legend - g.state.creatures[g.state.land[a].guard].legend)
const wants = (s, p) => (p === 'tonic' ? sick(s).length > 0 : p === 'ward' ? walls(s).length > 0 : g.get.land(s).some((k) => !g.state.land[k].visitor)) && g.state.day < g.state.days
/** The recipe whose materials its own creatures bring; ties go to the dearer potion. */
function mastered(s, h) {
  if (typeof h.master === 'string') return h.master
  const kinds = g.get.owned(s).map((c) => g.get.kind(c.id)); return potions().map((p) => [p, recipe(p).filter((k) => kinds.includes(k)).length * 100 + usual(p)]).sort((a, b) => b[1] - a[1])[0][0]
}
function buy(s, good, cap) { const o = g.state.offers.filter((x) => x.good === good && x.seller !== s && x.price <= cap && x.price <= tokens(s)).sort((a, b) => a.price - b.price)[0]; return !!o && g.play(s, 'take', o.id).ok }
/** Has the potion, brews it, buys it, or buys the one material it lacks. */
function get(s, h, p) {
  if (g.get.have(s, p)) return true
  const lack = () => recipe(p).filter((k) => !bag(s)[k])
  if (h.trade && lack().length) { if (buy(s, p, usual(p) * 1.25)) return true; if (lack().length === 1) buy(s, lack()[0], usual(lack()[0]) * 2) }
  return g.play(s, 'brew', p).ok
}
function use(s, h) {
  if (!h.use) return
  for (const c of sick(s).slice(0, 1)) if (g.state.sides[s].tonicked !== g.state.day && get(s, h, 'tonic') && g.play(s, 'tonic', c.id).ok) { stats.tonic++ }
}
function late(s, h) {
  if (!h.use || g.state.day === g.state.days) return
  for (const k of walls(s).slice(0, 1)) if (g.state.creatures[g.state.land[k].guard].legend >= 2 && get(s, h, 'ward')) { if (g.play(s, 'wall', k).ok) stats.ward++ }
  const spot = g.get.land(s).find((k) => g.state.land[k].guard && !g.state.land[k].visitor); if (spot && get(s, h, 'lure') && g.play(s, 'lure', spot).ok) stats.lure++
}
const SECRETS = ['brave', 'stone', 'renown', 'bloom', 'scent', 'wind'], ALL = (() => { const K = ['quicksilver', 'salt', 'sap', 'sulphur'], out = []; K.forEach((a, i) => K.slice(i).forEach((b, j) => { out.push([a, b]); K.slice(i + j).forEach((c) => out.push([a, b, c])) })); return out })()
const key = (l) => l.slice().sort().join('+'), affords = (s, l) => l.every((k) => l.filter((x) => x === k).length <= bag(s)[k])
/** Once a day it brews something it has found, or now and then tries a mixture it hasn't. */
function tinker(s, h) {
  if (h.tinker === false || g.state.day >= g.state.days) return
  const me = g.state.sides[s], plain = potions().map((p) => key(recipe(p))), known = ALL.filter((l) => me.book[key(l)] && affords(s, l)), fresh = ALL.filter((l) => !(key(l) in me.book) && !plain.includes(key(l)) && affords(s, l))
  if (known.length) g.play(s, 'mix', known[0]); else if (fresh.length && g.random() < 0.5) { g.play(s, 'mix', fresh[Math.floor(g.random() * fresh.length)]); stats.tried++ }
}
/** Who would drink this, or null. */
function drinker(s, what) {
  const own = g.get.owned(s).filter((c) => ['vault', 'guard'].includes(c.place) && !g.get.away(c.id)), awake = own.filter((c) => !g.get.tired(c.id) && !c.marched).sort(best), guards = own.filter((c) => c.place === 'guard').sort((a, b) => b.legend - a.legend)
  if (what === 'brave') return g.state.sides[s].marches ? awake[0] : null
  if (what === 'stone' || what === 'renown') return guards.find((c) => what === 'stone' || c.legend < 5) ?? null
  if (what === 'wind') return own.filter((c) => c.rested > g.state.day).length > 2 ? own[0] : null
  return own.find((c) => c.place === 'vault' && !c.marched) ?? null
}
function sip(s, h) {
  const me = g.state.sides[s]; if (!h.use || h.tinker === false || me.sipped === g.state.day) return
  for (const w of SECRETS) { const c = drinker(s, w); if (!c) continue; if (!me.flasks.some((f) => f.what === w) && h.trade && tokens(s) > 90) buy(s, w, usual(w)); const f = me.flasks.find((x) => x.what === w); if (f && g.play(s, 'sip', c.id, f.id).ok) { stats.sips++; return } }
}
function help(s, h) {
  if (h.helper === false || g.get.helper(s) || g.state.day >= g.state.days || !potions().some((p) => affords(s, recipe(p)))) return
  const c = g.get.owned(s).filter((x) => x.place === 'vault' && !x.marched && !g.get.away(x.id) && g.get.tired(x.id)).sort(best)[0]; if (c && g.play(s, 'help', c.id).ok) stats.helped++
}
function sell(s, h) {
  if (!h.trade) return
  const ask = (asks[s] ??= {}), b = bag(s), main = g.state.sides[s].master
  for (const o of g.state.offers.filter((x) => x.seller === s && x.day < g.state.day)) { ask[o.good] = Math.max(usual(o.good) * 0.5, o.price * 0.85); g.play(s, 'withdraw', o.id) } // unsold: cheaper tomorrow
  if (main) while (recipe(main).every((k) => b[k])) if (!g.play(s, 'brew', main).ok) break
  for (const f of g.state.sides[s].flasks.slice()) if (!h.use || SECRETS.includes(f.what) ? g.state.sides[s].flasks.filter((x) => x.what === f.what).length > 1 || !drinker(s, f.what) : !wants(s, f.what)) g.play(s, 'offer', f.id, Math.round(Math.min(usual(f.what) * 2, ask[f.what] ?? usual(f.what))))
  for (const good of Object.keys(g.state.rules.craft.value)) {
    const keep = potions().includes(good) ? (h.use && wants(s, good) ? 1 : 0) : main && recipe(main).includes(good) ? 1 : 0
    for (let n = b[good]; n > keep; n--) if (!g.play(s, 'offer', good, Math.round(Math.min(usual(good) * 2, ask[good] ?? usual(good)))).ok) break
  }
}
/** Tired creatures go to the lake if it helps, else they farm. Fit ones look for company in the forest while there is room, else they farm. */
function gather(s, h) {
  const home = () => g.get.owned(s).filter((c) => c.place === 'vault' && !c.marched && !g.get.away(c.id)), room = () => g.get.working(s).length < g.get.room
  if (h.lake !== false) for (const c of home().filter((x) => x.rested > g.state.day + 1).sort(best)) if (g.get.pools(s) > 0 && g.play(s, 'rest', c.id).ok) stats.lake++
  if (h.farm !== false) for (const c of home().filter((x) => g.get.tired(x.id)).sort((a, b) => -best(a, b))) if (g.get.trips(s) > 0 && g.play(s, 'gather', c.id).ok) stats.trips++
  for (const c of home().filter((x) => !g.get.tired(x.id)).sort((a, b) => -best(a, b))) {
    if (g.get.trips(s) <= 0) break
    if (h.forest !== false && room()) { if (g.play(s, 'explore', c.id).ok) stats.forest++ } else if (h.farm !== false && g.play(s, 'gather', c.id).ok) stats.trips++
  }
}
function play(s, h) {
  if (h.master && !g.state.sides[s].master) g.play(s, 'master', mastered(s, h))
  const STYLE = (g.state.level === 'easy' && s !== 'me') || g.state.people ? { ...FULL, ...TurfBot.EASY } : FULL
  if (g.state.day < g.state.days && (h.familiar ?? h.gather !== 'none')) g.play(s, 'send')
  if (g.state.day < g.state.days && h.gather === 'first') gather(s, h)
  help(s, h); tinker(s, h); sip(s, h)
  use(s, h)
  if (h.stay) { /* guards only */ const free = () => g.get.land(s).filter((k) => !g.state.land[k].guard); for (const c of g.get.owned(s).filter((x) => x.place === 'vault' && !g.get.away(x.id))) if (free()[0]) g.play(s, 'post', c.id, free()[0]) } else fight(g, s, { ...STYLE, variety: h.variety })
  if (g.state.sides[s].marches > 0 && !h.stay) { use(s, h); fight(g, s, { ...STYLE, variety: h.variety }) }
  if (g.state.day < g.state.days && h.gather === 'spare') gather(s, h)
  late(s, h); sell(s, h)
}

/** One day of one side. habit: a name from HABITS. */
function turn(game, side, habit = 'sensible') {
  if (game.state.over) return
  if (!prices.has(game)) prices.set(game, {})
  g = game; asks = game.state.asks || prices.get(game); play(side, HABITS[habit]) // a shared world keeps them in its state
}
TurfBot.turn = (game, side, style) => (game.state.rules.craft && !style ? turn(game, side) : fight(game, side, style))
globalThis.CraftBot = { turn, HABITS, stats }
})()
