# Release record: creatures and the new interface

**Released 2026-12-24, 02:49 to 02:52 UTC, on Ryan's "ship it".** Commit `e8d37b3`.

| Check | Result |
|---|---|
| Local: database tests ten times, web tests, lint, build | all passed |
| Dry run | exactly the three `20261225…` files |
| Before and after: owners, prices, wallets, pools, sales, ledger, hub names, config | identical |
| 68 creatures (16 species), ten hubs per habitat, no old card name left in public tables, books | correct |
| Live database, two made-up players in a cancelled transaction: buy, resell, collect rent, blocked edits, signed-out access | passed, nothing kept |
| Site: both workflows, served files, signed-out page | passed, no errors |
| **Signed in on the live site** | **not done; Ryan's to do** |

One GitHub check failed after the release with "deadlock detected". Cause: the test's own shortcut for resetting payday, not the game. Under heavy load it
failed 45 times in 48 rounds; with only that line fixed, 0 in 48.

The full copy of the data from just before is outside the repo (see OPERATIONS.md). **Never run `scripts/make-creature-seed.mjs` again**: it rewrites a
migration that is now deployed.

The checklist below is kept as the pattern for the next release.

---

The database has to change **before** the site. The new site asks for columns that do not exist yet, so deploying it first
would leave every player with an empty game. The old site keeps working on the new database and simply shows the new names.

1. **Freeze.** The 68 founders and the manifest are final. After step 4 never run `scripts/make-creature-seed.mjs` again:
   it rewrites a migration that would then be deployed. Later changes need a new migration.
2. **Check locally.** `npm run test:db` ten times, `npm run test:web`, web lint and build.
3. **Check the live catalogue.** 68 cards (retired ones included), 40 hubs, no genomes, `private.check_books()` empty.
   Save the owners, prices, sales count, pools and wallets to compare afterwards.
4. **Migrate.** `supabase db push --dry-run` must list exactly the three `20261225…` files, then push. The conversion locks
   `assets` and `markets` against writes for a moment; reads keep working. Any surprise in the catalogue stops it with nothing changed.
5. **Compare** with step 3: same owners, prices, pools, wallets and sales; 68 genomes; ten hubs per habitat; books empty.
6. **Deploy** by merging to `main`, wait for both workflows, hard reload, and play one buyout and one rent collection signed in.

**If step 4 fails:** nothing was changed; read the error, fix, repeat.
**If step 6 fails:** revert the merge. The old site works with the converted database. Old names and slugs are kept in
`private.creature_conversion`, so a new migration could restore them.

**Known limit:** past sales in Activity show a creature's new name, because history points at the creature, not at a copy of its name.
