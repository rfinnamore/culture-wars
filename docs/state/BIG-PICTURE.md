# The big picture: wizards and Brotherhoods

_Direction from Ryan, 2026-12-25. **Simulated, not built.** The turf war on the server (M5.3) is still the old scoring. Where this page and an older one disagree about who the player is, what a clan is for or how a season is won, this page wins. Numbers here are proposals until a prototype has shown they work._

**In one line:** you are a wizard with a tower; your creatures gather, your Apothecary brews, and your Brotherhood fights for the land that feeds its Great Work.

## What Ryan decided, in his words
| Decision | His words |
|---|---|
| Who the player is | "a sort of wizard version of a pokemon trainer" |
| What a clan is | "i want the clans to be \"Brotherhoods\" and have a monastic, fraternal theme and feel to them" |
| What creatures do at home | "you get them to harvest and mine the materials to make their potions OR to upgrade the apothacary" |
| Home and war | "Your home is yours, the war is your clan's": yes. Homes are never raided |
| Who wins | "clans win the season and the reward will be the incentive to make people do it + the creatures create things for war" |
| The war is the home game, larger | "youre trying to get tiles in different areas to gather different resources and the clan can establish a Compound to create the main reward for playing and those can be raided" |

He asked for "runescape aspects" and floated an MMO. My advice was to take the lasting home and the jobs, not the scale: there will be about five players. He went on from there.

## One game at two sizes (my design from here on)
| | You | Your Brotherhood |
|---|---|---|
| Place | the tower with its Apothecary. Yours forever, never raided | the Compound. New each season, can be raided |
| Fed by | creatures you send gathering | guards harvesting the land you hold |
| Makes | potions, or its own upgrades | the Great Work, the season's prize |

1. **Each creature gets one task a day:** gather (safe, back at nightfall) or war (march or guard, can be stolen). One trip a day, so being online all day gains nothing.
2. **Four materials, one for each habitat:** quicksilver (Neon Grid), sulphur (Geothermal), sap (Canopy), salt (Solar Dunes). Mixed regions give either of theirs. A creature gathers its own habitat's kind.
3. **Potions:** Tonic (sap + salt) wakes a tired creature; Ward (sulphur + quicksilver) is one more fight before land falls; Lure (sap + quicksilver) calls a wild creature. These are today's three items, brewed instead of bought, with today's limits.
4. **Tower upgrades** give choice, storage and looks. Never fight power.
5. **The Great Work is the score.** A standing guard harvests its land's kind: as much as its legend on ground that suits it, else 1. Every unit counts 1 and each full set of all four kinds adds 4, so land in different areas matters.
6. **Prize:** a creature in that season's own look, never made again. Looks only.

## The feel
- **Invented orders, not a real church.** Hoods, bells, candles, cellars, vows. No real saints, sacraments or symbols. The rule for species from living worship stays.
- Words to try: the night is **Vespers**, a season is a **Vigil**, ranks run Novice, Brother or Sister (each player picks), Prior, Abbot. "Compound" is Ryan's word; **Abbey** is my suggestion.
- The world already sounds like it: "The mast still transmits. Nobody remembers writing the message." "Court is still in session."
- The locked look, the map, the fight and the effects don't change.

## What a fresh reviewer broke (Opus, 2026-12-25), and the answer
| Problem | Answer |
|---|---|
| Gathering is safe and useful, so everybody hides | one gatherer for each guard you have standing; one is always allowed |
| Home materials could win the season | only guards on land feed the Great Work |
| Saved potions crush newcomers (a bank won 81% before limits) | materials and potions empty at the end of a season; upgrades and looks stay |
| A Brotherhood that delivers at once has nothing to raid | only what isn't in a full set yet can be taken: a quarter, or half if the raiders are behind. Never a creature |
| "All four evenly" gives some starts nothing | each unit counts, sets are a bonus |
| Three pairs: one absent friend is half a side, and a third side picks the winner | **two Brotherhoods of three**, later; Ryan wants one each while we test |
| A losing side stops logging in | finishing the Work earns everybody the creature; winning earns a better version |

## Kept, changed, paused
- **Kept:** fights, map, nights, stealing guards, seats, rivals, server rules, art.
- **Changed later, after a prototype:** room for creatures (6 to 12), creatures at the start (4 to 6), scoring, items, the Vault, who wins, attacks between members, marching from a brother's border.
- **Paused:** M5.4 (sales, trades, admin). It will have to sell materials and potions too.

## Ryan's answers, 2026-12-26
1. **Everybody is their own Brotherhood of one while we test.** Two Brotherhoods of three come later.
2. **Tokens stay.** "it will be an interesting economy to have players selling items they make (ie you cant produce everything so it'll be best to specialize)".
3. **The prize:** a creature in that season's own look, a badge, and "something each can add to their apothacary".

Also open: "clans are player-founded" is locked. A Brotherhood could last for years while its line-up is set each season. And "Culture Wars" fits this theme less and less; he keeps the name for now.

## What the simulation says
_2026-12-26. `prototypes/turf/craft-lab.mjs`: six Brotherhoods of one, everybody fighting with the same brain, so only the home habits differ. 600 fresh seasons a row, ± 1.7 or less. Compare with 22.3%. Behind `rules.craft` in the engine, off by default._

**Room for 12 creatures, six to start with, no familiar:**

| Me, against five who play sensibly | Wins |
|---|---|
| the same as everybody | 22.3% |
| my tower masters no recipe | 22.3% |
| I never buy or sell | 15.2% |
| **my creatures never gather** | **14.8%** |
| I send creatures gathering before I think of the war | 9.0% |
| I hide at home and never march | 0.2% |

- **Ryan was right: collect enough for farming and for fighting** (2026-12-26). With today's room for six, creatures are too scarce and gathering makes no difference (17.5% against 19.2%). With room for 12 and a start of six, people keep about nine and make eleven gathering trips a season. **My familiar idea is dropped**; it stays in the engine as a switch, off.
- **Trading works.** Each habitat gives one material and each potion takes two, so everybody needs the others: about five purchases each a season.
- **Tokens don't pile up:** about 100 left after each of eight seasons in a row.
- **A veteran isn't unbeatable.** Twelve creatures against five players with six wins 23.5%; six against five with twelve wins 18.8%. The extra ones were copies of starters, so **a collection full of Epics and Crowns is not tested**.
- **More wild creatures aren't needed,** and dropping the limit of one gatherer per standing guard makes gathering matter less. The limit stays.
- **Tired creatures may gather while they rest.** A Tonic can't wake one that is out.
- **Still weak: mastering one recipe changes nothing.** Specializing now comes only from where your creatures are from. It needs a stronger reward.
- **Still weak: land in different areas.** A Brotherhood of one completes 0.6 full sets a season. Look again with Brotherhoods of three.

### The home, 2026-12-26
From Ryan's sketch: a main view with tower, Apothecary, lake, forest and farm. He asked for a unique function for each and a cap of about 25 creatures. Played in [`prototypes/tower`](../../prototypes/tower/BRIEF.md), which has the table of what each place does.

| Me, room for 25 | Wins with six (± 2.2) | With four (± 2.3) |
|---|---|---|
| the same as everybody | 21.9% | 24.2% |
| my creatures never leave for farm or forest | 11.7% | 20.8% |
| I never try a mixture | 20.6% | |
| nobody helps in my Lab | 19.4% | |
| I never use the lake (before discoveries) | 20.8% against 19.4% | |

- **People end up with 10 to 11 creatures,** so 25 is a ceiling few reach in one season.
- **The forest is sent to twice as often as the farm,** because company is worth more than sap.
- **The lake makes no difference yet,** even at a full rest. Half a visit a season. Watch whether Ryan uses it.
- **With four sides home matters less** (24.2% against 20.8%, within the noise), **and never trading costs nothing we can measure** (25.6% against 24.2%; an earlier run 24.2% against 26.4%). With six and discoveries it is 17.2% against 21.9%. The page he plays has four, so his impression of the market there says little about six.

### Discoveries and touches (Ryan, 2026-12-26)
His words: "allow players to put combos of items to discover different potions all of which wont be known in the game so people can make like custom stuff and sell it; and make it so when something is made by a creature it adds a small extra effect so its unique to just them". First in the Lab; "could be implemented elsewhere".
- **27 mixtures of two or three materials aren't listed. Twelve of them make six secret potions.** My rule: they are drawn anew every season, so no list on Discord spoils it for good. The materials are used up either way.
- **Whoever finds one first names it,** and everybody sees the name and the effect. Only the finder's book has the mixture.
- **One creature a day helps in the Lab** and signs what is brewed. Its kind gives the main touch, its rarity the strength, its temperament a second, smaller one. Two creatures alike in all three have the same touch under different names.
- **One discovered potion a day** per player, so they can't be piled up.
- In the simulation six players find about three of the six in a season, and trying things neither wins nor loses seasons.
- **For the server:** mixtures must never reach a browser, not even in an error. A name typed by a player is shown to others, so it needs a word filter and a way for an admin to change it.
- **Elsewhere later:** creatures that work the farm could sign materials, and Brotherhoods could share a book.

**Rules used:** Tonic = sap + salt, Ward = sulphur + quicksilver, Lure = sap + quicksilver. A tower masters one recipe and brews two at a time of it. Listings from 50% to 200% of the usual price (material 10, Lure 30, Tonic 40, Ward 50), 5% destroyed. Today's limits on using potions stay.
**Not simulated:** a player who has lost every creature, upgrades, raids, people bargaining, materials emptying between seasons.

## First playable
In the offline prototype, not on the server. In this order:
1. **Built, waiting for Ryan:** the home, gathering, brewing, discoveries, the market and the Great Work, with four sides.
2. Tower upgrades paid with what your creatures gather, and the prize: creature, badge and a piece for the tower.
3. One simple raid on the Compound. Then Brotherhoods of three.

**Drop or rework it if** Ryan has played three days and doesn't care what is in his tower.
