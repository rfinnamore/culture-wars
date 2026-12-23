# Roadmap to Alpha

Rule: a milestone is finished when its test passes, not when its code exists.

| # | Milestone | Contains | Finished when |
|---|---|---|---|
| 0 | Setup | Vite + React + TS app, Supabase dev project, migrations, CI tests | A blank app deploys and a database test runs |
| 1 | Economy core | Users, hubs, token ledger, atomic buyout, fee, rent, price decay | 50 concurrent buyouts leave balances equal to the ledger |
| 2 | First playable | Discord login, hub list, buy button, live updates, activity feed | 5 friends play for 3 days. **Go/no-go: do they come back?** |
| 3 | Culture cards | One-owner cards that pay market dividends, retire switch, profile trophy case, steal history, card design | A stolen card shows its full history, and dividends never exceed fees |
| 4 | Map and clans | World map (40 hubs), clans, adjacency bonus, treasury, simple siege | Two clans fight over a border and the result is correct |
| 5 | Discord | Account link, clan roles, buyout and siege alerts | A buyout posts to Discord and links back into the game |
| 6 | Closed alpha | One 7-day season, reset, admin tools, rate limits, exploit pass | 20-30 friends finish a season with no manual database fixes |

## Status
- 0 Setup: app builds, tests run, database deployed. Still needs hosting and a GitHub remote.
- 1 Economy core: done, including card dividends pulled forward from milestone 3.
- 2 First playable: built and verified live (Discord login, 12-hub board, buy with confirm step, claim rent, activity feed, 5 s polling). Hosted at https://rfinnamore.github.io/culture-wars/ (GitHub Pages, deployed by Actions from main). Ready for the 3-day friend test.

## Cut until after alpha
Separate share trading and the bonding curve, live culture-data yields, sector booms, Power and
overclaiming, encirclement, King tax, insiding, payments, push notifications.
