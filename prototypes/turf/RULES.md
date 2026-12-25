# Turf war: the rules under test

_Draft for the prototype, 2026-12-24. Direction from [CORE-LOOP.md](../../docs/state/CORE-LOOP.md); every number here is mine and meant to be tuned._

**In one line:** land calls creatures, creatures take land, and your best creature only counts when you risk it.

## The season
Four sides, seven days, 24 territories. Each side starts in its own home region with two territories, four creatures (three Common, one Rare) and 60 Tokens.
Everything else is wild. Most points after the seventh night wins.

## A day
You act, then the three rivals act in a random order, then night falls and guards score.

**Marches: three a day.** A march sends one awake creature at one target next to your land by border, bridge or ferry:
- **Attack a territory.** Beat its guard and you take the land *and keep the guard*. If nobody is guarding, you walk in without a fight, and nobody gets tired.
- **Hunt a visitor.** Wild creatures turn up for two nights on land of their own habitat, and everyone can see them. Beat one, on your land or next to it, and it is yours.

Each creature marches at most once a day (a Tonic buys a second march). Each territory, and each visitor, can be fought once a day, so land changes hands at most once a day.
The real game has six seats, plays in real time and differs in places: [REAL-TIME.md](../../docs/state/REAL-TIME.md), [ECONOMY.md](../../docs/state/ECONOMY.md).
A side with no land may march anywhere.

**Everything else is free and unlimited:** move creatures between Vault, guard and display, set a guard's three hidden moves, buy, list, use items.

## Where a creature can be
| Place | Safe? | What it does |
|---|---|---|
| Vault | yes | can march |
| Guarding | **no: whoever takes the land keeps it** | scores every night, and can still march |
| Display, three spots | yes | nothing; it is for show |

You can own six working creatures (Vault and guarding) and three on display. One you win when the working places are full goes on display; if that is full too, the exchange takes it
and you get half its price.

## Marching tires
| | Common | Rare, Epic | Crown |
|---|---|---|---|
| After a march it wins | ready tomorrow | misses a day | misses two |
| After a march it loses | misses a day | misses two | misses three |
| A guard that holds | not tired | not tired | not tired |

A tired creature can't march. It can guard, badly. A guard that marches is tired tonight, so its land is weaker until it is ready.

## Fights
Three rounds of Strike, Block and Trick with types and one myth per species, as in the war prototype. The guard's three moves are set in advance and are never all the same.
You see its habit from its nature. Before the last round it gives itself away: one move it will *not* make, and that never lies.
| Guard | Starts ahead by | A skilled attacker wins |
|---|---|---|
| Fresh, in its own habitat | 18 | about 53% |
| Fresh, anywhere else | 12 | about 65% |
| Wild | 8 | about 73% |
| Tired | 6 | about 76% |

A Crown beats a Common of its own species about 62% of the time.

## Points
Every night each guard scores. In its own habitat it scores its **legend**, then the legend grows by 1 if it is awake. Elsewhere it scores 1. Unguarded land scores nothing.

| | Common | Rare | Epic | Crown |
|---|---|---|---|---|
| Legend starts at | 1 | 2 | 3 | 4 |
| and grows to | 4 | 5 | 6 | 7 |

Legend never makes a creature stronger. **It starts over when the creature is captured or sold:** you can steal the creature, not what it did.

## Tokens and the exchange
Every territory pays 10 Tokens a night. Four unowned creatures are for sale at 60, 110, 180 or 300 by rarity, and one is replaced each night. You can list your own at any price from the Vault;
rivals buy fair ones overnight, minus 5%.
| Item | Tokens | Does |
|---|---|---|
| Lure | 30 | a wild creature turns up on that land of yours tonight |
| Tonic | 40 | wakes a tired creature |
| Wall | 50 | once per territory all season; when the guard loses, the wall falls instead and the guard stays |

## A first season is easier
You choose the rivals' strength at the start. Easy rivals march once a day, make more mistakes in fights and never build walls. The rules are the same.

## Two landmarks with a power
- **Signal Hill:** once a day, its holder sees one guard's next move for certain during a fight.
- **The Gate:** wild creatures here are always Rare or better.

## Changed after Fable's review (2026-12-24)
| It found | Change |
|---|---|
| Stealing a grown guard on the last night was worth 10 points, more than a season of guarding | Legend starts over on capture |
| Your best creature was your worst guard: it scored like a Common and tired longer | Legend starts higher by rarity, and a guard that holds isn't tired |
| Attacking cost nothing | A lost march costs one more day |
| A Wall every night made a guard untouchable | One Wall per territory all season |
