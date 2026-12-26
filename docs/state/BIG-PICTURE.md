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
- **Changed later, after a prototype:** scoring, items, the Vault, who wins, attacks between members, marching from a brother's border.
- **Paused:** M5.4 (sales, trades, admin). It will have to sell materials and potions too.

## Ryan's answers, 2026-12-26
1. **Everybody is their own Brotherhood of one while we test.** Two Brotherhoods of three come later.
2. **Tokens stay.** "it will be an interesting economy to have players selling items they make (ie you cant produce everything so it'll be best to specialize)".
3. **The prize:** a creature in that season's own look, a badge, and "something each can add to their apothacary".

Also open: "clans are player-founded" is locked. A Brotherhood could last for years while its line-up is set each season. And "Culture Wars" fits this theme less and less; he keeps the name for now.

## What the simulation says
_2026-12-26. `prototypes/turf/craft-lab.mjs`: six Brotherhoods of one, everybody fighting with the same brain, so only the home habits differ. 600 seasons a row, ± 1.6 or less. Compare with 18.5%. Behind `rules.craft` in the engine, off by default._

| Me, against five who play sensibly | Wins |
|---|---|
| the same as everybody | 18.5% |
| only my familiar gathers | 19.5% |
| my tower masters no recipe | 16.7% |
| **my familiar and creatures never gather** | **11.2%** |
| **I never buy or sell** | **11.0%** |
| I send creatures gathering before I think of the war | 2.2% |

- **The first draft failed.** Without a familiar, never gathering won 17.5% against 19.2%, no real difference: creatures are too scarce to spare. So each wizard gets **a familiar**: always theirs, never fights, can't be taken, brings two of its home's material a day. **My proposal, Ryan hasn't seen it yet.**
- **Trading works.** Each habitat gives one material and each potion takes two, so everybody needs the others: about five purchases each a season. **Mastering a recipe isn't proven:** 16.7% without it against 18.5% is within the noise, so it may need to be stronger. Used: 2.3 Tonics, 1.1 Wards, 2.4 Lures each.
- **Tokens don't pile up:** about 100 left after each of eight seasons in a row, with trading or without.
- **Tired creatures may gather while they rest.** Fit ones are never spare. A Tonic can't wake one that is out.
- **Still hollow: sending your own creatures gathering wins nothing,** and a bigger haul doesn't change that. So it should feed tower upgrades, which last, and not the war. Whether that is fun can't be simulated.
- **Still hollow: land in different areas.** A Brotherhood of one completes 0.4 full sets a season, and seeking variety neither helps nor hurts, whatever the bonus. Look again with Brotherhoods of three.

**Rules used:** Tonic = sap + salt, Ward = sulphur + quicksilver, Lure = sap + quicksilver. A tower masters one recipe and brews two at a time of it. Listings from 50% to 200% of the usual price (material 10, Lure 30, Tonic 40, Ward 50), 5% destroyed. Today's limits on using potions stay.
**Not simulated:** upgrades, raids, people bargaining, materials emptying between seasons.

## First playable
In the offline prototype, not on the server. In this order:
1. Six Brotherhoods of one: the tower, the familiar, brewing, the market, the Great Work as the score.
2. Tower upgrades paid with what your creatures gather, and the prize: creature, badge and a piece for the tower.
3. One simple raid on the Compound. Then Brotherhoods of three.

**Drop or rework it if** Ryan has played three days and doesn't care what is in his tower.
