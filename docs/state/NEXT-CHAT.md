# Next chat: M5.1, the look proven on one screen

Paste this as the opening message:

> Culture Wars: start M5, the Alpha, with step M5.1. You are my Lead Dev / PM.
> Repo: `/opt/data/projects/culture-wars`, branch `prototype/relay-moth`.
> Load `culture-wars-model-routing`, `prototype-fast` and `web-game-playtest`. Read `docs/state/NEXT-CHAT.md` first, then `docs/state/VISUAL-STYLE.md`,
> `docs/state/ALPHA.md`, `docs/state/ROADMAP.md`, `docs/DECISIONS.md`, `AGENTS.md`, `prototypes/turf/BRIEF.md` and `prototypes/turf/ui/SCREENS.md`.
> Check git status and route.py budget, tell me what's left, then build the fight screen with pixelfx effects and show it to me before touching any other screen.

**Before you paste it: pick the subscription model for the chat** (`claude-subscription-directsdk-experimental`, the profile's default). The last chat ran through OpenRouter and used about $5 of the workers' budget in one turn.

## Where things stand
- **Kept:** the turf war. Playable at https://rfinnamore.github.io/culture-wars/turf/. Ryan called the look fantastic and locked it.
- **Live game:** still the old rules (hubs, buyouts, sieges). Ryan is the only player. **Leave it alone until M5.8.**
- **M5 so far:** planned, nothing built. ALPHA.md is my design from Ryan's list; DECISIONS.md has what he actually decided.
- **pixelfx:** read, measured and tried on two of our screens. Nothing is copied into the repo yet.

## Your job: M5.1
Prototype only, in `prototypes/turf/`. The full checklist is in ROADMAP.md. In this order:
1. **One page on how a real fight runs:** starting spends the march, a timer each round, leaving is a loss. Leave room for the timer on the screen. No server work.
2. **Copy pixelfx in** at commit `5294518ce7c72e48b6100a744596e0acf57f2826`, core and about eight effects, with `LICENSE` and `NOTICE.md`. Put our `fx` module in front of it.
   - It is written as ES modules. The prototype page is classic scripts packed by `ui/build.mjs`, so it needs a bundling step. pixelfx itself uses `esbuild`, which worked in my test.
   - Decide where the copy lives so the real app in `web/` can use the same files later.
3. **The fight with effects.** First picks and their real sizes are in VISUAL-STYLE.md. Law, dream and hunger have no pick yet.
4. **Fix the fight window's height** at 375 x 667. The three move buttons are cut off at the bottom.
5. **Try our creature as pixelfx's `actor`.** Yes or no, written down in VISUAL-STYLE.md.
6. **The exchange, quietly.** At most one whisper and one speak.
7. **Show Ryan**, on his phone. He decides by looking.

Stop there. M5.2 is a new chat.

## Don't get caught by these
- **"Heavily used" and "not busy" pull against each other.** Ryan's rule wins ties: not busy. Use effects in many places, one at a time. The test picture is `prototypes/look/fx-calm-or-busy.png`.
- Stock colours clash with ours. The default pickup burst is bright pink.
- 73 effects draw a grey man. If one turns up on screen, that is why.
- Speeds in VISUAL-STYLE.md are from the server. Nothing has been timed on a phone.
- Tests in Node have no eyes. A missing backdrop and a squashed picture once passed all of them. Look at every screen yourself, at 375 px.
- My layout check missed the cut-off buttons because the window can scroll. Check that the fight does **not** scroll.
- The headless browser tab goes blank between calls; open the page again at the start of each one. A 70 KB script sent as one message failed; load big ones with a script tag from a local server.
- Effects must not slow the tests down: whole seasons are played through the buttons, so a press can never wait for an animation.

## Ask Ryan, but not before he has seen the fight
Three decisions for M5.2, with my recommendations, are at the bottom of the M5 section in ROADMAP.md: the old game at the switch, what survives a season, whether the server's rivals stay. Ask them as numbered questions.
In passing: which creature would he want back? He never said.

## How Ryan wants it run
- Opus designs, draws and checks. DeepSeek codes from a written contract. Astra reviews everything that moves Tokens or creatures. Fable gives a second opinion on big choices.
- Decide design, naming and taste yourself, log it in REVIEW-LOG.md, move on. Ask before anything live, public or irreversible, and before changing what the game is.
- Short, plain messages. He reads on his phone and answers by number. One composite picture beats a description.
- He reacts to what he sees. He rejected tacky names, flat faces and stiff stances. Bold shapes and character beat neatness.

## Watch out
- **A push to `main` deploys the live site.** Push only to `prototype/relay-moth`. When Ryan wants to try something on his phone, ask him before merging to `main`; that is what updates `/turf/`.
- The repo is public. Read `git log origin/<branch>..HEAD` before pushing. The audit's findings stay out of docs, commits and comments; the report is in `/opt/data/profiles/app/secrets/culture-wars-audit/`.
- Never print or hint which old card became which creature. Never rerun `scripts/make-creature-seed.mjs`.
- One chat per branch. `docs/state/SPECIES.md` is generated by `prototypes/roster/species_doc.py`.
- Scratch is wiped after a day idle. Tools live in `/opt/data/profiles/app/tools/`.

## Rules
No hosted data changes, deploy, Discord setup or invitations without Ryan's say. No friends before M7.
Never print or commit secrets. Don't lower the budget floor without asking.
