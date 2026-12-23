# Review log: autonomous run, 2026-12-23

Ryan asked for full designs of the menus, species, natures and stats, plus better faces and stances, and left the
decisions to me, with Fable as a second opinion. Everything is on `prototype/relay-moth`.

**Limits I kept:** no hosted data, no deploy, no merge to `main`, no Discord setup, no invitations, no migrations.

## Look at these first
1. **Roster:** `prototypes/roster/index.html`. Tap a creature; try its parts, forms, natures and voice lines.
2. **Menus:** `prototypes/menus/index.html`. Opens on the title screen. Add `?scene=war`, `new`, `empty` or `offline` for other states.
3. **Showdown:** `prototypes/showdown/index.html`. A quick fight that shows what the stats do.
4. Rules and numbers: [STATS.md](STATS.md) · [SPECIES.md](SPECIES.md) · [MENUS.md](MENUS.md).

## Still yours to decide
| # | Question | My pick |
|---|---|---|
| 1 | Sign off the 16 creatures, or name the ones to redraw | Sign off; Seraph and Gaja are the two I'd polish next |
| 2 | Names Gaja (Ganesh), Ananta (Vishnu), Talaria (Hermes) | Keep. Fable adds: the bigger question is whether figures people worship should be owned and bought at all |
| 3 | No Glitch or Void for Gaja, Ananta, Seraph and Ophan | Yes |
| 4 | Show stats in Alpha although they do nothing yet | Yes, with one quiet line saying so |
| 5 | Showdown as the first thing after Alpha | Yes, never with Tokens on it |
| 6 | The 68 old-to-new pairs in `prototypes/roster/founders.json` | Read them all. The Ammit pairs in Solar Dunes are the ones I'd look at hardest |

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
