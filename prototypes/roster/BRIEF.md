# M4.5b / Gen-0 roster: first-pass art

QUESTION: Do 16 species read as different, cool characters at 48 px, in one shared style?
CORE VERB: Scan the market strip and pick the one you want to own.
THROWAWAY: The page is. The sprite grids are candidates for the art manifest.
KEEP IF: Ryan can name favourites from the 48 px strip and signs off the roster.
KILL IF: A species needs its label to be recognised, or two look alike at market size.
RESULT: 2026-12-23, keep. Ryan approved the roster and names; the art is now in the unreleased app. All 16 built on a native 48x48 grid. Ignoring dark outlines,
no two sprites share more than 55% of their combined shape. Page checked at 375 px: every detail view opens,
outline toggle reverts, no overflow, no external requests.

Rebuild: `python3 build.py` (needs Pillow). `omen.json` is the approved Relay Moth with a colder face.
Not done: second part options, Glitch and Void kits, animation, production renderer.
