# Review log

Decisions made on Ryan's behalf, newest first, with what still needs him. The creatures and new interface are live since 2026-12-24.

## Ninth run, 2026-12-25: the turf war on a real server (M5.3)
Written in the chat; five fresh Opus sessions reviewed it, because OpenRouter is empty. A second model family still has to read it before M5.8.

| Found by | What | Now |
|---|---|---|
| review 1 | one guest could come back as a second player through another login; a raw error could name a hidden plan | one guest is one player; errors say `broken` and nothing else |
| review 2 | asking about an old fight showed where its creatures are now | a fight keeps its own copy of both |
| review 3 | two players luring the same land on one day would have stopped every later night | one visitor per land, and a test that plays random seasons looking for the next one like it |
| review 4 | the rivals' login could have slipped its own code into a trusted function | fixed in all of them; a test tries it, and fails on the old setting |
| review 5 | a phone that slept, a second phone or a pause could leave a fight window that never closes, or play a move nobody chose | the app asks the server how it ended instead of assuming |
| playing it | rivals picked on the weakest player | they go for the leader |

**Told apart from real faults:** a test helper that skipped the season's lock (deadlocks), a port taken while a test database started, and tests that counted on luck.

---

## Eighth run, 2026-12-24: seats, economy and the server on paper (M5.2)
Second opinions: **Astra** on the state of the project (first), **Opus** in a fresh session on the whole design, **Fable** notes only (its answer never arrived). Numbers: [ECONOMY.md](ECONOMY.md), [REAL-TIME.md](REAL-TIME.md).

| Decision | Why | Second opinion |
|---|---|---|
| New test bench, `lab.mjs`: everybody plays equally well, "me" sits in every home, every share has its error | The old tests set one good shopper against dull rivals and misled me twice | Astra's point |
| Two seats in the Neon Grid and two in the Canopy, none in the small regions | My first idea gave the Glass Fields 4% of wins | Astra: test the mixed starts before approving them |
| Correction: a bank of 1,000 Tokens does buy about 7 points | The old test hid it. Nobody gets near that bank by playing | found with Astra's test |
| Surplus creatures pay nothing; no dearer walls, no lower pay, no looks for sale | The first alone meets the target | Astra: this one first |
| No limit on attacking one player | It made helping a friend pay more | measured |
| Nobody is nerfed for attacking rivals first | It is the game; the careful bot was timid | Astra: don't nerf yet |
| Seats by guest list | No rule stops one person with two seats | Opus |
| Time read after the lock; pause switch; closed function schema; own role for rivals; three marches in 12 hours; open fights are public; one table for every ending | Holes in my first version | Opus, the first also Fable |
| Timing out after two rounds uses a try | Abandoning a lost fight was better than finishing it | Opus, Fable |
| **Not taken:** cut rivals and trades from season one; a cap of 120 on carried Tokens | Ryan asked for all three. Built last, or left as a dial | Opus wanted them cut |
| **Not taken:** wake the creatures of a player with no land | Tried, changed nothing | Opus |

---

## Waiting on Ryan
1. Nothing blocks M5.3. OpenRouter credit is wanted before M5.8, for a second model family to read the code that moves Tokens.
2. Optional: ask GitHub Support to erase the old commits that listed the old-to-new cards.

**Settled 2026-12-24:** he looked at the live site: "looks great". Creature names now lead with the species, as he asked.
**Settled 2026-12-23:** creature release approved and done; the audit report stays private and is out of the repo.

## Seventh run, 2026-12-24: planning the Alpha
Ryan: a new milestone from here, a full alpha around the core mechanics; the look is locked; pixelfx throughout, "beautiful but not busy". Docs only, no game code.

| Decision | Why | Second opinion |
|---|---|---|
| Read his message as "keep" for the turf war | He asked for a whole game around it | not asked |
| The old M4.7 is part of M5; Discord becomes M6 and friends M7 | He wanted everything from here in one milestone. Same order as before | not asked |
| First step is one fight with effects, not design or database work | He reacts to what he sees, and screens should be built once | agreed, if the real fight is settled on paper first. Added |
| Play a full season in real time before building the exchange | Prices and limits depend on it | Fable's point, accepted |
| A guard must stand a night before it scores or leaves | Otherwise you post for one minute and risk nothing | Fable's point, accepted, to be simulated |
| No Tokens in trades; same rarity; limits per account; joining creatures can't be passed on | Second accounts | first is mine, the rest Fable's |
| The tutorial is a practice season in the browser and pays nothing | A real night is hours away, and nothing can be farmed | must not be cut, says Fable |
| Admin gauges show totals only during a season; changes announced a day ahead; no hand-outs to yourself | Ryan is admin and player | Fable's points, accepted |
| pixelfx is copied in at a fixed commit, with our own small module in front | It can't change under us, and one place keeps the rules | not asked |
| The world map keeps its own movement; lists and forms get no effects | Most effects are bigger than the map's drawings. Stock fog hid the place names | not asked |

---

## Sixth run, 2026-12-24: the bigger world
Ryan: "that is beautiful good job", then: bigger island, drawings a tad smaller, uneven regions, maybe an island. Favourites: Sunfall, Dry Court, Greywater. He wants the UI and creature cards redesigned to match.

| Decision | Why |
|---|---|
| The drawings are unchanged; the world around them grew to 300 × 380 | They shrink by about a sixth on a phone and lose none of the detail he likes |
| Two islands, Kilnmouth and Lantern Reef, reached by bridges and ferries | He asked for one. A second in the opposite corner keeps it fair |
| Small Neon Grid and Glass Fields, large Canopy and Dunes | Uneven to look at, but every home region is still equally central. Size must never change what land pays |
| A few borders changed: islands lost theirs, Ember Coast now meets Shatterline, Drowned Market meets Rootway, mountains between Blackvent and Shatterline | Follows the new shape. All fairness checks pass |
| Thornmere and Blackvent redrawn | They looked like tentacles and a castle |
| The map fills the screen instead of only using whole-pixel sizes | On many screens the old rule left it a fifth smaller than it could be |
| The redesign of cards and windows is its own step, one card first | He reacts to what he sees, and it is cheap to change one card |

---

## Fifth run, 2026-12-24: the world map as art
**Look at:** `prototypes/world/index.html`.

| Decision | Why |
|---|---|
| Finer grid, 216 × 320 instead of 160 × 236 | On the coarse one the drawings covered the land. Same size on screen, with room for names and banners |
| Redrew the coastline; the 39 ways and 5 walls are now written into the layout | A coast drawn from noise kept changing who borders whom. The checker now fails if a drawn border isn't an agreed one |
| Borders between wild land belong to the region: lava cracks, lit streets, channels | Keeps wild land quiet, so owned land stands out |
| Sunfall is a black sun with a white-hot rim, not a face | Both faces I tried looked like a cartoon |
| Dry Court has an empty throne; a sea serpent sits in the southern strait | Gives the name a reason, and fills the emptiest water |
| Rivals are called Vesper, Marrow and Halloran | Placeholders for the prototype |
| Painted scenes for tapped territories wait for step 4 | He asked to see the map before anything is built around it |

DeepSeek built the page from a written contract (one run, $0.01, passed first time). I did the art, tests, checks and small page fixes.
**Not checked:** a real phone, Safari, a screen reader.

---

## Fourth run, 2026-12-24: the turf war, planned not built
Ryan talked the loop through with me and set the direction: [CORE-LOOP.md](CORE-LOOP.md) has his words next to each decision. These are the calls I made inside it. He has heard the
ones marked *told*; the rest are new.

| Decision | Why |
|---|---|
| Guarding puts a creature at risk; the Vault and display spots are safe (*told*) | Makes "score with it or keep it safe" the main choice |
| Rarer creatures rest longer (*told*) | Without a cost, the rarest team wins and captures more |
| Mutations stay looks only (*told*) | He wants people to save their Voids. Nobody saves their best fighter |
| The wild makes ordinary new creatures; the 68 become Founders (*told*) | 68 is too few, and only nine are Common |
| No ransom or win-back day | He chose permanent stealing after I offered it |
| Seven regions: four home regions, two mixed, one shared centre | Gives him 24 territories without needing new species |
| Mountains split west from east; cross at the Hollow or by ferry | On an open map no place matters more than another. All four home regions stay equally placed |
| One effect per landmark, starting with two of seven | "Complex" should come from the map, not from a rulebook |
| You against three rivals in the prototype | One rival leaves most of 24 territories empty |
| The map is drawn first and shown to him alone | He reacts to what he sees, and everything else sits on top of it |

**Risk he should know about:** 24 territories is double what Fable advised for five friends. Wild guards have to fill the gaps.

---

## Third run, 2026-12-23: making it a game
Ryan: "right now its just a bidding simulator", then asked for types with strengths and weaknesses, more unique than Pokémon.

**Play:** `prototypes/war/index.html`. Rules and numbers: [BRIEF.md](../../prototypes/war/BRIEF.md).

Nothing reaches the database before he has played it and said keep, change or drop.

| Decision | Why |
|---|---|
| Eight domains from myth (Flame, Deep, Root, Storm, Hunger, Law, Dream, War); each beats two and loses to two | A chart small enough to learn, with a reason you can picture for every match |
| Every species has two domains and no two share a pair. One powers Strike, the other Trick | Your type changes which move you want, which Pokémon doesn't do |
| One myth per species: a rule only it has | Keeps 16 species distinct even where types overlap |
| Guards pick three moves in secret; attackers see a habit, a scout's report, or the same moves reordered | Turns a guess into something you can work out |
| Guards can also attack, but a loser defends tired | When posting blocked attacking, never guarding won 98% of test wars. Now it wins 4% |
| Scouts reveal two moves, not one | One was never worth a creature's day |
| War points, never Tokens | Alts can't farm it |
| Proposed, not locked: the winning clan gets first claim on a hub, and seven-day seasons | They change locked rules, so they wait for his verdict |
| If the war is kept, it comes before Discord alerts | Alerts bring people back to a game; the game has to be worth coming back to |
| Economy hardening is its own step before 5b, not a blocker for the creature release | An audit from another chat put it before the release. The gaps already exist in the live game and Ryan is the only player, so releasing changes nothing; inviting people would |

**How it was tested:** every matchup solved, 200 bot wars for each of seven ways to play, one full war played through the real buttons at phone size,
and the fight screen at 320, 667, 812 and 1280 px wide.
**Not checked:** whether it is fun, a real phone, Safari, a screen reader. No outside review, since it is throwaway code.
**Worth knowing:** the DeepSeek job that wrote the engine ended with an error code and no stated reason, and its last edit was untested. I ran the tests on
the finished code before merging and have rewritten much of it since.

---

## Second run, 2026-12-23: conversion and real screens
Ryan said yes to all five picks and asked not to be consulted on choices like these.

**Look at:** the real app now has the new interface (`web/`). It runs locally on throwaway data with `scripts/local-stack.ts`.

**Old commits:** the branch is clean, but an old commit still opens for anyone who has its exact link, and only the account owner can ask GitHub
to purge it. Release steps: [RELEASE-CREATURES.md](RELEASE-CREATURES.md).

| Decision | Why |
|---|---|
| Rewrote the prototype branch to drop the old-to-new list | It was public. A private backup of the old history is kept outside the repo |
| Each Solar Dunes pool uses only two of the four species | The even walk produced pairings that read badly |
| Renamed about a dozen founders | Same reason. I read all 68 pairs privately |
| Gaja and Seraph redrawn once more | Gaja: calmer face, balanced ears, open hand. Seraph: wider wings, clearer eyes |
| The conversion locks both tables and changes nothing if the catalogue differs at all | Safer than a partial change |
| A creature's genome can be changed by a later migration, not by players | Astra suggested a trigger to forbid it for Glitch. Nothing can write genomes yet; add the rule with breeding |
| The old screens were deleted | Nothing used them |
| Bell counts only what happened to you or your clan | A new player would have started with 30 unread |

**Outside review (Astra, twice, $0.82).** Fixed: a typed 1.50 donated 150 Tokens; account switch during an action; slow
connections never loading; buying before the wallet loaded; hidden promotion and removal alerts; several smaller ones.
Declined: BigInt for prices and totals. The database caps a price at a trillion, so even all 108 assets together stay well
inside what a browser counts exactly.

**Not checked:** a real phone, Safari, a screen reader, Discord sign-in, and anything on the live project.

The old-to-new pairs are private, but not a secret anyone could rely on: the old cards and the ordering rule are both public in
the repo, so a determined reader could work them out. What is gone is a ready-made list.

---

## Turf war rules and look, 2026-12-24
| Decision | Why | Second opinion |
|---|---|---|
| The guard gives itself away only before the last round | With a tell every round a skilled attacker beat a home guard 72% of the time, so nobody would guard | not asked |
| Legend starts over when a creature is captured | Stealing a grown guard on the last night beat a season of guarding | Fable found it |
| Legend starts higher for rarer creatures, and a guard that holds isn't tired | Your best creature was your worst guard | Fable found it |
| Losing a march costs one more day of rest | Attacking was free | Fable found it |
| One Wall per territory all season | A Wall every night made a guard untouchable | Fable found it |
| Talaria no longer ignores tiredness, it only skips the extra day after a loss | Neon Grid won 39% of even seasons; now 28% | not asked |
| Cards are built from their region, rarity is a crest with its own shape | Ryan asked for the map's language on the UI | **Ryan: yes** |
| Easy rivals march once a day, slip more and never build walls | Ryan wanted an easier first season | not asked |
| Tonight's score is always on screen | A test player won 18 of 20 fights and still lost. Seeing the number takes simple play from 30% to 48% in a first season | not asked |
| A season is saved as its seed and the list of moves, and dropped if the rules change | Small, and an old save can't break a new version | not asked |

Astra reviewed the engine: 12 findings. **Fixed:** two sides could pay for one lure; the bot ignored a rival with no land; a fight between two of the same species didn't say which was which. **Documented:** the bot's
guarding sums. **Declined:** ledger, bigint and database tests, which don't apply to a browser prototype with no accounts; tiring a creature that walks into empty land; checking a home name no player can type;
species names in fight text, which is Ryan's rule; one-sentence reports.

---

## First run, 2026-12-23: designs
Ryan asked for full designs of the menus, species, natures and stats, plus better faces and stances, and left the
decisions to me, with Fable as a second opinion. He has since approved the roster, the stats line and the names.

- **Roster:** `prototypes/roster/index.html` · **Menus:** `prototypes/menus/index.html` · **Showdown:** `prototypes/showdown/index.html`
- Rules and numbers: [STATS.md](STATS.md) · [SPECIES.md](SPECIES.md) · [MENUS.md](MENUS.md)

## Decisions I made for you
| Decision | Why | Fable |
|---|---|---|
| Redrew the roster with bigger heads, readable eyes and one clear action each; most now stand three-quarters | Your note on faces and stances | not asked |
| Stats move siege clocks, never Tokens. Rarity and mutation add nothing | Protects the economy and avoids pay-to-win | not asked to rule on it |
| No levels or XP | Alts would farm them, and a buyout would steal the grind | not asked |
| Siege clocks are fixed when a siege starts | Simpler, and money can't buy time mid-siege | **changed my mind** |
| Several clans share one strike clock; the strongest champion sets it | Outside review showed the rule was undefined, and a friendly clan could have joined just to slow it down | not asked |
| Crown rarity falls where the neutral rule puts it, not on the angels | Hand-picking favours one tradition | **changed my mind** |
| Two Glitch, four Shiny, two Albino, 60 Base founders | Something to chase without cheapening it | agreed on two Glitch |
| Void art waits for breeding, and breeding can't ship without it | No Void can exist in Alpha | agreed, added the gate |
| Neutral rule for old-to-new pairs; the migration must never print a pair | The repo is public | agreed on the rule |
| Renamed several founders after reading every pair | A few read badly side by side | warned about it |
| Five tabs; activity, settings and admin moved to the header | Fits a phone; the bell shows an unread count | agreed, asked for the count |
| Creatures talk in short lines; worship-based ones never taunt | Cheap personality | agreed, asked for the limit |
| Jersey 10 for pixel text, plain font for small text | The first font made 5 look like S in prices | not asked |

## Problems and things I could not check
- **Alpha may be too thin to test war.** Five friends, 68 creatures and 40 hubs may never collide. Fable suggests two
  pre-made clans with neighbouring hubs and one booked siege window. Added to the 5b plan.
- **Habitats are not equal in value.** Neon Grid's ten hubs have base prices totalling 3,350 Tokens and Canopy's 1,450.
  Harmless in Alpha because habitats do nothing. Rebalance before any home-habitat bonus.
- Tested only in desktop Chromium at phone sizes, not on a real phone or in Safari, and not with a screen reader.
- Balance numbers are estimates of near-perfect play. Real players will differ.
- The menu prototype runs on made-up data. The art, the menu code and the voice lines had no outside review.
- Map labels for Rome and Cairo sit close together on phones.

## Who did what
DeepSeek wrote the store, tests, generators, Showdown, the viewer and every menu screen except the creature sheet
(10 runs, $0.13). I did the art, rules, copy, style, shared parts and checking. Fable advised once ($0.22) and Astra
reviewed the stats and founder rules once ($0.20). Declined from Astra: BigInt for seed prices, which top out at 500.

## M5.1, the fight screen, 2026-12-24
| Decision | Why |
|---|---|
| pixelfx lives in `web/src/fx`, behind one module | The real app can import the same files; no new dependency |
| Swapped the first picks for war and root; chose law, dream and hunger on the real screen | Stock spark too faint, spore cloud too tall, falling stars hit both fighters |
| Rounds are a small table; the three moves are fixed at the bottom | Nothing jumps between rounds, and the window fits without scrolling |
| Hits are staged: wind-up, hold, flash, knock-back; effects go behind after the impact | A hit should read, and the creature stays visible |
| **Added to the locked look:** a shadow under each creature, and they breathe out of step | They floated and moved as one. Ryan can veto |
| A captured creature is shown as its card | The reward is the creature |
| Reserved the clock as a full bar marked "No clock in practice" | Room for the real clock without faking one |
| Learned from codixel and pixelcore without installing either | Their methods help; pixelcore's engine would replace the locked look |
| Left Omen's blank blink for the polish step | Creature art shows on every screen, and he asked to see the fight first |

Not checked: a real phone, Safari, a screen reader. No outside code review: nothing here moves Tokens. Opus attacked the fight rules on the subscription; DeepSeek coded the screen and module ($0.03 on the key).

## M5.1, the exchange, 2026-12-24
| Decision | Why |
|---|---|
| Buy and your Tokens sit at the bottom of the creature window | Buy was off screen, and the window hid the counter |
| **Cards go to 2.5 or 2 on short screens in the shop** (the locked look says 3) | The whole card and Buy have to be in view together. Ryan can veto |
| Market creatures hold still, two to a row | Lists get nothing; the fourth card sat alone |
| No pop-up after buying; the window shows the receipt | It repeated the window and was a second thing speaking |
| Coin is our own icon; no loot beam | See VISUAL-STYLE.md |
| "Marched today" became "Ready tomorrow" | A bought creature never marched. Words only, so saved seasons survive |
| Published fight and exchange together | Ryan chose that |

Not checked: a real phone, Safari, a screen reader. No outside code review: nothing here changes how Tokens move. DeepSeek coded it ($0.013 on the key).

**Ryan, 2026-12-24, after both screens were published:** "this looks good". M5.1 closed. He didn't report on phone speed or Safari.

## M5.2, real time, 2026-12-24
| Decision | Why |
|---|---|
| Each new rule is a switch in the prototype engine, off by default | Saved practice runs replay from the seed, and `/turf/` must not change under Ryan |
| Guards must stand a night; no "can't leave" lock | Leaving already costs the points, so one rule does both jobs |
| Two sides may try a land a day; a fallen wall closes it; a holding guard is never tired | One try made a friendly shield. The other two stop a second try being set up |
| One 3-minute clock per fight | Forgiving on a phone, one deadline on the server |
| One Tonic a day, two walls a season | Walls and Tonics turned carried Tokens into wins (54% to 81%). Purchases of creatures and lures did not |
| Chose limits over "items only from this season's Tokens" | Both worked; limits keep one wallet |
| Kept the coding model's extra rule: a bot never moves a standing guard | Not in the brief. 600 seasons showed it wins at least as often |
| Rest lasts at least 12 hours; legends start over; seats are fixed for a season | From the Opus attack. The 12 hours is not simulated |
| Geothermal to start on ashfall + blackvent, applied in M5.3 | Best of its six pairs, 22%. Changing the prototype would change `/turf/` |

**Opus attacked [REAL-TIME.md](REAL-TIME.md)** (subscription). Fixed: the march-before-and-after-night double, the untested full veteran team, two contradictions, pair gauges during a season.
Carried to the trade step: a second account posting guards for the main one to take. **Declined:** "only a capture closes a land" (with five attackers a guard would almost never hold), and "later captures from the same account go home" (it would undo Ryan's rule that you keep what you take).
DeepSeek coded the switches ($0.08 on the key); I added the new-plan, wall-limit and two-try rules. No Astra review: nothing here moves real Tokens. An earlier figure in chat (a bank taking wins from 35% to 62%) compared two different strategies; the table in REAL-TIME.md is the like-for-like one.

## 2026-12-26: the shared world
| Decision | Why |
|---|---|
| The database keeps a list of moves; every phone replays it | The rules already exist once, in the prototype engine. Writing them again in SQL for a test would take weeks and drift. The price: a technical friend can read hidden plans |
| Its own schema, outside `supabase/migrations` | The war's five migrations wait there unreleased |
| Free seats are played by the easy bots; a friend takes a seat over as it stands | Anybody can come late, and nobody waits for five |
| A second friend in the same region gets their own home and companion | Six homes, four regions |
| Fights lock the land for up to three minutes | Two people can't win the same guard |
| Bots buy listed creatures at night, players only by hand | Nobody's Tokens go while they sleep |

**Opus reviewed it** (subscription, same family as the author): 2 blockers, 7 should fix, 2 minor, nearly all proven by scripts, all fixed. The two blockers: a fight window with no way out after two marches on one land, and a guard's new plan that differed between phones after a fight ran out of time. No second model family has read it. Real phones going to sleep were not tested.
