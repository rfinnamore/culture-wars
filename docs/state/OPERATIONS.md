# Operations runbook

Everything below is proven from earlier chats. Commands run inside the Hermes container
(Linux) unless marked **Mac** (use the terminal tool with `device="user"`).

## Paths
- Repo: `/opt/data/projects/culture-wars` (git remote `origin` = github.com/rfinnamore/culture-wars)
- Scratch: `/opt/data/profiles/app/cache/scratch` (`$TMPDIR`). **Anything idle here for a day is deleted**, so never keep tools in it.
- Tools that must last: `/opt/data/profiles/app/tools/` (`gh`, and `culture-wars/` with the release scripts). `cloudflared` and `postgrest`
  were lost to the scratch cleaner; download them again into `tools/` when needed
- Secrets: `/opt/data/profiles/app/secrets/culture-wars-dev.env` (Supabase DB password plus
  PGHOST/PGPORT/PGDATABASE/PGUSER/SUPABASE_URL). **Never print, never commit.** Load with
  `set -a; . /opt/data/profiles/app/secrets/culture-wars-dev.env; set +a`. URLs need the
  password percent-encoded.
- Local dev vars: `web/.env.local` (publishable key + URL; git-ignored). In the Actions build
  the same two values live in `.github/workflows/deploy-web.yml` (publishable key is public).
- Routing skill: `/opt/data/profiles/app/skills/software-development/culture-wars-model-routing/`

## Everyday commands
```bash
cd /opt/data/projects/culture-wars
npm install && npm install --prefix web          # first time only
npm run test:db                                   # throwaway Postgres 17, no Docker; run x10 after SQL changes
npm run test:web                                  # rent on screen matches the database
cd web && npm run build && npm run lint && cd ..  # lint warnings ok, errors not
git push -q origin main                           # deploys the web app to Pages (Actions)
```
A push starts two workflows, **CI** and **Deploy web to GitHub Pages**. Watch the second:
`gh run list --workflow deploy-web.yml --limit 1`. Deploy watch: `gh run list --limit 3`, `gh run watch <id> --status`… `gh run watch <id> --exit-status`.
After a deploy Chrome on Ryan's Mac serves the cached page: hard reload **⌘⇧R**.

## Prototypes and generated files
```bash
node prototypes/war/build.mjs          # rebuild war/index.html after editing its rules, engine, app or style
node prototypes/war/test_engine.mjs    # rules, engine and 120 bot seasons
node prototypes/war/balance.mjs        # all 256 matchups (add --grid)
node prototypes/turf/lab.mjs '{"n":1000,"me":"prefers rivals","show":["homes","money","stuck"]}'  # the turf war under the final rules, six seats; the numbers in ECONOMY.md
/opt/hermes/.venv/bin/python prototypes/world/seats.py prototypes/world/seats.png                 # the six starts as a picture
node prototypes/war/strategies.mjs     # does skill win, and is any shortcut too strong? about a minute
node prototypes/menus/build.mjs && node prototypes/showdown/build.mjs
P=/opt/hermes/.venv/bin/python; W=prototypes/world      # the world map, in this order
$P $W/check_layout.py && $P $W/paint.py [PREVIEW_DIR] && $P $W/pack.py && node $W/build.mjs && node --test $W/test_map.mjs
node scripts/make-creature-data.mjs    # creature data for the web app, from the roster manifest
```
- Each `index.html` under `prototypes/` is one offline file: open it directly, no server needed. Add `?seed=12` to the war to replay the same one.
- After a rebuild, look at the page. The roster page once broke after it had been approved and nobody noticed.
- `docs/state/SPECIES.md` comes from `prototypes/roster/species_doc.py`. Python with Pillow is `/opt/hermes/.venv/bin/python`.
- One chat per branch. Two chats sharing this folder swept each other's staged files into the wrong commit.
- Before pushing, run `git log origin/<branch>..HEAD` and read what is going out. The repo is public.

### pixelfx
Copied into `web/src/fx/pixelfx` (see its `VERSION.md`), not installed. To look something up: `git clone https://github.com/patch-gg/pixelfx $TMPDIR/pixelfx && git -C $TMPDIR/pixelfx checkout 5294518ce7c72e48b6100a744596e0acf57f2826`. `docs/CATALOG.md` lists all 244 effects,
`docs/AUTHORING.md` explains how to make one, and `node tools/render.mjs <id> --gif` shows one. Rules and first picks: [VISUAL-STYLE.md](VISUAL-STYLE.md). Keep its `LICENSE` and `NOTICE.md` with the copy.

### The turf war page
`node prototypes/turf/ui/build.mjs` builds it, using the Vite in `web/` to pack the effects (`npm ci --prefix web` first). A push to `main` publishes it at `/culture-wars/turf/` together with the game; GitHub Pages refuses every other branch.

## Database migrations
```bash
cd /opt/data/projects/culture-wars
set -a; . /opt/data/profiles/app/secrets/culture-wars-dev.env; set +a
export U=$(node -e 'const e=process.env;const p=encodeURIComponent(e.SUPABASE_DB_PASSWORD??e.PGPASSWORD);process.stdout.write("postgresql://"+e.PGUSER+":"+p+"@"+e.PGHOST+":"+e.PGPORT+"/postgres")')
export SUPABASE_YES=1
npx supabase db push --remote="$U" --dry-run        # check the file list
npx supabase db push --remote="$U" --yes            # apply
```
- Release scripts, in `/opt/data/profiles/app/tools/culture-wars/` (load the secrets file first, except for `push.sh`, which does it itself):
  - `node snap.cjs FILE` saves a read-only copy of every live table. `node snap.cjs --compare BEFORE AFTER` was written for the creature
    release; adapt its expectations for the next one.
  - `push.sh --dry-run`, then `push.sh --yes`: `supabase db push` with the password hidden.
  - `node smoke.cjs` plays two made-up players on the live database inside a transaction and cancels it.
- Copies of the live data: `/opt/data/profiles/app/secrets/culture-wars-release/`. Private, never commit.
- Never edit a migration that has been deployed — add a new timestamped file.
- Supabase-only things (pg_cron) go in their own migration: the local test DB does not have them.
- Ad-hoc SQL against the hosted DB: a small node script in `$TMPDIR/pgt` using `pg.Client({
  password: process.env.SUPABASE_DB_PASSWORD, ssl: { rejectUnauthorized: false } })` with
  `set -a; . …; set +a` first. (Node 26 + `pg` are installed at the repo root.)
- Test an RPC on the hosted DB inside `begin … rollback`: insert a user in `auth.users`, set
  `request.jwt.claims`, `set local role authenticated`, call it, check the books, roll back.
- Supabase dashboard edits (Auth settings, redirect URLs) are done in Ryan's Chrome through
  computer use. Web form fields ignore AX value writes: use real foreground keystrokes or
  clipboard + ⌘V; **Save buttons need a pixel click with `delivery_mode=foreground`**; always
  confirm by reloading the page and reading the value back. Supabase Site URL =
  `https://rfinnamore.github.io/culture-wars/`.

## Admins
Only SQL can grant admin. Look up the account id first; usernames can be copied:
`update profiles set is_admin = true where id = '<account id>';`

## GitHub
- Commits use `App <app@local>`, set in this repo's git config. A rebuilt container may lose it.
- `gh` is not on PATH: `export PATH=/opt/data/profiles/app/tools:$PATH`. Git uses it to log in, so if a push says
  "could not read Username", reinstall it there and run `gh auth setup-git`.
- Logged in as `rfinnamore` (config in the container's home `.config/gh`). Credentials are the
  agent's own; don't print tokens. `git push` works without extra setup.
- The repo is public; never commit secrets.

## Model routing
Load skill `culture-wars-model-routing` and follow it. Quick reference:
```bash
R=/opt/data/profiles/app/skills/software-development/culture-wars-model-routing/scripts/route.py
python3 $R budget            # OpenRouter credit left; do not lower the $2 floor
python3 $R run ui --brief FILE      # DeepSeek (screens) — needs clean git tree
python3 $R run bulk --brief FILE    # DeepSeek (mechanical: seeds, tests, docs)
python3 $R review review --base <commit>       # GPT Astra; required for every core diff
#   add --context FILE for the functions the diff calls and docs/DECISIONS.md
python3 $R report            # costs per tier
```
- Write acceptance tests and the contract in the brief; verify the worker's output yourself
  (build, lint, read the diff) — never trust its summary.
- `core` diffs (anything that moves Tokens, grants power, or touches auth/RLS) go to the `core` tier
  (DeepSeek, high reasoning) from an Opus design, then the Astra review. Small core edits (<~30 lines)
  can be done in chat, but still need that review.
- Reviewers' findings: confirm against code, sort into fix / intended / not applicable, and
  tell Ryan which were declined and why. Known declined: BigInt-in-JS (prices capped 1e12).
- Budget: check `budget` at start and end of a milestone and tell Ryan. Costs of past runs are
  in `.routing/ledger.csv`.
- New chat per milestone; keep state in `docs/state/`.

## Controlling Ryan's Mac (computer use)
- The `computer_use` tool's driver session idles out. Revive from **Mac** terminal:
  `cd ~/.hermes/tools/cua-driver-0.21.0-darwin-arm64 && ./cua-driver call --socket /var/folders/n1/_pzj2w4175x019zt0rsny9t80000gn/T/hcua-4d876d3ae8.sock start_session '{"session":"hermes-2159c465d5b9"}'`
  (check the socket path with `pgrep -fl cua-driver`; the session id appears in the error).
- Helper scripts on the Mac's home: `~/.cws.py find|press|clickpx LABEL WINDOW` (window 14941 is
  the big Chrome window normally) and `~/.cws_click.py LABEL WINDOW`. `clickpx` converts
  native desktop coords to window pixels (window at 0,30, 1920×1050 → screenshot 1568×858).
- The `computer_use` wrapper sometimes drops `element` / `keys` args; when it does, use the CLI
  directly or the helper scripts (cua-driver `call click '{"element_token":…}'`, `hotkey`,
  `press_key`).
- Chrome JavaScript from Apple Events is off; drive the page via AX/cua or URLs with
  `osascript -e 'tell application "Google Chrome" to set URL of active tab of front window to "…"'`.
- Typing secrets/passwords: never in chat; clipboard paste only when needed for forms.
- Gmail/GitHub device flows happen in Ryan's Chrome; ask him or read the code from the page.

### Reloading after a deploy
Chrome has several windows, so background shortcuts are refused and ⌘⇧R may not land. This works,
and hashed asset names make it enough:
`osascript -e 'tell application "Google Chrome" to reload active tab of front window'`. Confirm something new is on screen before testing.

### Testing Retire live
Never on a real card. Insert an unowned hub (`slug 'zz-qa-…'`), search for it in the Admin tab so
it is the only row, retire it, then delete the row. Unowned retires write no ledger rows.

## Signed-in UI checks without the live game
`scripts/local-stack.ts` runs the built app on a throwaway database with every seed, real PostgREST
and no Discord. Its header has the commands; `/login/admin`, `/login/player` and `/fail/<table>` are
the useful URLs, plus `/war` (two clans, a Stronghold, a fortified border hub) and `/skip/15` (move
siege clocks on 15 minutes). PostgREST is a static binary: github.com/PostgREST/postgrest/releases,
`linux-static-x86-64`, unpacked into `/opt/data/profiles/app/tools/`. For phone checks set 375×812 with
`Emulation.setDeviceMetricsOverride`, and turn on `Emulation.setFocusEmulationEnabled`: a hidden tab
does not poll, which looks like a broken refresh.

## Testing the live app end to end
1. `osascript` set the active Chrome tab to `https://rfinnamore.github.io/culture-wars/` (hard reload
   after deploys), or open the tunnel only for ad-hoc hosting. Quick tunnel:
   `./cloudflared tunnel --url http://127.0.0.1:4173` after serving `web/dist` (see scratch
   `serve.sh`); remember to add its URL to Supabase redirect allowlist or set Site URL.
2. Drive with `~/.cws.py` (press "Buy for N T", then "Confirm N T" within 5 s — the armed state
   expires after 5 s and a scheduled refresh may also clear it).
3. Verify money in SQL: `select * from private.check_books()` returns 0 rows; check wallets,
   markets.pool, asset_sales, ledger.

## Local dev
```bash
cd /opt/data/projects/culture-wars && npm run dev   # vite on 5173, needs web/.env.local
```
Pages base path is `/culture-wars/` in production builds only; dev is `/`.

## The turf war on this machine
```
npm run test:db                         # 104 checks; the turf war's are tests/db/turf-*.test.ts
npm run test:web                        # presses the real app's buttons against the real functions
node scripts/turf-soak.ts 12            # random seasons looking for anything that jams, about 4 s each
node scripts/turf-odds.ts 40 casual     # how a person does against the rivals
PGLOG=1 node --test tests/db/...        # what Postgres itself says
node scripts/make-turf-facts.mjs && node scripts/make-turf-web.mjs    # after any change to the map, species, rules.js, fight.js or the shared styles
```
**Play it:** build with `VITE_TURF=1` and start `scripts/turf-stack.ts`; the two commands are at the top of that file. `/login/one` and `/login/two` sign in, `/do/open`, `/do/start`, `/do/dusk` and `/do/rivals` move things along. Two people need two browsers.

## Releasing the turf war (M5.8)
Not before Ryan says so. On top of the usual order (database first, then the site):
1. Apply `20261226000100` to `…500`. `…500` needs pg_cron, which is on.
2. Expose the schema `turf_api` in the project's API settings, next to `public`. **Never `turf` or `turf_rivals`.**
3. Give the database role `turf_rival` a login and a password by hand; put its connection string in the function secret `TURF_RIVAL_DB` and a random `TURF_RIVAL_KEY` beside it. Deploy `turf-rivals` without the login check, because the key does that.
4. Schedule a call to it every five minutes with the header `x-turf-key`. The key belongs in Supabase Vault, not in a migration. **This job isn't written yet.**
5. Ryan adds Discord ids to `turf.guest_list`, then `select turf.open_season()` and later `select turf.start_season(id)`, until the admin console exists (M5.4).
6. Set `VITE_TURF: '1'` in `deploy-web.yml`. Without it the site is still the old game.
7. Check signed in: join, one march, one night. `select * from turf.check_books()` and `select * from turf.faults` must be empty.
**Brake:** `select turf.pause(true)`. Nothing is lost while it is on.

## Sennight, the friends' build (Ryan, 2026-12-26)
His words: "for this test build make it so theres no discord, just have 5 profiles that my friends can choose and put their name on, no need for passwords since we are all friends for now then publish it to a playable state for us and give me the link". Then, asked for one shared world: "yes", and one real day for each night, at 9 pm Toronto time: "1".
- **Page:** https://rfinnamore.github.io/culture-wars/wizards/ . One self-contained file, `prototypes/tower/index.html`, copied to `web/public/wizards/index.html` **on `main` only**, with `preview.png` beside it.
- **With a code in the link (`#w=...`)** five friends share one season. Without one, or with `#solo`, it is the game alone, saved in the browser. A phone remembers the code.
- **The code is a secret.** The repo is public: never commit, log or screenshot it. It is in `/opt/data/profiles/app/secrets/sennight-world/friends.code`. Whoever has it can play as any of the five; that is by choice.
- **Database:** `supabase/wizards/world.sql`, applied by hand on 2026-12-26 in its own schema `wizards`, plus four functions `public.wizards_*` for signed-out phones. It isn't a migration, because the war's migrations of 2026-12-26 are **not** on the hosted database yet and must not ride along. To remove all of it: `drop schema wizards cascade` and drop the four functions.
- **Tool:** `/opt/data/profiles/app/tools/culture-wars/wizards.cjs` (`status`, `world`, `build`, `drop-world`), after loading the dev secrets. `whole.cjs` fingerprints everything else, before and after.
- **How it works:** the database keeps the list of moves and their moments, and knows no rules. Every phone replays the list (`prototypes/tower/world.js`). Nights are moments in the season's row, so no job has to run. The clock starts when the first friend joins; the first night is at least three hours away.

**To publish again**
1. Build, then `test_*.mjs`, `walk.cjs` at three sizes and once with `nosave`, `phones.mjs`, and `tests/db/wizards.test.ts` if the SQL changed.
2. In a separate worktree of `origin/main` replace the page and nothing else, commit, push. Never merge this branch into `main`: that would change `/turf/` and the live game.
3. Make a test world, play `LIVE=<page> CODE=<its code> node prototypes/tower/phones.mjs`, then `drop-world`.
- **Looks and words** can be published at any time.
- **A change to the rules, bots, companions or land changes `WORLD_BUILD` and locks everybody out of the running season.** Wait for the season to end, or ask Ryan and end it by hand (set its `nights` into the past). Then `wizards.cjs build <new>` right after publishing. The next "New season" starts on the new rules.
- **The solo game** has its own fixed number, `SOLO` in `build.mjs`. `test_solo.mjs` fails if its rules change.
