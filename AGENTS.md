# tinyZoo agent guide

Full product and game spec: docs/SPEC.md (read before any game work).

## Hard rule: images are Grok Bot’s, animation is shared

**Images** are produced by Grok Bot only: sprites, backgrounds, character body parts, and mockups. The coding agent must never generate, redraw, edit, or substitute an image asset. That includes erasing a seat pad, painting a shadow, trimming a sprite, or regenerating a WebP.

**Animation** is shared. For each character, Grok Bot creates the parts, the initial Rive rig, and the first moving sample. Erez approves that sample. After that, the coding agent may tweak timing and motion, add or adjust animations and state machines from those existing parts (the Rive CLI is the expected tool), and adjust placement and timing in code. A new animation still needs Erez’s approval of a moving sample before it is integrated.

A new or changed **drawing or part** is not a code task. Stop. Append [docs/art-requests.md](docs/art-requests.md) (asset, size, states or poses, where it is used, why). Tell Erez to pass it to Grok Bot. Wait for the file.

Handoff for coding agents (Claude Code) and for Grok Bot (art, animation, prompts). Erez reviews playable builds. He does not want a feature dump, a tutorial, or a regression.

The code on the branch you were given is the source of truth. Older docs describe earlier designs. Link them. Do not paste them in again, and do not treat them as the live rules when they disagree with `src/`.

## Docs already in the repo

| Doc | What it is |
| --- | --- |
| [README.md](README.md) | How to install, run, and where files live. Stale in places: it still says six balloon levels, a candy jar, a pointing hand in every game, and a zzz on sleeping animals. The code does not match that. |
| [CREDITS.md](CREDITS.md) | Art masters, Fredoka, synthesized audio, English Web Speech. |
| [docs/balloon-levels.md](docs/balloon-levels.md) | An older twelve-level sketch (any-balloon level 1, jar, gifts, a boss balloon). Not the rules in `logic.ts`. |
| [docs/balloon-play.md](docs/balloon-play.md) | Play feel: no reading, wrong taps are not a fail, speech carries the words. The jar and candy sections are the old meter. |
| [docs/balloon-v2-design.md](docs/balloon-v2-design.md) | Proposal. It says the shipping game is unchanged. Do not build it unless Erez asks. |
| [docs/balloon-v3-design.md](docs/balloon-v3-design.md) | The sheet that led to the current monkey: sitting monkey, slot row, colour burst, climb only on the last level. The file still says it is a proposal and points at [mockup/balloon-v3.html](mockup/balloon-v3.html). |
| [docs/jungle-twist-options.md](docs/jungle-twist-options.md) | Three replacements for the rejected leaf-on-the-balloon idea, with pictures in [docs/jungle-twists/](docs/jungle-twists/). Patterns is the written recommendation. Erez has not picked one. |
| [docs/art-requests.md](docs/art-requests.md) | The queue a coding agent writes when it needs a new or changed drawing or part from Grok Bot. |
| [mockup/balloon-v2.html](mockup/balloon-v2.html), [mockup/balloon-v3.html](mockup/balloon-v3.html), [mockup/design-sheet.html](mockup/design-sheet.html) | Moving pictures used to approve an idea before it became game code. |

That is the full markdown set.

## Product

tinyZoo is a production 2D web game for ages 3–5. It is played mostly on a phone, and it also has to work on a laptop. Stack: Vite, TypeScript, DOM and CSS (transforms and opacity), one canvas for particles (`src/fx/particles.ts`), a PWA (`public/manifest.webmanifest`, `public/sw.js`, `base: './'` in `vite.config.ts`). There is no game-engine runtime and no Rive package yet.

The hub shows eight animals, in this order in `src/core/types.ts`: elephant, penguin, lion, monkey, giraffe, panda, hippo, turtle. Each is meant to be its own mini-game. Today only elephant memory and monkey balloons set `available: true` in `src/games/registry.ts`. The other six are on the map and do not open a game. That is Phase 2.

## What Erez will not accept

These are product rules, not a description of every line of code. If the code breaks one, the code is wrong.

- Production quality. No placeholder art, no “we’ll fix the motion later,” no feature that is only half-designed.
- A three-year-old never has to read. Targets are big. Cues are spoken. Nothing punishes: no fail screen, no lives, no red X, no timer that ends the round.
- Every screen explains itself. Soft, rounded, clay-style art (Toca Boca is the reference for the feel, not a license to copy their assets).
- Motion has to be physical. A thing in the hand stays in the fist and moves with the hand. A character sits on the branch, not above a gap. Nothing floats, teleports, or pops in. The scene does not jump. Changes ease.
- One clear idea, polished, beats a pile of twists. Every control has a job. The goal is obvious. A twist has to be fun to play, not a gimmick. Rewards follow from play. The child should want to play again. Do not regress a build he already accepted.

Hub:

- Animals stand on the ground, centered in their pens, with a natural idle.
- No pointing-hand tutorial on the hub. No “zzz.”
- The sun (grown-up settings) must never cover an animal.
- Landscape uses the wide painting and places each animal again. It does not zoom the portrait painting.

Memory:

- Show the cards face up for 3 seconds, then hide them.
- Nothing may cover the pictures.

Monkey:

- On the sitting levels he holds a balloon that is the target, large enough to read as the answer.
- The flying climb is only the finale.
- A right pop celebrates (colour burst; a confetti shower when the goal completes — see the code note below).
- Levels are long enough to enjoy, balloons are slow, few are on screen, and they do not overlap.
- Right and wrong are obvious, and wrong is gentle.
- The leaf stuck on a jungle balloon was rejected. Options are in [docs/jungle-twist-options.md](docs/jungle-twist-options.md). Do not invent a fourth twist. Wait for his pick.

## What the code does today

Live monkey rules are `LEVELS` and `makeTarget` in `src/games/monkey/logic.ts`, not the tables in the older docs.

Speed is screen-heights per second (`1 / 14` means about 14 seconds to cross). `cap` is the most balloons alive at once. `spawn` is seconds between spawns. No level sets `leaf`, `strikes`, `drift`, or `boss`. A missed balloon is not a failure.

| Level | Scene | Rule | Goal | Cross | Cap |
| --- | --- | --- | --- | --- | --- |
| 1 | beach | red | 6 | ~14s | 2 |
| 2 | beach | blue | 8 | ~13s | 2 |
| 3 | beach | red, with pink nearby | 8 | ~12s | 2 |
| 4 | jungle | star (one ink) | 8 | ~13s | 2 |
| 5 | jungle | heart | 9 | ~12s | 2 |
| 6 | jungle | moon | 9 | ~11s | 3 |
| 7 | night | yellow, glow | 8 | ~13s | 2 |
| 8 | night | green, glow | 9 | ~12s | 2 |
| 9 | night | blue, glow | 10 | ~11s | 3 |
| 10 | snow | red, switches to blue after 5 | 10 | ~12s | 2 |
| 11 | snow | star, switches to heart after 5 | 10 | ~11s | 3 |
| 12 | jungle | red, `climb: true` | 8 | ~14s | 2 |

Scenes: `sceneFor` — 1–3 beach, 4–6 jungle, 7–9 night, 10–11 snow, 12 jungle again.

Sitting levels fill a slot row (`flyToSlot`). The finale does not. A correct pop plays `particles.burst` in that balloon’s colour. `particles.confetti` runs when the slot row completes, and again when the finale goal is met (and if a boss balloon were ever finished). Spoken lines for the monkey come from `promptLine` in the same file (“Pop the red balloons!”, “Pop the stars!”, and so on). A wrong tap says “Hmm, find this one!” and does not clear progress.

The finale is a phase machine in `placeClimb` (`src/games/monkey/view.ts`): sit, liftoff, climb, clear, settle, landed. The monkey is held in a vertical band. The high branch comes down beside him, then slides left under his feet to the same perch height as the start (~62% down the screen). The bunch is one DOM node, anchored on the fist. The hang sprite and the sit sprite do not crossfade for a long time; the pose cuts at the start of the short settle, then he eases onto the bark. Branch sitting uses `src/assets/characters/monkey-sit-branch.webp` (the padless cut). Levels 1–11 still use `monkey-raise.webp`.

Elephant memory (`src/games/elephant/logic.ts`): three rounds, 2 then 3 then 4 pairs, faces apple, banana, orange, grapes, pear, flower, fish, star. `PREVIEW_MS` is 3000. The view shows the cards up, runs a ring, then flips them down. There is no fail state.

Hub (`src/scenes/hub.ts`): portrait spots are percentages of the tall painting; landscape uses `WIDE` on `hub-land` and sets `data-layout="wide"`. Each pen has a `.ground` and a blink. Idle timing is CSS variables on the button. A locked animal gets `data-locked`, a nudge, and the `ui` sound. There is no zzz element. The sleep line still exists in `src/audio/lines.ts` and is not spoken from the hub. The sun is the hold-for-3-seconds settings control (`src/ui/hold.ts`).

The pointing hand (`src/ui/hand.ts`) still runs on the title and on non-monkey play (elephant), after the child has been still. Monkey play passes an empty idle watcher in `src/scenes/play.ts`. Erez does not want that hand on the hub, and the monkey game must not grow one.

Save key is `tinyzoo.save.v2` in `src/progress/save.ts` (stickers, sfx, music, voice, monkey progress).

## Process

1. A new game starts as a design sheet plus a moving mockup. Erez approves that before play-screen code. `mockup/` is the pattern.
2. After he playtests, batch every note into one build round. One branch per round. Do not drip fixes across random branches, and do not merge those branches to `main` as you go.
3. `main` on GitHub (`https://github.com/awkwardFish/tinyzoo`) is the approved version of record. Merge to `main` only after he says so in plain language. “Looks better” is not a merge.
4. When a round is ready for him to check, deploy that build to the live site `https://tinyzoo-1364.netlify.app`. He plays that, not a localhost URL.

This repo has no deploy script and no site id. Do not invent one. Do not print the token, the `Authorization` header, or a command line that expands the token.

```bash
npm run build
# index.html must be at the zip root
( cd dist && zip -r -X ../site.zip . )
test -n "$NETLIFY_AUTH_TOKEN" && test -n "$NETLIFY_SITE_ID"
# SITE_ID is the site whose ssl_url is https://tinyzoo-1364.netlify.app.
# Resolve it with the API (parse the id only) if you were not given it.
curl -sS -D /tmp/netlify.headers -o /tmp/netlify-deploy.json \
  -H "Authorization: Bearer ${NETLIFY_AUTH_TOKEN}" \
  -H "Content-Type: application/zip" \
  --data-binary @site.zip \
  "https://api.netlify.com/api/v1/sites/${NETLIFY_SITE_ID}/deploys"
```

Poll `GET /api/v1/deploys/<deploy id>` until `state` is `ready`. `error`, or a state that never leaves `uploading` / `processing`, is a failed deploy. Then:

- `curl -sS -o /dev/null -w '%{http_code}' https://tinyzoo-1364.netlify.app/` is 200.
- The asset file names in the deployed `index.html` (the hashed `assets/index-….js` and `.css`) are the same strings as in the `dist/index.html` you just built. If they differ, he is not looking at this build.

## Build and test

```bash
npm install
npm run dev          # http://127.0.0.1:43123  Vite, strict port
npm test             # vitest, src/**/*.test.ts
npm run typecheck    # tsc --noEmit
npm run lint
npm run build        # tsc && vite build → dist/
npm run preview      # serves dist/ on the same port
```

Use `./node_modules/.bin/tsc`, not `npx tsc` (that pulls an unrelated package). Playwright:

```bash
./node_modules/.bin/playwright test --project=phone
```

`playwright.config.ts` points Chrome at `/opt/google/chrome/chrome` and reuses a dev server on port 43123. `phone` is the game suite (it ignores `balloons.spec.ts` and `proto-*.spec.ts`). Other projects: `suite-phone`, `suite-land`, `suite-1440`, `suite-1920` for `balloons.spec.ts`, and `proto-*` for the prototype specs. Workers are 1. The phone project is slow (on the order of 20 minutes).

Coded tests are necessary and not sufficient. `e2e/live-hold.spec.ts` freezes the sitting monkey and the held balloon against a measured live layout. Do not “clean up” levels 1–11 and then ignore that test. `.hold img` on a non-climb level must stay a single image; a second sprite in the DOM breaks strict-mode locators even if it is `display: none`.

### Map

```
src/app.ts                 router
src/scenes/                title, hub, play shell
src/games/registry.ts      which animals open
src/games/elephant/        memory logic + view
src/games/monkey/          balloons logic, slots, view
src/audio/lines.ts         English speech strings
src/audio/engine.ts        Web Audio SFX and music, Web Speech
src/progress/save.ts       localStorage
src/fx/particles.ts        bursts and confetti
src/ui/                    hand, sun hold, icons
src/assets/characters/     animal WebP, plus monkey pose sheets
src/assets/backgrounds/    scene WebP (portrait and -land)
src/assets/proto/          finale pose and branch sheets
art/masters/               cream-background plates
scripts/cutout.py          master → transparent WebP
scripts/make_icons.py      PWA icons
e2e/                       Playwright
mockup/                    approval mockups
```

A new mini-game, when he has approved the mockup: `src/games/<animal>/logic.ts` (no DOM) plus `logic.test.ts`, `view.ts` exporting `create<Animal>Game(api)`, then `available: true` and `create` in the registry, then `intro` / `hint` / `win` in `lines.ts`.

### Art

Grok Bot produces these files. The coding agent imports a delivered file and does not run the cutout to invent a new one.

Masters live in `art/masters/`. `scripts/cutout.py` is the art pipeline that strips a cream plate and writes `src/assets/characters/*.webp`. Backgrounds are WebP files imported from `src/assets/scenes.ts`. Monkey poses used by the game include `monkey.webp`, `monkey-raise.webp` (sitting levels, still has the seat disc), and `monkey-sit-branch.webp` (finale branch only). Finale hang, trunk, and branch sheets live in `src/assets/proto/` (`proto-float.webp`, `proto-trunk.webp`, `proto-branch.webp`, plus the unused pose sheets).

Wire a delivered sprite by importing the WebP. Vite hashes it. Do not hotlink. `monkey-sit-branch.webp` was cut from `monkey-raise.webp`. Do not edit either file. If the seat, the toes, or the shadow are wrong, that is an art request.

### Audio and language

SFX and music are synthesized in `src/audio/engine.ts`. No audio files. Speech is `speechSynthesis`, English strings only, in `lines.ts` and `promptLine`. There is no locale folder and no i18n library. If you add words, add spoken English, not text the child must read. Voice can be off in the parent settings; the picture still has to carry the goal.

## QA before any build is shown

Do this for the game you touched, on every level of that game, before you ask him to play.

1. Record a playthrough at 390×844 and at 844×390. Playwright `recordVideo` plus ffmpeg (`-an -c:v libx264 -pix_fmt yuv420p -movflags +faststart`) is the path that has worked. `page.video().saveAs` has failed with EIO here.
2. Pull frames at 10 fps around every motion that matters (lift-off, landing, a pop, a card flip, a layout change). Make a contact sheet with times on the frames.
3. Look at every frame yourself. Boxes overlap when pictures do not, and the reverse, because the WebP files have transparent padding.
4. Have an AI video reviewer watch each video against the design sheet and write timestamped fix notes. Then open those frames and check each claim. Reviewers invent pads, intersections, and overlaps that are not in the pixels.
5. Diff behavior against `https://tinyzoo-1364.netlify.app`, not against your memory of it. Held-balloon size and the sitting monkey on levels 1–11 are the usual regressions.
6. Write the checklist down: what you played, what you looked at, what is still wrong. “Tests passed” is not the checklist.

Then run `npm test` and the Playwright project that covers the change. A green suite with a broken landing is still a failed round.

## Roadmap

Finish and polish elephant and monkey before starting another game.

- Next art/code job: a layered cut-out monkey in Rive. Separate body parts, the Rive runtime in the page. Not in `package.json` today. Grok Bot makes the parts, the first rig, and the first moving sample. After Erez approves that sample, the coding agent may change timing and state machines from those parts. Do not start until the parts and that sample exist.
- Elephant, not approved: about 10 levels, 2–6 pairs, themes, a baby-and-parent twist, shadow matching. The live game is still three rounds of 2, 3, and 4.
- Turtle, undecided: pattern shells and matching a shape to an area. [README.md](README.md) still says “tap stars along a path.” Do not build either until he picks.
- Lion: a 3–4 piece jigsaw (same idea as the README).
- A sticker book. Stickers today are counts on the hub badges, not a book.
- The other Phase 2 games in the README (penguin, giraffe, panda, hippo) stay asleep until he asks.

## Lessons from the balloon rounds

- Two full-body sprites at partial opacity look like two monkeys. A long crossfade while he moves is a ghost. Cutting the pose at contact avoids the ghost and is still a one-frame swap. Layered parts (Rive) are how that goes away.
- A tall sprite plus the bunch cannot rise above a branch at the top of a phone and stay on screen. Move the world. Keep him in one band. Bring the branch in beside him and slide it under his feet. Do not fly him off the top to “make room.”
- Freezing the scroll when the settle starts leaves the landing branch high and the sky empty. Scroll until that branch is at the start perch.
- The bunch disappears if you scale it away, rebuild the node when the pose class flips, or let the fist leave the screen. One node, always attached to the hand that is actually on screen.
- The seat disc is in `monkey-raise.webp`. Branch scenes use the padless sheet Grok Bot delivered. A wide pale ellipse reads as a cushion. Pale soles and the light top edge of the bark can still read as a line. If the pixels are wrong, ask for a new sheet. Do not paint the fix yourself.
- The fist string is drawn with the pose, behind the hand. A separate straight div detaches and crosses the wood.
- Image bounding boxes are not the wood and not the body. Check pixels.
- `npx tsc` is the wrong binary. Zip from inside `dist/` or `index.html` is nested and the deploy is blank.

## Taking work from Grok Bot

A prompt or an art drop is input, not a merge. Before you code:

- The branch is named, and it is not `main`.
- The prompt says what must stay pixel-identical (usually levels 1–11, the hub, elephant).
- Image files are the WebP or mockup Grok Bot delivered. If a drawing or part is missing or wrong, add a row to [docs/art-requests.md](docs/art-requests.md) and stop. Do not redraw it. Animation built from parts he already delivered can be edited in Rive, then shown to Erez as a moving sample before it ships.
- You can refuse a step that breaks a rule in this guide. Say which rule.
- You still do the QA section yourself. A Bot’s frame review is a list of claims to check, not a sign-off.
- When you finish, report the SHA, what you verified on video, and an honest list of what is still wrong. Do not hide a one-frame pose snap behind “smooth.”
