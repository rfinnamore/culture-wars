# How a real fight runs

_M5.1, 2026-12-24. My design, on paper: no server work yet. The numbers are proposals until M5.2 has simulated them._

**In one line:** pressing Send spends the march, each round has a clock, and if the clock runs out you lose.

## The steps
| Step | What the server does |
|---|---|
| **Start** | In one transaction: checks the march is allowed, takes one march, marks the creature as marched and the territory as fought, and **copies** the guard's plan, stats, head start and wall into the fight |
| **Each round** | Takes only the fight, the round number and the move. Resolves it against the copied plan, stores it, returns that round and starts the next clock |
| **Round 3 tell** | Rolled once, stored, and sent only after round 2 |
| **End** | One transaction: land, creature, wall and rest, all together, exactly once |

## The clock
- **45 seconds a round**, timed by the server, plus 3 seconds for a slow connection. The phone only draws it.
- A fight is at most about two and a half minutes. No march can start in the last 5 minutes before night, so no fight is ever open when night falls.
- The practice season in the tutorial has no clock.

## Leaving
- Closing the app, losing signal or reloading is **not** leaving. Open it again and the fight is there, with the time that is left.
- **A clock that runs out is a loss:** the guard keeps the land and the attacker rests as after any loss. The next request settles it, and a job every minute catches the rest.
- There is no "give up" button and no way to close the window.

## While a fight is open
- One open fight per player.
- The attacking creature, the guard and the territory are locked: no recall, sale, trade, wall or second attack. Otherwise the defender could build a wall after seeing the fight going badly.
- The defender may change their plan; it changes nothing in this fight.

## What the attacker's phone is ever sent
The rounds already played, the guard's habit (public), the round 3 tell, and a Signal Hill look if they used one. **Never the plan**, not even in an error message. Rounds that were never played stay secret.

## Why each rule is there
| Without it | Somebody would |
|---|---|
| The march is spent at the start | open fights to look, and back out of bad ones |
| The plan is copied at the start | change it between rounds |
| The round number goes with the move | double-tap and play two rounds |
| The tell is stored | reload for a second tell, which names the move exactly |
| Leaving is a loss | scout every guard for free |

## Open for M5.2: the friendly shield
Today each territory can be fought **once a day**. With real people, a friend or a second account can attack your land early with their worst creature and lose on purpose. Nobody else can touch it until tomorrow, and your guard scores tonight.

**My recommendation:** one try per attacker per territory per day, and land still changes hands at most once a day. Guards will face more attacks, so `strategies.mjs` has to check the balance first.
