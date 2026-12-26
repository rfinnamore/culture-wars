# Decisions

## Wizards and Brotherhoods — Ryan, 2026-12-25
_Direction, not built. His words and my design: [BIG-PICTURE.md](state/BIG-PICTURE.md)._
- **The player is a wizard version of a Pokémon trainer,** with a tower and an Apothecary that are theirs forever and never raided.
- **Creatures gather materials** for potions or for upgrading the Apothecary, or they go to war.
- **Clans are called Brotherhoods,** with a monastic, fraternal feel. **The Brotherhood wins the season,** not one player.
- **A Brotherhood holds land for different resources and sets up a Compound that makes the main reward.** Compounds can be raided.
- M5.4 is on hold until a prototype shows this works.
- **While we test, everybody is their own Brotherhood of one** (2026-12-26).
- **People collect enough creatures for farming and for fighting.** No familiar that gathers for you (2026-12-26). Towers house 25 (his number) and everybody starts with six.
- **The home is a place you see:** tower with a Lab, Apothecary, farm, forest and lake, each with its own job. From his sketch.
- **Secret potions are found by mixing, never listed, and can be sold. What a creature helps make carries a small effect of its own** (2026-12-26).
- **The game is called Sennight** (Ryan, 2026-12-26: "I like Sennight"): an old word for a week, and a season is seven nights. "Culture Wars" didn't fit. So far only the test build carries it; the live game, the repo and the web address keep the old name until the switch.
- **Five friends share one world online** (Ryan, 2026-12-26: "yes"), one real day for each night, at 9 pm Toronto time ("1"). In its own schema on the hosted database. No passwords; the link carries a secret code. Bots keep the free seats, and never spend a player's Tokens or act for one who has joined.
- **Friends may play the offline test build now** (2026-12-26). The live game with accounts still waits for M7.
- **Tokens stay, for players selling what they make.** Nobody can produce everything, so it pays to specialize.
- **The season's prize:** a creature in that season's own look, a badge, and something for the winner's Apothecary.

## Building it for real — M5.3, 2026-12-25
_Mine, on Ryan's behalf. He can overrule any of them._
- **The new screens don't use React.** They are the prototype's own, fed by the server, so the look he locked is the look he gets. React goes when the old game does.
- **The old game and the new one are two builds of one site,** chosen by `VITE_TURF`. Without it the live site can't change by accident.
- **Rivals go for whoever leads,** not for the weakest. A struggling friend gets room to come back: [ECONOMY.md](state/ECONOMY.md#people-against-the-servers-rivals).
- **A creature you buy can't march that day.** A capture rests anyway; a bought one would have been a fourth march for Tokens.
- **Ties at the end:** points, then land, then the better last night, then by lot.

## The design for the server — M5.2, 2026-12-24
_Mine, on Ryan's behalf, each with a measurement or an outside opinion behind it. He can overrule any of them._
- **A season is six seats:** two in the Neon Grid, two in the Canopy, one in Geothermal, one in the Dunes. Free seats are computer rivals for the whole season, so "enough people" is six.
- **A creature you have no room for pays nothing.** That alone stops Tokens piling up. No looks for sale.
- **Attacking rivals first is the best way to play, and that stays.** It is the game he asked for.
- **No rule can stop two people helping each other,** so each person gets one seat, by name. Open sign-up needs its own design.
- **One lock per season**, new tables beside the old ones, nothing readable except through functions: [SERVER.md](state/SERVER.md).
- **Kept against advice:** Opus would have cut computer rivals and trades from the first season. Ryan asked for both, so they are built last instead.

## The switch and the seasons — Ryan, 2026-12-24 (M5.2)
- **The old game is wiped at the switch:** its hubs, prices, pools, sieges and Tokens go. The 68 Founders stay one of a kind and go into the wild.
- **Between seasons of the new game you keep** creatures, profile looks, trophies, history, results **and Tokens**. Land and points reset. Keeping Tokens was his change to my recommendation.
- **Computer rivals stay** in the real world until enough people join. How many is enough is still to be set.
- **A guard that survives a fight draws a new plan** from its habit, unless its owner set a new one during the fight. Losing on purpose to read a plan is then worth nothing. A hand-picked plan lasts until somebody attacks it.
- **The creature he would want back is Omen.**

## The Alpha — Ryan, 2026-12-24
- **The turf war is kept.** Everything from here is one milestone, **M5, the Alpha**: a full game around the core mechanics we built. Scope he named: a landing page for new players, a tutorial after signing in, better profiles and Vaults,
  collecting, trading and exchange, items, the economy, and ways for admins to control it. My design for each: [ALPHA.md](state/ALPHA.md).
- **The visual style is locked:** "so far its fantastic, so the next step is polish". Changing it needs him. [VISUAL-STYLE.md](state/VISUAL-STYLE.md).
- **pixelfx is used heavily through the whole game, including the UI, under one rule: "beautiful but not busy".** https://github.com/patch-gg/pixelfx is an approved dependency, copied in at a fixed commit.
- **A first season has easier rivals** (Ryan, earlier the same day). In the Alpha they live in the tutorial's practice season.
- **Trading is new.** So far he had agreed to listings and items only. My conditions, not his: creatures for creatures, no Tokens in a trade, same rarity, limits per account.
- **Order of milestones:** the Alpha, then Discord (M6), then friends (M7). Still no invitations before M7.

## The turf war — Ryan, 2026-12-24
_Agreed in chat, built as a prototype, kept. None of it is in the real game yet: the live game still runs the rules further down, and nothing there changes until he approves a release. His words and my design:
[CORE-LOOP.md](state/CORE-LOOP.md)._
- **A turf war, not a market.** Land is won by fighting. This will replace buying hubs and paying for sieges.
- **Stealing is permanent and happens in fights.** Take a territory and you keep its guard. This will replace forced buyouts and escalating prices, and with them the rule to
  preserve escalating buyouts.
- **The exchange is for listing creatures by choice, and for items.** This will replace the eight pools and daily dividends.
- **Rarer is generally stronger.** This will replace "rarity is collector status only". My condition: rarer creatures also rest longer, and Shiny, Albino, Glitch and Void stay looks only.
- **Show pieces and workhorses are both real ways to play.** Creatures on your profile are safe and don't work.
- **An original world map:** 24 territories in 7 regions, made for phones, late-90s pixel art. This will replace the 40 real cities. Spec: [WORLD-MAP.md](state/WORLD-MAP.md).
- **The map sets the look of the whole game** (Ryan, 2026-12-24): "the whole ui and the cards for the creatures will have to be redesigned with some of that language!!" His favourites are
  Sunfall, Dry Court and Greywater. Done in the prototype and approved; the live game keeps its look until a release he approves.

## Direction from Ryan — 2026-12-23, supersedes the real-world launch brief
- **Original creatures replace pop-culture collectibles.** No celebrities, athletes, political sets or third-party character art. Mythological and religious figures are allowed (Ryan, 2026-12-23). Handcrafted 16-bit pixel art, one signature palette per species, temperament and field notes. No on-demand image generation. Keep the project name for now.
- **Species drawn from living worship** (Gaja, Ananta, Seraph, Ophan) never get a Glitch or Void version and never taunt (Ryan, 2026-12-23).
- **Stats show in Alpha with one line saying they don't change price, dividends or rent** (Ryan, 2026-12-23).
- **Species get types with strengths and weaknesses** (Ryan, 2026-12-23): "closer to like types in pokemon but more unique". The eight types and 16 special rules in [`prototypes/war/`](../prototypes/war/BRIEF.md) are my design for that, not locked until he has played it.
- **The game needs more than bidding** (Ryan, 2026-12-23). Creatures should do something, not only be owned.
- **How to work with Ryan:** decide design, naming and taste calls and log them in [REVIEW-LOG.md](state/REVIEW-LOG.md). Ask only before anything live, public or irreversible.
- **No old-to-new founder list in the repo.** It lives outside it; migrations and tests join on pool and place.
- **Alpha roster (Ryan, 2026-12-23):** 16 species, four per biome, leaning on dragons and myth. Relay Moth became **Omen**; Seraph and Ophan are accurate to the text; Gaja, Ananta, Talaria and Ares were added at his request, after Ganesh, Vishnu, Hermes and Ares. He approved the names and the redrawn sprites. 68 founders. List: [CREATURES.md](state/CREATURES.md).
- **Alpha art scope:** 16 species total across four biomes, four modular slots, one fixed base palette per species. Only mutations change colour. No independent palette roll or colour picker. Glitch and Void each have a species-specific, exclusive and immutable face, crest, tail and markings. Base, Shiny and Albino retain modular parts. Habitat is a property of land, not a replacement for the clan. Preserve escalating buyouts, history, warfare and Discord direction.
- **Clans are player-founded.** Use “clan” for player organizations. Keep geography distinct from clan control.
- **Buyout prices decay** to a floor; initial rate 5% daily. Keep admin retirement with logged refund.

- **Breeding direction (Phase 2):** A Glitch or Void parent gives a small boost to rare offspring. Void must remain exceptionally rare. Exact rates are proposals, not live settings.

## Creature breeding and Void status (Ryan, 2026-12-23; Phase 2 design)
- **Breeding is planned.** A Void or Glitch parent gives a **small boost** to the chance of a rare offspring. Two qualifying parents do not stack.
- **Void is exceptionally rare and never a launch Founder.** Curated Alpha founders contain **no Void**, and no free mutation roll bumps them up. The first Void is earned through play. Proposed Phase 2 odds: 1 in 100,000 for Void, unchanged by parents; only Shiny and Albino chances rise.
- **Void recognition is permanent and cosmetic.** One server-wide Discord announcement on discovery, an immutable record of the first breeder, a distinct animated Vault background, and a visible serial number in discovery order. No extra rent, dividends, Power, strength or protection.
- **Exact odds and mechanics are still proposals.** No breeding, announcement system or relabelling of existing assets is live. See [the proposed odds and discovery rules](state/CREATURES.md).

## Live M4 economy, retained for the Alpha plan
- A collectible (`assets.kind='card'`) has one owner at most and one fixed share in its market. Rarity is collector status only. Existing pool demand is not per-species yield.
- On resale the seller gets price less the 5% fee; 3% of price goes to the pool, the net fee burns (subject to rounding). On first sale the entire remainder after the pool contribution burns.
- Daily payouts split by **all** shares including retired ones. Unowned portions burn; integer remainder stays in the pool. Dividends never mint Tokens. Retirement refunds do mint, so never use retirement to retheme a roster.
- A bonding curve is in the new product vision but **not in the shipped engine**. Preserve it as a future design question rather than silently replacing fixed shares or buyout pricing. Likewise the bot, raids, Power and seasons remain future work.
- [Design proposal](state/CREATURES.md): retheme in place, keep eight pool IDs and 40 hubs, defer breeding/fusion and habitat power until after Alpha. Specific species, mappings, buffs and scheduling are recommendations, not approved balance changes.

## Clans, territory and sieges (Ryan, 2026-12-23)
- **Clans:** creating one costs 100 T (burned). Max 20 members. Leader and officers can withdraw from the treasury. 24 h wait before joining or creating another after leaving, however you left.
- **Stronghold:** 5+ connected hubs held by one clan. Flat +10% rent on each of them, judged when rent is collected.
- **Siege:** a fortified hub cannot be bought. When its last layer falls it is simply unfortified and **anyone** can buy it; the besiegers get no special claim.
- **Models:** `ui` work uses DeepSeek 1214, not Kimi.

### Defaults I picked to make that work (all in `economy_config`, change freely)
- A layer costs 10% of the hub's current price, burned, and **crumbles after 24 h**. Permanent walls would let one player lock a hub forever and kill the buyout loop.
- Only clans touching the hub can besiege it. Starting costs 50 T from the treasury, burned, and is for officers. Stripping a layer costs the same as adding one and comes from the attacker's own wallet.
- One layer can be stripped every 15 minutes per hub, however many clans are attacking, starting 15 minutes in, so defenders get a chance to respond.
- A siege lasts 4 h. Max 5 layers. Anyone in the owner's clan can add one.
- After a siege wins, the hub cannot be fortified for 1 h, whoever owns it. Otherwise the defender rebuilds at once and "anyone can buy it" never happens.
- Several clans can besiege the same hub. A single slot could be taken by a friendly clan as a shield.
- Touching the hub is checked when the siege starts, not at every strip.

## Economy numbers (checked 2026-12-23)
- Kept as they are: 1000 T start, rent 10% of base a day, fee 5%, price +25% per sale, decay 5% a day.
- `scripts/simulate-economy.ts` played 30 days with 6, 15 and 40 bots. Today's numbers did not inflate, kept resales high, let the most sellers profit, and left even the poorest bot above its starting 1000 T. Lower rent and higher fees mainly slowed trading. Bots are not people: re-check with real data after the friend playtest.
- The leaderboard ranks by the current price of what a player owns. Wallets are private, so it is called Holdings, not net worth.

## M5.1 approved (Ryan, 2026-12-24)
- The new fight and the quiet exchange are good ("this looks good", on the published `/turf/` build). The fight, the `fx` module and the effect volumes are frozen.
- That covers the additions to the locked look he was told about: shadows under creatures, breathing out of step, and smaller cards in the shop on short phones.

## Open
_The old game, what carries over and the computer rivals were answered on 2026-12-24 (above), which settles items 1, 3 and 8._
2. **Do stats matter in the live game?** Not today, and the app says so. In the turf war they decide fights, so that line has to go. Stats would still never pay Tokens.
4. **Multi-accounts.** Discord login only for alpha, small starting balance, minimum account age. Otherwise alts buy the main account's hubs to funnel it their starting Tokens.
5. **Does being bought out hurt?** Decay mostly answers this: a quick buyout pays the old owner about 19%, but after about 3 days of 5% decay it pays less than they spent, before dividends. Check in playtest.
7. **Paid Vault Shields.** Drop; sell cosmetics only. Paid protection is pay-to-win.
9. **Frontend.** Vite. Next.js only if per-page link previews become essential.
