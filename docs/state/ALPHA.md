# The Alpha: a whole game around the turf war

_Milestone M5. Set by Ryan, 2026-12-24. This page says what is in it and why; [ROADMAP.md](ROADMAP.md) has the order and the checks._

**In one line:** somebody who has never heard of Culture Wars can open the link, understand it, sign in, learn it by playing, and still have reasons to come back in week two.

The fight, the map and the season already work in [`prototypes/turf/`](../../prototypes/turf/BRIEF.md). The real game still runs the old rules. The Alpha moves the turf war into the real game and builds everything around it.

## What Ryan asked for
| Asked | What it means here |
|---|---|
| "a new players landing page" | [The front door](#1-the-front-door) |
| "a tutorial after logging in" | [Learning it](#2-learning-it) |
| "refining the profiles/vaults" | [Vault and profile](#3-vault-and-profile) |
| "collecting" | [Collecting](#4-collecting) |
| "trading and exchange system, items etc." | [Exchange, trades, items](#5-exchange-trades-and-items) |
| "building out the economy and ways for admins to manipulate it" | [Economy](#6-economy), [Admin](#7-admin) |
| "lock in the visual style ... beautiful but not busy", with pixelfx throughout | [VISUAL-STYLE.md](VISUAL-STYLE.md) |

Everything below is **my design until he says otherwise**. His decisions are in [DECISIONS.md](../DECISIONS.md).

## Why you want each thing
If the only reason to own something is that it earns more of the same, it gets cut.

| | How you get it | Why you want it |
|---|---|---|
| Land | winning fights | points at night, wild creatures, the next border |
| Creatures | the wild, captures, the exchange, trades | they fight, guard and score; the best ones are worth showing |
| Tokens | holding land, selling creatures | items now, looks for your profile later |
| Items | Tokens | one more chance tonight |
| Display spots | everybody has three | showing off what you could have risked and didn't |
| Collection pages | meeting and owning creatures | finishing a species; a record of what you caught first |
| Season results | playing a season | your name on the wall, and what you took from whom |

## 1. The front door
For somebody signed out, on a phone, who came from a friend's link.
- **One screen before any scrolling:** the world map, the name, one sentence, "Sign in with Discord", and "Try a fight".
- **Try a fight** needs no account. It is one real fight with the real rules, run in the browser. It gives nothing, so there is nothing to cheat.
- Below: how it works in three pictures (take land, guard it, lose what you guard), and a short plain note on what we read from Discord. Keep "Tokens have no cash value".
- A proper preview picture when the link is pasted into Discord.
- Must be quick on mobile data. Today's app is one 603 KB script (before compression); the front door must not load the whole game first.

## 2. Learning it
A real night is hours away, so a tutorial inside the live world can't show the most important moment: your guard scoring, or being taken.
- **The tutorial is a short practice season in the browser**, on the engine we already have, with the easy rivals Ryan asked for. Pick a home, hunt, take a land, choose who guards it, see a night.
- **Special rules appear one at a time**, as agreed in CORE-LOOP.md and never built.
- Skip at any time, carry on after a reload, replay later from Settings. Which step you reached is saved on the server.
- **It pays nothing.** Starting creatures and Tokens come from joining, once per account, so finishing or repeating the tutorial can't be farmed.
- Then the real world: one next step on screen until the first guard is posted.

## 3. Vault and profile
- **Vault (only you):** six working places and three display spots, what each creature is doing, when it is awake, sort and filter. Each creature keeps its history: who caught it, who took it from whom, best legend.
- **Profile (everybody):** name, banner, backdrop, the three on display, home region, past seasons, proudest capture. Opened by tapping a name anywhere: map, ranks, fight reports.
- Display is safe and earns nothing. That is the point of it.
- The profile never shows Tokens, what is in the Vault, or a guard's plan.

## 4. Collecting
- **A book of the 16 species:** seen, owned, and which looks (Base, Shiny, Albino, Glitch). Species from living worship have no Glitch page, so no page can never be finished.
- **The 68 Founders** get their own pages with their history. They are one of a kind; nobody can own them all, and the book says so instead of showing an impossible 100%.
- Rewards are looks only.
- No Void in the Alpha. Its art and breeding come later.

## 5. Exchange, trades and items
**Exchange.** List at your price, inside a range around the usual price. Buyer pays, seller gets it less 5%, the fee is destroyed. No forced buyouts.

**Trades (new).** Creature for creature, one to three on each side, both people confirm the same exact offer. If anything in the offer changes, both confirmations clear.
- **No Tokens in a trade.** Tokens change hands only through the exchange, where there is a fee, a price range and a record. This closes the easiest way to feed a main account from a second one.
- Not tradable: a guard, a listed creature, one that changed hands today.
- **Same rarity for same rarity**, so nobody hands over a Crown for a Common.
- The limit is **per account per season**, not per pair of players: every second account would be a new pair. New accounts wait before they can trade.
- **Creatures you got for joining can't be traded or listed in your first season.** Otherwise each new account is a free gift to a main one.
- A second account can also post a weak guard for the main one to capture. No rule stops that cleanly, so repeat captures between the same two accounts go on the admin gauges.

**Items.** Lure, Tonic and Wall first, and make them earn their place. A fourth item needs a reason one of these can't cover. None adds power inside a fight.

## 6. Economy
**The known fault:** Tokens pile up. After seven nights a player who shops has 491 (easy) or 165 (full); one who doesn't has 1,045 or 441. There is nothing left to want.

What I would try, in this order, each measured alone with `strategies.mjs`:
1. A creature you have no room for is released and pays nothing. It alone was about 417 Tokens in an easy season.
2. A wall costs more the more land you hold. It drains the leader most.
3. Looks for your profile: backdrops, banners, frames. Something to want that never wins a fight.
4. Pay less per territory.

**Books:** every Token made or destroyed has a reason in the ledger, and the books must balance. That rule already exists and stays.

## 7. Admin
Ryan is the admin **and** a player, so the tools have to be fair as well as safe.

| Part | What it does |
|---|---|
| **Dials** | land pay, item prices, exchange fee and range, wild rarity, marches a day, rest. Each has a lowest and highest value in the database, is announced a full day before it starts, and can be put back in one tap |
| **Events** | a double wild night, one region that calls rare creatures, a prize at The Gate. Announced a day ahead, and the server picks the region |
| **Hand-outs** | give or take Tokens or an ordinary creature, with a reason. Always through the ledger. Never to the admin's own account, never a Founder that exists, never a Void |
| **Brakes** | pause the exchange, trades or marches, in public and with a reason, never across a night; a message to all players |
| **Gauges** | Tokens made and destroyed each night by reason, wins by home region, item use, unusual trades and captures. **Totals only during a season**, names afterwards, because players can't see each other's Tokens |
| **Log** | who, what, before, after, why. No role can edit or remove a row, and every row also goes to the public feed. Needed before there is a second admin |

- **No admin screen ever shows a guard's plan.**
- Admin rights are checked in the database for every action, never only in the app.

## Playing in real time
The prototype takes turns. The real game can't. To settle on paper and in a simulation before any code:
- When night falls, and whether a day in the game is a day in real life. My start: yes, one fixed hour, seven nights a season.
- **Posting for one minute.** Moving a creature is free, so I could guard with my best one just before night, score, and pull it back just after, risking nothing. That breaks the whole idea. My start: a guard scores only if it has
  stood since the night before, and can't leave until it has stood through one. The prototype hid this because rivals moved before night. It also covers everybody attacking in the last minute. Check what it does to a season's balance.
- **Walking out of a fight.** Starting one spends the march. Leaving it is a loss after a timer, or it becomes free scouting of a guard's plan.
- Somebody who is asleep or away for two days. Their guards already defend with plans set in advance.
- Too few people for 24 territories. My start: Vesper, Marrow and Halloran stay in the world, run by the server, and step back as people join.
- Fights are resolved by the server, one round at a time. A plan never reaches another player's browser, not even after an error.

## Not in the Alpha
Breeding, Void, clans in the scoring, raids, weather that changes rules, sound, payments, push notifications, more than 16 species. Discord alerts are the next milestone.

## What could sink it, in order
1. **Too much at once.** Seven systems. Each step in the roadmap must be playable by itself, and the ones at the end can be cut.
2. **Trades and second accounts.** One bad rule and the exchange feeds cheats.
3. **An empty world.** Five people, 24 territories.
4. **Polish on a moving target.** The look is locked first so screens are built once.
5. **Effects everywhere.** See the first picture in VISUAL-STYLE.md.

**If it runs long, cut depth, not systems.** First to go: events, collection rewards, Founder history pages, looks for sale, bigger trades than one for one. Never cut: fights resolved on the server, balanced books, the practice night in the
tutorial, the brakes and the log, the rehearsal.

## Finished when
One full seven-night season runs on a private copy, with all of these true:
- Nobody edits the database by hand.
- The books balance every night.
- No guard's plan appears in anything sent to a browser.
- A new account on a slow phone gets from the link to a first posted guard in under ten minutes, without help.
- Every screen passes the five checks in VISUAL-STYLE.md, on a real phone and in Safari.

_Second opinion: Fable, 2026-12-24. The one-minute guard, walking out, per-account limits, join creatures, totals-only gauges and the finish line are its points. So is playing a real-time season before building the exchange._
