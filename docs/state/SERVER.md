# The server for the turf war

_M5.2, 2026-12-24. The plan M5.3 and M5.4 build from. **Nothing here exists yet.** Rules and their reasons: [REAL-TIME.md](REAL-TIME.md), [ECONOMY.md](ECONOMY.md), [FIGHT.md](FIGHT.md). Where they differ, the newest page wins, and this is the newest._

**In one line:** a season is one small world of six seats, one lock guards all of it, and browsers can only ask questions and send wishes.

## Four choices that make the rest simple
| Choice | Why | What it costs |
|---|---|---|
| **New tables beside the old ones**, in their own schema `turf`, with a new purse and a new ledger | The live game isn't touched until the switch, and wiping it is then dropping tables, not converting them | Two ledgers exist until M5.8 |
| **One lock per season.** Everything that changes a season locks its `seasons` row first | Six people and five rivals: each action takes milliseconds. No order of locks to get wrong, so no deadlocks and no races between two actions | Two people in the same season wait for each other for a moment. Fine for six, not for six hundred in one world |
| **No table is readable from a browser.** Reads go through a few functions that pick what you may see | A guard's plan can leak in one place only, so one test can guard it | A new screen may need a new function |
| **The rules run in the database, the rivals' brain does not** | Money and creatures move in one transaction. The brain is the `bot.js` we already have, sees only what a player sees, and acts through the same functions as a player | The fight sums exist twice, in SQL and in `fight.js`. A test compares them |

## Tables (schema `turf`)
Every table has row level security on, no policies and no grants, so a mistake shows nothing instead of everything.

| Table | Holds | Rules the database enforces |
|---|---|---|
| `players` | id, `user_id` or `rival_key`, name, when the starters were given | exactly one of user and rival; one player per user; starters once |
| `purses` | player, balance | never below zero |
| `ledger` | transaction, account (`purse`, `mint`, `burn`), player, season, creature, amount, reason | every transaction adds up to zero; rows are never changed |
| `seasons` | state (`open`, `running`, `done`), night now, when the next night falls, the dials it plays with | nights 1 to 7 |
| `seats` | season, home, player, points | six homes, each once; **a player sits in one unfinished season at most** |
| `creatures` | species, looks, nature, rarity, stats, Founder number, owner, season, place, land, since when it stands, legend, rests until (night and time), price, given (true for starters, top-ups and rescues; cleared by a capture) | a place fits its other columns (a guard has a land, a listed one a price); Founder numbers are unique |
| `plans` | creature, three moves, who set it and when | never all three the same. **Read by the fight and its owner only** |
| `lands` | season, key, owner, guard, visitor, wall, walled | one creature guards one land |
| `marches` | season, night, player, creature, land, attack or hunt, whose land it was | a creature marches once a night (a Tonic adds one). **All limits are counted from here**: marches left, tries on a land, attacks on one player |
| `fights` | march, the copied plan, stats and head start, tell, peek, deadline, result | one open fight per player, per creature and per land |
| `rounds` | fight, round, both moves, points | each round once |
| `uses` | season, night, player, what (Tonic, Lure, Wall, peek, purchase), on what | limits are counted from here |
| `offers` | season, my creature, your creature, state | one for one; see Trades |
| `nights` | season, night, when it ran, points and pay per seat | each night once |
| `feed` | season, night, what happened, in public facts | what everybody may read |
| `requests` | player, request id, the answer | the same request gets the same answer |
| `dials`, `admin_log` | value, lowest, highest, next value and from when; who, what, before, after, why | a value outside its limits is refused by the table, not by the screen; the log can't be edited |
| `land_facts`, `land_links`, `species_facts` | the map and the 16 species, generated from `layout.json` and `manifest.json` | read only |

No counters are stored that can be counted, so there is nothing to drift. Nothing is deleted: a creature nobody took leaves the season with the place `gone`.

## Functions a signed-in player can call
| Function | Sends | Notes |
|---|---|---|
| `join()` | nothing | checks the account, gives starters once, takes a seat |
| `march` | creature, land, attack or hunt | walk-ins finish at once; otherwise returns the open fight |
| `play_round` | fight, round, move | the only way to learn a round |
| `peek` | fight | Signal Hill only |
| `post`, `recall`, `set_plan`, `show`, `unshow` | creature, and land or plan | free, unlimited |
| `use_item` | item, creature or land, the most I'll pay | price from the dials |
| `list`, `unlist`, `buy` | creature, price or the most I'll pay | |
| `offer`, `answer`, `withdraw` | two creatures, or an offer | |
| `world`, `mine`, `profile`, `season_result` | nothing, or a name | the only reads |
| `admin_*` | see Admin | checks for an admin inside each function |

- Every changing call carries a **request id** made by the phone. Sending it again returns the first answer and does nothing.
- The server decides who you are from the login, never from what is sent. Prices, balances, the time and chance are never sent by a phone.
- Chance (tells, plans, visitors, stock) comes from the database's cryptographic source, so earlier results don't predict later ones.
- Functions run as their owner with an empty search path. `public` and `anon` may run none of them.

## What everybody, only you, and nobody can see
| Everybody in the season | Only you | Nobody, until it is over |
|---|---|---|
| land, who guards it, species, stats, habit, legend, whether it is tired, walls, visitors, points, display, listings, the feed | your Tokens, your Vault, your guards' plans, your trades, your open fight | the plan you are fighting: each move after its round, the tell after round two |

A finished fight's rounds are public in the feed. That is safe because a guard that survives has a new plan by then.
**The test that proves it:** play a season with six accounts, save every answer the server ever sent, errors included, and look for any plan, Vault or purse that wasn't the reader's.

## The one order of work
Every changing function does the same five things, in this order:
1. Find the player from the login.
2. Lock the season: `select ... from turf.seasons where id = ... for no key update`.
3. If this request id was answered before, return that answer.
4. **Catch up:** settle a fight whose clock has run out, then run the night if it is due. A late scheduler then never changes a result.
5. Check, change, write the ledger, write the answer. One transaction.

- **"No" is an answer, not an error.** A refused move returns `{ ok: false, why }` and commits. If it raised an error, the night or the tell rolled in step 4 would be undone and rolled again, and somebody could keep asking until the dice suited them.

- Locks, in full: **season, then player.** Nothing else is ever locked first. A function that has to look up the season first checks it again once it holds the lock. `join` takes both. Something done between seasons (your display, a look) takes the player only and refuses if the player has a seat. No function locks two seasons.
- A job every minute calls the same catch-up for each running season, each in its own transaction.
- This replaces the lock order in `AGENTS.md` for schema `turf` only. The old tables keep theirs. No function touches both.
- **The lock is held for one step, never for a whole fight.** An open fight is a row, and that row is what blocks others: the attacker, the guard and the land can't be moved, sold, traded, walled or attacked while it is open.

## A fight, settled in one place
| Moment | What happens |
|---|---|
| March | checks everything, writes the march, copies the plan, stats and head start. **Deadline: three minutes from now, plus three seconds** |
| Each round | refused after the deadline. Plays the move against the copy, stores the round, returns it. After round two it rolls the tell once, stores and returns it |
| End, by round three or by the deadline | land, creature, wall, rest and feed, once. `fights.settled_at` is set in the same transaction |
| A guard that survives | gets a new plan, unless its owner saved one after the fight began (`plans.set_at` later than the fight's start) |
| Clock ran out | a loss with the usual rest. The march counts against your own limits (that land, that player), but doesn't use up one of the land's two tries |

The last march is five minutes before night, longer than any fight, so night never meets an open one.

## A night, once
In the season's lock: write the `nights` row first (a second run stops there), then points, legends, pay, listings that expire, stock, visitors, the rescue below, and new counts for the day. The seventh night also ends the season.

**Night falls at 21:00 Toronto time** (a dial). It is stored with its time zone, so a clock change doesn't move it. An evening night is one everybody can be there for; a night at 04:00 would be won by whoever stays up.

## Seats and seasons
1. **Open.** Six seats. You join and the server gives you one of the free homes at random.
2. **Start.** Ryan starts it, or the date does. Free seats become rivals, for the whole season. Nobody joins or leaves in the middle.
3. **Everybody starts with** two lands with two standing guards, at least four working creatures and at least 60 Tokens. What a returning player lacks is topped up with Common natives of their home.
4. **Seven nights.**
5. **Done.** Results and trophies are written. Your creatures go to your Vault with your Tokens. Rivals' purses are burned, their creatures go wild. Land is gone.

- **"Enough people" is six.** A season with six people has no rivals. A seventh person starts a second world.
- **Rescue:** a player who owns nothing at all at nightfall, not even on display, is joined by one Common native of their home. Nobody can be knocked out, and nobody can hide three creatures and ask for more.
- **Given creatures** (starters, top-ups, rescues) can never be listed or traded. They can be captured, and are ordinary from then on.
- **Founders** are in the wild from the first season: a visitor is sometimes one of them. One that is let go or left behind returns to the wild; it is never destroyed or made twice.

## Rivals
`bot.js` runs in a Supabase Edge Function, called every few minutes by the scheduler. It asks `world` and `mine` for a rival's seat, thinks, and calls the same functions as a player. Each rival has one turn a day at a random time.
- It can't read a plan it shouldn't know, because it is never sent one.
- Its key can act for rivals only, never for a person.
- If it is down, rivals miss a turn and the game goes on. The admin gauges show it.

## Before anybody gets starters
`join()` gives starters and a seat once per account, and only to an account old enough by the login provider's own record. The age is a dial.

## Tests that prove it (M5.3)
| Slice | Proven when |
|---|---|
| 1. Seats, creatures, purses, starters | twenty accounts join at once: six different seats, one grant each, nobody reads another's purse, books balance |
| 2. One whole fight | the same round sent twice, a recall, a new plan and the deadline all race: settled once, no hidden move in any answer or error |
| 3. Nights, visitors, rivals, the next season | seven nights with two accounts and four rivals, every night run twice, books balanced after each, the right things carried over |
| 4. SQL against `fight.js` | every pair of species, natures and plans in a large sample gives the same score, rest and result |


Each is run ten times, with a crossfire that counts its real clashes and fails if there were too few.
