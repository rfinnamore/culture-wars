# The server for the turf war

_M5.2, built in M5.3 (2026-12-25) as migrations `20261226000100` to `…500`. **Not deployed.** What is marked M5.4 or M5.5 doesn't exist yet. Rules and their reasons: [REAL-TIME.md](REAL-TIME.md), [ECONOMY.md](ECONOMY.md), [FIGHT.md](FIGHT.md). Where they differ, this page wins._

**In one line:** a season is one small world of six seats, one lock guards all of it, and browsers can only ask questions and send wishes.

## Four choices that make the rest simple
| Choice | Why | What it costs |
|---|---|---|
| **New tables beside the old ones**, in their own schema `turf`, with a new purse and a new ledger | The live game isn't touched until the switch, and wiping it is then dropping tables, not converting them | Two ledgers exist until M5.8 |
| **One lock per season.** Everything that changes a season locks its `seasons` row first | Six seats: each action takes milliseconds. No order of locks to get wrong, so no deadlocks and no races between two actions | Two people in the same season wait for each other for a moment. Fine for six, not for six hundred in one world |
| **No table is readable from a browser.** Reads go through a few functions that pick what you may see | A guard's plan can leak in few places, so one test can guard them all | A new screen may need a new function |
| **The rules run in the database, the rivals' brain does not** | Tokens and creatures move in one transaction. The brain sees only what a player sees | The fight sums exist twice, in SQL and in `fight.js`. A test compares them |

## Tables (schema `turf`)
Every table has row level security on, no policies and no grants, so a mistake shows nothing instead of everything. **`turf` is not exposed to browsers at all.** The functions live in a second schema, `turf_api`, which holds nothing else.

| Table | Holds | Rules the database enforces |
|---|---|---|
| `guest_list` | the Discord ids Ryan has let in, so before they ever sign in | nobody joins without a row here, and one guest is one player |
| `players` | id, `user_id` or `rival_key`, name, when the starters were given | exactly one of user and rival; one player per user; starters once |
| `purses` | player, balance | never below zero |
| `ledger` | transaction, account (`purse`, `mint`, `burn`), player, season, creature, amount, reason | every transaction adds up to zero; rows are never changed |
| `seasons` | state (`open`, `running`, `paused`, `done`), night now, when the next night falls, the dials as they were when it opened | nights 1 to 7; one unfinished season at a time |
| `seats` | season, home, player, points, a rival's next turn | six homes, each once; **a player sits in one unfinished season at most** |
| `creatures` | species, looks, nature, rarity, stats, Founder number, owner, season, place, land, since when it stands, legend, rests until (a time), price, given (starters, top-ups and rescues; cleared by a capture) | a place fits its other columns (a guard has a land, a listed one a price); Founder numbers are unique |
| `plans` | creature, three moves, who set it and when | never all three the same. **Read by the fight and its owner only** |
| `lands` | season, key, owner, guard, visitor, wall, walled | one creature guards one land |
| `marches` | season, night, time, player, creature, land, attack or hunt, whose land it was | a creature marches once a night (a Tonic adds one). **All march limits are counted from here** |
| `fights` | march, the copied plan, stats and head start, tell, peek, deadline, result | one open fight per attacking player and per creature, attacker or defender alike |
| `rounds` | fight, round, both moves, points | each round once |
| `uses` | season, night, player, what (Tonic, Lure, Wall, peek, purchase), on what | limits are counted from here |
| `offers` | season, my creature, your creature, state | one for one |
| `nights` | season, night, when it ran, points and pay per seat | each night once |
| `feed` | season, night, what happened, in public facts | what everybody may read |
| `requests` | player, request id, the function and what was sent, the answer | the same request gets the same answer; the same id with something else is refused |
| `dials`, `admin_log` (M5.4) | value, lowest, highest; who, what, before, after, why | a value outside its limits is refused by the table, not by the screen; the log can't be edited |
| `land_facts`, `land_links`, `species_facts` | the map and the 16 species, generated from `layout.json` and `manifest.json` | read only |

Nothing is stored that can be counted, so there is nothing to drift. Nothing is deleted: a creature nobody took leaves the season with the place `gone`.

## Functions a signed-in player can call (schema `turf_api`)
| Function | Sends | Notes |
|---|---|---|
| `join` | nothing | checks the guest list, gives starters once, takes a seat |
| `march` | creature, land, attack or hunt | walk-ins finish at once; otherwise returns the open fight |
| `play_round` | fight, round, move | the only way to learn a round |
| `peek` | fight | Signal Hill only |
| `post`, `recall`, `set_plan`, `show`, `unshow` | creature, and land or plan | free, unlimited |
| `use_item` | item, creature or land, the most I'll pay | price from the dials |
| `list`, `unlist`, `buy` | creature, price or the most I'll pay | M5.4, except buying from the market's own stock |
| `offer`, `answer`, `withdraw` | two creatures, or an offer | M5.4. You can only ask for a creature you can see on display. An offer is the first yes and never changes; `answer` is the second. A different offer is a new one |
| `world`, `mine`, `feed`, `season_result`, `profile` (M5.5) | nothing, or an id | the only reads |
| `admin_*` | | each checks for an admin inside |

- Every changing call carries a **request id** made by the phone. Sending it again returns the first answer and does nothing.
- The server decides who you are from the login, never from what is sent. Prices, balances, the time and chance are never sent by a phone.
- Chance (tells, plans, visitors, stock) comes from the database's cryptographic source, so earlier results don't predict later ones.
- Functions run as their owner with `search_path = pg_catalog, pg_temp`. An empty path is not safe for a login that can run its own SQL, such as the rivals'. Postgres lets everybody run a new function unless told otherwise, so that default is switched off, each migration revokes again, and a test compares every grant with the table above.
- **An admin hand-out** to somebody in a season takes the same locks as a move there. A guard's plan is never shown to an admin.

## What everybody, only you, and nobody can see
| Everybody in the season | Only you | Nobody, until it is over |
|---|---|---|
| land, who guards it, species, stats, habit, legend, whether it is tired, walls, visitors, points, display, listings, the feed, **that a fight is going on: who, where and until when** | your Tokens, your Vault, your guards' plans, your trades, the rounds of your open attack | the plan you are fighting: each move after its round, the tell after round two |

- An open fight is public because a refused move would give it away anyway, and its defender may set a new plan meanwhile.
- **A refusal only ever mentions things you can already see.**
- A finished fight's rounds are public in the feed. That is safe because a guard that survives has a new plan by then.

**The test that proves it:** play a season with six accounts, save every answer the server ever sent, errors included, and look for any plan, Vault or purse that wasn't the reader's.

## The one order of work
Every changing function does the same five things, in this order:
1. Find the player from the login.
2. Lock the season: `select ... from turf.seasons where id = ... for no key update`. **Then read the time once, with `clock_timestamp()`,** and use that everywhere. `now()` is when the request began, so a request that waited through nightfall would still think it was before it.
3. If this request id was answered before, return that answer.
4. **Catch up:** settle a fight whose clock has run out, then run every night that is due, in order, each stamped with the time it should have run. A late scheduler then never changes a result.
5. Check, change, write the ledger, write the answer. One transaction.

- **"No" is an answer, not an error.** A refused move returns `{ ok: false, why }` and commits. If it raised an error, the night rolled in step 4 would be undone and rolled again. Step 5 runs in its own exception block for the same reason: an unexpected error there keeps the catch-up.
- **If the catch-up itself breaks,** every action would fail with it. An admin can pause a season: nothing is caught up, every move is refused with the reason, reading still works. When it goes on, overdue nights are not made up for and an open fight gets a fresh clock.
- **Locks, in full: season, then player.** Nothing else is ever locked first. A function that has to look up the season first checks it again once it holds the lock. `join` takes both. Something done between seasons (your display) takes the player only and refuses if the player has a seat. No function locks two seasons.
- A scheduled job calls the same catch-up every minute. There is one unfinished season at a time, so one job is enough.
- This replaces the lock order in `AGENTS.md` for the new schemas only. No function touches both old and new tables.
- **The lock is held for one step, never for a whole fight.** An open fight is a row, and that row is what blocks others: its creatures can't be moved, sold, traded or attacked, and the land can't be walled, while it is open.

## A fight, settled in one place
| Moment | What happens |
|---|---|
| March | checks everything, writes the march, copies the plan, stats and head start. **Deadline: three minutes from now, plus three seconds** |
| Each round | refused after the deadline. Plays the move against the copy, stores the round, returns it. After round two it rolls the tell once, stores and returns it |
| End, by round three or by the deadline | land, creature, wall, rest and feed, once, in one transaction |
| A guard that survives | gets a new plan, unless its owner saved one after the fight began |
| Clock ran out | a loss with the usual rest. You can't try that land again today. **If two rounds were played it uses one of the land's two tries;** sooner, it doesn't. Otherwise a lost fight is better abandoned than finished, because a friend gets the try |

The last march is five minutes before night, longer than any fight, so night never meets an open one.

**Known and accepted:** an open fight blocks its land for three minutes. A friend can use that as a short shield, at the price of a march, a tired creature and their one try there today.

## What every ending does
| Ending | Land and guard | Tries today | Who rests |
|---|---|---|---|
| Attack won | the land is yours and **empty until you post somebody**. The guard goes to your Vault, then display, then the market (a Founder: the wild), for which nobody is paid | closed | both; the beaten guard one nightfall plus what its rarity adds |
| Attack won, wall standing | the wall falls, the guard stays with a new plan | closed | both, the same way |
| Attack lost | the guard stays with a new plan | one used, open for one more side | the attacker only |
| Walk-in | the land is yours and empty, without any wall it had | closed | nobody; the march is spent |
| Hunt won | the visitor is yours | that visitor is gone | both |
| Hunt lost | the visitor stays with a new plan | nobody hunts it again today | the attacker only |

- The attacker goes back to where it was, its own guard post included. It never stands on the new land by itself.
- A hunt and an attack on the same land don't block each other: the visitor and the guard are different creatures. If the land changes hands, the visitor stays.
- **Land pays Tokens to whoever owns it at night, guarded or not. Points need a guard that has stood.**
- A creature rests until the nightfall its rarity says, **or 12 hours after the march, whichever is later**. That is a time, not a night: a Common that wins at 14:00 is ready at 02:00, not a day later.

## A night, once
In the season's lock: write the `nights` row first (a second run stops there), then points, legends, pay, stock, visitors and the rescue below. The seventh night also ends the season.

**Night falls at 21:00 Toronto time** (a dial). It is stored with its time zone, so a clock change doesn't move it. An evening night is one everybody can be there for; a night at 04:00 would be won by whoever stays up.

## Seats and seasons
1. **Open.** Six seats in **one** world. You join and the server gives you one of the free homes at random. A seventh person is told it is full.
2. **Start.** Ryan starts it. Free seats become rivals, for the whole season. Nobody joins or leaves in the middle.
3. **Everybody starts with** two lands with two standing guards, at least four working creatures and at least 60 Tokens. What a returning player lacks is topped up, creatures with Common natives of their home. The server posts the two least rare working creatures with plans from their habits.
4. **Seven nights.**
5. **Done.** Most points wins; then most land, then the better last night, then by lot. Results and trophies are written. Listings and offers end, everybody is rested, and your creatures go to your Vault with your Tokens. Rivals' purses are burned, their creatures go wild. Land is gone.

- **"Enough people" is six.** A season with six people has no rivals. Second worlds come later.
- **Rescue:** a player who owns nothing at all at nightfall, not even on display, is joined by one Common native of their home. Nobody can be knocked out, and nobody can hide three creatures and ask for more.
- **Given creatures** (starters, top-ups, rescues) can never be listed or traded. They can be captured, and are ordinary from then on.
- **Founders** are in the wild from the first season: a visitor is sometimes one of them. One that is let go or left behind returns to the wild; it is never destroyed or made twice.

## Rivals
Their brain runs in a Supabase Edge Function, called every few minutes by the scheduler. It asks what a player in that seat would see, thinks, and makes the same moves. Each rival has one turn a day at a random time.
- It can't read a plan it shouldn't know, because it is never sent one.
- **It has its own database role**, not Supabase's service key. That role can run a few wrapper functions and nothing else, and each refuses a seat that isn't a rival's.
- The next turn is a time on the seat, claimed under the season's lock, so two runs that overlap can't both take it.
- If it is down, rivals miss a turn and the game goes on.
- **They want the land of whoever leads**, not of whoever is weakest. When they picked on the weakest, a casual player ended half of all seasons under 5 points; now about one in eight. Numbers: [ECONOMY.md](ECONOMY.md#people-against-the-servers-rivals).

## Who may join
Only somebody on the guest list. Ryan adds each person himself, one account each. No other rule stops one person with two seats: see [ECONOMY.md](ECONOMY.md#two-people-helping-each-other). Open sign-up needs its own design later.

## Tests that prove it (M5.3)
| Slice | Proven when |
|---|---|
| 1. Seats, creatures, purses, starters | twenty listed accounts join at once: six get different seats, fourteen are told it is full, one grant each, a stranger gets nothing, nobody reads another's purse, books balance |
| 2. One whole fight | the same round sent twice, a recall, a new plan and the deadline all race: settled once, no hidden move in any answer or error. SQL and `fight.js` give the same score, rest and result over a large sample |
| 3. Nights, visitors, the next season | seven nights with six test accounts, every night run twice, one run two nights late, a request that waited through nightfall; books balance after each and the right things carry over |
| 4. Rivals | seven nights with two accounts and four rivals; the rivals' role can't touch a person's seat |

Each is run ten times, with a crossfire that counts its real clashes and fails if there were too few.
