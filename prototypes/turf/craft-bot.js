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
  hides: { gather: 'first', trade: true, use: true, master: true, stay: true },
}
for (const m of ['tonic', 'ward', 'lure']) HABITS[`masters ${m}`] = { ...HABITS.sensible, master: m }
const best = (a, b) => RANK[b.tier] - RANK[a.tier] || (a.id < b.id ? -1 : 1)

let g, asks, stats = { tonic: 0, ward: 0, lure: 0, trips: 0, forest: 0, lake: 0, found: 0 }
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
  if (bag(s)[p]) return true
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
function sell(s, h) {
  if (!h.trade) return
  const ask = (asks[s] ??= {}), b = bag(s), main = g.state.sides[s].master
  for (const o of g.state.offers.filter((x) => x.seller === s && x.day < g.state.day)) { ask[o.good] = Math.max(usual(o.good) * 0.5, o.price * 0.85); g.play(s, 'withdraw', o.id) } // unsold: cheaper tomorrow
  if (main) while (recipe(main).every((k) => b[k])) if (!g.play(s, 'brew', main).ok) break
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
  const STYLE = g.state.level === 'easy' && s !== 'me' ? { ...FULL, ...TurfBot.EASY } : FULL
  if (g.state.day < g.state.days && (h.familiar ?? h.gather !== 'none')) g.play(s, 'send')
  if (g.state.day < g.state.days && h.gather === 'first') gather(s, h)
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
  g = game; asks = prices.get(game); play(side, HABITS[habit])
}
TurfBot.turn = (game, side, style) => (game.state.rules.craft && !style ? turn(game, side) : fight(game, side, style))
globalThis.CraftBot = { turn, HABITS, stats }
})()
