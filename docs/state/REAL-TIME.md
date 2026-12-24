# The turf war in real time

_M5.2, 2026-12-24. The rules the real game will run. Fights: [FIGHT.md](FIGHT.md). Base rules: [prototypes/turf/RULES.md](../../prototypes/turf/RULES.md). In the prototype engine each rule is a switch
(`ENGINE.md`), off by default, so the published `/turf/` page plays as before. **Not built on the server.**_

**In one line:** a guard has to stand a night before it scores, and a tired creature stays tired for half a day at least.

## The clock
| Rule | Number |
|---|---|
| A game day | one real day. Night falls at one fixed hour (an admin dial; the hour itself is not chosen yet) |
| A season | seven nights |
| Marches | three a day, reset at night. None can start in the last 5 minutes before night |
| A fight | one 3-minute clock for all three rounds. If it runs out, the attacker loses |
| Season start | every side opens with two home guards already standing |
| Rest | ends at a nightfall as in the base rules, and **never less than 12 hours after the march** |
| Legends | start over every season. The best one stays in the creature's history |
| Seats | fixed when a season starts. A rival never leaves in the middle; a newcomer joins the next season |

Without the 12 hours, a player online at night marches just before nightfall and again just after: six marches in ten minutes, and never weak when attacked. A Tonic still wakes a creature for a second march.
**Not simulated:** the prototype has no hours.

## Rules that changed
| Rule | Why |
|---|---|
| A guard scores only if it has stood on that land, without a break, since the last nightfall. A new plan keeps it standing; leaving or moving starts again | Posting a minute before night and pulling back after won 45% of seasons against three rivals (fair is 25%). Now 0% |
| Each land can be tried by **two** sides a day, one try each. A hold leaves it open for one more; a capture or a fallen wall closes it | With one try, one friend could lose on purpose and shield the land. It now takes two. A lost clock uses no try |
| A guard that holds is not tired, Mandrake included | Otherwise a friend sends Mandrake to tire the guard for you |
| A guard that survives draws a **new plan** from its habit, unless its owner set one during the fight (Ryan) | Knowing a plan took an attacker from 47% to 100% |
| **One Tonic a day, two walls a season** | Tokens carry over (Ryan). See below |

## Computer rivals
They stay until enough people join (Ryan). The server takes each rival's turn at a random time of day, so some move before you log in and some after.
**Not decided:** how many people is enough, and whether a rival leaves in the middle of a season.

## Carried Tokens and creatures
Each cell is the share of seasons won by one side bringing this from last season, against three newcomers with 60 Tokens, all playing to spend well (`prototypes/turf/carry.mjs`, 200 seasons).

| Brings from last season | No limit on items | With the limits |
|---|---|---|
| nothing | 54% | 50% |
| 200 Tokens | 62% | 51% |
| 500 Tokens | 74% | 53% |
| 1,000 Tokens | 81% | 50% |
| a full team of six strong creatures, no Tokens | 53% | 45% |
| the same team and 1,000 Tokens | 88% | 49% |

With the limits, neither a bank nor a team buys a measurable edge (200 seasons can't see a few points). Rarer creatures rest longer, and legends start over.

**The other fix tried:** items payable only with Tokens earned this season. It also works (53% to 57%) but needs two balances, so the limits are simpler.
**Still open:** nothing yet drains Tokens. A bank of 1,000 ends the season at 532. That is the economy step.

## Being away
Guards keep defending and scoring. Missing days 3 and 4 takes a good player from 35% to 13% on full strength, and from 79% to 69% on easy. Looking every other day keeps 25%. Kept, but watch it with real friends: it may be too harsh.

## Known imbalance
Geothermal wins too little with an identical brain on every side: 14% to 18% (fair is 25%), 22% under the old rules. Of its six starting pairs **ashfall + blackvent** does best, 22%. Use that pair when the server seeds a season (M5.3), and re-measure.

## Known holes, not yet closed
- **Two helpers** can still shield one land for a day. The admin gauges should watch for repeated losing attacks.
- **A second account can feed a main one** by posting guards for it to capture. One candidate: a creature you got for joining goes home instead, if it is captured in your first season. Settle with the trade limits.
- **Seats.** The map has four home starts, and you with five friends need six. Needs a layout and a balance run before the server's tables are designed.

## For the server (M5.3)
- A guard row needs the time it took its post; night scores only posts older than the last nightfall.
- A fight copies the plan at the start. At the end, draw a new plan only if the owner hasn't saved one since.
- Lost clocks are settled by the next request and by a job every minute; night settles any overdue fight first.
- Item limits and tries are counted in the database, under the same locks as the action.
- Creature and Token purchases from other players still need their own limits: next step.
