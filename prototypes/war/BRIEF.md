# War prototype

QUESTION:   Is picking, reading and wearing down a guard fun enough that you start a second season unasked?
CORE VERB:  Attack a guarded hub: choose who goes in, then out-read three hidden moves.
THROWAWAY:  yes. Nothing in the real game imports this.
KEEP IF:    you start another season without being asked, and can name one fight or theft you remember.
KILL IF:    one creature or one move answers everything, or you win by buying guards instead of fighting.
RESULT:     pending Ryan's playtest.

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

No two species share a pair, and each has a **myth**: one rule only it has. Both live in `rules.js`.

## The fight
Three rounds. Strike beats Trick, Trick beats Block, Block beats Strike. The winner scores double its stat, more or less by domain.
Same move: the better one scores the difference. Nerve is the head start, and a guard at home starts 6 further ahead. A tie holds the hub.
The guard's three moves are set in advance, never all the same. The attacker chooses one round at a time.
After a fight the guard keeps the same three moves in a new order, so a second attacker knows what is coming but not when.

## The war
Eight hubs, seven days, one of each species. A creature does one job a day: guard, attack or scout. Losing tires it for the rest of today
and all of tomorrow. A tired guard still fights, without the home edge. Each win knocks down a wall; at no walls the winner may claim the
hub for 60 Tokens. Hubs pay 2 points and 15 Tokens a day, each fight won 1 point. Anyone's creature can be bought, guards included; it changes
sides at once and starts work the next day.

## Balance
`node prototypes/war/balance.mjs` solves all 256 matchups with near-perfect play on both sides. Today: no sure wins, matchups from about 13% to 80%,
species 47% to 56% overall except Mandrake at 42%, whose myth costs its killer a day.

## What it does not test
Real opponents, real time, seasons longer than a sitting, or the live economy. War points are never Tokens.
