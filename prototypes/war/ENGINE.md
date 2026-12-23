# War prototype: engine contract

## Contract
`createWar(founders, manifest, seed)` returns `{ state, get, act }`. `founders` is the array from prototypes/roster/founders.json. All randomness comes from one seeded generator kept in the closure; the same seed and the same actions give the same war.

state = {
 day: 1, days: 7, over: false, winner: null | 'me' | 'red' | 'draw',
 tokens: { me: 120, red: 120 }, points: { me: 0, red: 0 },
 creatures: { [id]: { id, species, name, nature, parts, mutation, stats, owner: 'me'|'red'|'wild'|null, price, post: slug|null, plan: [m,m,m]|null, spent: false, rested: 1, known: [null,null,null], hand: null } },
 hubs: { [slug]: { slug, name, biome, owner: 'me'|'red'|null, walls, guard: id|null, open: null|'me'|'red' } },
 edges: [[a,b]...], fight: null, report: [], tally: { attacks, attacksWon, defences, defencesWon, scouts, guardsBought, guardsLost, moves: { strike, block, trick } } }

- `spent`: its one job today is used. `rested`: first day it can work again; tired means state.day < rested. Losing sets rested = day + 2.
- `known`: moves the other side has scouted in this plan. `hand`: the sorted three moves once a fight has shown them.
- One founder per species, chosen by seed, 16 in all, ids 'w1'..'w16'. Me 4, RED 4, wild 2, market (owner null) 6. Price by rarity: common 50, rare 70, epic 90, crown 120.
- Hubs: london, paris, madrid mine; moscow, istanbul, cairo RED; berlin, rome neutral with a wild guard. Walls 2, neutral 1. Edges: london-paris london-berlin paris-madrid paris-berlin paris-rome madrid-rome berlin-rome berlin-moscow berlin-istanbul rome-istanbul moscow-istanbul rome-cairo istanbul-cairo. RED posts guards at creation. Mine start unposted.
- Bot guard plans: 60% the nature's instinct with one slot changed, 40% any plan. Always a goodPlan.

get = { ready(owner) -> creatures that are not posted, spent or tired; tired(id); mine(); reach(owner) -> slugs next to that owner's hubs and not theirs; canReach(owner, slug); view(id) -> the creature as my side may see it: for others' creatures plan is null; candidates(id) -> War.PLANS still possible from known and hand }

act(name, ...args) -> { ok: true, message } | { ok: false, error }. State is unchanged on failure. After `over`, or during a fight for anything but move and finish, everything fails.
- post(id, slug, plan): mine, my hub, ready, goodPlan. Swaps out the present guard. unpost(id). setPlan(id, plan): clears known and hand.
- wall(slug): 25 Tokens, my hub, at most 3 walls.
- scout(id, slug): ready, reachable, has a guard, fewer than 2 known. Reveals one random unknown slot. Spends the scout.
- attack(id, slug): ready, reachable, not open. Spends the attacker. No guard: a wall falls, no points. Otherwise state.fight = { hub, attacker, guard, s: War.begin(attacker, guard, home = guard is not tired), done: false, result: null }.
- move(m): one round against the guard's next planned move. After the third, settle: loser and winner tire as War.result says (rested = day + 2), 1 point to the winner's side unless wild; attacker won: a wall falls. Then the guard's plan is reshuffled into a random order of the same three moves, known cleared, hand set. finish(): clears a finished fight.
- When walls reach 0: open = the attacker's side, the guard loses its post (a wild one becomes owner null and can be bought).
- claim(slug): open === 'me', 60 Tokens; the old owner gets 57. Hub is mine, walls 1, open null.
- buy(id): not mine, not wild. Pays price; the old owner gets floor(95%); price = ceil(price * 1.25). It leaves its post at once, plan, known and hand cleared, spent = true. Buying a posted one counts guardsBought.
- endDay(): RED's night (below), then points (2 per hub owned), then if day = 7 over and winner, else day + 1, spent cleared, 15 Tokens per hub owned. state.report = what happened tonight.
Errors are short plain sentences a player understands, e.g. "Kraken is tired until day 4.", "You need 20 more Tokens.", "Pick at least two different moves."

## RED's night, as one side-generic function `WarBot.night(war, side)` so a test can play both sides
1. Claim any hub open to it if it can pay. A hub still open to the other side and unclaimed: claim it if reachable and affordable, otherwise the owner keeps it and gets 1 wall back.
2. Buy at most one creature, keeping 40 Tokens: one third of the time a guard on a reachable enemy hub, otherwise the free creature with the highest price if it owns fewer than 6.
3. Post ready creatures on unguarded hubs, those next to the enemy first, while keeping at least one free to attack. New plans for all its guards.
4. Add a wall where walls are 0 or 1 and it keeps 60 Tokens after paying.
5. Up to 2 attacks with ready creatures: the target and attacker with the best estimated chance, skipping anything under 40%. It fights through the same rules, choosing each move by exact expected value over get.candidates of the guard (instinct-like plans weigh three times as much), with a 15% chance of a random move. It never reads the real plan.
report entries: { kind: 'fight'|'raid'|'buy'|'claim'|'wall'|'post', side, text, hub?, attacker?, guard?, rounds?, start?, score?, winner? }. Do not report RED's posts or walls.
`WarBot.chance(war, attackerId, slug)`: estimated chance to win from what that side knows, 0..1, also used by the interface as a hint.

