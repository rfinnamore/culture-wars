# Roadmap to Alpha

Rule: a milestone is finished when its test passes, not when its code exists.
Players are invited only once the game is worth playing, from milestone 5 on. Until then every
milestone is a build-level check by us, not a friend playtest.

| # | Milestone | Contains | Finished when |
|---|---|---|---|
| 0 | Setup | Vite + React + TS app, Supabase dev project, migrations, CI tests | A blank app deploys and a database test runs |
| 1 | Economy core | Users, hubs, token ledger, atomic buyout, fee, rent, price decay | 50 concurrent buyouts leave balances equal to the ledger |
| 2 | Core screens | Discord login, hub list, buy button, claim rent, activity feed, hosted URL | Signed in on the hosted URL, can buy, claim rent and see the feed |
| 3 | Culture cards | One-owner cards that pay market dividends, retire switch, profile trophy case, steal history, card design | A bought-out card shows its full history, and dividends never exceed fees |
| 4 | Map and clans | World map (40 hubs), clans, adjacency bonus, treasury, simple siege | Two clans fight over a border and the result is correct |
| 5 | Discord | Account link, clan roles, buyout and siege alerts | A buyout posts to Discord and links back into the game |
| 5b | Friend playtest | Invite 5 friends for 3 days on the full loop | **Go/no-go: do they come back?** |
| 6 | Closed alpha | One 7-day season, reset, admin tools, rate limits, exploit pass | 20-30 friends finish a season with no manual database fixes |

## Status
- 0 Setup: done. Hosted on GitHub Pages; CI runs the database tests and the build.
- 1 Economy core: done, including card dividends pulled forward from milestone 3.
- 2 Core screens: done. Discord login, 12-hub board, buy with confirm step, claim rent, activity feed, 5 s polling. Live at https://rfinnamore.github.io/culture-wars/ (GitHub Pages, Actions from main). Not yet a game anyone would play.
- 3 Culture cards: shipped. 8 markets, 68 cards, cards board, card detail with provenance, vault. Buying, pool fee and daily payout verified live. Still open: a UI for the admin retire switch (database command works; fold the button into milestone 6 admin tools).

## Cut until after alpha
Separate share trading and the bonding curve, live culture-data yields, sector booms, Power and
overclaiming, encirclement, King tax, insiding, payments, push notifications.
