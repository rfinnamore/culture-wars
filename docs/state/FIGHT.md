# How a real fight runs

> **Older page.** The clock, tries and endings the server is built from are in [SERVER.md](SERVER.md). The reasons below still hold.

_M5.1, 2026-12-24. My design, on paper: no server work yet. The numbers are proposals until M5.2 has simulated them._

**In one line:** pressing Send spends the march, each round has a clock, and if the clock runs out you lose.

## The steps
| Step | What the server does |
|---|---|
| **Start** | In one transaction: checks the march is allowed, takes one march, marks the creature as marched and the territory as fought, and **copies** the guard's plan, stats, head start and wall into the fight |
| **Each round** | Takes only the fight, the round number and the move. Resolves it against the copied plan, stores it, returns that round and starts the next clock |
| **Round 3 tell** | Rolled once, stored, and sent only after round 2 |
| **End** | One transaction: land, creature, wall and rest, all together, exactly once |

**A repeat is not a second action.** Sending the same march or the same round again returns the stored answer. A phone that lost the reply just asks again.

## The clock
- **45 seconds a round**, timed by the server, plus 3 seconds for a slow connection. The phone only draws it.
- A fight is at most about two and a half minutes. No march can start in the last 5 minutes before night, so no fight is ever open when night falls.
- The practice season in the tutorial has no clock.

## Leaving
- Closing the app, losing signal or reloading is **not** leaving. Open it again and the fight is there, with the time that is left.
- **A clock that runs out is a loss:** the guard keeps the land and the attacker rests as after any loss. The next request settles it, and a job every minute catches the rest.
- There is no "give up" button and no way to close the window.

## While a fight is open
- One open fight per player. A creature can be in one open fight, as attacker or guard, and the database enforces it (a guard that is free to march could otherwise be in two).
- Moves, the timeout job and nightfall all lock the fight first, then check it is still open. Night settles any overdue fight before it scores.
- The attacking creature, the guard and the territory are locked: no recall, sale, trade, wall or second attack. Otherwise the defender could build a wall after seeing the fight going badly.
- The defender may change their plan; it changes nothing in this fight.

## Other marches
- **Hunting a visitor** is a fight like any other: the visitor is locked and can't leave mid-fight.
- **Unguarded land** changes hands at the start, with no fight and no rest.
- **A Signal Hill look** is stored with its fight and round, so asking twice shows the same move.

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

## Settled in M5.2
_2026-12-24. The rules and the numbers behind them: [REAL-TIME.md](REAL-TIME.md). Where this differs from the page above, this wins._

| Problem | Settled |
|---|---|
| **The friendly shield.** Land could be fought once a day, so a friend could lose on purpose and nobody else could touch it | Two sides may try a land each day. A capture or a fallen wall closes it |
| **A second account buys the plan.** It loses on purpose, sees all three moves, and the main account wins next | Ryan: a guard still standing draws a new plan from its habit, unless its owner set one during the fight |
| **An open fight is a free lock** on the land and the guard until it ends | A fight that times out never closes the land |
| **Mandrake tires a guard that holds,** against "a guard that holds is not tired" | The rule wins. Its card text needs that changed when this goes into the real game |
| **A long dead spot loses the fight** even with repeats handled | One 3-minute clock for the whole fight. This replaces [The clock](#the-clock) above |
