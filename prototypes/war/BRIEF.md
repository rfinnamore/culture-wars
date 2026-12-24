# War prototype

QUESTION:   Is picking, reading and wearing down a guard fun enough that you start a second season unasked?
CORE VERB:  Attack a guarded hub: choose who goes in, then out-read three hidden moves.
THROWAWAY:  yes. Nothing in the real game imports this.
KEEP IF:    you start another season without being asked, and can name one fight or theft you remember.
KILL IF:    one creature or one move answers everything, or you win by buying guards instead of fighting.
RESULT:     2026-12-23 retune. Ryan: "feels a little arbitrary at the moment but its a good start". Replaced by the turf war (docs/state/CORE-LOOP.md), which keeps these types and fights.

## Types: eight domains
Every creature has two. Its first powers **Strike**, its second powers **Trick**, and both count when it is hit. Block has no domain.

| Domain | Beats | Loses to |
|---|---|---|
| Flame | Root, Dream | Deep, Storm |
| Deep | Flame, War | Root, Storm |
| Root | Deep, Law | Flame, Hunger |
| Storm | Flame, Deep | Law, War |
| Hunger | Root, War | Law, Dream |
| Law | Hunger, Storm | Root, Dream |
| Dream | Law, Hunger | Flame, War |
| War | Dream, Storm | Deep, Hunger |

No two species share a pair, and each has a **myth**: one rule only it has. Both live in `rules.js`; this table is copied from it.

| Species | Strike | Trick | Myth |
|---|---|---|---|
| Omen | Dream | Flame | **Foretold.** It sees strong hits coming, so they only count as normal. |
| Ophan | Law | Storm | **Eyes all round.** When both pick the same move, it always wins the round, by at least 3. |
| Filament | Flame | Storm | **Power surge.** Its first win scores half again. |
| Talaria | Storm | Deep | **Already gone.** It starts 2 points further ahead, and losing never tires it. |
| Lerna | War | Root | **Two more heads.** After losing a round, its next win scores half again. |
| Hart | Root | Dream | **Never caught.** No single round can score more than 12 against it. |
| Mandrake | Root | Deep | **The scream.** If it loses the fight, the winner is tired too. |
| Gaja | Law | Root | **Obstacle.** The first round it loses scores a third less. |
| Seraph | Flame | Law | **Burning coal.** All its strong hits count double. |
| Fafnir | Hunger | Flame | **Compound interest.** Each round it wins adds 4 to its next win. |
| Kraken | Deep | War | **Drag under.** Winning the last round scores half again. |
| Ananta | Deep | Dream | **Endless.** It starts 3 points further ahead. |
| Sphinx | Dream | Hunger | **Answer me.** A move you repeat scores half against it. |
| Ammit | Hunger | Law | **Weighed.** When it’s behind, its wins score 3 more. |
| Sirocco | Storm | War | **Dry season.** Block scores half against it. |
| Ares | War | Hunger | **Front foot.** Its Strikes score 4 more. |

## The fight
Three rounds. Strike beats Trick, Trick beats Block, Block beats Strike. The winner scores double its stat, more or less by domain.
Same move: the better one scores the difference. Nerve is the head start, and a guard at home starts 9 further ahead unless it is tired. A tie holds the hub.
The guard's three moves are set in advance, never all the same. The attacker chooses one round at a time.

What you can read: the guard's **habit** (from its nature; it usually changes one move), what a **scout** saw (two of the three), and after
any fight the **same three moves in a new order**. The screen says so when only one or two moves are still possible.

## The war
Eight hubs, seven days, one creature of each species. Each day a creature may **attack or scout once**. It may also **guard one hub**, and a guard
can still attack. **Losing tires it** for the rest of today and all of tomorrow: it can't act, and if it guards, it defends without the home edge.
Each win knocks down a wall. At no walls, or at once if nobody is guarding, the winner may claim the hub for 60 Tokens. A hub that changes hands
can't be attacked until its new owner has had a turn. A side with no hubs may attack anywhere. Hubs pay 2 points and 15 Tokens a day, each fight
won 1 point. Anyone's creature can be bought, guards included; it leaves its post at once and arrives the next day.

## Balance
`node prototypes/war/balance.mjs` solves all 256 matchups with near-perfect play on both sides. The attacker wins 44%. No matchup is a sure thing
(17% to 74%), none has one opening that is nearly always right, and species run 46% to 56% except Mandrake at 42%, whose myth costs its killer a day.

`node prototypes/war/strategies.mjs` plays 200 wars per approach against RED:

| Approach | Wins |
|---|---|
| Random everything | 0% |
| Good matchups, random moves | 7% |
| Good matchups, reads the guard | 80% |
| The same, plus one scout a day | 76% |
| The same, but never guards home | 4% |
| Buys every guard it can, random moves | 0% |
| Buys guards, good matchups, reads | 31% |

Reading the guard is what wins. Buying guards is a tool, not a shortcut. Scouting roughly pays for itself.
**Watch for:** RED may be too hard for a first war, and losing sides fall far behind (about 40 to 70 points).

## What it does not test
Real opponents, real time, seasons longer than a sitting, or the live economy. War points are never Tokens.
