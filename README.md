# Culture Wars

Play: https://rfinnamore.github.io/culture-wars/

    npm install && npm install --prefix web
    npm run test:db   # economy tests on a throwaway local Postgres, no Docker needed
    npm run test:web  # what the screen shows matches what the database does
    npm run dev       # web app
    node scripts/simulate-economy.ts   # a month of play with bots, to compare settings

- `supabase/migrations/` database schema and all game rules that move Tokens
- `tests/db/` economy tests, including concurrency
- `web/` React app
- `prototypes/` standalone pages to open in a browser; the game does not import them. `turf/` is the newest, playable at https://rfinnamore.github.io/culture-wars/turf/
- `docs/` roadmap, decisions, original handoff

Tunable numbers (fees, decay, starter Tokens) live in the `economy_config` table.
