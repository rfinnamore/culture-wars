# The turf war in real time

_M5.2, 2026-12-24. The rules the real game will run. Fights: [FIGHT.md](FIGHT.md). Base rules: [prototypes/turf/RULES.md](../../prototypes/turf/RULES.md). In the prototype engine each rule is a switch
(`ENGINE.md`), off by default, so the published `/turf/` page plays as before. **Not built on the server.**_

**In one line:** a guard has to stand a night before it scores, and a tired creature stays tired for half a day at least.

## The clock
| Rule | Number |
|---|---|
| A game day | one real day. Night falls at 21:00 Toronto time (an admin dial) |
| A season | seven nights |
| Marches | three a day, reset at night, **and never more than three in any 12 hours**. None can start in the last 5 minutes before night |
| A fight | one 3-minute clock for all three rounds. If it runs out, the attacker loses |
| Season start | every side opens with two home guards already standing |
| Rest | ends at a nightfall as in the base rules, and **never less than 12 hours after the march** |
| Legends | start over every season. The best one stays in the creature's history |
| Seats | fixed when a season starts. A rival never leaves in the middle; a newcomer joins the next season |

Without the 12 hours, a player online at night marches just before nightfall and again just after: six marches in ten minutes, and never weak when attacked. Rest alone doesn't stop that, because three other creatures can go; hence the limit on marches too. A Tonic still wakes a creature for a second march.
**Not simulated:** the prototype has no hours.

## Rules that changed
| Rule | Why |
|---|---|
| A guard scores only if it has stood on that land, without a break, since the last nightfall. A new plan keeps it standing; leaving or moving starts again | Posting a minute before night and pulling back after won 45% of seasons against three rivals (fair is 25%). Now 0% |
| Each land can be tried by **two** sides a day, one try each. A hold leaves it open for one more; a capture or a fallen wall closes it | With one try, one friend could lose on purpose and shield the land. It now takes two. A lost clock uses no try unless two rounds were played |
| A guard that holds is not tired, Mandrake included | Otherwise a friend sends Mandrake to tire the guard for you |
| A guard that survives draws a **new plan** from its habit, unless its owner set one during the fight (Ryan) | Knowing a plan took an attacker from 47% to 100% |
| **One Tonic a day, two walls a season** | Tokens carry over (Ryan). See below |

## Computer rivals
They stay until enough people join (Ryan). The server takes each rival's turn at a random time of day, so some move before you log in and some after.
**Enough is six:** free seats are rivals for the whole season, and none leaves in the middle.

## Carried Tokens and creatures
One Tonic a day and two walls a season keep a bank from buying a season outright: without them, 1,000 Tokens won 81% against newcomers. A bank still helps a little, a strong team doesn't. Numbers, and a correction to what this page said first: [ECONOMY.md](ECONOMY.md#correction-a-bank-does-buy-an-edge).

## Being away
Guards keep defending and scoring. Missing days 3 and 4 takes a good player from 35% to 13% on full strength, and from 79% to 69% on easy. Looking every other day keeps 25%. Kept, but watch it with real friends: it may be too harsh.

## Six seats
**Two players start in the Neon Grid, two in the Canopy, one in Geothermal and one in the Dunes.** The Shallows, the Glass Fields and the Hollow belong to nobody: that is where people meet.

| Seat | Starts with | Wins (fair is 16.7%) |
|---|---|---|
| Neon Grid, west | Signal Hill, Switchyard | 13.9% |
| Neon Grid, east | Arclight, Lowtown | 16.6% |
| Geothermal | Blackvent, Ember Coast | 18.1% |
| Canopy, coast | Greywater, High Bough | 16.9% |
| Canopy, inland | Rootway, Thornmere | 15.2% |
| Solar Dunes | Saltgate, Long Noon | 19.4% |

![The six starts](../../prototypes/world/seats.png)

5,000 seasons, everybody playing the same way, ±0.5, on seeds that weren't used to choose the layout.
**The obvious layout lost:** giving the Shallows and the Glass Fields a player each left the Glass Fields with 4% and the Canopy with 28%. Another pair of lands there, all three lands, or free walls did not fix it.
If everybody attacks rivals first, the seats win 14% to 21%. The seat you get is drawn by lot.
**What it costs:** two people share a home region and its four species, so they start as neighbours and rivals.

## Known holes
- **Two helpers** can still shield one land for a day. The admin gauges watch for repeated losing attacks.
- **Two people helping each other** is worth far more than any trade rule can stop: [ECONOMY.md](ECONOMY.md#two-people-helping-each-other). One seat per person is the answer.
- **Marching late in the evening beats marching just after nightfall:** the rest passes while people sleep. The prototype has no hours, so only friends can show how much it matters.
- **The last day is for spoiling:** new land can't score any more, but taking it still costs the leader. Watch whether that feels good.

## For the server (M5.3)
- A guard row needs the time it took its post; night scores only posts older than the last nightfall.
- A fight copies the plan at the start. At the end, draw a new plan only if the owner hasn't saved one since.
- Lost clocks are settled by the next request and by a job every minute; night settles any overdue fight first.
- Item limits and tries are counted in the database, under the same locks as the action.
- Everything else: [SERVER.md](SERVER.md).
