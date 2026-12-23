# Release checklist: creatures and the new interface

_Nothing here has been run against the live project. It needs Ryan's go-ahead. Written 2026-12-23._

The database has to change **before** the site. The new site asks for columns that do not exist yet, so deploying it first
would leave every player with an empty game. The old site keeps working on the new database and simply shows the new names.

1. **Freeze.** The 68 founders and the manifest are final. After step 4 never run `scripts/make-creature-seed.mjs` again:
   it rewrites a migration that would then be deployed. Later changes need a new migration.
2. **Check locally.** `npm run test:db` ten times, `npm run test:web`, web lint and build.
3. **Check the live catalogue.** 68 cards (retired ones included), 40 hubs, no genomes, `private.check_books()` empty.
   Save the owners, prices, sales count, pools and wallets to compare afterwards.
   _Last looked 2026-12-23 19:53 UTC, read only: 68 cards, 40 hubs, none retired, 1 player, 3 sales, books empty, latest migration `20261224000600`. Check again on the day._
4. **Migrate.** `supabase db push --dry-run` must list exactly the three `20261225…` files, then push. The conversion locks
   `assets` and `markets` against writes for a moment; reads keep working. Any surprise in the catalogue stops it with nothing changed.
5. **Compare** with step 3: same owners, prices, pools, wallets and sales; 68 genomes; ten hubs per habitat; books empty.
6. **Deploy** by merging to `main`, wait for both workflows, hard reload, and play one buyout and one rent collection signed in.

**If step 4 fails:** nothing was changed; read the error, fix, repeat.
**If step 6 fails:** revert the merge. The old site works with the converted database. Old names and slugs are kept in
`private.creature_conversion`, so a new migration could restore them.

**Known limit:** past sales in Activity show a creature's new name, because history points at the creature, not at a copy of its name.
