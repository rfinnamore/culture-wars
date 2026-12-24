# Menus: the live game

> **Describes the game that is live today.** The Alpha replaces these screens. For new work use [VISUAL-STYLE.md](VISUAL-STYLE.md) and [`prototypes/turf/ui/SCREENS.md`](../../prototypes/turf/ui/SCREENS.md).

_Approved, built in `web/` and live since 2026-12-24. Where the two differ, the app is right. Prototype: `prototypes/menus/index.html`. Style and shared parts: `shell.css`, `kit.js`, `app.js`. Reference screen: `screens/creature.js`._

**Feel:** a 16-bit night market. Stepped window frames, one gold button per window (the main action), a mint cursor on the focused item, creatures that breathe and talk. Pixel font for names, prices and buttons; plain font for small text. Settings can switch everything to the plain font.

**Map of the game:** five tabs: Map, Exchange, Vault, Clan, Ranks. The purse, Activity (with an unread count) and Settings sit in the header. Admin and How to play live inside Settings. Details open as sheets: from the bottom on phones, docked right on desktop.

**Rules for every screen**
- Buying and founding take two taps: the first arms the button and shows the exact price, and a price change disarms it. Layers and strikes take one tap with the cost on the button, as in the live game, because sieges are timed.
- A blocked action stays visible, disabled, and says why ("You need 40 more Tokens").
- The species is the headline wherever a creature appears ("Seraph"); its own name sits underneath in gold ("Altar Light"). In sentences: Seraph “Altar Light” (Ryan, 2026-12-24).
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

## The real screens
Built in `web/src/screens/` against the existing `api.ts` calls; the prototype is not imported. Read and unread activity is kept in browser storage, and
armed buttons disarm after five seconds.

## What replaces them
The turf war's own map, place, fight, night, creature and exchange screens, already built in the prototype. The line saying stats have no effect goes with the old game.
