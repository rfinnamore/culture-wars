# Turf war prototype

Live at https://rfinnamore.github.io/culture-wars/turf/ (published with the site on every push to `main`). Locally open `ui/index.html`: it works offline, on a phone or a computer, and keeps your season if you close it.

```text
QUESTION:   Does the turf war give you a reason for every move?
CORE VERB:  March a creature on a neighbour, and decide who you dare leave on guard.
THROWAWAY:  yes. The real version is M5, with the server deciding fights.
KEEP IF:    Ryan starts another season unasked, and can say why he made each move and name a creature he wants back.
KILL IF:    the reasons are "cheapest" or "nearest", or one kind of move wins every turn.
RESULT:     kept, Ryan, 2026-12-24. He asked for a full alpha around it and called the look fantastic.
```

- Rules for players: [RULES.md](RULES.md). Engine and rivals: [ENGINE.md](ENGINE.md). Screens: [ui/SCREENS.md](ui/SCREENS.md).
- Checks: `node --test prototypes/turf/test_fight.mjs prototypes/turf/test_engine.mjs prototypes/turf/ui/test_screens.mjs`, `node prototypes/turf/strategies.mjs 200` (`LEVEL=easy` for a first season).
- Build: `/opt/hermes/.venv/bin/python prototypes/look/paint.py` (art), then `node prototypes/turf/ui/build.mjs`.

## How hard is it?
Share of 200 seasons won against three rivals. A fair share is 25%.

| Player | First season | Full strength |
|---|---|---|
| Plays well | 76% (80 seasons) | 26% |
| Plays well, but one move in three is random | 60% (80 seasons) | 16% |
| Simple habits, and watches "tonight you score" | 48% | 12% |
| Simple habits: best chance of winning, then guards at home | 30% | 10% |
| Hides everything, or never marches | 0% (80 seasons) | 0% |

## Known problem: Tokens pile up
Average Tokens after night seven, 100 seasons: 491 (easy) and 165 (full) for a player who shops, 1,045 and 441 for one who never does. Captures that don't fit are sold for half price, which alone makes about 417 in an easy
season. Tokens buy no points, so win rates hold, but late in a season there is nothing worth wanting. Fix before the real version, where Tokens would carry over: pay nothing for overflow, pay less per territory, or give Tokens a better use.

## Known problem: the fight window is too tall on a small phone
At 375 x 667 it scrolls and cuts off the bottom of the three move buttons. SCREENS.md says it must fit. Fixed in M5.1.

## Not built
- Special rules appearing one at a time in the first season. Each creature's rule is on its card instead.
- Reopening the night report after a reload.
