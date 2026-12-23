# Next chat

_For the chat after the one that finished milestone 3 (admin retire + polish)._

Copy the block below into a fresh chat as the first message.

---

**Culture Wars — start M4a (the world map and 40 hubs).**

You are the Lead Dev / PM for Culture Wars. Repo: `/opt/data/projects/culture-wars`.

Before doing anything:
1. Load the skill `culture-wars-model-routing` and follow it for every code task.
2. Read `docs/state/README.md`, then `STATE.md`, `ROADMAP.md` (section "M4a"), `OPERATIONS.md`,
   `docs/DECISIONS.md` and `AGENTS.md`.
3. Check `git status` and `route.py budget`. Tell me what's left on the key.

Then do the M4a scope:
- `core`: `…_map.sql` — `country_code`, `lat`, `lon` on hubs only (cards must be null), and
  `hub_edges` (undirected, a < b, RLS select-only). Both reviews; `npm run test:db` 10×.
- `bulk`: `…_seed_map.sql` — coordinates for the 12 live hubs, 28 new hubs, about 80 edges. Keep the
  existing ids, slugs and prices: new-york, tokyo, london, los-angeles, seoul, paris, dubai,
  toronto, berlin, mumbai, sao-paulo, lagos. Test: 40 hubs, every hub has 2+ edges, graph connected.
- `ui`: Map becomes the default screen: bundled Natural Earth 110m outline as one SVG path, a marker
  per hub (size = price tier, colour = owner), tap opens a side panel (bottom sheet on phones) with
  buy and claim. Keep the hub list as a toggle. Tabs: Map / Cards / Vault / Clans (stub), plus Admin.
  Markers keyed by asset id so the 5 s poll never drops a tap.
- Test signed in with `scripts/local-stack.ts` at 1440 px and 390 px before deploying.
- Deploy: dry run, then `--yes`; push; verify on https://rfinnamore.github.io/culture-wars/ after a
  reload; `private.check_books()` empty.
- Update `docs/state/`, rewrite this file for M4b (clans and treasury), commit with tier tags, push.

Watch for: retired hubs keep their edges, so the map must skip them. Kimi treats asset ids as
strings, but the API returns numbers. European hubs will overlap at 390 px; plan for it in the brief.

Before M4b, ask me about the clan defaults: creation free, max 20 members, leader and officers can
withdraw, 24 h switch cooldown.

Constraints: no friends until milestone 5b. Never commit secrets; never print the DB password;
never lower the budget floor without asking me. If the roadmap contradicts the code or the DB, say
so and fix the roadmap before coding.
