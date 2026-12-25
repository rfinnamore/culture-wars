# Economy, trade limits and dials

_M5.2, 2026-12-24. For six seats and the real-time rules in [REAL-TIME.md](REAL-TIME.md). Every share below comes from `prototypes/turf/lab.mjs`: everybody plays the same way unless the row says otherwise, "me" sits in every home in turn, and ± is one standard error. **Nothing here is built on the server.**_

**In one line:** Tokens stop piling up once a creature you have no room for pays nothing, and trading barely matters next to two people simply helping each other.

"Me" wins about 19% with the same play as everybody else, not 16.7%, because of the prototype's turn order. **Compare every row with 19%.**

## Tokens
Eight seasons in a row, everybody spending well and keeping what is left.

| Rule tried | Left at the end of a season | Nights of income unspent | Players above three nights |
|---|---|---|---|
| as it was | 82 | 2.1 | 16% |
| **a creature you have no room for pays nothing** | **66** | **1.7** | **5%** |
| walls cost 10 more per extra land | 81 | 2.1 | 15% |
| 8 Tokens a land instead of 10 | 73 | 2.3 | 21% |
| the first and the wall price | 65 | 1.7 | 4% |

- **Chosen: the first one alone.** The target was under three nights. A dearer wall adds nothing, and lower pay makes everybody poorer without making them spend.
- **Savings don't grow from season to season:** the average stays at 64 to 67, and nine in ten end under 120. Players who hardly shop end at 77.
- Six seats did much of this by themselves: less land each, so 39 Tokens a night instead of 55.
- **Looks for sale aren't needed** to drain Tokens. They leave the Alpha.

### Correction: a bank does buy an edge
REAL-TIME.md first said carried Tokens buy nothing. That test let only one player shop well. On the fair bench, with the item limits on:

| Brings from last season | Wins |
|---|---|
| nothing | 19.1% ± 0.9 |
| 300 Tokens | 22.1% ± 1.3 |
| 1,000 Tokens | 26.2% ± 1.0 |
| 1,000 Tokens, one purchase a day | 24.8% ± 1.0 |
| two Crowns and an Epic instead of three Commons | 13.1% ± 1.1 (they rest longer) |

It stays as Ryan chose. Somebody who buys nothing at all could save about 330 in a season, but hardly shopping costs more wins (13.8% against 19%) than 300 Tokens buy back. If banks do grow, the gauges show it, and the dial for Tokens carried over is the fix.

## Which habits win
| Me, against five who spend well | Wins |
|---|---|
| **goes for rivals' land first** | **24.4%** |
| the same as everybody | 19% |
| goes for the leader first | 17.3% |
| best odds anywhere | 16.9% |
| plays well, hardly shops | 13.8% |
| away two days / plays every other day | 9.7% / 10.3% |
| attacks only the leader | 7.9% |
| only wild land / never marches / only hunts | 5.4% / 1.9% / 0.4% |

1,000 seasons each, ± 1.4 or less.

- **The attack-the-leader worry is gone.** It looked strong because the others were dull.
- **Attacking rivals is the best play we know.** Our careful bot falls to 5% against five attackers, a bolder one manages 15%. That is the game Ryan asked for, so no rule changes. The server's rivals need a bolder brain than today's.
- **It is a rough game.** If all six play that way, 37% of players lose all their land at some point and 15% end with none. Watch this first with friends. Waking the creatures of somebody with no land was tried and changed nothing.

## Two people helping each other
Seat two plays for me and not for itself.

| Seat two | I win |
|---|---|
| plays for itself | 19% |
| never plays | 22.8% ± 1.5 |
| is a friend who never attacks me | 26.1% ± 1.6 |
| sells me its best and buys my worst (any range tried) | 28% to 29% ± 1.6 |
| leaves its land empty for me and raids my rivals | 35.0% ± 1.7 |
| posts creatures for me and tells me their plans | 36.9% ± 1.7 |
| does all of it, without / with a market | 39.8% / 37.3% ± 1.7 |

- **The market is not the hole.** Its limits change nothing we can measure, so they can stay simple.
- **Limiting attacks on one player to one or two a day doesn't help,** and with one a day giving land away pays more (42.6%). Not used.
- **No rule in the game closes this.** A person with two seats doubles their chances. So the answer is who gets a seat: in the private Alpha Ryan names each player, one seat per person. **Open sign-up needs a better answer first.** That is a condition for anything after M7.

## Exchange and trades
| Rule | Number |
|---|---|
| Who | only the six in your season, and only while it runs |
| Price of a listing | 80% to 125% of the usual price for its rarity (60, 110, 180, 300). The usual price is fixed, because six people are too few to set one |
| Fee | 5%, destroyed |
| Buying from players | two a season each. The market's own creatures don't count |
| A bought or traded creature | can't march, be listed or be traded until the next night; its legend starts over |
| Trades | one creature for one, same rarity, **two a season each**, no Tokens. You can only ask for a creature on display, because that is all you can see. An offer can't be changed, only replaced, so both people always agree to the same thing |
| Never for sale or trade | a guard, a tired creature, one in a fight, and **any creature you were given** |

**Given creatures** are starters, top-ups and rescues. They can't be sold or traded, ever; otherwise selling four and being topped up with four new ones each season pays. If somebody captures one, it is an ordinary creature from then on.
The trade numbers are my choice, not a measurement: the table above says they matter little.

## Dials
The table refuses a value outside its limits. A change is announced and **starts with the next season**, never in the middle of one. Emergency brakes are separate and work at once.

| Dial | Now | Lowest | Highest |
|---|---|---|---|
| Tokens a land pays | 10 | 5 | 15 |
| Tokens to start with | 60 | 0 | 120 |
| Lure / Tonic / Wall | 30 / 40 / 50 | 10 / 20 / 25 | 100 / 120 / 150 |
| Tonics a day / walls a season | 1 / 2 | 0 / 0 | 2 / 4 |
| Usual price by rarity | 60, 110, 180, 300 | half | double |
| Listing range | 80% to 125% | 50% | 150% |
| Exchange fee | 5% | 2% | 20% |
| Purchases from players / trades a season | 2 / 2 | 0 | 5 |
| Tokens carried over | all | none | all |
| Rare or better in the wild | 38% | 20% | 50% |
| Night falls | 21:00 Toronto | any hour | |

**Not dials, because the fights and the balance were measured with them:** marches a day, rest, the two tries, legends, head starts, the length of a season, a fight's clock.

## Not simulated
Real hours and people logging in together, the limit of three marches in 12 hours, rescues beyond a count (one player in 75 needs one), Founders in the wild, rivals buying from players, several second accounts at once, and people talking to each other. The first season answers those.

## People against the server's rivals
_M5.3, 2026-12-25. Whole seasons on the real database functions, one person and five rivals, everybody moving once a day in a random order. `scripts/turf-odds.ts`; 60 to 100 seasons a row, so give or take 5 to 6 points._

| Person | Rivals | Wins (fair is 17%) | Last | Points, against the winner's | Under 5 points | Days without land |
|---|---|---|---|---|---|---|
| plays well, every day | take what is easiest | 25% | 8% | 33 v 56 | 3% | 0.1 of 7 |
| casual: guesses half the rounds, misses a day | take what is easiest | 3% | 53% | 12 v 60 | 50% | 2.4 |
| casual | the same, two marches a day | 2% | 50% | 15 v 71 | 38% | 2.0 |
| **casual** | **go for the leader (chosen)** | **5%** | **46%** | **18 v 47** | **12%** | **1.1** |
| plays well | go for the leader (chosen) | 28% | 3% | 31 v 44 | 2% | 0.4 |

- **Weaker rivals don't help a weak player,** because the strongest rival then runs away with it. Who they attack matters more than how well they play.
- A casual player still comes last nearly half the time against five rivals. With friends in the seats there are fewer of them. If it still stings, `slip` in `brain.js` is the next dial.
