# Culture Wars: project rules

- Tokens are integers (`bigint`). Never use floats for money. Percentages are basis points.
- Every Token movement happens in one Postgres function, in one transaction, with rows locked
  in a fixed order. The client sends intent; it never sends prices, balances or timestamps.
- Every table has RLS. Clients have no direct INSERT/UPDATE/DELETE on economy tables.
- Every Token movement writes a ledger row. Balances must reconcile to the ledger.
- Round against the player and in favour of the sink.
- Buyouts take an expected price or version and fail if it changed.
- TypeScript strict. Small modules. No new dependency unless the brief names it.
- Never commit secrets. Never touch production.
