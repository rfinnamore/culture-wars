# Natures and stats

_2026-12-23. Stats and natures are approved and shown in the unreleased interface, where they have no effect. Numbers live in `prototypes/roster/manifest.json`; `scripts/simulate-stats.mjs` checks them._

**Two ideas for using them:** the war prototype ([BRIEF.md](../../prototypes/war/BRIEF.md)), which adds types and is waiting for Ryan's playtest, and the older siege clocks under *Garrison* below. If the war prototype is kept, it replaces Showdown and Garrison.

## The one rule
**Stats move clocks, never Tokens.** No stat, nature, rarity or mutation changes a price, a dividend, rent or a fee. A creature is worth more only because someone wants it.

## Four stats
| Stat | Means | Showdown | Siege clock (after Alpha) |
|---|---|---|---|
| **Might** | How hard it hits | Strike | Shortens the gap between strikes, for the attacker |
| **Guard** | How well it holds | Block | Lengthens that gap, for the defender |
| **Guile** | How well it cheats | Trick | Moves the wait before the first strike |
| **Nerve** | How long it stays standing | Head start | Moves how long the siege can last |

- Every species totals **24**, each stat 3 to 9. No species is simply better.
- A **nature** adds 1 to one stat and takes 1 from another, so an individual's stats run 2 to 10.
- Rarity and mutation add nothing. A Glitch hits exactly as hard as a common.
- No levels and no XP. Alts would farm them, and a forced buyout would steal the grind. A creature grows through its **Record** instead: owners, top price and sale history, all of which already exist.

## Twelve natures
Every raise/lower pair appears once. The instinct is the plan it fights with when its owner has not set one.

| Nature | Up | Down | Instinct | Reads as |
|---|---|---|---|---|
| **Brash** | Might | Guard | Strike, Strike, Trick | Swings first. Asks who you are second. |
| **Blunt** | Might | Guile | Strike, Strike, Block | Says it to your face, with its fist. |
| **Hotheaded** | Might | Nerve | Strike, Trick, Strike | One bad look away from an incident. |
| **Stoic** | Guard | Might | Block, Block, Strike | Has not moved since you started talking. |
| **Stubborn** | Guard | Guile | Block, Block, Block | Was told to move. That was the mistake. |
| **Wary** | Guard | Nerve | Block, Trick, Block | Knows where all the exits are. |
| **Sneaky** | Guile | Might | Trick, Trick, Block | Was behind you a moment ago. |
| **Nosy** | Guile | Guard | Trick, Strike, Trick | Already read your messages. Has notes. |
| **Twitchy** | Guile | Nerve | Trick, Block, Trick | Heard something. So did you, now. |
| **Smug** | Nerve | Might | Block, Trick, Strike | Losing on purpose. Allegedly. |
| **Dramatic** | Nerve | Guard | Strike, Block, Trick | Every scratch is a farewell scene. |
| **Loyal** | Nerve | Guile | Strike, Block, Block | Will remember your name through nine owners. |

A nature also picks the idle motion (lunge, stomp, shake, still, glance, sway), so two of the same species do not stand the same way.

## Species spread
| Species | Might | Guard | Guile | Nerve | Role |
|---|---:|---:|---:|---:|---|
| Omen | 4 | 5 | 9 | 6 | Trickster |
| Ophan | 4 | 7 | 8 | 5 | Sentinel |
| Filament | 8 | 3 | 7 | 6 | Striker |
| Talaria | 6 | 3 | 9 | 6 | Trickster |
| Lerna | 8 | 6 | 4 | 6 | Bruiser |
| Hart | 5 | 5 | 8 | 6 | Trickster |
| Mandrake | 8 | 5 | 3 | 8 | Bruiser |
| Gaja | 4 | 9 | 6 | 5 | Wall |
| Seraph | 7 | 5 | 4 | 8 | Endurer |
| Fafnir | 7 | 9 | 4 | 4 | Wall |
| Kraken | 7 | 7 | 6 | 4 | All-rounder |
| Ananta | 4 | 8 | 4 | 8 | Endurer |
| Sphinx | 4 | 6 | 9 | 5 | Trickster |
| Ammit | 9 | 5 | 4 | 6 | Striker |
| Sirocco | 8 | 4 | 8 | 4 | Striker |
| Ares | 9 | 6 | 3 | 6 | Bruiser |

## Showdown: replaced by the war prototype
The first, simpler fight, without types. Kept because the war prototype builds on its rules.

Pick a creature and lock three moves. Strike beats Trick, Trick beats Block, Block beats Strike. The winner of an exchange scores double its stat. Same move: the higher stat scores double the difference. Nerve is the head start. Highest score wins.

- **Works without being online together.** The defender fights with a saved plan or its instinct, so the result is instant and fits a polling game.
- **No Tokens, no ranking, no reward.** Anything paid would be farmed with alts.
- The server must draw the instinct's random move and resolve the fight. The client sends only the creature and three moves.
- Playable now: `prototypes/showdown/index.html`.

## Garrison: only if the war prototype is dropped
One creature per hub, posted by an owner who holds both. An attacking clan may name one champion. A missing side counts as 6 in everything.

| Clock | Today | With creatures | Limits |
|---|---|---|---|
| Gap between strikes | 15 min | 15 + Guard − Might | 10 to 20 min |
| Wait before the first strike | 15 min | 15 + defender's Guile − attacker's Guile | 10 to 20 min |
| Siege length | 240 min | 240 + 10 × (attacker's Nerve − defender's Nerve) | 200 to 280 min |

- A garrison standing on its home habitat gets +1 Guard.
- **Clocks are fixed when the siege starts** and stored on the siege. Buying the guard mid-siege takes the creature but not the clock. A sale or retirement clears the post for next time. Same principle as adjacency, which is also checked once.
- **Several clans, one strike clock.** The gap uses the highest Might among the clans now besieging the hub. A new siege can shorten it, never lengthen it, so a friendly clan cannot join with a weak champion to slow the real attackers. First wait and length stay per siege.
- A garrison never protects the creature itself from a buyout.
- Posting must take an hour to count, or owners will swap guards the moment a siege looks likely.
- Layer and siege costs do not change. Faster or slower strikes do change how often people *choose* to pay them, so re-run the economy simulation before building this.
- Build notes: lock both assets by id, then market, clan, profile, wallet as in AGENTS.md; re-check ownership after the lock; one post per hub and per creature by unique constraint; this is `core`.

## What Alpha stores
Nothing new. `genome` already holds species and nature, and stats are worked out from those two plus the manifest version. Players cannot edit them, and rebalancing is a manifest change rather than a data migration. Alpha shows the numbers with one quiet line: stats don't change price, dividends or rent.

## Balance check
```text
Species, estimated average result against the field with best play on both sides:
  kraken    7/7/6/4  avg 52.5%  worst 49.8%  best 57.4%
  fafnir    7/9/4/4  avg 51.6%  worst 44.3%  best 57.2%
  sirocco   8/4/8/4  avg 50.8%  worst 44.3%  best 57.0%
  lerna     8/6/4/6  avg 50.6%  worst 43.7%  best 56.3%
  hart      5/5/8/6  avg 50.5%  worst 44.8%  best 54.1%
  gaja      4/9/6/5  avg 50.4%  worst 46.1%  best 56.3%
  ophan     4/7/8/5  avg 50.0%  worst 44.0%  best 57.0%
  talaria   6/3/9/6  avg 49.8%  worst 43.1%  best 56.4%
  ares      9/6/3/6  avg 49.8%  worst 42.6%  best 57.8%
  sphinx    4/6/9/5  avg 49.6%  worst 43.6%  best 55.9%
  omen      4/5/9/6  avg 49.6%  worst 43.0%  best 54.7%
  seraph    7/5/4/8  avg 49.6%  worst 43.8%  best 55.2%
  ammit     9/5/4/6  avg 49.3%  worst 42.8%  best 56.1%
  ananta    4/8/4/8  avg 49.0%  worst 43.0%  best 55.0%
  mandrake  8/5/3/8  avg 48.7%  worst 42.8%  best 56.4%
  filament  8/3/7/6  avg 48.4%  worst 42.2%  best 54.8%
Nature, estimated average change in result:
  wary       +0.6 points
  hotheaded  +0.4 points
  twitchy    +0.4 points
  stoic      +0.1 points
  sneaky     -0.1 points
  stubborn   -0.4 points
  smug       -0.6 points
  nosy       -0.7 points
  blunt      -0.8 points
  brash      -0.8 points
  dramatic   -1.0 points
  loyal      -1.1 points
Largest best-response gap: 2.71% (0.0271; limit 3%, blunt fafnir vs ophan)
Siege (estimated): five layers fall in 50 to 100 minutes (75 today); least time left over 106 minutes.
Multi-attacker (estimated): gap uses the highest Might among besiegers (10-20 minutes); adding a weaker champion never lengthens it.
PASS
```

These are estimates of best play on both sides. Real players will be more lopsided, so check again with real Showdown results.
