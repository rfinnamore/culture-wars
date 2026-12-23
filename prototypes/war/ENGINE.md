# War prototype: engine contract

## Contract
`createWar(founders, manifest, seed)` returns `{ state, get, act }`. `founders` is the array from prototypes/roster/founders.json. All randomness comes from one seeded generator kept in the closure; the same seed and the same actions give the same war.

state = {
 day: 1, days: 7, over: false, winner: null | 'me' | 'red' | 'draw',
 tokens: { me: 120, red: 120 }, points: { me: 0, red: 0 },
 creatures: { [id]: { id, species, name, nature, parts, mutation, stats, owner: 'me'|'red'|'wild'|null, price, post: slug|null, plan: [m,m,m]|null, spent: false, rested: 1, known: [null,null,null], hand: null } },
 hubs: { [slug]: { slug, name, biome, owner: 'me'|'red'|null, walls, guard: id|null, open: null|'me'|'red', settled: day } },
 edges: [[a,b]...], fight: null, report: [], tally: { attacks, attacksWon, defences, defencesWon, scouts, guardsBought, guardsLost, moves: { strike, block, trick } } }

- `spent`: its one job today is used. `rested`: first day it can work again; tired means state.day < rested. Losing sets rested = day + 2.
- `known`: moves the other side has scouted in this plan. `hand`: the sorted three moves once a fight has shown them.
- One founder per species, chosen by seed, 16 in all, ids 'w1'..'w16'. Me 4, RED 4, wild 2, market (owner null) 6. Price by rarity: common 50, rare 70, epic 90, crown 120.
- Hubs: london, paris, madrid mine; moscow, istanbul, cairo RED; berlin, rome neutral with a wild guard. Walls 2, neutral 1. Edges: london-paris london-berlin paris-madrid paris-berlin paris-rome madrid-rome berlin-rome berlin-moscow berlin-istanbul rome-istanbul moscow-istanbul rome-cairo istanbul-cairo. RED posts guards at creation. Mine start unposted.
- Bot guard plans: 60% the nature's instinct with one slot changed, 40% any plan. Always a goodPlan.

get = { ready(owner) -> creatures that can attack or scout: not spent or tired, posted or not; postable(owner) -> awake and not posted; safe(slug) -> just changed hands, can't be attacked yet; tired(id); mine(); reach(owner) -> slugs next to that owner's hubs and not theirs, or every hub if it has none; canReach(owner, slug); view(id) -> the creature as my side may see it: for others' creatures plan is null; candidates(id) -> War.PLANS still possible from known and hand }

act(name, ...args) -> { ok: true, message } | { ok: false, error }. State is unchanged on failure. After `over`, or during a fight for anything but move and finish, everything fails.
- post(id, slug, plan): mine, my hub, not tired, goodPlan. Swaps out the present guard; a posted creature leaves its old hub. unpost(id). setPlan(id, plan): clears known and hand.
- wall(slug): 25 Tokens, my hub, at most 3 walls.
- scout(id, slug): ready, reachable, has a guard, nothing known yet. Reveals two random slots. Spends the scout.
- attack(id, slug): ready, reachable, not open. not safe. Spends the attacker, which keeps any post. No guard: the hub opens at once, no points. Otherwise state.fight = { hub, attacker, guard, s: War.begin(attacker, guard, home = guard is not tired), done: false, result: null }.
- move(m): one round against the guard's next planned move. After the third, settle: loser and winner tire as War.result says (rested = day + 2), 1 point to the winner's side unless wild; attacker won: a wall falls. Then the guard's plan is reshuffled into a random order of the same three moves, known cleared, hand set. finish(): clears a finished fight.
- When walls reach 0: open = the attacker's side, the guard loses its post (a wild one becomes owner null and can be bought).
- claim(slug): open === 'me', 60 Tokens; the old owner gets 57. Hub is mine, walls 1, open null.
- buy(id): not mine, not wild. Pays price; the old owner gets floor(95%); price = ceil(price * 1.25). It leaves its post at once, plan, known and hand cleared, spent = true, rested = at least day + 1. Buying a posted one counts guardsBought.
- endDay(): RED's night (below), then points (2 per hub owned), then if day = 7 over and winner, else day + 1, spent cleared, 15 Tokens per hub owned. state.report = what happened tonight.
Errors are short plain sentences a player understands, e.g. "Kraken is tired until day 4.", "You need 20 more Tokens.", "Pick at least two different moves."

## RED's night, as one side-generic function `WarBot.night(war, side)` so a test can play both sides
1. Claim any hub open to it if it can pay. A hub the other side opened and never claimed: take it if reachable and affordable, else it gets a wall back.
2. Up to RED.attacks attacks: an empty hub first (sending its weakest), then the best odds of at least RED.minOdds, counting a posted creature 10 points worse. Moves by exact expected value over get.candidates, with a RED.slip chance of a random one. It never reads the real plan. Claims at once what it opened.
3. Buy at most one creature, keeping 20 Tokens: sometimes a guard on a reachable enemy hub, otherwise the best free fighter.
4. Post on empty hubs, the front first. New plans for all its guards.
5. Walls where somebody stands behind them.
Difficulty lives in the `RED` constant; retune it with strategies.mjs. `tally` counts only the player's side.
report entries: { kind: 'fight'|'raid'|'buy'|'claim'|'wall'|'post', side, text, hub?, attacker?, guard?, rounds?, start?, score?, winner? }. Do not report RED's posts or walls.
`WarBot.chance(war, attackerId, slug)`: estimated chance to win from what that side knows, 0..1, also used by the interface as a hint.

