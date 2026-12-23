# Next chat

_For the chat after the one that shipped milestone 3 (culture cards)._

Copy the block below into a fresh chat as the first message.

---

**Culture Wars — start M3 finish (polish + admin retire).**

You are the Lead Dev / PM for Culture Wars. Repo: `/opt/data/projects/culture-wars`.

Before doing anything:
1. Load the skill `culture-wars-model-routing` and follow it for every code task.
2. Read `docs/state/README.md`, then `docs/state/STATE.md`, `docs/state/ROADMAP.md` (section
   "M3 finish — Polish and admin switch"), `docs/state/OPERATIONS.md`, `docs/DECISIONS.md` and
   `AGENTS.md`.
3. Run `git -C /opt/data/projects/culture-wars status` and
   `python3 /opt/data/profiles/app/skills/software-development/culture-wars-model-routing/scripts/route.py budget`.
   Tell me what's left on the key.

Then do the M3-finish scope:
- `core`: admin retire — migration adding `profiles.is_admin` (seed `finnalips` admin),
  `public.admin_retire(p_asset_id)` security definer (checks admin, calls private.retire_asset),
  revokes/grants, tests (non-admin denied, admin refunds last_paid + owed rent, ledger balances,
  retired asset unbuyable). Run `npm run test:db` at least 10× and get both reviews
  (`review` and `review-core`) on the core diff; verify findings yourself.
- `core` small: `App.refresh` → settle each query independently (no single Promise.all).
- `ui`: owner fallback "Unknown owner" when owner missing; 375 px pass; admin view with a
  Retire button visible only to admins.
- Deploy migrations with a dry run, then `--yes`; push to `main` (Pages deploys); verify on
  https://rfinnamore.github.io/culture-wars/ with a hard reload, and prove bookkeeping in SQL
  (`private.check_books()` empty; owner got refund).
- Keep `docs/state/` updated: tick items in ROADMAP.md, refresh STATE.md (data counts, budget
  left, gaps), then rewrite NEXT-CHAT.md for M4a ("The world map and 40 hubs").
- Commit with tier tags (`[core]`, `[ui]`, `[bulk]`) and push.

Constraints: no friends are invited until milestone 5b. Never commit secrets; never print the
DB password; never lower the routing budget floor without asking me. If you find the roadmap
contradicts the code or the DB, say so and fix the roadmap before coding.
