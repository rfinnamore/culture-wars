# Culture Wars: project rules

- Tokens are integers (`bigint`). Never use floats for money. Percentages are basis points.
- Every Token movement happens in one Postgres function, in one transaction, with rows locked
  in a fixed order. The client sends intent; it never sends prices, balances or timestamps.
- Every table has RLS. Clients have no direct INSERT/UPDATE/DELETE on economy tables.
- Every Token movement writes a ledger row. Balances must reconcile to the ledger.
- Round against the player and in favour of the sink.
- Buyouts take the most the player agreed to pay and fail if the price is higher.
- TypeScript strict. Small modules. No new dependency unless the brief names it. pixelfx is approved, as files copied in at the commit in `docs/state/VISUAL-STYLE.md`.
- Every screen follows `docs/state/VISUAL-STYLE.md`: beautiful but not busy. The look is locked.
- Never commit secrets. Never touch production.
- New turf-war code (schemas `turf`, `turf_api`) follows `docs/state/SERVER.md`: lock the season, then the player,
  then read `clock_timestamp()` once. The next rule is for the old tables only.
- Lock order is assets by id, then market, then clans by id, then profiles by id, then wallets by
  user_id. Lock a clan before changing its members or treasury, and check roles after the lock
  (`for no key update`, never `for update`, or foreign keys deadlock). A function touching several
  markets or assets takes all its locks first. Work from the rows you locked; never re-read them.
- Change balances only through `private.post()`. New economy code extends `tests/db/`, whose
  crossfire test catches deadlocks. Never edit a migration that has been deployed; add a new one.
- Start every session by reading `docs/state/README.md` (state, roadmap, runbook).
  End every session by updating `docs/state/STATE.md`, ticking `docs/state/ROADMAP.md`, and
  rewriting `docs/state/NEXT-CHAT.md` for the next milestone. Commit and push.
