# Menus: full design

_Design proposal, 2026-12-23. Prototype: `prototypes/menus/index.html`. Style and shared parts: `shell.css`, `kit.js`, `app.js`. Reference screen: `screens/creature.js`._

**Feel:** a 16-bit night market. Stepped window frames, one gold button per window (the main action), a mint cursor on the focused item, creatures that breathe and talk. Pixel font for names, prices and buttons; plain font for small text. Settings can switch everything to the plain font.

**Map of the game:** five tabs: Map, Exchange, Vault, Clan, Ranks. The purse, Activity (with an unread count) and Settings sit in the header. Admin and How to play live inside Settings. Details open as sheets: from the bottom on phones, docked right on desktop.

**Rules for every screen**
- Buying and founding take two taps: the first arms the button and shows the exact price, and a price change disarms it. Layers and strikes take one tap with the cost on the button, as in the live game, because sieges are timed.
- A blocked action stays visible, disabled, and says why ("You need 40 more Tokens").
- Colour is never the only signal: rarity has a mark and a word, stats have arrows, sieges have an icon and a word.
- Touch targets are 44 px or more. No sideways scrolling at 375 px except inside the map.
- Old data stays on screen when a refresh fails.

## Screens
| Screen | Holds | States |
|---|---|---|
| **Title** | Name, one line, three creatures from different habitats, Sign in with Discord | signing in, sign-in failed |
| **Map** | Pixel world map, 40 hubs, routes, clan colours, Strongholds, layer and siege marks; Map/List switch; next-step guide | loading, no hub yet |
| **Hub sheet** | Price, owner, rent, habitat, layers, siege clocks; buy, collect, fortify, besiege, strike | unowned, mine, rival, fortified, under siege, breached |
| **Exchange** | 68 creatures as tiles; habitat, Dawn/Dusk and sort controls; pool totals | nothing matches |
| **Creature sheet** | Animated portrait, voice line, price, owner, pool; About / Stats / Record | mine, too expensive, armed, taken |
| **Taken** | Full beat after a buyout: portrait, first words, cost, next price | first owner, taken from someone |
| **Vault** | My creatures on a shelf, my hubs, rent to collect, what can be taken from me | empty |
| **Clan** | Without one: browse, join, found. With one: treasury, land, sieges, members, roles | waiting period, full, leader, officer, member |
| **Ranks** | Players by holdings, clans by hubs | not ranked yet |
| **Activity** | Bought out, sold, payday, siege, clan news. Losses first, each with a way back | nothing new |
| **Settings** | Motion, plain font, How to play, Admin (admins only), sign out | |
| **Admin** | Search and retire, with a confirm step | no match |

## Building it for real
The prototype proves layout, wording and flow on made-up data. For M4.5c, rebuild these screens in the React app against the existing `api.ts` calls; do not import the prototype. Suggested order, one brief each: style and shared parts, creature sheet and Taken, Exchange, Vault, map and hub sheet, clan, ranks and activity, settings and admin.

New needs the live app does not have yet: read and unread activity (browser storage is enough) and a clear notice for the person who was bought out. Keep the live app's five-second disarm on armed buttons; the prototype does not have it.

## Later, not in Alpha
Garrison and Showdown screens wait for their systems ([STATS.md](STATS.md)). Alpha shows stats with one quiet line: they don't change price, dividends or rent.
