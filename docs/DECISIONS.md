# Decisions

## Decided by Ryan
- **Cards are shares in their market.** Mechanic below approved.
- **Clans are player-founded.** Use "clan" everywhere in code and UI. A Country is only a card type; owning one gives no control over any clan.
- **Buyout prices decay over time.** Rate is a tunable setting; starting value 5% a day, to a floor.
- **Launch edgy.** Real public figures, politicians, parties and religions are in. Cut back if needed. Supporting requirement: every card has an admin "retire" switch that removes it and refunds the owner its last paid price, logged in the ledger.

## How a card acts as a share
- A market is a category: Memes, Politicians, Athletes, and so on.
- Each card has one owner and counts as exactly one share of its market. Rarity is status only and never changes the payout.
- Each card buyout charges a 5% fee: 3% to that market's pool, 2% burned.
- Once a day the pool pays out equally per card. The remainder from rounding stays in the pool. Unowned and retired cards' portions are burned.
- The number of cards per market is fixed for a season, so nobody is diluted midway.
- No separate share token, order book or bonding curve.
- Invariant: dividends never exceed fees collected, so dividends mint no Tokens. The one exception is a retire refund, which does. Wash trading loses at least 2% of volume even for someone who owns the whole market.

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

## Open
4. **Multi-accounts.** Discord login only for alpha, small starting balance, minimum account age. Otherwise alts buy the main account's hubs to funnel it their starting Tokens.
5. **Does being bought out hurt?** Decay mostly answers this: a quick buyout pays the old owner about 19%, but after about 3 days of 5% decay it pays less than they spent, before dividends. Check in playtest.
7. **Paid Vault Shields.** Drop; sell cosmetics only. Paid protection is pay-to-win.
8. **Season reset.** Tokens and hubs reset; cards become display-only trophies and new copies are minted each season.
9. **Frontend.** Vite. Next.js only if per-page link previews become essential.
