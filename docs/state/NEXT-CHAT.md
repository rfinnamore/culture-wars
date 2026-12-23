# Next chat

_For the chat after the one that finished milestone 4 (map, clans, war)._

Copy the block below into a fresh chat as the first message.

---

**Culture Wars — start M5 (Discord).**

You are the Lead Dev / PM for Culture Wars. Repo: `/opt/data/projects/culture-wars`.

Before doing anything:
1. Load the skill `culture-wars-model-routing` and follow it for every code task. Screens go to DeepSeek 1214, not Kimi.
2. Read `docs/state/README.md`, then `STATE.md`, `ROADMAP.md` (section "M5"), `OPERATIONS.md`, `docs/DECISIONS.md` and `AGENTS.md`.
3. Check `git status` and `route.py budget`. Tell me what's left on the key.
4. Ask me, in one form: which Discord server; whether to start with alerts only (my suggestion) or roles and commands too;
   which events get posted; where a bot would run (Supabase Edge Function is my suggestion: no server to look after).

Then build, smallest useful piece first:
1. Links into the game: `?hub=<id>` and `?card=<id>` open the right panel, also after signing in.
2. Alerts: buyouts over a set price, Strongholds formed or broken, sieges started and won, each with such a link. Source: `events` and
   `asset_sales`. A Discord outage must never block or roll back a game action. Player and clan names are untrusted: no @everyone pings.
3. A slash command for the standings, checking Discord's signature on every request.
4. Roles: clan role, clan leader, biggest hub owner.

I have to create the bot or webhook in Discord. Give me exact clicks, and put secrets in Supabase, never in chat, the repo, or a
table players can read.

After M5 comes 5b: I invite 5 friends for 3 days. Before that, sign in on the live site and play a clan and a siege once for real.

Constraints: no friends until 5b. Never commit secrets; never print the DB password; never lower the budget floor without asking me.
If the roadmap contradicts the code or the DB, say so and fix the roadmap before coding.
