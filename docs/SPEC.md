# tinyZoo — Product & Game Spec

**For:** Claude Code (coding agent), Grok Bot (art + first animations), Erez (owner, final say).
**Version:** draft 5 · 2026-12-01 (draft 1: 2026-11-30) · written by Grok Bot for Erez to review and edit. Draft 2 adds the monkey level redesign (§7.4) and two new game ideas (§10.5). Draft 3 replaces the hippo game with Toy Slide (§7.7). Draft 4 records Erez's Toy Slide decisions (t106u): theme approved, finale stays at 6–7 drags, no sad face. Draft 5 records the bank-tray pick (t111u, Erez delegated): raft is a dropped alternative.
**Lives at:** `docs/SPEC.md` (branch `docs/spec`). Companion docs: `AGENTS.md` / `CLAUDE.md` (agent rules, on `docs/agent-guide`), `docs/art-requests.md` (new drawings), `art/v1/MANIFEST.md` (art inventory, on `art/v1`).

**Contents:** [0 How to read](#0-how-to-read-this-doc) · [1 Vision](#1-vision-and-audience--approved) · [2 Stack & roles](#2-stack-and-roles) · [3 Process & QA](#3-process) · [4 Art](#4-art-system--approved-art-v1-2026-11-30-branch-artv1--5644b79) · [5 Animation](#5-animation-system-rive--approved-all-8-rigs-2026-11-30) · [6 App shell & hub](#6-app-shell) · [7 Games](#7-games) · [8 Rewards](#8-rewards-and-progress-across-the-zoo) · [9 Cues](#9-spoken-cues-and-text) · [10 Backlog & rejected](#10-idea-backlog-including-rejected-ideas) · [11 Open questions](#11-open-questions-for-erez) · [12 Roadmap](#12-roadmap--proposed-order-based-on-erezs-stated-priorities) · [Appendices](#appendix-a--rive-keyframe-tables-generated-from-artv1riveespecjson)

---

## 0. How to read this doc

Every section carries a status tag. **Do not build anything tagged PROPOSED or OPEN QUESTION until Erez approves it** (design sheet + moving mockup first, see §3).

| Tag | Meaning |
| --- | --- |
| **BUILT** | In the code today (branch `monkey-v4`, rev 38 / v4c). Text describes what the code does. |
| **APPROVED** | Erez said yes to the direction or the asset. Details may still need a design sheet. |
| **PROPOSED** | Grok Bot's best guess so the doc is complete. Not decided. Expect changes. |
| **OPEN QUESTION** | Needs an answer from Erez before design work. Collected in §11. |
| **REJECTED** | Tried or proposed and turned down. Kept so nobody re-proposes it by accident (§10). |

Source of truth order when things disagree: **Erez's latest word → this spec → the code on the approved branch → older docs in `docs/`**. If the code and this spec disagree on a BUILT item, the code wins and this spec should be fixed. Older design docs (`docs/balloon-*.md`) describe earlier rounds; see the doc index in `AGENTS.md`.

---

## 1. Vision and audience — APPROVED

tinyZoo is a gentle 2D zoo of mini-games. A child walks into a zoo with eight animal friends; each friend has one mini-game. It must feel like a production app from a top kids' studio — Erez's words: *"i dont want to cut corners! this should be prod level from all aspects (game are well designed)."*

### 1.1 Audience
- Ages **3–5**. Assume the child **cannot read** and may be playing alone.
- Mostly **phones** (portrait *and* landscape), also tablets and laptops.
- Language: **English** (spoken). No other locale is planned.

### 1.2 Non-negotiable product rules
1. **No reading.** No words are needed on any play screen. Instructions are **spoken** (Web Speech today) and **shown** (the held target, a glow, a soft ring). Text on screen is decorative only.
2. **Big targets.** Tap targets ≥ 64 px (balloons ≥ 72 px on a phone). Forgiving hit areas.
3. **No punishment.** No fail screen, no lives, no red X, no timer that ends a round, no score pressure. A wrong tap is gentle and the right answer stays available. A missed item is never a mistake.
4. **Every screen explains itself** to a 3-year-old without an adult.
5. **Obvious goals, purposeful UI.** Every control on screen has a job. If it has no job, remove it.
6. **Simple and polishable beats feature-heavy.** One clear idea per game, done beautifully. Twists must add *real* fun (a new thing to do or look for), not gimmicks or decoration. Rewards follow logically from play. Replay value matters.
7. **No regressions.** Anything Erez already accepted must still look and behave the same unless he asked for a change.
8. **Juicy, instant feedback** on every action: sound, squash/stretch, particles, a character reaction.

### 1.3 Physical-correctness rules — APPROVED (from playtests)
- A held item sits **in the fist** and moves **with the hand**. Strings attach to the fist.
- Characters **sit on** branches/ground, never beside them or above a gap. Contact shadows are short and dark (multiply), never pale discs or "seat pads".
- Nothing **floats, teleports, pops in or blinks out**. No scene jumps. Every change eases.
- Animals in the hub **stand grounded and centered** in their pens with a natural idle (breath, blink, small sway). No weird floating bob.
- Two full-body sprites crossfading look like two characters ("ghosting"); layered Rive rigs are the fix (§5).

### 1.4 Look and feel — APPROVED
- Soft, rounded **clay / Toca Boca-like** style: smooth airbrushed gradients, puffy shapes, soft shading, pastel-bright palette. Toca Boca is the *feel* reference, never a source of assets.
- **No text in any art.** Logo on the title screen is the only lettering.
- Font: Fredoka (`@fontsource/fredoka`), used only for decoration/accessibility.
- Accessibility basics: respects `prefers-reduced-motion`, good contrast, screen-reader labels mirror the spoken lines.

---

## 2. Stack and roles

### 2.1 Tech stack — BUILT
| Area | Choice |
| --- | --- |
| Build | **Vite** + **TypeScript** (`vite.config.ts`, `base: './'` so subfolder deploys work) |
| Rendering | **DOM + CSS** (transforms/opacity on the GPU) + one `<canvas>` for particles (`src/fx/particles.ts`). No game engine. |
| Animation runtime | **Rive** — `@rive-app/canvas` (verified with **2.55.1**). *Not yet in `package.json`; adding it is part of the art/v1 integration task.* |
| App | **PWA**: `public/manifest.webmanifest`, `public/sw.js` (offline after first load), installable icon |
| Audio | Web Audio synthesized SFX + light music (`src/audio/engine.ts`); spoken lines via **Web Speech API**, English, prefers a warm female voice (Samantha / Google UK English Female / Karen / Moira / Serena, else any `en-*`) |
| Save | `localStorage` key `tinyzoo.save.v2` (migrates `v1`): `{ v, stickers{animal:count}, sfx 0.85, music 0.32, voice true, monkey{unlocked, stars[12]} }` |
| Tests | Vitest unit tests for pure game logic (`src/**/*.test.ts`); Playwright e2e in `e2e/` (phone projects) |
| Lint/types | ESLint + `tsc --noEmit` |
| Dev server | `npm run dev` → http://127.0.0.1:43123 |

Commands: `npm install`, `npm run dev`, `npm test`, `npm run lint`, `npm run typecheck`, `npm run build` (→ `dist/`), `npm run preview`.

### 2.2 Code layout — BUILT
```
src/app.ts               scene router (title → hub → play)
src/scenes/              title.ts, hub.ts, play.ts (game shell, celebration), pan.ts
src/games/<animal>/      logic.ts (pure, unit-tested) + view.ts (DOM) [+ helpers]
src/games/registry.ts    which animals have a game (available/create) and their intro/hint/win lines
src/games/types.ts       GameApi / RunningGame / GameModule / WinDetail contracts
src/audio/               engine.ts (sfx, music, speech), lines.ts (fixed spoken lines)
src/progress/save.ts     stickers, settings, monkey progress
src/ui/                  hand.ts (idle hint hand), hold.ts (press-and-hold sun), icons, settings
src/fx/particles.ts      confetti + bursts canvas
src/proto/               balloon-v2 prototype on a hidden route (not shipped)
public/sw.js             offline cache
art/v1/                  layered art + Rive (branch art/v1) — see §4
```
**Adding a game:** create `src/games/<animal>/logic.ts` (+ test) and `view.ts` exporting `create<Animal>Game(api: GameApi): RunningGame`; set `available: true` + `create` in `registry.ts`; add `intro`/`hint`/`win` lines in `lines.ts`. The hub, shell, stickers and voice already handle the rest.

### 2.3 Hosting and version control — APPROVED
- **Live test site:** Netlify https://tinyzoo-1364.netlify.app (Erez's free account, public). Every build round, once fixed and QA'd, deploys here **for Erez to check**. Netlify is *not* the approved version.
  - Deploy: `npm run build`, zip **from inside** `dist/` (so `index.html` is at the zip root), `POST` to `https://api.netlify.com/api/v1/sites/$SITE_ID/deploys` with `Authorization: Bearer $NETLIFY_AUTH_TOKEN` and `Content-Type: application/zip`. Poll until `state: ready`; check HTTP 200 and that the deployed asset hashes match the build. **Never echo the token.**
- **GitHub:** private repo https://github.com/awkwardFish/tinyzoo.
  - `main` = **approved version of record.** Nothing merges to `main` without Erez's explicit OK.
  - One branch per build round (e.g. `monkey-v4`, `docs/agent-guide`, `art/v1`, `docs/spec`).
  - Tag `v1.0` = the 2026-11-21 checkpoint (hub, memory, 3-lane balloons) for restore.

### 2.4 Who does what — APPROVED (2026-11-29/30)
| Role | Owner | Does | Does not |
| --- | --- | --- | --- |
| Product owner | **Erez** | Ideas, playtests, approves sheets/mockups/builds, OKs merges to `main` | — |
| Artist | **Grok Bot** | *All images*: character body parts, props, scenes (all layers), UI art, design sheets, mockups | Production game code |
| First animator | **Grok Bot** | Each character's **first Rive rig** (`.riv`), state machine, and the **approved moving sample** (MP4s at 390×844 and 844×390 + contact sheet). Built headlessly with the custom `.riv` writer (`art/v1/rive/_kit`). | — |
| Prompt writer | **Grok Bot** | Writes the prompts Erez pastes into Claude Code; reviews videos | — |
| Coder / integrator | **Claude Code** | All app code, integration of art + `.riv`, positioning/timing in code, tests, QA videos, deploys to Netlify | Generate, redraw, edit or substitute **any image**. Fake animation fixes by editing images. |
| Animation tweaks | **Claude Code (allowed)** | After a rig is approved: tweak timing/motion, add/adjust animations and state machines **from existing parts** (Rive editor/CLI or by code) | Add new drawn parts. A *new* animation still needs Erez's OK via a moving sample before integration. |

**New or changed drawing needed?** → Claude Code writes an entry in `docs/art-requests.md` (asset, size, states/poses, where used, why) and tells Erez; Erez passes it to Grok Bot; Grok Bot delivers on a branch with an updated `MANIFEST.md`.

---

## 3. Process

### 3.1 Design → build → approve — APPROVED
1. **Idea** discussed in chat. Erez picks.
2. **Design sheet + moving mockup** (Grok Bot, or the build agent from Grok Bot's direction). The sheet states: goal, loop, controls, levels table, feedback, rewards, scene, animations, edge cases. The mockup is a short video/HTML that moves like the real thing.
3. **Erez approves** the sheet + mockup. *No code before this.*
4. **Build round** on its own branch (Claude Code), following the prompt.
5. **QA** (§3.2) before Erez sees anything.
6. **Deploy to Netlify** for Erez's playtest.
7. **Feedback is batched**: one list per playtest → one build round. Don't trickle fixes.
8. **Merge to `main`** only on Erez's explicit OK.

### 3.2 QA standard — APPROVED (mandatory before showing a build)
- Record a **playthrough video of every level** at **390×844 portrait** and **844×390 landscape** (laptop 1440×900 / 1920×1080 too when layout changed).
- Make **10 fps contact sheets** of key moments (start, right tap, wrong tap, level end, transitions, finale) and inspect them frame by frame for motion bugs: floating, teleports, pops, ghosting, string detached from fist, overlap, clipped art, HUD over gameplay.
- Have an **AI video reviewer** watch each video **against the game's design sheet** and write timestamped fix instructions. **Verify every claim against the frames** — reviewers hallucinate.
- **Regression check:** compare against the live Netlify build and `main` (held-balloon size and the sitting monkey on levels 1–11 are the usual regressions).
- `npm test`, lint, typecheck, relevant Playwright projects green. *Green tests are necessary, not sufficient.*
- Written checklist in the report: what was played, what was inspected, what is still wrong (honestly).

### 3.3 Prompts from Grok Bot
A prompt or art drop is input, not a merge. It names the branch (never `main`), what must stay pixel-identical, the files delivered, and the QA required. Claude Code may refuse a step that breaks a rule here or in `AGENTS.md` — say which rule.

---

## 4. Art system — APPROVED (art v1, 2026-11-30, branch `art/v1` @ 5644b79)

All art is generated by Grok Bot and post-processed with scripts in `art/v1/tools/`. No text in any art. Inventory: `art/v1/MANIFEST.md`.

### 4.1 File layout
```
art/v1/
  MANIFEST.md                     inventory + conventions + known compromises
  animals/<animal>/parts/*.png    straight-alpha RGBA, trimmed + 6 px pad
  animals/<animal>/parts.json     per part: x,y,w,h, pivot (canvas px), pivot_local, z, parent, visible_at_rest, swap_group
  animals/<animal>/assembled.png  rest pose rebuilt from parts (proof they fit)
  animals/monkey/props/           balloon.png, arm_r_grip.png
  scenes/<scene>/                 sky-portrait.jpg, sky-landscape.jpg, far.png, mid.png, fg-left.png, fg-right.png,
                                  layout.json, preview-portrait(.jpg|-safe.jpg), preview-landscape(.jpg|-safe.jpg)
  rive/<animal>/                  <animal>.riv, <animal>.spec.json, README.md, sample MP4s (390×844, 844×390), contact sheet
  rive/_kit/                      riv.py (.riv writer), rivkit.py (rig/SM builder), animals.py, render_video.py, …
  sheets/                         one overview sheet per animal + scenes.png
  raw/ work/ tools/               source generations, keyed sources/rig configs, build scripts
```
Rebuild: `python3 tools/assemble.py <animal>`, `python3 tools/build_scenes.py [scene]`, `python3 tools/sheets.py`; Rive: `python3 rive/_kit/animals.py <animal>` then `python3 rive/_kit/render_video.py <animal>` (needs a local server on :8765 serving the render page).

### 4.2 Character rig conventions
- Rig canvas ≈ **1.5× the current in-game sprite** (~1100 px tall) → enough for @3x at ~370 pt on screen.
- All parts rest at 0° (rest rotation/flip/squash baked in). Joints overlap ≥ 50 px; limb tops soft-faded where they tuck under a same-coloured parent.
- Pivots: limbs/head/tail = centroid of overlap with parent (shoulder/hip/neck); eyes/mouth/brows = centre.
- **Face swaps:** `eye_*_open` ↔ `eye_*_closed` (blink / happy squint); `mouth_neutral` ↔ `mouth_happy` ↔ `mouth_open` (penguin: `beak_*`). Swaps are hard (opacity hold), never crossfades.
- Poses follow the masters (3/4 view, standing or sitting). **No side or front turnarounds exist** — walking, sliding, side views need an art request.

### 4.3 Animals (hub order) — parts
| # | Animal | Rig canvas | Parts (hidden at rest = *) | Notes |
| --- | --- | --- | --- | --- |
| 1 | Elephant | 1150×1100 | tail, leg_br, leg_bl, torso, leg_fl, leg_fr, ear_l, ear_r, head, trunk, brow_l, brow_r, eye_l_open, eye_r_open, mouth_neutral, eye_l_closed*, eye_r_closed*, mouth_happy*, mouth_open* (19) | small brows added |
| 2 | Penguin | 1000×1200 | foot_l, foot_r, flipper_l, flipper_r, body, eye_l_open, eye_r_open, eye_l_closed*, eye_r_closed*, beak_neutral, beak_happy*, beak_open* (12) | v2 `beak_open` = round "oh" |
| 3 | Lion | 1100×1200 | tail, leg_bl, leg_br, torso, leg_fl, leg_fr, mane, head, brow_l, brow_r, eye_l_open, eye_r_open, mouth_neutral, eye_l_closed*, eye_r_closed*, mouth_happy*, mouth_open* (17) | far layer rocks have faint smiley faces |
| 4 | Monkey | 1150×1220 | tail, torso, leg_l, leg_r, arm_l, arm_r, head, eye_l_open, eye_r_open, mouth_neutral, eye_l_closed*, eye_r_closed*, mouth_happy*, mouth_open* (14) + props `balloon.png`, `arm_r_grip.png` | v2: folded sitting legs with feet; shoulder pivots for wave/balloon |
| 5 | Giraffe | 780×1260 | tail, leg_bl, leg_br, torso, neck, leg_fl, leg_fr, head, eye_l_open, eye_r_open, mouth_neutral, eye_l_closed*, eye_r_closed*, mouth_happy*, mouth_open* (15) | back legs reuse front-leg art |
| 6 | Panda | 1100×1150 | torso, leg_l, leg_r, arm_l, arm_r, head, eye_l_open, eye_r_open, mouth_neutral, eye_l_closed*, eye_r_closed*, mouth_happy*, mouth_open* (13) | ears baked into head; v2 bent-elbow arms |
| 7 | Hippo | 1180×1120 | tail, leg_bl, leg_br, torso, leg_fl, leg_fr, head, brow_l, brow_r, eye_l_open, eye_r_open, mouth_neutral, eye_l_closed*, eye_r_closed*, mouth_happy*, mouth_open* (16) | ears baked into head |
| 8 | Turtle | 1140×1060 | tail, leg_bm, body, leg_bl, shell, leg_fr, leg_fl, head, eye_l_open, eye_r_open, mouth_neutral, eye_l_closed*, eye_r_closed*, mouth_happy*, mouth_open* (15) | head cannot retract inside shell (no inside layer) |

Exact `x,y,w,h`, pivots and z-order: `art/v1/animals/<animal>/parts.json`.

### 4.4 Scenes — APPROVED art; game use per scene is PROPOSED where the game is not built
Each scene = opaque sky (portrait 1440×2560, landscape 2560×1440) + transparent `far` and `mid` strips (2560 wide, bottom-anchored) + transparent `fg-left` / `fg-right` corner clusters (right = mirror of left).

| Scene | Picture | Sky | far / mid / fg sizes | Intended game |
| --- | --- | --- | --- | --- |
| hub | side-view park meadow with path | bright morning blue → warm cream, puffy clouds | 2560×619 / 2560×517 / 864×708 | Hub (**OPEN QUESTION**: differs from current top-down pen map, §6.2) |
| elephant | savanna + watering hole | clear blue → butter yellow, wispy clouds | 2560×967 / 2560×517 / 967×975 | Elephant memory |
| penguin | ice sheet + water hole | icy blue → near white, snow clouds | 2560×609 / 2560×597 / 1150×832 | Penguin slide & catch fish |
| lion | golden savanna, rock outcrop | peach-orange → lemon, apricot clouds | 2560×617 / 2560×355 / 1319×861 | Lion jigsaw |
| monkey | jungle clearing + log | turquoise → mint, puffy clouds | 2560×777 / 2560×576 / 1228×1298 | Monkey balloons |
| giraffe | acacia plains | cornflower → lemon cream, round clouds | 2560×811 / 2560×391 / 968×810 | Giraffe leaves small→big |
| panda | bamboo valley | lavender-blue → mint fog, hazy clouds | 2560×825 / 2560×737 / 1188×1730 | Panda colour baskets |
| hippo | pond | baby blue → pale aqua, lilac clouds | 2560×953 / 2560×691 / 1246×1834 | Hippo Toy Slide |
| turtle | dusk beach | indigo → violet → peach, small four-point stars | 2560×807 / 2560×446 / 1324×1608 | Turtle star path (**OPEN QUESTION**: turtle game not chosen; scene is graded for dusk) |

**Monkey game's other scenes** (beach, night, snow; refs in `scenes/ref/`) are still the older single-image backgrounds in `src/assets/backgrounds`. Layered versions = art request when the monkey game moves to layers (**PROPOSED**).

### 4.5 Scene layout rule — APPROVED (from `layout.json`)
- **sky**: cover-fit.
- **far & mid**: bottom-anchored, `scale = max(1, screenW / 2560)`, centre-cropped (portrait shows the middle ~1170 px @3x → keep gameplay-critical scenery central). `far` bottom sits `far_bottom_from_screen_bottom` px (@3x) above the screen bottom (e.g. 259 for monkey).
- **fg corners**: bottom-left / bottom-right; `scale = min(fg_p|fg_l × screenH / fgH, 0.40 (portrait) | 0.26 (landscape) × screenW / fgW)`. Per-scene `tune` values in each `layout.json`.
- **Parallax** (suggested): far 0.2, mid 0.5, fg 1.0.

### 4.6 Safe areas — APPROVED
- Portrait 390×844: top 47 pt (notch/status), bottom 34 pt (home indicator). Landscape 844×390: left/right 47 pt, bottom 21 pt. Gameplay-safe rect = insets + 16 pt (cyan in `-safe` previews).
- Portrait: bottom ~22 % (ground + fg corners) is decorative. Landscape: outer ~26 % each side (fg clusters) is decorative. **Keep tap targets in the open middle.**
- **Portrait and landscape must show the same scene composition** (same ground line, same objects grounded) — landscape rearranges, it does not zoom/crop the portrait picture (Erez, hub and monkey playtests).

### 4.7 Known art compromises
- Scene layers are 2× Lanczos upscales of 1280-px generations: crisp at @2x, slightly soft at @3x on the largest phones.
- far/mid strips are not tileable (fixed, centre-cropped). fg-right is a mirror of fg-left.
- Several mirrored limbs (panda, penguin, hippo); giraffe back legs reuse the front-leg art.
- Turtle's second cheek was painted in from the first.

---

## 5. Animation system (Rive) — APPROVED (all 8 rigs, 2026-11-30)

### 5.1 Conventions
- One `.riv` per animal: `art/v1/rive/<animal>/<animal>.riv`.
- **Artboard** = capitalised animal name (`Elephant`, `Penguin`, `Lion`, `Monkey`, `Giraffe`, `Panda`, `Hippo`, `Turtle`).
- **State machine** = lower-case animal name (`elephant`, …).
- **Inputs (all animals):** triggers `tap`, `happy`, `greet`. **Monkey only:** bool `holdBalloon`.
- **Layers:** `body` (blended transitions), `face` (mouth/beak/hand swaps, 0 ms = hard switch), `blink` (independent loop).
- **States:** `idle` (3.0 s loop) · `tap` (0.7 s) · `happy` (1.4 s) · `greet` (2.0–2.2 s) · monkey adds `hold_in` (0.6 s) → `hold_balloon` (3.0 s loop) → `hold_out` (0.9 s). **Blink** every 3.6 s (eyes closed frames 160–167 ≈ 117 ms).
- **Transitions:** any→`tap` 90 ms · any→`happy` 150 ms · any→`greet` 150 ms · `tap`→idle at exit 200 ms · `happy`/`greet`→idle at exit 250 ms. Monkey: idle→`hold_in` when `holdBalloon=true` (120 ms) · `hold_in`→`hold_balloon` at exit (0 ms) · `hold_in`/`hold_balloon`→`hold_out` when `holdBalloon=false` (120 ms) · `hold_out`→idle at exit 250 ms.
- Expression swaps are **hard swaps**; body motion blends 90–250 ms. No crossfaded faces, ever.
- 60 fps keyframes; eases are cubic in-out / out / in, linear, hold. Full keyframe tables: **Appendix A** (generated from `*.spec.json`).
- Built headlessly by Grok Bot's writer (`rive/_kit/riv.py`, published binary format), verified in `@rive-app/canvas` 2.55.1 in headless Chrome, recorded with ffmpeg. The files open in the Rive editor too; Claude Code may edit them there (see §2.4 rules).

### 5.2 Per animal
| Animal | Artboard (px) | idle (3.0 s loop) | tap (0.7 s) | happy (1.4 s) | greet | Face swaps |
| --- | --- | --- | --- | --- | --- | --- |
| Elephant | 1450×1380 | breathing, ear flaps, trunk sway, tail swish | squash, ears flick, brows up, trunk flick | 2 hops, ears flap, trunk up, brows up | **trunk trumpet** 2.0 s (trunk raised high, ears flap ×3) | tap/greet `mouth_open`, happy `mouth_happy` |
| Penguin | 1400×1400 | breathing, gentle body rock, flipper sway | squash, flippers jolt, round "oh" beak | hops, flipper flaps, feet kick | **flipper wave** 2.0 s (right flipper waves, waddle) | beak_* |
| Lion | 1420×1400 | breathing, head + mane sway, tail swish | squash, head flinch, tail flick, brows up | hops, mane bounce, brows up | **friendly roar** 2.1 s (chin up, mane ruffle, big open mouth) | mouth_* |
| Monkey | 1500×1500 | breathing, head bob/tilt, small arm sway, tail | squash, head flinch, arms jolt, tail flick | hops (−70 px), arms up, tail swish | **wave** 2.2 s (left arm up to ~132° and waves) | mouth_* + `arm_r` ↔ `arm_r_grip` while holding |
| Giraffe | 1180×1440 | breathing, neck sway with counter head sway, tail | squash, neck flinch, tail flick | hops with neck lag | **neck bow** 2.1 s (two polite bows) | mouth_* |
| Panda | 1500×1330 | breathing, head sway, small arm sway | squash, head flinch, arms jolt | hops, arms flap out | **wave** 2.2 s (left arm slides out from under head, side wave at cheek height) | mouth_* |
| Hippo | 1500×1320 | breathing, head bob + sway, tail | squash, head flinch, tail flick, brows up | hops, tail wag, brows up | **big yawn hello** 2.1 s (snout lifts, wide mouth, front foot paddles, tail wags) | mouth_* |
| Turtle | 1500×1260 | breathing, slow curious head bob, tail wiggle | head ducks back toward shell and pops out | small hops | **flipper wave** 2.1 s (head stretches up/out, front-right flipper waves) | mouth_* |

Monkey balloon hold: `hold_in` raises `arm_r` to about −144° then settles at −138° with the balloon prop fading in over the head (string end inside the fist); `hold_balloon` sways arm −138↔−134° and balloon 182↔170°; `hold_out` lowers back to rest over 0.9 s. Approved sample videos: `art/v1/rive/<animal>/*-sample-*.mp4`; all eight together: `art/v1/rive/all-animals-landscape.mp4`.

### 5.3 Integration guidance — PROPOSED (Claude Code decides details, keep the look identical to the samples)
- Load with `@rive-app/canvas` (pin the version you verify; samples used 2.55.1). `new Rive({ src, artboard: 'Monkey', stateMachines: 'monkey', layout: new Layout({ fit: Fit.Contain, alignment: Alignment.BottomCenter }), autoplay: true })`. Get inputs via `stateMachineInputs('monkey')` and `.fire()` triggers / set `.value` for `holdBalloon`.
- **Ground the feet:** the artboard has padding around the parts canvas (see Appendix A offsets). Align the *feet line* (measure on `assembled.png`), not the artboard box, to the pen floor / branch top. Add a short dark multiply contact shadow under the feet in code (not a disc).
- Map game events → inputs: correct action → `happy`; wrong action → `tap` (surprised "oh"), then the game's own gentle cue; arriving at the animal (hub tap or game intro) → `greet`; hub tap on any animal → `tap` then `greet`/`happy`.
- One canvas per visible animal sized to its box; pause (`rive.pause()`) offscreen/hidden instances; handle DPR (`resizeDrawingSurfaceToCanvas`). Hub shows 8 → check frame time on a low-end phone.
- `prefers-reduced-motion`: keep blink + face swaps, replace hops with a gentle scale pulse or skip body motion.
- Keep the existing WebP sprites as a fallback until Rive is verified on iOS Safari + Android Chrome.

### 5.4 Known limits / gaps
- **Monkey `holdBalloon` + other triggers:** `happy`/`tap`/`greet` fire from *any* state, so they leave `hold_balloon`; on exit the SM returns to `idle` and, because `holdBalloon` is still true, re-runs `hold_in` (0.6 s). If the balloon must stay in the fist during cheers (it should — physical rule), add held variants (`hold_happy`, `hold_tap`) built from the same parts. **Claude Code may add these; Erez approves a moving sample first.**
- The monkey game uses more poses than the rig has: *hmm/head-shake, oops, giggle, dance, bonk, cheer, bye-wave, redirect (look at the held balloon)*. Map: cheer/happy → `happy`, bye → `greet` (wave), oops → `tap`. **giggle, dance, bonk, hmm** need new animations from existing parts (Claude Code may build; Erez approves samples).
- **Monkey finale (level 12)** needs hanging-from-balloons / flying / landing poses. The rig is a sitting monkey; a hanging pose with both arms up needs new parts → **art request** (or keep the current WebP sprites for the finale — **OPEN QUESTION**).
- Panda and hippo ears are baked into the head (no independent ear motion). Panda wave is a side wave at cheek height (big head covers the shoulders).
- Turtle head cannot retract inside the shell (no inside-shell layer); tap = duck back in front of the shell.
- No walk/run/slide/swim cycles and no side views for anyone. Games that need them (penguin belly-slide, turtle walking home, giraffe neck reach to a high leaf, panda carrying) → art requests and/or new animations (§7).

---

## 6. App shell

### 6.1 Title screen — BUILT
- `tinyZoo` logo on a cloud badge (letters in purple/pink/yellow/green/orange, a mini heart on the Z), the animals, one **big green play button**. Voice: *"Welcome to tiny zoo! Tap the big green button."*
- Tap → hub. First tap also unlocks Web Audio.

### 6.2 Hub (zoo map) — BUILT (current) / OPEN QUESTION (art v1 version)
**Current behavior:**
- Full-bleed painted zoo. **Portrait** uses the tall painting (winding path, 8 pens), **landscape** uses the 16:9 painting with **8 pens in 2 rows of 4** (top: mud, pond, savanna+tree, bamboo; bottom: golden savanna+rock, jungle+tree, meadow, icy pool; gate bottom-centre). Landscape **re-places** every animal; it never zooms the portrait painting.
- Animals stand on the floor of their pen, horizontally centred, with a soft contact shadow. Idle = CSS breath + blink + small sway, de-synchronised per animal. **No tutorial hand, no "zzz", no sleeping pose.**
- Each animal is a button (`aria-label` = animal). Tap an **available** animal → it cheers, `tap` sound, sparkle burst, opens its game after 240 ms. Tap an animal **without a game yet** → small nudge + soft UI sound, nothing else (Phase 2 animals).
- Pen badges show earned stickers/stars per animal.
- Top bar: **book** button (currently returns to the title — becomes the sticker book, §8) and the **sun** = grown-up settings: **press and hold ~3 s** opens sound / music sliders, voice on/off, reset. The sun must never cover an animal in any orientation.
- Voice on arrival: *"Tap an animal to play."*

**Art v1 hub (OPEN QUESTION):** the approved art/v1 hub scene is a **side-view park meadow with a path** (layers sky/far/mid/fg), not the current top-down enclosure map, and it has no pen positions. **Proposal:** keep the current painted map until Erez decides; if the side-view hub is chosen, Grok Bot draws 8 small pen "stations" (ground pads/props per habitat) as an art request, animals stand on them as Rive rigs, the strip scrolls horizontally (pan.ts) in portrait and shows all 8 in landscape.

**Animals on the hub with Rive — PROPOSED:** each animal plays `idle`; tapping fires `tap` then `greet` while the game opens (keep the 240 ms → ~600 ms so the greet reads; Erez to confirm). Phase-2 animals fire `tap` only.

### 6.3 Play shell — BUILT
- Every game gets: spoken **intro**, an **idle hint** (pointing hand after ~5 s of no input + spoken hint) — *except monkey, which uses its own soft ring and no hand*, a **back-to-zoo** button (top-left), a **celebration** at the end with a **sticker**, replay and home.
- Celebration: confetti, the win chime, the animal cheering, the win line (e.g. *"Hooray! The elephant is so happy. Here is a sticker."*), sticker awarded to that animal (`save.award`). Buttons: replay, Next (when the game supplies one), home.
- Games talk to the shell only through `GameApi` (`speak`, `say`, `play`, `particles`, `onWin`, `awardSticker`, monkey progress helpers).

### 6.4 Audio — BUILT
- SFX names: `tap, match, miss, pop, special, cheer, snore, win, ui, boing, chime, gold, uhuh, happy, boop` (synthesized; pop pitch rises with a streak).
- Light looping music; volumes in settings (sfx 0.85, music 0.32 default).
- Spoken lines (fixed): see **Appendix B**. Dynamic lines via `say()` (e.g. *"Pop the red balloons!"*).
- **PROPOSED:** replace Web Speech with pre-recorded/TTS-rendered voice files for a consistent warm voice across devices (iOS voices vary a lot). Needs Erez's OK (cost/voice choice).

### 6.5 Settings & save — BUILT
Grown-up gate = press-and-hold the sun ~3 s. Settings: sound volume, music volume, voice on/off, reset progress. Saved in `localStorage` (`tinyzoo.save.v2`).

---
## 7. Games

### 7.0 Overview
| # | Animal | Game | Status | Scene (art v1) |
| --- | --- | --- | --- | --- |
| 1 | Elephant | **Memory cards** (3 rounds: 2→3→4 pairs) | **BUILT**; expansion to ~10 levels PROPOSED (not approved) | savanna + watering hole |
| 2 | Penguin | Slide on ice and catch fish | PROPOSED (idea from day 1, never designed) | ice sheet + water hole |
| 3 | Lion | Jigsaw, "made genuinely fun" | APPROVED as a jigsaw (2026-11-22); design PROPOSED | golden savanna, rock outcrop |
| 4 | Monkey | **Pop balloons** (12 levels, map, finale climb) | **BUILT** (`monkey-v4`, v4c awaiting OK); new functional twists awaiting Erez's pick | jungle clearing + log (+ beach/night/snow) |
| 5 | Giraffe | Leaves small → big | PROPOSED | acacia plains |
| 6 | Panda | Sort by colour into baskets | PROPOSED | bamboo valley |
| 7 | Hippo | **Toy Slide** (easy Block Out: slide toys out through matching doors into the pond) | IN PROGRESS (theme / 6–7-drag ramp / 'oh' face approved t106u; **bank tray** chosen t111u; clay art in `art/v1/games/hippo/`) | pond |
| 8 | Turtle | Undecided: star path home / pattern shells / shape-to-area | OPEN QUESTION | dusk beach |

**Priority (APPROVED 2026-11-23):** finish and perfect elephant + monkey before designing more games.

**Shared pattern for every game — PROPOSED (copied from what works in monkey):** the animal is on screen the whole time and *shows* the goal (holds it, points at it, wears it); one big spoken cue; a progress row of empty outlines that fill (no numbers); a level map with big tiles (number + small scene picture); a break card between levels that waits for a big Next; the shell celebration + sticker at the end of a game's set; gentle wrong feedback (wobble, soft boop, the animal's `tap` "oh" face, cue repeated); a soft ring hint after ~4 s idle (a hand only where a *drag* must be taught).

---

### 7.1 Elephant — Memory cards

#### Status: **BUILT** (live behavior below). Expansion: **PROPOSED, not approved.**

**Goal:** find all matching pairs.

**Core loop (BUILT):**
1. Deal: random faces from {apple, banana, orange, grapes, pear, flower, fish, star} (clay-style SVG illustrations, big and clear; nothing covers the picture — Erez removed paws that covered faces on 2026-11-22).
2. **Preview:** all cards face up for **3 s** (`PREVIEW_MS = 3000`) with a visible timer; voice *"Look carefully!"*; taps ignored.
3. Cards flip face-down with a **70 ms stagger**; input opens ~480 ms after the last flip.
4. Tap a card → 3D flip, `tap` sfx. Tap a second card:
   - **Match:** both stay up (matched), `match` sfx, gold + white sparkle bursts on both cards, elephant cheers.
   - **Mismatch:** `miss` sfx, both cards wobble, flip back after **850 ms**; input is locked during that time. No penalty.
5. All pairs found → voice *"You found them!"* → after 950 ms the next round deals and previews again.
6. After round 3 → 650 ms → shell celebration, sticker, *"Hooray! The elephant is so happy. Here is a sticker."*

**Rounds (BUILT):** `ROUND_SIZES = [2, 3, 4]` pairs. No fail state, no timer.
**Controls:** single tap. **Hint:** after ~5 s idle the hand points at the mate of the open card (or any face-down card); voice *"Tap a card."*
**Card art:** clay card backs with an elephant paw emblem and a subtle shine; satisfying 3D flip.
**Scene:** currently `bg-elephant` (savanna meadow) painting; art v1 layered savanna + watering hole to replace it.
**Animations (with Rive, PROPOSED mapping):** intro → `greet` (trunk trumpet); match → `happy`; mismatch → `tap` ("oh" face); round clear → `greet`; the elephant stands at the side (landscape: left third; portrait: bottom-left in front of the fg corner) — never over the cards.

**Expansion — PROPOSED (Erez asked on 2026-11-23 for "longer than about 3 levels"; direction discussed but not approved):**
| Level | Pairs | Grid (portrait / landscape) | Theme / twist |
| --- | --- | --- | --- |
| 1 | 2 | 2×2 / 4×1 | Fruit (same as today) |
| 2 | 3 | 2×3 / 3×2 | Fruit |
| 3 | 4 | 2×4 / 4×2 | Fruit + flowers |
| 4 | 3 | 2×3 / 3×2 | **Zoo friends** (the 8 animals' faces) |
| 5 | 4 | 2×4 / 4×2 | Zoo friends |
| 6 | 3 | 2×3 / 3×2 | **Shadows:** a picture matches its dark silhouette |
| 7 | 4 | 2×4 / 4×2 | Shadows |
| 8 | 3 | 2×3 / 3×2 | **Baby & parent:** baby animal matches its grown-up |
| 9 | 4 | 2×4 / 4×2 | Baby & parent |
| 10 | 5–6 | 3×4 / 4×3 | Mixed finale; elephant sprays a water-fountain of confetti at the end |
- Same 3 s preview on every level (**OPEN QUESTION:** longer preview for 5–6 pairs?).
- Progress: a slot row of empty pair outlines; each match flies a mini card into the next slot (same language as monkey).
- Level map + break card + sticker per completed set (as monkey).
- Art requests needed: zoo-friend faces (can reuse `assembled.png`), silhouettes (generated from the same art), 8 baby animals (new drawings).
- Edge cases: double-tap the same card = ignored; tapping during the 850 ms mismatch lock = ignored; rotating the phone re-lays the grid without reshuffling; tap targets ≥ 64 px even at 3×4 on 390 px.

---

### 7.2 Penguin — Slide & catch fish

#### Status: **PROPOSED** (only the one-line idea "penguin slides on ice to catch fish" exists; no design discussed)

**Goal:** help the penguin catch the fish that jump out of the ice holes.

**Core loop (PROPOSED):**
1. A row of **3 ice holes** across the ice sheet (2 on level 1). The penguin stands at the middle.
2. A hole **bubbles** for ~1 s (clear warning, little ripples + blip sound), then a fish jumps out in a slow arc and hangs at the top of its jump for ~1.2 s.
3. Child **taps the hole (or the fish)** → the penguin belly-slides to that hole (0.5 s, sparkly ice spray), catches the fish in its beak (`beak_open` → gulp → `happy`), and a fish icon flies into the progress row.
4. If no tap: the fish splashes back and the same hole bubbles again soon (no penalty, no "lost" fish).

**Twists by level (PROPOSED, one new *thing to do* per scene):**
| Lv | Holes | Rule | New idea |
| --- | --- | --- | --- |
| 1 | 2 | any fish | learn tap → slide → catch |
| 2 | 3 | any fish | more holes |
| 3 | 3 | **only the orange fish** (penguin holds a picture of it) | colour choice; blue "boot" decoys splash away harmlessly |
| 4 | 3 | count **3 fish for the baby penguin** (baby on a nest with 3 empty plates) | feeding = logical goal |
| 5 | 4 | fish jump from two holes at once — pick the matching one | choice under light pressure (no timer) |
| 6 | 3 + slope | **slide down a gentle hill** collecting fish on the way by tapping left/right lanes | finale ride |
- Goal sizes 5–8 catches. No timer, no misses counted.

**Controls:** tap. (Swipe is optional and must never be required.)
**Feedback & audio:** bubble blips (warning), splash, slide "whoosh", gulp, happy chirp. Wrong (decoy): penguin `tap` "oh" beak, decoy flops back into the water with a funny plop.
**Rewards:** fish fill the row; at the end the baby penguin(s) eat and dance; sticker.
**Scene:** art v1 penguin scene (ice sheet + water hole). Holes drawn by Grok Bot.
**Animations:** existing `idle`, `tap`, `happy`, `greet` (flipper wave). **Needed (art request):** belly-slide pose (body ~80° forward, flippers back), catch pose with fish in beak, fish jump sprites (3 colours), ice holes, baby penguin + nest.
**Edge cases:** taps on a hole with no fish = small ice-crunch only; taps while sliding queue the next hole (max one queued); landscape uses wider spacing, portrait stacks holes in the middle band above the fg corners.

---

### 7.3 Lion — Jigsaw

#### Status: **APPROVED** that the lion game is a jigsaw that must be "genuinely fun" (Erez passed on a hair-salon idea, 2026-11-22). Everything below is **PROPOSED**.

**Goal:** put the picture back together so the scene comes alive.

**Core loop (PROPOSED):**
1. A framed picture (a little scene starring a zoo friend) is shown whole for ~2 s, then **breaks** into chunky pieces that tumble into a tray (bottom in portrait, right side in landscape). The frame keeps faint **ghost outlines** of every piece.
2. Child **drags** a piece onto the frame. Within ~25 % of a piece width of its spot it **magnet-snaps** in with a satisfying clunk + sparkle. Released elsewhere, it glides gently back to the tray (no buzz).
3. When the last piece snaps, **the picture comes alive**: it is a Rive scene (the friend in the picture plays `greet`, e.g. the monkey waves, the hippo yawns), and the lion does his friendly roar. This is the "genuinely fun" payoff — every finished puzzle is a tiny cartoon.

**Levels (PROPOSED):**
| Lv | Pieces | Cut | Picture |
| --- | --- | --- | --- |
| 1 | 2 | straight halves | lion |
| 2 | 3 | straight | elephant trumpeting |
| 3 | 4 | 2×2 straight | monkey with balloons |
| 4 | 4 | gentle jigsaw knobs | penguin sliding |
| 5 | 6 | 3×2 knobs | giraffe eating |
| 6 | 6 | 3×2 knobs (no rotating pieces: too hard at 3) | all friends together |
- Optional later twist: the **lion's mane** puzzle — pieces are mane tufts that the child sticks on in any order (creative, no wrong answer). (**PROPOSED**, for Erez's opinion.)

**Controls:** drag (first drag-based game → a **hand demo** is allowed here: it drags one piece to show the move, once).
**Feedback & audio:** pick-up "pop", snap "clunk" + sparkle, wrong-drop glides back with a soft "whoop"; lion purrs on each snap (`happy` at every 2nd piece to avoid spam), roars (`greet`) at completion.
**Rewards:** the living picture plays; it's added to the sticker book as a moving sticker (§8); sticker.
**Scene:** art v1 lion scene (golden savanna, rock outcrop); the lion sits on the rock beside the frame.
**Art requests:** 6 puzzle pictures (each a mini scene; ideally built from existing animal rigs + scene layers so they can animate), frame, tray, piece edge highlight.
**Edge cases:** multi-touch → only the first finger drags; pieces can't be dropped outside the screen; piece size ≥ 90 px on a phone; landscape and portrait keep the same picture size ratio.

---

### 7.4 Monkey — Pop the balloons

#### Status: **BUILT** — branch `monkey-v4` (rev 38 / "v4c", SHA `d0cd0b2`), live on Netlify, **awaiting Erez's OK to merge to `main`.** In progress via Claude Code: switch to layered parts + Rive, and the layout fixes from Erez's 2026-11-30 note (see "Known issues"). New functional twists: **awaiting Erez's pick** (§10.1). A full PROPOSED 12-level redesign built from them is below ("Level redesign").

**Goal:** pop the balloons that match the one the monkey is holding, and fill the row.

**Screen layout (BUILT):**
- **Monkey** sits on the left on the scene's ground/perch, holding the **target balloon** in his raised paw (string inside the fist). The held balloon is the instruction — same drawing as the sky balloons, as big as them.
- **Sky** (right side): 2–3 balloons rise in fixed lanes.
- **Slot row** at the top, under the corner buttons: one empty cream balloon outline per required pop (the level goal). Slots ≥ 40 px (two rows if one row would shrink them; cap 54 px portrait / 58 px landscape).
- Corner buttons: back to zoo (top-left), level map (top-right). No words, no score, no hearts.

**Core loop (BUILT):**
1. Level starts in play (no demo). Voice says the cue at once (`promptLine`): *"Pop the red balloons!"*, *"Pop the stars!"*, etc. Tapping the monkey repeats it.
2. Balloons spawn below the screen (y = 1.16 screen-heights) and rise at a constant speed (screen-heights per second, so the same crossing time on every device) with a tiny sine sway (±0.035). They only go **up**. A lane takes a new balloon only when the previous one has risen 0.36 screen-heights. Lanes never change → no sideways jumps, no overlap.
3. **Match guarantee:** if no matching balloon is alive, or the previous spawn was a decoy, the next spawn is a match. The first **2 matches are "guides"**: they rise slower and glow.
4. **Correct tap:** balloon pops (squash, burst in its colour), `pop` sfx pitched up with the streak, `happy` (or `special` at streak ≥ 3), a small copy flies (~0.7 s arc) into the next empty slot, the slot bounces; the monkey plays one rotating cheer pose (happy / cheer / giggle / dance / bonk, never the same twice in a row) for ~1 s, then holds the target again.
5. **Wrong tap:** the balloon does **not** pop; it squashes/wobbles and pauses its rise 0.7 s (`MISS_HOLD`) in place; soft `boop`; monkey oops/hmm pose and looks at his balloon; voice *"Hmm, find this one!"* / `oopsLine` (*"Try the red ones!"*). No strike (strikes are off on all 12 levels), slots never empty.
6. **Missed target** (floats off the top): not a mistake. Monkey waves, voice *"Bye, balloon!"*; more matches keep coming.
7. **Hint:** after **4 s** without a correct pop, a soft ring pulses behind the lowest matching balloon (between 18 % and 82 % of the height). **No hand anywhere in this game.**
8. **Level end:** last slot fills → row waves → monkey cheers → big confetti + `win` chime → **break card** (stars earned, the next level's target balloon shown big, its cue spoken) → big **Next** (pulses softly, never auto-advances) → the map/next level. Progress saved (`unlocked`, best `stars[]`).

**Levels (BUILT — `LEVELS` + `makeTarget` in `src/games/monkey/logic.ts`):**
| Lv | Scene | Target held | Goal (slots) | Cross time | Cap alive | Spawn gap | The twist today |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | beach | red | 6 | ~14 s | 2 | 1.6–2.2 s | plain, slow, big six-slot row |
| 2 | beach | blue | 8 | ~13 s | 2 | 1.6–2.2 s | more colours |
| 3 | beach | red, with **pink** decoys | 8 | ~12 s | 2 | 1.25–1.5 s | near colour |
| 4 | jungle | **star** (all balloons one ink: blue) | 8 | ~13 s | 2 | 1.25–1.5 s | shapes |
| 5 | jungle | heart | 9 | ~12 s | 2 | 1.25–1.5 s | shapes |
| 6 | jungle | moon | 9 | ~11 s | 3 | 1.0–1.25 s | shapes, 3 lanes |
| 7 | night | yellow, **glow** | 8 | ~13 s | 2 | 1.6–2.2 s | glow (to read at night) |
| 8 | night | green, glow | 9 | ~12 s | 2 | 1.0–1.25 s | glow |
| 9 | night | blue, glow | 10 | ~11 s | 3 | 1.0–1.25 s | glow, 3 lanes |
| 10 | snow | red → **blue after pop 5** | 10 | ~12 s | 2 | 1.0–1.25 s | target swap: *"Now blue!"*, ta-da pose, balloon in hand changes |
| 11 | snow | star → **heart after pop 5** | 10 | ~11 s | 3 | 1.0–1.25 s | swap on shapes |
| 12 | jungle | red, shown **big beside the slot row** (≥ 88 px) | 8 | ~14 s | 2 | 1.6–2.2 s | **the flying climb** (finale) |
Colours: red, blue, yellow, green, orange, purple, pink. Shapes: heart, star, moon, triangle (circle on colour levels). Decoys on combined levels share exactly one attribute with the target.

**Finale — level 12 (BUILT, v4c):** the monkey starts **sitting on a low branch** holding the balloon bunch in a raised paw. Each correct pop = **one equal upward step** on a spring; a second pop mid-step adds a step without restarting. The world scrolls: the low branch scrolls away with the ground, the **high branch slides in** over the last part of the climb. On pop 8 he passes about a tenth of a step above the seat and **settles onto the bark** (phases: sit → liftoff 0.68 s → climb → clear → settle → landed) — one continuous motion, no teleport, no seat pad, a short dark contact shadow only. Remaining sky balloons drift up and fade; row waves; big confetti; break card. On level 12 the celebration adds no sticker (`sticker: false`; the code comment says "Level 12 has none"). Bunch strings fan within ±20°.

**Rewards:** stars per level (always 3 today, strikes are off), confetti, the slot row, a sticker on the celebration for levels 1–11.

**Scenes:** beach (L1–3), jungle (L4–6, L12), night (L7–9), snow (L10–11) — older single paintings. Art v1 adds the layered **jungle clearing + log** for the monkey scene.

**Animations (Rive, APPROVED rig):** `idle`, `tap`, `happy`, `greet`=wave, `holdBalloon` (hold_in/hold_balloon/hold_out). Mapping and the missing poses (giggle, dance, bonk, hmm; held-variants; finale hang/fly) → §5.4.

**Known issues / in progress (Erez, 2026-11-30 — sent to Claude Code):**
- Looks **too zoomed in**; the **branch floats in the air**; **balloons look sideways**; **portrait and landscape look different**. Fix: same composition in both orientations, ground/branch grounded per the scene layout rule (§4.5), balloons upright.
- Switch the monkey to **parts (Rive)** so poses stop swapping whole sprites (no ghosting).
- Erez (2026-11-30, t84u): *"currently there are no twists (beside maybe the shapes instead of colors)"* → each level needs a **real functional twist** (§10.1). Don't invent one; wait for his pick.
- **Erez, 2026-12-01: the current levels are "very boring".** Every level is the same pop-the-match action with a cosmetic change. → Proposed level redesign below; needs his approval and a design sheet + moving mockup before any code.
- Stale docs: `README.md` still says six levels/jar; `docs/balloon-v3-design.md` still says "proposal".

**Edge cases (BUILT behaviour to keep):** a balloon tapped twice within 300 ms counts once (`recentTap`); replaying a finished level from the map keeps the best stars (`recordWin` keeps the max); a locked level can't be saved; the break card speaks the *next* level's cue. **Expected (verify in QA):** rotating mid-level keeps progress and lanes; the held balloon is never removed while a level is running.


#### Level redesign: a functional twist in every level — **PROPOSED** (2026-12-01, not approved)

**Why:** Erez, 2026-12-01: the current levels are **"very boring"**. Every level today is the same action (pop the matching balloon) with a cosmetic change (colour → shape → glow → swap). Erez wants **a twist in every level that changes what the child does** (t84u/t85u, §10.2). This redesign builds the 12 levels from the seven functional twists in §10.1. It leads with the three favourites: **#2 build the bunch → rise to a banana**, **#3 tap birds away**, **#4 steer through the jungle**.

**Design rules for the redesign (from §1 and §10.2):**
- **One new action per level.** A twist is introduced alone, reused once, then combined with an earlier one. Never two new things at once.
- **The goal is a picture, never words.** Every level shows its end state from the first second: a banana hanging above, a basket with N dot spots, a row of bird outlines, a gap in a pattern string. Progress fills that picture.
- **The sitting monkey holding a clear target** stays on levels 1–9. He leaves the ground only for the short end-of-level reach on bunch levels and the level-12 finale. This respects the approved rule "flying climb only as the finale" (2026-11-23).
- **No punishment.** Nothing is lost permanently and no level can fail. Wrong = the item wobbles and bounces back, a soft boop, the monkey's "oh" (`tap`), then the cue again.
- **Pacing stays as Erez approved it:** slow balloons (12–14 s to cross), 2 alive at once (3 only late), fixed lanes, **no overlapping**, upright balloons, strings in the fist, nothing floating wrongly. A balloon that joins his bunch flies *to his fist* along a visible arc and its string ends in the fist.
- **Confetti in the balloon's colour** on a right action, as today. No animals pop out of balloons (rejected, §10.4).
- Every level is about **45–75 s** for a child who plays steadily.

**The 12 levels at a glance**
| Lv | Scene | Twist (new = ★) | What the child does | The goal they see | Cue (spoken) |
| --- | --- | --- | --- | --- | --- |
| 1 | beach | ★ #2 **Build the bunch** | tap red balloons → they fly into his fist | a banana hanging above him + 4 empty balloon outlines over his fist | "Catch the red balloons!" |
| 2 | beach | ★ #1 **Hold to inflate** | press and hold a deflated balloon, let go inside the dotted outline | a dotted outline around a flat balloon in his hands; 3 outlines to fill | "Hold to blow it up!" |
| 3 | beach | ★ #7 **Counting basket** | tap blue balloons → each one lowers a gift into the basket | a basket with 3 empty dot spots | "Fill the basket!" |
| 4 | jungle | ★ #3 **Tap birds away** | tap birds flying at his bunch | his bunch of 3 balloons + a row of 4 bird outlines (birds still to send home) | "Shoo the birds!" |
| 5 | jungle | #2 + #3 | catch star balloons into the bunch while birds come now and then | banana above + 5 outlines; birds are an interruption | "Catch the stars! Watch the birds!" |
| 6 | jungle | ★ #6 **What comes next** | pop the sky balloon that completes the pattern string in his hand | a string red-blue-red-blue-○ with a glowing gap | "What comes next?" |
| 7 | night | ★ #5 **Pairs** | drag a line from a glowing balloon to its twin | balloons waiting in two columns; each tied pair floats to the moon | "Find the twins!" |
| 8 | night | #6 + #3 | complete patterns (shapes now) while birds come by | pattern string with a gap + bird row | "What comes next?" |
| 9 | night | #1 + #7 | inflate balloons to the outline, each one lifts a gift into a 5-spot basket | basket with 5 dots + outline | "Blow up 5 balloons!" |
| 10 | snow | #2 + #3 + target swap | build a bunch of 6; halfway the colour changes; birds | banana + 6 outlines; held balloon shows the colour | "Catch the red ones!" → "Now blue!" |
| 11 | snow | #5 + #7 | match twins; each pair drops into a basket of 4 | basket with 4 pair-spots | "Find the twins! Fill the basket!" |
| 12 | jungle | ★ #4 **Steer** (finale) | bunch built → he floats up; tap left/right of him to steer past soft branches, collecting bananas, to the high branch | the high branch with a big banana pile at the top of a vertical jungle | "Fly up to the bananas!" |

**Per level detail**

**Level 1 — Build the bunch (beach).** *Shown goal:* a banana hangs from a palm frond just above his head. Four empty balloon outlines hang from his raised fist like a ghost bunch. *Mechanic:* red balloons (2 alive, cap 2) and other colours rise slowly. Tapping a red one makes it **fly to his fist** (0.6 s arc); its string joins the fist and the outline fills. *Right:* soft "pip" + colour confetti + `happy`. The bunch tugs him up a little: a 2 % body lift that settles, which teaches that balloons lift. *Wrong:* the balloon wobbles and keeps rising; boop; `tap`; "Try the red ones!". *Reward:* on the 4th balloon he floats up ~1 body height, grabs the banana, munches it (`happy` + `mouth_open`) and sinks back to sit. That is one smooth spring, no teleport. *Art/Rive:* bunch prop in 7 colours (**art request**: single-balloon props per colour, strings to the fist, so code fans them like `bunchAngles`); banana on frond (**art request**); Rive: `reach_up` + `eat` animations from existing parts (Claude Code may build; Erez approves a sample). *Knobs:* bunch size 4, crossing 14 s, decoys 1 colour.

**Level 2 — Hold to inflate (beach).** *Shown goal:* the monkey holds a flat balloon in both hands with a **dotted outline** around it at full size. Three small outlines at the top show how many to make. *Mechanic:* **press and hold anywhere on the balloon** to inflate it smoothly (~1.5 s to fill). Release inside the outline window (generous: 80–110 %) and it ties itself and floats into his bunch. *Right:* the outline flashes, a squeaky "tie" sound, confetti. *Too early:* the balloon stays where it is and a little wobble invites "Hold it!". *Too long:* it squeaks and lets a puff of air out back to ~90 % (**never bursts**). *Reward:* 3 balloons → the bunch lifts the banana basket from the sand to him. *Art/Rive:* deflated → full balloon, as 4 inflation stages or one scalable shape (**art request**); Rive `hold_two_hands` pose (**art request** if the arms can't reach the front from the current parts); a breath-in face. *Knobs:* outline window width, fill speed, count 3.

**Level 3 — Counting basket (beach).** *Shown goal:* a woven basket on the sand beside him with **3 empty dot spots** on its rim. *Mechanic:* tap blue balloons; each one lowers a little gift into the basket, which fills a dot. At 3 the lid closes. Extra balloons tapped after that **bounce off the closed lid** with a funny boing. This makes counting real, which answers Erez's t85u point about "pop until the number". *Right:* gift drops with a thud, dot lights, a counting voice "One!… Two!… Three!" (numbers are spoken, never written). *Wrong colour:* boop, "Try the blue ones!". *Reward:* the basket opens on bananas, and the monkey claps. *Art:* basket, lid, gifts (**art request**). *Knobs:* N = 3 (later 4, 5), decoy colours.

**Level 4 — Tap birds away (jungle).** *Shown goal:* he holds a bunch of 3 balloons. A row of **4 bird outlines** at the top shows the birds to send home. *Mechanic:* one bird at a time glides slowly toward the bunch from left or right (≥ 4 s to arrive, a clear flight line). Tap the bird → it does a loop-the-loop and flies home, and its outline fills. If a bird reaches the bunch it **nudges one balloon loose**. The balloon floats up, "Bye, balloon!", and a new balloon drifts down to his hand after 2 s, so nothing is lost permanently. *Right:* bird chirp + loop, `happy`. *Reward:* all birds home → they come back together and sing on the branch. *Art/Rive:* **bird rig (art request + Rive)**: fly loop, loop-away, land/sing, cute and never scary (Erez: "no mean birds"). *Knobs:* bird speed, number of birds, side of approach.

**Level 5 — Bunch + birds (jungle).** Level 1's goal (banana + 5 outlines, star balloons, all one ink so shape is the rule) with level 4's birds coming every ~8 s. A bird pauses the catching: the child switches action and comes back. *Knobs:* bird frequency, bunch size 5.

**Level 6 — What comes next (jungle).** *Shown goal:* hanging from his fist is a short **pattern string** (red-blue-red-blue-○), with the last spot a glowing dotted gap. *Mechanic:* sky balloons rise in 2 lanes, one the right next colour and one wrong. Tap the right one → it flies into the gap; then the string slides along and shows a new gap. Five gaps per level. *Right:* the string plays a little xylophone run over its notes, confetti. *Wrong:* boop, the gap pulses, "What comes next?". *Ramp:* AB colour patterns → AAB → shapes (level 8). *Art:* pattern string holder (**art request**). *Knobs:* pattern type, string length 4–6.

**Level 7 — Pairs (night).** *Shown goal:* glowing balloons hover still in two columns (3 pairs). Matching twins share colour and shape. *Mechanic:* **drag** from one balloon to its twin. A glowing rope draws under the finger. Release on the twin → the rope ties them, and the pair floats up to the moon. Release elsewhere → the rope fades back. *Right:* twinkle chord. *Wrong twin:* the two balloons bump gently and the rope fades, then a soft boop. *Reward:* the moon collects the pairs as new stars. *Note:* this is the first **drag** in the monkey game, so a **one-time hand demo** is allowed (it draws one rope). *Art:* rope/glow line (code-drawn OK), moon-star payoff. *Knobs:* pairs 3 → 4, distractor similarity.

**Level 8 — Pattern + birds (night).** Level 6's mechanic with **shape** patterns (star-moon-star-moon-○) plus a bird every ~10 s. *Knobs:* pattern type AB / ABC.

**Level 9 — Inflate + counting basket (night).** Inflate to the outline. Each finished balloon lifts a lantern gift into a **5-dot basket**, and the basket closes at 5. Combines precise hold with real counting.

**Level 10 — Bunch + birds + swap (snow).** Build a bunch of 6. After 3 the held target changes colour: the monkey ta-das and the voice says "Now blue!" (today's swap, kept because it is functional). Birds come every ~8 s. Balloons already in the bunch stay.

**Level 11 — Pairs + basket (snow).** Find twins (4 pairs). Each tied pair drops into a basket with 4 pair-spots, and the lid closes at 4.

**Level 12 — Steer to the bananas (finale, jungle).** *Shown goal:* a giant banana pile on the high branch at the top. A vertical jungle scrolls past (camera follows him; he stays in one band, which matches the v4c lesson "move the world, not the monkey"). *Mechanic:* he starts sitting on the low branch. 4 balloons float down into his fist (no tapping needed; a quick recap of the bunch), and he lifts off. Then the jungle scrolls down past him. **Tap the left or right half of the screen** (or drag him) to drift him **left/right** around soft leafy branches and through banana bunches. A branch bump = a gentle boing and a slowdown, never a loss. Collected bananas fill a 6-banana row. *Reward:* he settles **onto** the high branch (the approved v4c pass-and-settle landing) and eats with all the birds from levels 4–10 cheering. *Art/Rive:* tall jungle strip / tiled vertical layers (**art request**), hang-from-bunch pose (**art request**, already listed in §5.4), soft branches, banana bunches. *Knobs:* scroll speed (slow; it pauses if the child doesn't steer), obstacle spacing (always a wide gap), banana count. *Note:* §10.1 described #4 as a sideways-scrolling flight steered up/down. Here it is turned vertical so it is also the climb to the high branch. **OPEN QUESTION:** vertical climb vs. sideways flight; taps vs. drag; whether steering replaces or follows the current 8-pop climb.

**New art and animation summary (all art requests go to Grok Bot through `docs/art-requests.md`):** single balloon props in 7 colours + 4 shapes with strings that end in the fist; deflated/inflating balloon; banana on frond, banana pile; basket with lid + gifts/lanterns; bird Rive rig (fly, loop-away, nudge, land, sing); pattern string; tall layered jungle for the finale; moon-stars payoff. Rive (from existing parts, Claude Code may build, Erez approves samples): `reach_up`, `eat`, `clap`, `hold_two_hands`, `ta_da` (swap), `shoo`; held-balloon variants of `happy`/`tap` (§5.4).

**Difficulty knobs (one place in `LEVELS`):** crossing time, alive cap, lanes, bunch/basket size N, decoy rule (colour / near colour / shape), bird speed and frequency, inflate window and fill time, pattern type and length, pairs count, steering scroll speed and gap width.

**Stars:** still no strikes. **OPEN QUESTION:** keep 3 stars always, or base stars on something non-punishing (e.g. a bonus golden banana you can catch)?

---

### 7.5 Giraffe — Leaves small → big

#### Status: **PROPOSED** (one-line idea "tap leaves smallest to biggest"; not designed)

**Goal:** feed the giraffe the leaves in order, smallest first, like climbing stairs up her neck.

**Core loop (PROPOSED):**
1. A branch of the acacia shows **3 leaves** of clearly different sizes (size ratio ≥ 1.4× between neighbours).
2. A row of **empty leaf outlines** (small → big) sits under the branch: the order is shown, not explained.
3. Tap the **smallest** leaf → the giraffe stretches her neck (`neck` reach), munches it (`mouth_open` → chew → `happy`), and it fills the first outline. Tap a wrong one → the leaf wiggles "not yet", the giraffe gives a small head shake (`tap`), the next correct leaf glints.
4. Order complete → giraffe does the neck bow (`greet`); a new branch slides in.

**Levels (PROPOSED):**
| Lv | Items | Order | Twist |
| --- | --- | --- | --- |
| 1 | 3 leaves | small → big | learn |
| 2 | 4 leaves | small → big | more |
| 3 | 3 leaves | **big → small** (outlines show reversed; voice "Biggest first!") | reverse |
| 4 | 4 fruits (different kinds) | small → big | size across different things |
| 5 | 4 leaves **at different heights** | small → big | neck reach up/down (fun to watch) |
| 6 | 5 leaves | small → big | finale: baby giraffe joins and eats the last leaf |
**Controls:** tap. **Feedback:** munch sounds, leaf rustle, happy hum. **Rewards:** outlines fill; at the end the giraffe grows a flower crown (sticker).
**Scene:** acacia plains (art v1). The giraffe stands right of centre; the branch hangs from the acacia in the open middle.
**Animations needed:** neck **reach** up/forward and **chew** (from existing parts: neck + head rotations — Claude Code may build, Erez approves a sample); leaf sprites at 5 sizes, fruit sprites, baby giraffe (art request).
**Edge cases:** sizes must differ enough to see at 390 px; no two leaves of the same size; taps during the munch are ignored; **OPEN QUESTION:** is size comparison clear enough at age 3 (Erez doubted "size notion" for balloons, t85u)? Mitigation: outline row shows the sizes, very big ratios.

---

### 7.6 Panda — Colour baskets

#### Status: **PROPOSED** (one-line idea "sort things by colour into baskets")

**Goal:** help the panda tidy up: put each thing in the basket of its colour.

**Core loop (PROPOSED):**
1. **2 baskets** (red, blue) at the bottom of the bamboo valley; the panda sits between them.
2. One item at a time drops from the bamboo (a red apple, a blue ball…) onto the panda's lap; she holds it up (**the held item is the instruction**, same language as monkey).
3. Child **drags** the item (or **taps** the basket — both work) → it arcs into the basket with a bounce; the basket wiggles; panda claps (`happy`).
4. Wrong basket: the item bounces off the rim back to the panda's hands (gentle "boing"), the right basket glows.

**Levels (PROPOSED):**
| Lv | Baskets | Items | Twist |
| --- | --- | --- | --- |
| 1 | 2 colours | 6 | learn |
| 2 | 3 colours | 8 | more colours |
| 3 | 3 colours | 8, items of **different kinds** (ball, sock, apple) | colour beats kind |
| 4 | 2 **picture** baskets (food / toys) | 8 | sort by kind |
| 5 | 3 colours, **two items at once** fall | 9 | choose which first |
| 6 | 4 colours | 10 | finale: baskets become a picnic, panda eats bamboo |
**Controls:** drag or tap-the-basket. **Feedback:** soft thud in basket, clap, giggle. **Rewards:** baskets fill visibly (items piled); finale picnic; sticker.
**Scene:** bamboo valley (art v1); baskets in the open middle band, never in the fg corners.
**Animations needed:** panda holding an item up (arms up pose — check if existing arms rotate enough; else art request), catch, clap; item sprites; baskets (art request).
**Edge cases:** dropping between baskets → returns to panda; colour-blind-friendly: each basket also has a **picture/pattern** of its colour family (OPEN QUESTION).

---

### 7.7 Hippo — Toy Slide (easy Block Out / Colour Out)

#### Status: **v2 BUILT, in preview** on branch `hippo-toyslide` (2026-12-02; not on `main` until Erez OKs it). Follows `games/hippo-blockout/DESIGN.md` v2. Code: `src/games/hippo/` (rules and hints in `logic.ts`, layout in `layout.ts`, game in `view.ts`). Not built, still open: tap-to-move fallback, bonus trays, and whether colour alone is enough for colour-blind play (see OPEN QUESTIONS).

History: v1 (2026-12-01) had symbol toys, 12 levels on 3×3–4×4 trays and a splash into the pond. Erez's playtest (t116u, t119u) and look-dev approval (t120s858), then the door fixes (t121u, t122u), led to v2. The earlier "bath bubbles" idea is in the backlog (§10.5).

**Decisions (Erez):**
- t106u: theme approved; a rising finale, not capped at 5 drags; no sad face — wrong moves use Hippo's existing surprised "oh" (`tap`).
- t111u: the **bank tray** (Erez delegated the pick). The floating raft is a dropped alternative (`art/v1/games/hippo/tray/raft/`, comparison stills in `alternates/`).
- t116u: toy-sized doors; toys slide out and vanish (no fall into the pond); harder levels with more rocks; a bigger board whose toys don't start next to their own door.
- t119u: liked the v2 levels; doors are openings built into the wooden rim (not mini football goals on the board); touching a toy shows no white circle — it just moves.
- t120s858: colour-only IDs (no symbols), chunky Duplo-style clay bricks, cream Lego baseplate floor.
- t121u / t122u: doors are a thick, uniform, saturated clay frame in the brick's colour with a dark opaque opening, snapped to the exact cell span the level gives (not centred on the side); never cut through to the grass.

**Goal:** Hippo's bath toys (clay bricks) are stuck in a wooden toy tray on the bank. Slide each brick out through the rim door of **its colour**; it slides into the opening, vanishes with a small poof, and Hippo cheers (`happy`). When the tray is empty, bubbles rise, she does her big yawn hello (`greet`), and the next tray slides in.

**Core rule — FREE slide:**
- A brick follows the finger along one axis, snaps to cells, and stops at bricks, rocks or the rim. It lifts a touch (scale 1.06) with **no ring, circle, outline or highlight**. One straight drag = one move; an L-shaped finger path is two moves.
- It leaves only if its whole leading face lines up with doors of its own colour (a 2-cell brick goes lengthwise through a 1-cell door; sideways it needs a door as tall as it is). A wrong door is shut: bonk, door wobble, Hippo `tap`, its own door glows, *"Oops! Find the {colour} door!"*.
- While a brick is dragged, its own door pulses with a soft glow in its colour.
- Every drag can be undone by dragging back, so a board **can never get stuck**: no reset or undo button. All 15 levels are solvable with 0 dead ends. The classic ice-slide rule was rejected for ages 3–5 (many dead-end states).
- Tap-a-brick-then-tap-a-target fallback: PROPOSED; default or settings-only is OPEN.

**Screen:**
- Scene: the art v1 pond. Hippo: the Rive rig, **sitting in the water** — about 24 % opacity below artboard y 880, with the painted waterline lip (`fx/waterline`) and a flat ripple ring (`fx/ripples`). Portrait: centre-bottom. Landscape: right third.
- Tray: the bank tray with a cream baseplate floor (`tray/bank/assembled_WxH`), standing on the grass in portrait (a clear gap above Hippo's head), left-centre in landscape. Doors are the v4 rim frames (`doors/`, anchors in `doors.json`), overlaid on the rim at their cell span; they never cover a cell.
- Cells (iPhone 14 safe areas, 390×844 / 844×390), never smaller than: 3×3 84/84, 3×4 83/72, 4×4 77/71, 5×5 63/58, 5×6 58/51, 6×6 54/50, 6×7 51/44. No 7-wide boards (landscape would drop under 44 pt).
- Exit: the brick slides into the dark opening, is clipped there, vanishes, and the clay poof plays (`fx/poof`). No arc, splash or bobbing toys.
- Between trays the whole tray slides out left while the next slides in (crossfade with reduced motion); nothing pops in.

**Rive mapping:** first tray in → `greet`; brick leaves → `happy`; wrong door / tap Hippo → `tap`; tray empty → `greet`. There is no sad state (declined, t106u).

**Voice (PROPOSED):** *"Help Hippo! Slide the toys out!"* · *"Each toy to its door!"* · *"Oops! Find the {colour} door!"* · *"All out! The tray is empty!"* · after tray 15 *"Hooray! Hippo has all her toys. Here is a rubber duck!"*. Also proposed: *"Too small! Find the big {colour} door!"* when a long brick meets its own colour's door sideways and the door is too short.

**Hints:** after 5 s idle, a soft warm glow on the next useful brick itself (no white ring), and the cue once; after 12 s, a ghost hand demos that drag once (a see-through brick and the hand icon, no circle). The hint follows the level's stored solution while the child is on it. Off it, boards up to 4×4 use a live full search; from 5×5 up the phone never runs a full search: a capped A* (port of `solver.solve_to_goal`, at most 2,500 positions), and if the cap is hit, a glow on any brick that can still move. In tests, every off-line hint on 5×5–6×7 came from the capped search within 51 ms on a laptop.

**Accessibility:** colour alone identifies bricks and doors (no symbols, t120u): distinct hues and a shape-safe palette (red and green also differ in lightness; blue is a cyan-blue, yellow a strong gold). Whether that is enough for red-green colour blindness, or a second cue should come back, is OPEN. Cells stay ≥ 44 pt; a drag starts anywhere on the brick plus an 8 pt margin. Screen-reader labels: "red toy", "red door".

**Levels (v2, 15, generated and verified; Erez liked them, t119u — do not change):**
| Lv | Name | Introduces | Board | Toys (long) | Colours | Rocks | Min drags | Setup |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | First slide | drag one toy through its door | 3×3 | 1 | 1 | – | 1 | 0 |
| 2 | Two colours | colour matching; a wrong door is shut | 3×3 | 2 | 2 | – | 3 | 1 |
| 3 | Who goes first | the toy in the way must leave first | 3×3 | 3 | 3 | – | 4 | 1 |
| 4 | The rock | a fixed stump | 3×4 | 2 (1) | 2 | 1 | 4 | 2 |
| 5 | Step aside | move a toy that cannot leave yet | 4×4 | 3 | 3 | 1 | 5 | 2 |
| 6 | Tall door | a tall toy leaves sideways only through a tall door | 4×4 | 3 (1) | 3 | 1 | 6 | 3 |
| 7 | Busy bank | four toys and a rock | 4×4 | 4 (2) | 4 | 1 | 7 | 3 |
| 8 | Bigger tray | a 5×5 tray | 5×5 | 4 (2) | 4 | 2 | 8 | 4 |
| 9 | Two stumps | two rocks force a detour | 5×5 | 5 (2) | 4 | 2 | 9 | 4 |
| 10 | Wide bank | a 5×6 tray | 5×6 | 5 (3) | 4 | 2 | 10 | 5 |
| 11 | Traffic | paths cross | 5×6 | 5 (3) | 4 | 2 | 10 | 5 |
| 12 | The yard | a 6×6 tray | 6×6 | 6 (4) | 4 | 3 | 11 | 5 |
| 13 | Tight corners | three rocks, long toys | 6×6 | 6 (3) | 4 | 3 | 12 | 6 |
| 14 | Deep bank | a 6×7 tray | 6×7 | 6 (4) | 4 | 3 | 12 | 6 |
| 15 | Big bath | finale: plan several moves ahead | 6×7 | 6 (4) | 4 | 3 | 12 | 6 |
No toy can leave at the start from level 5 on. Full metrics and one solution per level: `games/hippo-blockout/levels.json` / `levels.txt`; the difficulty model is DESIGN.md §7.

**Rewards:** a slide-out poof and a cheer on every brick; Hippo's yawn hello at the end of each tray; after tray 15 the celebration shows the **rubber-duck sticker** (`sticker/rubber-duck`). **Replay (PROPOSED):** bonus trays drawn from the generator pools.

**Art (`art/v1/games/hippo/`, the game loads the WebP copies):** Duplo-style bricks (`toys/`, 4 colours × 1×1, 2×1, 1×2), bank trays 3×3–6×7 with the baseplate floor, v4 doors, rock, poof, waterline and ripples, rubber duck. Not used: `tray/raft/`, `alternates/` (old doors, symbol toys, checker floor, splash). Bubbles are procedural. A sad face was declined.

**OPEN QUESTIONS (also §11):** tap-to-move fallback on by default or settings-only? · bonus trays for replay? · colour-only IDs enough for colour-blind play, or bring back a second cue?

---

### 7.8 Turtle — not chosen yet

#### Status: **OPEN QUESTION**. Erez (2026-11-23): **pattern-shell matching has potential**, and he wants **shape-to-area matching included, not patterns only**. Undecided. The art v1 turtle scene was made for the original "tap stars along a path home" idea (dusk beach, star-lit sky).

**Option A — Star path home (original idea, PROPOSED):** it's dusk; the turtle wants to get home to her nest. Stars light up one at a time along a winding path on the sand; tap the glowing star → the turtle walks to it (slow, cute). Later levels: two stars glow — pick the one that matches the shape on the turtle's shell sign; constellations appear when the path is done. *Needs a walk cycle (art request).*

**Option B — Pattern shells (PROPOSED):** baby turtles have shells with patterns (stripes, dots, stars, zigzag). Each baby needs to find its matching shell/mother/egg. *Risk:* close to the balloon "patterns" twist idea.

**Option C — Shape-to-area (PROPOSED):** the turtle's shell has empty shaped holes (circle, triangle, square, star, heart). Drag shape tiles into the matching hole; the shell fills like a mosaic and shines. Later levels: bigger shells, rotated holes, then *areas* (sea creatures to the sea, sand creatures to the sand).

**Recommended combination — PROPOSED:** **"Fix the turtle's shell"** — levels 1–3 shape-to-hole (C), levels 4–6 pattern pieces (B: the missing tile must match the stripe/dot pattern around it), finale: the shiny shell lights the path home (A, as the celebration only). Uses the existing scene, a shell art request, and no walk cycle except a short final walk.

**Animations:** existing `idle`, `tap` (head duck), `happy`, `greet` (flipper wave). Needed: shell variants with holes/patterns (art request), tiles, optional walk.

---

## 8. Rewards and progress across the zoo

- **Stickers — BUILT:** each finished game set awards a sticker to that animal (count saved per animal, shown as hub badges). Monkey awards one per level 1–11.
- **Stars — BUILT (monkey only):** 1–3 per level, best kept; shown on the level map and the break card. Currently always 3 (no strikes).
- **Sticker book — PROPOSED (on the roadmap, not designed):** the hub's book button opens a picture book, one page per animal habitat (the art v1 scene as the page). Earned stickers appear in a tray; the child drags them anywhere on the page (no wrong answer, saved). Lion jigsaw pictures become *moving* stickers (Rive). Locked stickers show as soft grey outlines so the child sees there is more to find. No text. Parent gate not needed (nothing to buy).
- **No currencies, no shop, no ads, no purchases** (PROPOSED as a rule; Erez to confirm).

---

## 9. Spoken cues and text

- Every cue is short, warm, and repeated on demand (tap the animal or the held target).
- The cue names the thing the animal is showing (*"Pop the red balloons!"*). Wrong-tap lines redirect, never scold (*"Try the red ones!"*, *"Hmm, find this one!"*).
- Words are never required on screen. `aria-label`s mirror spoken lines for screen readers.
- Full list of fixed lines: Appendix B.

---

## 10. Idea backlog (including rejected ideas)

### 10.1 Monkey balloon twists — functional proposals — **awaiting Erez's pick**
Erez (t84u): *"How can we make the balloon game more interesting. We need a twist in each level, currently there are none (beside maybe the shapes instead of colors)."* After rejecting a first list (§10.2) he asked: *"Suggest new ideas base on my review. Focus on functionality twists."* Grok Bot proposed these seven (descriptions below are expanded proposals; the pick comes first, then a design sheet + moving mockup):

| # | Twist | How it plays (PROPOSED) | Bot's view |
| --- | --- | --- | --- |
| 1 | **Hold to inflate to an outline** | A deflated balloon sits in the monkey's hands with a dotted outline around it. Child **presses and holds** → it inflates; release when it fills the outline (generous window). Too long → it gently squeaks and lets a little air out (never bursts at the child). Teaches hold-and-release. | next best |
| 2 | **Build the bunch → rise to a banana** | Popping is replaced by **collecting**: tap matching balloons and they fly *to the monkey's hand* and join his bunch. Each balloon lifts him a step; at N balloons he floats up to a banana on a high branch. Wrong balloons don't join. Ties the goal (banana) to the action. | **favourite** |
| 3 | **Tap birds away to protect the balloons** | The monkey holds a bunch; friendly but cheeky birds fly toward it. Tap a bird → it boings away in a loop-the-loop. A bird that arrives pecks one balloon loose (it floats off, *"Bye, balloon!"*, no fail). Goal: keep N balloons until the bird flock goes home. | **favourite** |
| 4 | **Steer through the jungle** | The monkey floats with his bunch through a sideways-scrolling jungle. Tap above/below him (or drag) to rise/sink, collecting bananas and avoiding soft branches (bump = gentle bounce, no loss). Purely a fun flying level; could be the new finale. | **favourite** |
| 5 | **Pairs: draw a line between matching balloons** | Two columns of balloons; drag a line from one to its twin (same colour/shape). The pair ties together and floats off. | ok |
| 6 | **What comes next (pattern)** | A short string of balloons in a pattern (red-blue-red-blue-?) hangs from the monkey's hand; pop the balloon in the sky that completes it. | next best |
| 7 | **Counting basket** | A basket under the monkey shows N empty spots (dots, not numbers). Tap balloons to drop them into the basket; at N it closes and **won't take more** (extra balloons bounce off) — so counting is real, not "pop until done". | ok |

Bot's ranking: **2, 3, 4** first, then **1** and **6**. A level-by-level plan using all seven is in §7.4 "Level redesign" (PROPOSED). **OPEN QUESTION:** approve it for a design sheet?

### 10.2 First twist list — REJECTED or doubted by Erez (t85u), with his reasons
The first list had nine ideas. Erez commented on items 3–9 (items 1–2 got no comment). Item names below are reconstructed from his comments — **Erez/Grok Bot to confirm the exact wording from the chat**:
| # | Idea (reconstructed) | Erez's verdict (quoted) |
| --- | --- | --- |
| 3 | a visual "trick" twist | *"this adds some trick, but not really an idea.. not sure if it will make it interesting, maybe"* |
| 4 | surprises inside balloons | *"We tried this already it should be defined better as to what are these surprises, it also require hard animations"* |
| 5 | big vs. little balloons | *"Not sure we can convey to the user the size notion"* |
| 6 | pop N balloons (counting) | *"it's not really required counting because the kid will just pop balloons until it reaches the number"* → answered by #7 counting basket in §10.1 |
| 7 | (name to confirm) | *"Mmm ok, maybe I guess. Still not super exciting"* |
| 8 | (name to confirm) | *"Mmm not sure what it means and if it is doable"* |
| 9 | (name to confirm) | *"Not sure what it adds in terms of playability"* |
Lesson: **a twist must change what the child does**, not how things look.

### 10.3 Jungle twist options (levels 4–6) — pending, possibly superseded by §10.1
From `docs/jungle-twist-options.md` after the leaf twist was rejected: (1) **Patterns** — striped/dotted balloons, match the pattern in the fist (recommended there); (2) **Pairs** — balloons drift in tied pairs; (3) **Breeze** — all balloons lean in a wind (weakest: no new thing to look for). **OPEN QUESTION:** still relevant after §10.1?

### 10.4 Rejected / retired ideas — do not re-propose without a new reason
| Idea | Where | Why it was dropped |
| --- | --- | --- |
| Hair salon | lion | Erez passed; prefers a jigsaw made genuinely fun |
| Candy **jar** as balloon progress | monkey v1–v2 | unclear to kids; replaced by the slot row |
| Animals/surprises climbing out of balloons (bird, frog, butterfly, parachute animal, farting balloon, dolphin, whale… 16-item list in balloon-v2) | monkey v2 | not working in playtest; heavy animation; right pops use confetti only |
| Flying monkey as the main loop of every level | monkey v2 | child can't tell which balloon to pop in the air; kept only as the level-12 finale |
| Jungle **leaves covering balloons** | monkey v3 (2026-11-23) | hid the shape, stayed on screen after the pop |
| Sandcastle / flower vine / constellations / snowman progress meters | monkey v2 | each needed lots of new art to look finished; one consistent slot row instead |
| Gift balloons, gold balloons, boss balloon (5 taps), cloud obstacle, big/little levels | older balloon-levels sketch | replaced by the v3 12-level table; size and counting doubted (§10.2) |
| Strikes / 3 wrong taps restart / hearts row | monkey early | punishment; strikes are off on all levels |
| Choreographed lesson demo, acted-out wrong tap | monkey early | slow, unclear; the held balloon is the instruction now |
| Pointing tutorial hand on the hub, "zzz" sleeping animals | hub | Erez: remove; animals look awake and grounded |
| Auto-advancing break card | monkey | a 3-year-old needs to tap Next |
| Sideways repulsion / re-targeting of balloons | monkey | looked like teleports; fixed lanes instead |
| Pale "seat pad" disc under the sitting monkey | monkey finale | looked bizarre; short dark contact shadow only |

### 10.5 Other ideas on the table (PROPOSED, not discussed in depth)
- Elephant memory expansion (§7.1): themes, shadows, baby-and-parent.
- Sticker book (§8).
- Hub with Rive animals and a "visit" greet; day/night hub variant after all games are done.
- Pre-recorded voice (§6.4).
- Parent page (time played, which games) behind the sun gate — only if Erez wants it.
- **Hippo bath bubbles (retired from §7.7 on 2026-12-01, kept for later):** the muddy hippo sits in the pond; tapping bubbles washes off mud spots. Per-level twists: soapy vs plain bubbles, a big bubble that splits in 3, scrub with a sponge (drag), rinse (she sprays herself), a baby hippo joins. Concern: bubble popping is close to the monkey balloons. Could come back as the hippo's *second* game or as a sticker-book mini-activity.

- **(A) Ring-stacking tower — 12 levels — PROPOSED, not assigned to an animal.** Shared by Erez via another assistant. Stack rings on a pole by size, with a functional twist per level:
  | Lv | Twist |
  | --- | --- |
  | 1 | 3 rings, very different sizes: biggest at the bottom |
  | 2 | 5–6 rings, smaller size gaps |
  | 3 | **missing ring:** a built tower has a gap; insert the one ring that fits |
  | 4 | **two identical towers:** build a copy of the animal's tower |
  | 5 | **nesting:** rings fit inside rings (flat nesting cups) |
  | 6 | **short pole:** only the small rings fit on it; split big and small onto two poles |
  | 7 | **wrong order:** unstack a tower built in the wrong order and rebuild it |
  | 8 | **copy the odd model:** the animal builds an unusual (not by size) tower; copy it exactly |
  | 9 | **one helper pole only** (ages 4–6) |
  | 10 | **simple 3-ring Hanoi** (ages 4–6) |
  | 11 | **merge** a 1-3-5 tower with a 2-4-6 tower into one (ages 4–6) |
  | 12 | final mix of the above (ages 4–6) |
  Levels 9–12 target ages 4–6. **Erez rejected for this game:** visual gimmicks, sorting by sound, rings that grow, turn-taking with the animal, timed/moving poles, and rules the kid invents. *Needs:* an animal to host it (OPEN), rings/poles art, a drag mechanic with magnet snap (as in §7.3).
- **(B) Early addition game (about age 3.5) — PROPOSED, not assigned to an animal.** Shared by Erez via another assistant.
  - **Core — the closed box:** the animal puts **3 cookies in a box and closes it**, then puts **2 more outside**; the child **counts on from 3** ("three… four, five!").
  - Variants: **feed until full** (add until a plate/belly is full); **two hands clap** their items **into one pile**; **train cars swap order** (3+2 then 2+3, same total → commutativity); **what's hidden** (some items go under a cloth; how many altogether?); a **numbered stepping-stone path with a die** (roll, then hop forward).
  - **Answering without voice or reading:** pick between **two baskets** (one with the right total), or **drag items into exactly N slots**.
  - **Ramp:** start with **+1 and +2** only; introduce the **"+" sign only later**, after the idea is solid with objects.
  - *Needs:* an animal to host it (OPEN), cookies/box/train/die/path art, counting voice lines. Fits the "counting basket" language in §7.4.

---

## 11. Open questions for Erez
1. **Balloon levels are "very boring" (Erez, 2026-12-01):** approve the proposed 12-level redesign in §7.4 (bunch, inflate, counting basket, birds, pattern, pairs, steering finale) as the basis for a design sheet + moving mockup? Change the order or drop any twist? Does steering replace the current 8-pop climb on level 12, or follow it? Is the small end-of-level rise to the banana on bunch levels OK given the "fly only in the finale" rule?
2. **Monkey v4c:** OK to merge `monkey-v4` into `main`? (Then `docs/agent-guide`, then `art/v1` after integration.)
3. **Hub art:** keep the current top-down pen map, or move to the art v1 side-view park meadow (needs pen stations)?
4. **Turtle:** shape-to-area + pattern shells combined ("fix the turtle's shell"), or another mix? Does the star path stay as the finale? (Scene is dusk beach.)
5. **Elephant expansion:** approve ~10 levels with zoo friends / shadows / baby-and-parent? Longer preview for 5–6 pairs?
6. **Next new game** after elephant + monkey are perfect: lion jigsaw (already approved as an idea) or another?
7. **Hippo Toy Slide (§7.7):** v2 is built and in preview (15 levels, Duplo bricks, baseplate tray, v4 rim doors, slide-out-and-vanish). Decided: theme and "oh" face (t106u), bank tray (t111u), v2 levels and look (t119u, t120s858), doors (t121u, t122u). Still open: tap-to-move fallback on by default, or only in settings? Bonus trays for replay? Colour alone enough for colour-blind play, or bring back a second cue?
8. **Monkey finale poses:** new hanging/flying parts (art request) or keep current sprites for level 12 only?
9. **Voice:** stay with device Web Speech or record a fixed voice?
10. **New game ideas (A) ring tower and (B) early addition (§10.5):** which animal hosts each, and do they replace a game in §7 or come as extra games?
11. **Monetisation / store:** stays a free web PWA with no purchases or ads? (Affects sticker book and parent gate.)

---

## 12. Roadmap — PROPOSED order (based on Erez's stated priorities)
1. **Now:** Claude Code integrates art v1 + Rive monkey into the balloon game, fixes the zoom / floating branch / sideways balloons / portrait-vs-landscape layout (Erez 2026-11-30). QA per §3.2 → Netlify → Erez playtest.
2. Merge approved branches to `main` (monkey-v4 → docs/agent-guide → art/v1 integration) — only with Erez's OK.
3. Balloon twists: Erez picks → design sheet + moving mockup → build round.
4. Rive animals in the hub (+ hub art decision).
5. Elephant memory: Rive elephant, then the expansion once approved.
6. Lion jigsaw → design sheet + mockup.
7. Sticker book.
8. Turtle (after Erez's pick), then penguin, giraffe, panda, hippo — one game per cycle, each with sheet → mockup → build → QA → playtest.
9. Refresh stale docs (`README.md`, `docs/balloon-v3-design.md` status) and reconcile `docs/art-requests.md` between branches.

---

## Appendix A — Rive keyframe tables (generated from `art/v1/rive/*/*.spec.json`)

Regenerate with `python3 scripts/gen_spec_anim_appendix.py art/v1/rive` (needs the `art/v1` files checked out) and paste below. `face_*` animations run on the face layer at the same time as the body animation of the same name; `blink` runs on its own layer.

### A.1 elephant — `elephant.riv`

- Artboard `Elephant` 1450×1380; parts canvas 1150×1100 at offset (150, 220); 60 fps.
- State machine `elephant`; inputs: `tap` (trigger), `happy` (trigger), `greet` (trigger); greet = "trunk trumpet".
- Layers: body (blended), face (hard swaps), blink; states: `idle`, `happy`, `greet`, `tap`.
- Transitions: any→tap (trig tap, 90 ms); any→happy (trig happy, 150 ms); any→greet (trig greet, 150 ms); happy→idle (exit time, 250 ms); greet→idle (exit time, 250 ms); tap→idle (exit time, 200 ms).
- Draw order (front→back): eye_l_closed, eye_r_closed, mouth_happy, mouth_open, eye_l_open, eye_r_open, mouth_neutral, brow_l, brow_r, trunk, head, ear_l, ear_r, leg_fr, leg_fl, torso, leg_bl, leg_br, tail.

| Animation | Length | Loop | Keyframed tracks (frame@60fps:value; rot in degrees, x/y px from rest, sx/sy scale, op opacity) |
| --- | --- | --- | --- |
| `idle` | 3.0 s (180 f) | yes | `torso.sy` 0:1 90:1.018 180:1<br>`head.y` 0:0 90:-4 180:0<br>`head.rot` 0:-1.5 90:1.5 180:-1.5<br>`tail.rot` 0:-10 90:10 180:-10<br>`ear_l.rot` 0:0 40:6 80:0 120:3.6 180:0<br>`ear_r.rot` 0:0 40:-6 80:0 120:-3.6 180:0<br>`trunk.rot` 0:-4 90:5 180:-4<br>`brow_l.y` 0:0 180:0<br>`root.sx` 0:1 180:1<br>`brow_r.y` 0:0 180:0<br>`root.y` 0:0 180:0<br>`root.sy` 0:1 180:1 |
| `happy` | 1.4 s (84 f) | no | `root.y` 0:0 12:-45 24:0 36:-28 48:0 84:0<br>`root.sy` 0:1 6:1.04 24:0.92 30:1.03 48:0.95 56:1 84:1<br>`root.sx` 0:1 6:0.97 24:1.06 30:0.98 48:1.04 56:1 84:1<br>`tail.rot` 0:-10 14:20 30:-15 46:15 66:-10 84:-10<br>`ear_l.rot` 0:0 12:12 24:0 36:12 52:0 84:0<br>`ear_r.rot` 0:0 12:-12 24:0 36:-12 52:0 84:0<br>`head.rot` 0:-1.5 24:4 60:-3 84:-1.5<br>`brow_l.y` 0:0 12:-8 60:-8 84:0<br>`brow_r.y` 0:0 12:-8 60:-8 84:0<br>`trunk.rot` 0:-4 14:-35 40:-20 60:-30 84:-4<br>`head.y` 0:0 84:0<br>`torso.sy` 0:1 84:1 |
| `tap` | 0.7 s (42 f) | no | `root.sy` 0:1 6:0.9 16:1.05 26:0.98 36:1 42:1<br>`root.sx` 0:1 6:1.08 16:0.97 26:1.01 36:1 42:1<br>`head.rot` 0:-1.5 8:-6 20:4 32:-1.5 42:-1.5<br>`tail.rot` 0:-10 10:20 30:-10 42:-10<br>`ear_l.rot` 0:0 8:15 26:0 42:0<br>`ear_r.rot` 0:0 8:-15 26:0 42:0<br>`brow_l.y` 0:0 6:-14 30:-14 42:0<br>`brow_r.y` 0:0 6:-14 30:-14 42:0<br>`trunk.rot` 0:-4 8:18 24:-10 42:-4<br>`head.y` 0:0 42:0<br>`root.y` 0:0 42:0<br>`torso.sy` 0:1 42:1 |
| `greet` | 2.0 s (120 f) | no | `trunk.rot` 0:-4 22:-118 34:-104 46:-122 58:-104 70:-120 90:-110 120:-4<br>`head.rot` 0:-1.5 22:-6 90:-6 120:-1.5<br>`ear_l.rot` 0:0 16:12 32:0 48:12 64:0 80:12 96:0 120:0<br>`ear_r.rot` 0:0 16:-12 32:0 48:-12 64:0 80:-12 96:0 120:0<br>`tail.rot` 0:-10 30:10 60:-10 90:10 120:-10<br>`torso.sy` 0:1 60:1.011 120:1<br>`head.y` 0:0 60:-2.4 120:0<br>`brow_l.y` 0:0 120:0<br>`root.sx` 0:1 120:1<br>`brow_r.y` 0:0 120:0<br>`root.y` 0:0 120:0<br>`root.sy` 0:1 120:1 |
| `blink` | 3.6 s (216 f) | yes | `eye_l_open.op` 0:1 160:0 167:1 216:1<br>`eye_l_closed.op` 0:0 160:1 167:0 216:0<br>`eye_r_open.op` 0:1 160:0 167:1 216:1<br>`eye_r_closed.op` 0:0 160:1 167:0 216:0 |
| `face_idle` | 3.0 s (180 f) | yes | `mouth_neutral.op` 0:1 180:1<br>`mouth_happy.op` 0:0 180:0<br>`mouth_open.op` 0:0 180:0 |
| `face_happy` | 1.4 s (84 f) | no | `mouth_neutral.op` 0:0 84:0<br>`mouth_happy.op` 0:1 84:1<br>`mouth_open.op` 0:0 84:0 |
| `face_greet` | 2.0 s (120 f) | no | `mouth_neutral.op` 0:0 120:0<br>`mouth_happy.op` 0:0 120:0<br>`mouth_open.op` 0:1 120:1 |
| `face_tap` | 0.7 s (42 f) | no | `mouth_neutral.op` 0:0 42:0<br>`mouth_happy.op` 0:0 42:0<br>`mouth_open.op` 0:1 42:1 |

### A.2 penguin — `penguin.riv`

- Artboard `Penguin` 1400×1400; parts canvas 1000×1200 at offset (200, 160); 60 fps.
- State machine `penguin`; inputs: `tap` (trigger), `happy` (trigger), `greet` (trigger); greet = "flipper wave".
- Layers: body (blended), face (hard swaps), blink; states: `idle`, `happy`, `greet`, `tap`.
- Transitions: any→tap (trig tap, 90 ms); any→happy (trig happy, 150 ms); any→greet (trig greet, 150 ms); happy→idle (exit time, 250 ms); greet→idle (exit time, 250 ms); tap→idle (exit time, 200 ms).
- Draw order (front→back): beak_happy, beak_open, beak_neutral, eye_l_closed, eye_r_closed, eye_l_open, eye_r_open, body, flipper_r, flipper_l, foot_r, foot_l.

| Animation | Length | Loop | Keyframed tracks (frame@60fps:value; rot in degrees, x/y px from rest, sx/sy scale, op opacity) |
| --- | --- | --- | --- |
| `idle` | 3.0 s (180 f) | yes | `body.sy` 0:1 90:1.018 180:1<br>`flipper_l.rot` 0:0 90:3.2 180:0<br>`flipper_r.rot` 0:0 90:-3.2 180:0<br>`root.rot` 0:-1.5 90:1.5 180:-1.5<br>`root.sx` 0:1 180:1<br>`foot_r.rot` 0:0 180:0<br>`root.y` 0:0 180:0<br>`root.sy` 0:1 180:1<br>`foot_l.rot` 0:0 180:0 |
| `happy` | 1.4 s (84 f) | no | `root.y` 0:0 12:-70 24:0 36:-45 48:0 84:0<br>`root.sy` 0:1 6:1.04 24:0.92 30:1.03 48:0.95 56:1 84:1<br>`root.sx` 0:1 6:0.97 24:1.06 30:0.98 48:1.04 56:1 84:1<br>`flipper_l.rot` 0:0 12:40 24:8 36:32 52:0 84:0<br>`flipper_r.rot` 0:0 12:-40 24:-8 36:-32 52:0 84:0<br>`foot_l.rot` 0:0 12:-12 24:0 36:-10 48:0 84:0<br>`foot_r.rot` 0:0 12:12 24:0 36:10 48:0 84:0<br>`body.sy` 0:1 84:1<br>`root.rot` 0:0 84:0 |
| `tap` | 0.7 s (42 f) | no | `root.sy` 0:1 6:0.9 16:1.05 26:0.98 36:1 42:1<br>`root.sx` 0:1 6:1.08 16:0.97 26:1.01 36:1 42:1<br>`flipper_l.rot` 0:0 8:20 24:0 42:0<br>`flipper_r.rot` 0:0 8:-20 24:0 42:0<br>`body.sy` 0:1 42:1<br>`foot_r.rot` 0:0 42:0<br>`root.y` 0:0 42:0<br>`root.rot` 0:0 42:0<br>`foot_l.rot` 0:0 42:0 |
| `greet` | 2.0 s (120 f) | no | `flipper_r.rot` 0:0 20:-140 32:-150 44:-110 56:-150 68:-110 80:-150 92:-110 120:0<br>`flipper_l.rot` 0:0 30:14 90:14 120:0<br>`root.rot` 0:0 20:-3 40:-3 60:3 80:-3 100:3 120:0<br>`foot_l.rot` 20:0 40:-10 60:0 80:-10 100:0 120:0<br>`foot_r.rot` 20:10 40:0 60:10 80:0 100:10 120:0<br>`body.sy` 0:1 60:1.011 120:1<br>`root.sx` 0:1 120:1<br>`root.y` 0:0 120:0<br>`root.sy` 0:1 120:1 |
| `blink` | 3.6 s (216 f) | yes | `eye_l_open.op` 0:1 160:0 167:1 216:1<br>`eye_l_closed.op` 0:0 160:1 167:0 216:0<br>`eye_r_open.op` 0:1 160:0 167:1 216:1<br>`eye_r_closed.op` 0:0 160:1 167:0 216:0 |
| `face_idle` | 3.0 s (180 f) | yes | `beak_neutral.op` 0:1 180:1<br>`beak_happy.op` 0:0 180:0<br>`beak_open.op` 0:0 180:0 |
| `face_happy` | 1.4 s (84 f) | no | `beak_neutral.op` 0:0 84:0<br>`beak_happy.op` 0:1 84:1<br>`beak_open.op` 0:0 84:0 |
| `face_greet` | 2.0 s (120 f) | no | `beak_neutral.op` 0:0 120:0<br>`beak_happy.op` 0:1 120:1<br>`beak_open.op` 0:0 120:0 |
| `face_tap` | 0.7 s (42 f) | no | `beak_neutral.op` 0:0 42:0<br>`beak_happy.op` 0:0 42:0<br>`beak_open.op` 0:1 42:1 |

### A.3 lion — `lion.riv`

- Artboard `Lion` 1420×1400; parts canvas 1100×1200 at offset (160, 160); 60 fps.
- State machine `lion`; inputs: `tap` (trigger), `happy` (trigger), `greet` (trigger); greet = "friendly roar".
- Layers: body (blended), face (hard swaps), blink; states: `idle`, `happy`, `greet`, `tap`.
- Transitions: any→tap (trig tap, 90 ms); any→happy (trig happy, 150 ms); any→greet (trig greet, 150 ms); happy→idle (exit time, 250 ms); greet→idle (exit time, 250 ms); tap→idle (exit time, 200 ms).
- Draw order (front→back): eye_l_closed, eye_r_closed, mouth_happy, mouth_open, eye_l_open, eye_r_open, mouth_neutral, brow_l, brow_r, head, mane, leg_fr, leg_fl, torso, leg_br, leg_bl, tail.

| Animation | Length | Loop | Keyframed tracks (frame@60fps:value; rot in degrees, x/y px from rest, sx/sy scale, op opacity) |
| --- | --- | --- | --- |
| `idle` | 3.0 s (180 f) | yes | `torso.sy` 0:1 90:1.018 180:1<br>`head.y` 0:0 90:-4 180:0<br>`head.rot` 0:-1.5 90:1.5 180:-1.5<br>`tail.rot` 0:-10 90:10 180:-10<br>`mane.rot` 0:-1 90:1 180:-1<br>`mouth_open.sy` 0:1 180:1<br>`brow_l.y` 0:0 180:0<br>`root.sx` 0:1 180:1<br>`root.y` 0:0 180:0<br>`root.sy` 0:1 180:1<br>`mane.sx` 0:1 180:1<br>`mouth_open.sx` 0:1 180:1<br>`brow_r.y` 0:0 180:0<br>`mane.sy` 0:1 180:1 |
| `happy` | 1.4 s (84 f) | no | `root.y` 0:0 12:-60 24:0 36:-38 48:0 84:0<br>`root.sy` 0:1 6:1.04 24:0.92 30:1.03 48:0.95 56:1 84:1<br>`root.sx` 0:1 6:0.97 24:1.06 30:0.98 48:1.04 56:1 84:1<br>`tail.rot` 0:-10 14:20 30:-15 46:15 66:-10 84:-10<br>`head.rot` 0:-1.5 24:4 60:-3 84:-1.5<br>`brow_l.y` 0:0 12:-8 60:-8 84:0<br>`brow_r.y` 0:0 12:-8 60:-8 84:0<br>`mane.rot` 0:-1 20:3 40:-3 60:2 84:-1<br>`mouth_open.sy` 0:1 84:1<br>`torso.sy` 0:1 84:1<br>`mane.sx` 0:1 84:1<br>`head.y` 0:0 84:0<br>`mouth_open.sx` 0:1 84:1<br>`mane.sy` 0:1 84:1 |
| `tap` | 0.7 s (42 f) | no | `root.sy` 0:1 6:0.9 16:1.05 26:0.98 36:1 42:1<br>`root.sx` 0:1 6:1.08 16:0.97 26:1.01 36:1 42:1<br>`head.rot` 0:-1.5 8:-6 20:4 32:-1.5 42:-1.5<br>`tail.rot` 0:-10 10:20 30:-10 42:-10<br>`brow_l.y` 0:0 6:-14 30:-14 42:0<br>`brow_r.y` 0:0 6:-14 30:-14 42:0<br>`mouth_open.sy` 0:1 42:1<br>`mane.rot` 0:0 42:0<br>`torso.sy` 0:1 42:1<br>`root.y` 0:0 42:0<br>`mane.sx` 0:1 42:1<br>`head.y` 0:0 42:0<br>`mouth_open.sx` 0:1 42:1<br>`mane.sy` 0:1 42:1 |
| `greet` | 2.1 s (126 f) | no | `head.rot` 0:-1.5 18:7 40:5 80:7 100:5 126:-1.5<br>`head.y` 0:0 63:-2.4 126:0<br>`mane.rot` 0:-1 18:3 28:-3 38:3 48:-3 58:3 68:-3 78:3 88:-3 98:3 126:-1<br>`mane.sx` 0:1 18:1.05 98:1.05 126:1<br>`mane.sy` 0:1 18:1.05 98:1.05 126:1<br>`tail.rot` 0:-12 25:14 50:-12 76:14 101:-12 126:14<br>`root.sy` 0:1 18:1.03 100:1.03 126:1<br>`mouth_open.sx` 0:1 16:1.9 100:1.9 118:1 126:1<br>`mouth_open.sy` 0:1 16:1.9 100:1.9 118:1 126:1<br>`torso.sy` 0:1 63:1.011 126:1<br>`brow_l.y` 0:0 126:0<br>`root.sx` 0:1 126:1<br>`root.y` 0:0 126:0<br>`brow_r.y` 0:0 126:0 |
| `blink` | 3.6 s (216 f) | yes | `eye_l_open.op` 0:1 160:0 167:1 216:1<br>`eye_l_closed.op` 0:0 160:1 167:0 216:0<br>`eye_r_open.op` 0:1 160:0 167:1 216:1<br>`eye_r_closed.op` 0:0 160:1 167:0 216:0 |
| `face_idle` | 3.0 s (180 f) | yes | `mouth_neutral.op` 0:1 180:1<br>`mouth_happy.op` 0:0 180:0<br>`mouth_open.op` 0:0 180:0 |
| `face_happy` | 1.4 s (84 f) | no | `mouth_neutral.op` 0:0 84:0<br>`mouth_happy.op` 0:1 84:1<br>`mouth_open.op` 0:0 84:0 |
| `face_greet` | 2.1 s (126 f) | no | `mouth_neutral.op` 0:0 126:0<br>`mouth_happy.op` 0:0 126:0<br>`mouth_open.op` 0:1 126:1 |
| `face_tap` | 0.7 s (42 f) | no | `mouth_neutral.op` 0:0 42:0<br>`mouth_happy.op` 0:0 42:0<br>`mouth_open.op` 0:1 42:1 |

### A.4 monkey — `monkey.riv`

- Artboard `Monkey` 1500×1500; parts canvas 1150×1220 at offset (175, 280); 60 fps.
- State machine `monkey`; inputs: `tap` (trigger), `happy` (trigger), `greet` (trigger), `holdBalloon` (bool); greet = "wave".
- Layers: body (blended), face (hard swaps), blink; states: `idle`, `happy`, `greet`, `tap`, `hold_in`, `hold_balloon`, `hold_out`.
- Transitions: any→tap (trig tap, 90 ms); any→happy (trig happy, 150 ms); any→greet (trig greet, 150 ms); happy→idle (exit time, 250 ms); greet→idle (exit time, 250 ms); tap→idle (exit time, 200 ms); idle→hold_in (bool holdBalloon=true, 120 ms); hold_in→hold_balloon (exit time, 0 ms); hold_in→hold_out (bool holdBalloon=false, 120 ms); hold_balloon→hold_out (bool holdBalloon=false, 120 ms); hold_out→idle (exit time, 250 ms).
- Draw order (front→back): eye_l_closed, eye_r_closed, mouth_happy, mouth_open, eye_l_open, eye_r_open, mouth_neutral, balloon_img, head, arm_r_grip, arm_r, arm_l, leg_r, torso, leg_l, tail.

| Animation | Length | Loop | Keyframed tracks (frame@60fps:value; rot in degrees, x/y px from rest, sx/sy scale, op opacity) |
| --- | --- | --- | --- |
| `idle` | 3.0 s (180 f) | yes | `torso.sy` 0:1 90:1.018 180:1<br>`head.y` 0:0 90:-4 180:0<br>`head.rot` 0:-1.2 90:1.2 180:-1.2<br>`tail.rot` 0:-6 90:7 180:-6<br>`arm_l.rot` 0:0 90:1.5 180:0<br>`arm_r.rot` 0:0 90:-1.5 180:0<br>`root.y` 0:0 180:0<br>`balloon.y` 0:0 180:0<br>`balloon.sy` 0:1 180:1<br>`root.sy` 0:1 180:1<br>`head.x` 0:0 180:0<br>`balloon.op` 0:0 180:0<br>`balloon.rot` 0:0 180:0<br>`root.sx` 0:1 180:1<br>`balloon.sx` 0:1 180:1 |
| `happy` | 1.4 s (84 f) | no | `root.y` 0:0 12:-70 24:0 36:-45 48:0 84:0<br>`root.sy` 0:1 6:1.04 24:0.92 30:1.03 48:0.95 56:1 84:1<br>`root.sx` 0:1 6:0.97 24:1.06 30:0.98 48:1.04 56:1 84:1<br>`arm_l.rot` 0:0 12:22 24:4 36:18 52:0 84:0<br>`arm_r.rot` 0:0 12:-22 24:-4 36:-18 52:0 84:0<br>`tail.rot` 0:-6 20:14 50:-8 84:-6<br>`head.rot` 0:-1.2 24:4 60:-3 84:-1.2<br>`head.y` 0:0 24:5 34:-3 56:0 84:0<br>`balloon.y` 0:0 84:0<br>`torso.sy` 0:1 84:1<br>`balloon.sy` 0:1 84:1<br>`head.x` 0:0 84:0<br>`balloon.op` 0:0 84:0<br>`balloon.rot` 0:0 84:0<br>`balloon.sx` 0:1 84:1 |
| `wave` | 2.2 s (132 f) | no | `arm_l.rot` 0:0 24:132 38:112 52:138 66:112 80:138 94:120 132:0<br>`head.rot` 0:-1.2 24:-6 100:-6 132:-1.2<br>`head.x` 0:0 24:10 100:10 132:0<br>`tail.rot` 0:-6 60:8 132:-6<br>`torso.sy` 0:1 66:1.011 132:1<br>`head.y` 0:0 66:-2.4 132:0<br>`root.y` 0:0 132:0<br>`balloon.y` 0:0 132:0<br>`arm_r.rot` 0:0 132:0<br>`balloon.sy` 0:1 132:1<br>`root.sy` 0:1 132:1<br>`balloon.op` 0:0 132:0<br>`balloon.rot` 0:0 132:0<br>`root.sx` 0:1 132:1<br>`balloon.sx` 0:1 132:1 |
| `tap` | 0.7 s (42 f) | no | `root.sy` 0:1 6:0.9 16:1.05 26:0.98 36:1 42:1<br>`root.sx` 0:1 6:1.08 16:0.97 26:1.01 36:1 42:1<br>`head.rot` 0:-1.2 8:-6 20:4 32:-1.5 42:-1.2<br>`arm_l.rot` 0:0 8:10 24:0 42:0<br>`arm_r.rot` 0:0 8:-10 24:0 42:0<br>`tail.rot` 0:-6 10:12 30:-6 42:-6<br>`root.y` 0:0 42:0<br>`balloon.y` 0:0 42:0<br>`torso.sy` 0:1 42:1<br>`balloon.sy` 0:1 42:1<br>`head.y` 0:0 42:0<br>`head.x` 0:0 42:0<br>`balloon.op` 0:0 42:0<br>`balloon.rot` 0:0 42:0<br>`balloon.sx` 0:1 42:1 |
| `hold_in` | 0.6 s (36 f) | no | `arm_r.rot` 0:0 24:-144 36:-138<br>`balloon.rot` 0:0 24:191 36:182<br>`balloon.op` 0:0 6:1 36:1<br>`balloon.sx` 0:0.2 18:1.08 30:1 36:1<br>`balloon.sy` 0:0.2 18:1.08 30:1 36:1<br>`head.rot` 0:-1.2 36:-3<br>`tail.rot` 0:-6 36:-6<br>`root.y` 0:0 36:0<br>`balloon.y` 0:0 36:0<br>`torso.sy` 0:1 36:1<br>`head.y` 0:0 36:0<br>`root.sy` 0:1 36:1<br>`arm_l.rot` 0:0 36:0<br>`head.x` 0:0 36:0<br>`root.sx` 0:1 36:1 |
| `hold_balloon` | 3.0 s (180 f) | yes | `arm_r.rot` 0:-138 90:-134 180:-138<br>`balloon.rot` 0:182 90:170 180:182<br>`balloon.op` 0:1 180:1<br>`balloon.y` 0:0 60:-10 120:4 180:0<br>`head.rot` 0:-3 90:-4.5 180:-3<br>`tail.rot` 0:-6 90:7 180:-6<br>`torso.sy` 0:1 90:1.018 180:1<br>`head.y` 0:0 90:-4 180:0<br>`root.y` 0:0 180:0<br>`balloon.sy` 0:1 180:1<br>`root.sy` 0:1 180:1<br>`arm_l.rot` 0:0 180:0<br>`head.x` 0:0 180:0<br>`root.sx` 0:1 180:1<br>`balloon.sx` 0:1 180:1 |
| `hold_out` | 0.9 s (54 f) | no | `arm_r.rot` 0:-138 14:-146 54:0<br>`balloon.rot` 0:182 14:196 54:0<br>`balloon.y` 0:0 24:-260 54:-260<br>`balloon.op` 0:1 8:1 22:0 54:0<br>`head.rot` 0:-3 20:4 54:-1.2<br>`tail.rot` 0:-6 54:-6<br>`root.y` 0:0 54:0<br>`torso.sy` 0:1 54:1<br>`balloon.sy` 0:1 54:1<br>`head.y` 0:0 54:0<br>`root.sy` 0:1 54:1<br>`arm_l.rot` 0:0 54:0<br>`head.x` 0:0 54:0<br>`root.sx` 0:1 54:1<br>`balloon.sx` 0:1 54:1 |
| `blink` | 3.6 s (216 f) | yes | `eye_l_open.op` 0:1 160:0 167:1 216:1<br>`eye_l_closed.op` 0:0 160:1 167:0 216:0<br>`eye_r_open.op` 0:1 160:0 167:1 216:1<br>`eye_r_closed.op` 0:0 160:1 167:0 216:0 |
| `face_idle` | 3.0 s (180 f) | yes | `mouth_neutral.op` 0:1 180:1<br>`mouth_happy.op` 0:0 180:0<br>`mouth_open.op` 0:0 180:0<br>`img:arm_r.op` 0:1 180:1<br>`img:arm_r_grip.op` 0:0 180:0 |
| `face_happy` | 1.4 s (84 f) | no | `mouth_neutral.op` 0:0 84:0<br>`mouth_happy.op` 0:1 84:1<br>`mouth_open.op` 0:0 84:0<br>`img:arm_r.op` 0:1 84:1<br>`img:arm_r_grip.op` 0:0 84:0 |
| `face_greet` | 2.2 s (132 f) | no | `mouth_neutral.op` 0:0 132:0<br>`mouth_happy.op` 0:1 132:1<br>`mouth_open.op` 0:0 132:0<br>`img:arm_r.op` 0:1 132:1<br>`img:arm_r_grip.op` 0:0 132:0 |
| `face_tap` | 0.7 s (42 f) | no | `mouth_neutral.op` 0:0 42:0<br>`mouth_happy.op` 0:0 42:0<br>`mouth_open.op` 0:1 42:1<br>`img:arm_r.op` 0:1 42:1<br>`img:arm_r_grip.op` 0:0 42:0 |
| `face_hold_in` | 0.6 s (36 f) | no | `mouth_neutral.op` 0:0 36:0<br>`mouth_happy.op` 0:1 36:1<br>`mouth_open.op` 0:0 36:0<br>`img:arm_r.op` 0:0 36:0<br>`img:arm_r_grip.op` 0:1 36:1 |
| `face_hold_balloon` | 3.0 s (180 f) | yes | `mouth_neutral.op` 0:0 180:0<br>`mouth_happy.op` 0:1 180:1<br>`mouth_open.op` 0:0 180:0<br>`img:arm_r.op` 0:0 180:0<br>`img:arm_r_grip.op` 0:1 180:1 |
| `face_hold_out` | 0.9 s (54 f) | no | `mouth_neutral.op` 0:0 54:0<br>`mouth_happy.op` 0:0 54:0<br>`mouth_open.op` 0:1 54:1<br>`img:arm_r.op` 0:0 8:1 54:1<br>`img:arm_r_grip.op` 0:1 8:0 54:0 |

### A.5 giraffe — `giraffe.riv`

- Artboard `Giraffe` 1180×1440; parts canvas 780×1260 at offset (200, 140); 60 fps.
- State machine `giraffe`; inputs: `tap` (trigger), `happy` (trigger), `greet` (trigger); greet = "neck bow".
- Layers: body (blended), face (hard swaps), blink; states: `idle`, `happy`, `greet`, `tap`.
- Transitions: any→tap (trig tap, 90 ms); any→happy (trig happy, 150 ms); any→greet (trig greet, 150 ms); happy→idle (exit time, 250 ms); greet→idle (exit time, 250 ms); tap→idle (exit time, 200 ms).
- Draw order (front→back): eye_l_closed, eye_r_closed, mouth_happy, mouth_open, eye_l_open, eye_r_open, mouth_neutral, head, leg_fr, leg_fl, neck, torso, leg_br, leg_bl, tail.

| Animation | Length | Loop | Keyframed tracks (frame@60fps:value; rot in degrees, x/y px from rest, sx/sy scale, op opacity) |
| --- | --- | --- | --- |
| `idle` | 3.0 s (180 f) | yes | `torso.sy` 0:1 90:1.018 180:1<br>`tail.rot` 0:-9 90:9 180:-9<br>`neck.rot` 0:-1.5 90:1.5 180:-1.5<br>`head.rot` 0:1.5 90:-2.5 180:1.5<br>`root.y` 0:0 180:0<br>`root.sx` 0:1 180:1<br>`root.sy` 0:1 180:1 |
| `happy` | 1.4 s (84 f) | no | `root.y` 0:0 12:-60 24:0 36:-38 48:0 84:0<br>`root.sy` 0:1 6:1.04 24:0.92 30:1.03 48:0.95 56:1 84:1<br>`root.sx` 0:1 6:0.97 24:1.06 30:0.98 48:1.04 56:1 84:1<br>`tail.rot` 0:-9 14:18 30:-13.5 46:13.5 66:-9 84:-9<br>`neck.rot` 0:-1.5 14:4 28:-4 42:3 60:-2 84:-1.5<br>`head.rot` 0:1.5 16:-5 30:5 44:-3 62:2 84:1.5<br>`torso.sy` 0:1 84:1 |
| `tap` | 0.7 s (42 f) | no | `root.sy` 0:1 6:0.9 16:1.05 26:0.98 36:1 42:1<br>`root.sx` 0:1 6:1.08 16:0.97 26:1.01 36:1 42:1<br>`tail.rot` 0:-9 10:18 30:-9 42:-9<br>`neck.rot` 0:-1.5 8:-6 20:4 32:-2 42:-1.5<br>`root.y` 0:0 42:0<br>`torso.sy` 0:1 42:1<br>`head.rot` 0:0 42:0 |
| `greet` | 2.1 s (126 f) | no | `neck.rot` 0:-1.5 24:14 40:10 58:0 80:13 96:9 126:-1.5<br>`head.rot` 0:1.5 24:10 40:4 58:-3 80:10 96:4 126:1.5<br>`tail.rot` 0:-10 25:12 50:-10 76:12 101:-10 126:12<br>`torso.sy` 0:1 63:1.011 126:1<br>`root.y` 0:0 126:0<br>`root.sx` 0:1 126:1<br>`root.sy` 0:1 126:1 |
| `blink` | 3.6 s (216 f) | yes | `eye_l_open.op` 0:1 160:0 167:1 216:1<br>`eye_l_closed.op` 0:0 160:1 167:0 216:0<br>`eye_r_open.op` 0:1 160:0 167:1 216:1<br>`eye_r_closed.op` 0:0 160:1 167:0 216:0 |
| `face_idle` | 3.0 s (180 f) | yes | `mouth_neutral.op` 0:1 180:1<br>`mouth_happy.op` 0:0 180:0<br>`mouth_open.op` 0:0 180:0 |
| `face_happy` | 1.4 s (84 f) | no | `mouth_neutral.op` 0:0 84:0<br>`mouth_happy.op` 0:1 84:1<br>`mouth_open.op` 0:0 84:0 |
| `face_greet` | 2.1 s (126 f) | no | `mouth_neutral.op` 0:0 126:0<br>`mouth_happy.op` 0:1 126:1<br>`mouth_open.op` 0:0 126:0 |
| `face_tap` | 0.7 s (42 f) | no | `mouth_neutral.op` 0:0 42:0<br>`mouth_happy.op` 0:0 42:0<br>`mouth_open.op` 0:1 42:1 |

### A.6 panda — `panda.riv`

- Artboard `Panda` 1500×1330; parts canvas 1100×1150 at offset (240, 140); 60 fps.
- State machine `panda`; inputs: `tap` (trigger), `happy` (trigger), `greet` (trigger); greet = "wave".
- Layers: body (blended), face (hard swaps), blink; states: `idle`, `happy`, `greet`, `tap`.
- Transitions: any→tap (trig tap, 90 ms); any→happy (trig happy, 150 ms); any→greet (trig greet, 150 ms); happy→idle (exit time, 250 ms); greet→idle (exit time, 250 ms); tap→idle (exit time, 200 ms).
- Draw order (front→back): eye_l_closed, eye_r_closed, mouth_happy, mouth_open, eye_l_open, eye_r_open, mouth_neutral, head, arm_r, arm_l, leg_r, leg_l, torso.

| Animation | Length | Loop | Keyframed tracks (frame@60fps:value; rot in degrees, x/y px from rest, sx/sy scale, op opacity) |
| --- | --- | --- | --- |
| `idle` | 3.0 s (180 f) | yes | `torso.sy` 0:1 90:1.018 180:1<br>`head.y` 0:0 90:-4 180:0<br>`head.rot` 0:-1.5 90:1.5 180:-1.5<br>`arm_l.rot` 0:0 90:2.08 180:0<br>`arm_r.rot` 0:0 90:-2.08 180:0<br>`arm_l.x` 0:0 180:0<br>`root.sx` 0:1 180:1<br>`arm_l.y` 0:0 180:0<br>`root.rot` 0:0 180:0<br>`root.y` 0:0 180:0<br>`root.sy` 0:1 180:1 |
| `happy` | 1.4 s (84 f) | no | `root.y` 0:0 12:-60 24:0 36:-38 48:0 84:0<br>`root.sy` 0:1 6:1.04 24:0.92 30:1.03 48:0.95 56:1 84:1<br>`root.sx` 0:1 6:0.97 24:1.06 30:0.98 48:1.04 56:1 84:1<br>`arm_l.rot` 0:0 12:26 24:5.2 36:20.8 52:0 84:0<br>`arm_r.rot` 0:0 12:-26 24:-5.2 36:-20.8 52:0 84:0<br>`head.rot` 0:-1.5 24:4 60:-3 84:-1.5<br>`arm_l.x` 0:0 84:0<br>`arm_l.y` 0:0 84:0<br>`head.y` 0:0 84:0<br>`root.rot` 0:0 84:0<br>`torso.sy` 0:1 84:1 |
| `tap` | 0.7 s (42 f) | no | `root.sy` 0:1 6:0.9 16:1.05 26:0.98 36:1 42:1<br>`root.sx` 0:1 6:1.08 16:0.97 26:1.01 36:1 42:1<br>`head.rot` 0:-1.5 8:-6 20:4 32:-1.5 42:-1.5<br>`arm_l.rot` 0:0 8:13 24:0 42:0<br>`arm_r.rot` 0:0 8:-13 24:0 42:0<br>`arm_l.x` 0:0 42:0<br>`arm_l.y` 0:0 42:0<br>`head.y` 0:0 42:0<br>`root.rot` 0:0 42:0<br>`torso.sy` 0:1 42:1<br>`root.y` 0:0 42:0 |
| `greet` | 2.2 s (132 f) | no | `arm_l.rot` 0:0 24:118 38:98 52:122 66:98 80:122 94:108 132:0<br>`arm_l.x` 0:0 24:-85 100:-85 132:0<br>`arm_l.y` 0:0 24:25 100:25 132:0<br>`head.rot` 0:-1.5 24:-6 100:-6 132:-1.5<br>`root.rot` 0:0 24:-2 100:-2 132:0<br>`arm_r.rot` 0:0 24:-6 100:-6 132:0<br>`torso.sy` 0:1 66:1.011 132:1<br>`head.y` 0:0 66:-2.4 132:0<br>`root.sx` 0:1 132:1<br>`root.y` 0:0 132:0<br>`root.sy` 0:1 132:1 |
| `blink` | 3.6 s (216 f) | yes | `eye_l_open.op` 0:1 160:0 167:1 216:1<br>`eye_l_closed.op` 0:0 160:1 167:0 216:0<br>`eye_r_open.op` 0:1 160:0 167:1 216:1<br>`eye_r_closed.op` 0:0 160:1 167:0 216:0 |
| `face_idle` | 3.0 s (180 f) | yes | `mouth_neutral.op` 0:1 180:1<br>`mouth_happy.op` 0:0 180:0<br>`mouth_open.op` 0:0 180:0 |
| `face_happy` | 1.4 s (84 f) | no | `mouth_neutral.op` 0:0 84:0<br>`mouth_happy.op` 0:1 84:1<br>`mouth_open.op` 0:0 84:0 |
| `face_greet` | 2.2 s (132 f) | no | `mouth_neutral.op` 0:0 132:0<br>`mouth_happy.op` 0:1 132:1<br>`mouth_open.op` 0:0 132:0 |
| `face_tap` | 0.7 s (42 f) | no | `mouth_neutral.op` 0:0 42:0<br>`mouth_happy.op` 0:0 42:0<br>`mouth_open.op` 0:1 42:1 |

### A.7 hippo — `hippo.riv`

- Artboard `Hippo` 1500×1320; parts canvas 1180×1120 at offset (160, 160); 60 fps.
- State machine `hippo`; inputs: `tap` (trigger), `happy` (trigger), `greet` (trigger); greet = "big yawn hello".
- Layers: body (blended), face (hard swaps), blink; states: `idle`, `happy`, `greet`, `tap`.
- Transitions: any→tap (trig tap, 90 ms); any→happy (trig happy, 150 ms); any→greet (trig greet, 150 ms); happy→idle (exit time, 250 ms); greet→idle (exit time, 250 ms); tap→idle (exit time, 200 ms).
- Draw order (front→back): eye_l_closed, eye_r_closed, mouth_happy, mouth_open, eye_l_open, eye_r_open, mouth_neutral, brow_l, brow_r, head, leg_fr, leg_fl, torso, leg_br, leg_bl, tail.

| Animation | Length | Loop | Keyframed tracks (frame@60fps:value; rot in degrees, x/y px from rest, sx/sy scale, op opacity) |
| --- | --- | --- | --- |
| `idle` | 3.0 s (180 f) | yes | `torso.sy` 0:1 90:1.018 180:1<br>`head.y` 0:0 90:4 180:0<br>`head.rot` 0:-1.5 90:1.5 180:-1.5<br>`tail.rot` 0:-10 90:10 180:-10<br>`brow_r.y` 0:0 180:0<br>`mouth_open.sx` 0:1 180:1<br>`root.sx` 0:1 180:1<br>`mouth_open.sy` 0:1 180:1<br>`brow_l.y` 0:0 180:0<br>`root.sy` 0:1 180:1<br>`leg_fr.rot` 0:0 180:0<br>`leg_fr.y` 0:0 180:0<br>`mouth_open.y` 0:0 180:0<br>`root.rot` 0:0 180:0<br>`root.y` 0:0 180:0 |
| `happy` | 1.4 s (84 f) | no | `root.y` 0:0 12:-50 24:0 36:-30 48:0 84:0<br>`root.sy` 0:1 6:1.04 24:0.92 30:1.03 48:0.95 56:1 84:1<br>`root.sx` 0:1 6:0.97 24:1.06 30:0.98 48:1.04 56:1 84:1<br>`tail.rot` 0:-10 14:20 30:-15 46:15 66:-10 84:-10<br>`head.rot` 0:-1.5 24:4 60:-3 84:-1.5<br>`brow_l.y` 0:0 12:-8 60:-8 84:0<br>`brow_r.y` 0:0 12:-8 60:-8 84:0<br>`mouth_open.sx` 0:1 84:1<br>`mouth_open.sy` 0:1 84:1<br>`leg_fr.rot` 0:0 84:0<br>`torso.sy` 0:1 84:1<br>`leg_fr.y` 0:0 84:0<br>`mouth_open.y` 0:0 84:0<br>`head.y` 0:0 84:0<br>`root.rot` 0:0 84:0 |
| `tap` | 0.7 s (42 f) | no | `root.sy` 0:1 6:0.9 16:1.05 26:0.98 36:1 42:1<br>`root.sx` 0:1 6:1.08 16:0.97 26:1.01 36:1 42:1<br>`head.rot` 0:-1.5 8:-6 20:4 32:-1.5 42:-1.5<br>`tail.rot` 0:-10 10:20 30:-10 42:-10<br>`brow_l.y` 0:0 6:-14 30:-14 42:0<br>`brow_r.y` 0:0 6:-14 30:-14 42:0<br>`mouth_open.sx` 0:1 42:1<br>`mouth_open.sy` 0:1 42:1<br>`leg_fr.rot` 0:0 42:0<br>`torso.sy` 0:1 42:1<br>`leg_fr.y` 0:0 42:0<br>`mouth_open.y` 0:0 42:0<br>`head.y` 0:0 42:0<br>`root.rot` 0:0 42:0<br>`root.y` 0:0 42:0 |
| `greet` | 2.1 s (126 f) | no | `head.rot` 0:-1.5 20:7 90:6 110:-1.5 126:-1.5<br>`head.y` 0:0 63:-2.4 126:0<br>`mouth_open.sx` 0:1 20:1.25 90:1.25 106:1 126:1<br>`mouth_open.sy` 0:1 20:1.25 90:1.25 106:1 126:1<br>`mouth_open.y` 0:0 20:-22 90:-22 106:0 126:0<br>`leg_fr.y` 0:0 22:-64 96:-64 116:0 126:0<br>`leg_fr.rot` 0:0 22:-22 40:6 58:-22 76:6 96:-6 116:0 126:0<br>`tail.rot` 0:-14 21:16 42:-14 63:16 84:-14 105:16 126:-14<br>`root.rot` 0:0 22:1.5 96:1.5 116:0 126:0<br>`torso.sy` 0:1 63:1.011 126:1<br>`brow_r.y` 0:0 126:0<br>`root.sx` 0:1 126:1<br>`brow_l.y` 0:0 126:0<br>`root.sy` 0:1 126:1<br>`root.y` 0:0 126:0 |
| `blink` | 3.6 s (216 f) | yes | `eye_l_open.op` 0:1 160:0 167:1 216:1<br>`eye_l_closed.op` 0:0 160:1 167:0 216:0<br>`eye_r_open.op` 0:1 160:0 167:1 216:1<br>`eye_r_closed.op` 0:0 160:1 167:0 216:0 |
| `face_idle` | 3.0 s (180 f) | yes | `mouth_neutral.op` 0:1 180:1<br>`mouth_happy.op` 0:0 180:0<br>`mouth_open.op` 0:0 180:0 |
| `face_happy` | 1.4 s (84 f) | no | `mouth_neutral.op` 0:0 84:0<br>`mouth_happy.op` 0:1 84:1<br>`mouth_open.op` 0:0 84:0 |
| `face_greet` | 2.1 s (126 f) | no | `mouth_neutral.op` 0:0 126:0<br>`mouth_happy.op` 0:0 126:0<br>`mouth_open.op` 0:1 126:1 |
| `face_tap` | 0.7 s (42 f) | no | `mouth_neutral.op` 0:0 42:0<br>`mouth_happy.op` 0:0 42:0<br>`mouth_open.op` 0:1 42:1 |

### A.8 turtle — `turtle.riv`

- Artboard `Turtle` 1500×1260; parts canvas 1140×1060 at offset (160, 160); 60 fps.
- State machine `turtle`; inputs: `tap` (trigger), `happy` (trigger), `greet` (trigger); greet = "flipper wave".
- Layers: body (blended), face (hard swaps), blink; states: `idle`, `happy`, `greet`, `tap`.
- Transitions: any→tap (trig tap, 90 ms); any→happy (trig happy, 150 ms); any→greet (trig greet, 150 ms); happy→idle (exit time, 250 ms); greet→idle (exit time, 250 ms); tap→idle (exit time, 200 ms).
- Draw order (front→back): eye_l_closed, eye_r_closed, mouth_happy, mouth_open, eye_l_open, eye_r_open, mouth_neutral, head, leg_fl, leg_fr, shell, leg_bl, body, leg_bm, tail.

| Animation | Length | Loop | Keyframed tracks (frame@60fps:value; rot in degrees, x/y px from rest, sx/sy scale, op opacity) |
| --- | --- | --- | --- |
| `idle` | 3.0 s (180 f) | yes | `shell.sy` 0:1 90:1.018 180:1<br>`head.y` 0:0 90:-5 180:0<br>`head.rot` 0:-1.5 90:1.5 180:-1.5<br>`tail.rot` 0:-8 90:8 180:-8<br>`head.x` 0:0 60:6 120:-4 180:0<br>`root.sy` 0:1 180:1<br>`root.rot` 0:0 180:0<br>`leg_fr.rot` 0:0 180:0<br>`root.y` 0:0 180:0<br>`root.sx` 0:1 180:1<br>`leg_fr.y` 0:0 180:0 |
| `happy` | 1.4 s (84 f) | no | `root.y` 0:0 12:-32 24:0 36:-20 48:0 84:0<br>`root.sy` 0:1 6:1.04 24:0.92 30:1.03 48:0.95 56:1 84:1<br>`root.sx` 0:1 6:0.97 24:1.06 30:0.98 48:1.04 56:1 84:1<br>`tail.rot` 0:-8 14:16 30:-12 46:12 66:-8 84:-8<br>`head.rot` 0:-1.5 24:4 60:-3 84:-1.5<br>`head.y` 0:0 84:0<br>`root.rot` 0:0 84:0<br>`leg_fr.rot` 0:0 84:0<br>`shell.sy` 0:1 84:1<br>`head.x` 0:0 84:0<br>`leg_fr.y` 0:0 84:0 |
| `tap` | 0.7 s (42 f) | no | `root.sy` 0:1 6:0.9 16:1.05 26:0.98 36:1 42:1<br>`root.sx` 0:1 6:1.08 16:0.97 26:1.01 36:1 42:1<br>`head.rot` 0:-1.5 8:-6 20:4 32:-1.5 42:-1.5<br>`tail.rot` 0:-8 10:16 30:-8 42:-8<br>`head.x` 0:0 8:-34 22:-34 34:4 42:0<br>`head.y` 0:0 8:22 22:22 34:-3 42:0<br>`root.rot` 0:0 42:0<br>`leg_fr.rot` 0:0 42:0<br>`root.y` 0:0 42:0<br>`shell.sy` 0:1 42:1<br>`leg_fr.y` 0:0 42:0 |
| `greet` | 2.1 s (126 f) | no | `head.y` 0:0 63:-2.4 126:0<br>`head.x` 0:0 20:14 104:14 126:0<br>`head.rot` 0:-1.5 20:-5 50:3 80:-5 104:0 126:-1.5<br>`leg_fr.y` 0:0 20:-40 104:-40 126:0<br>`leg_fr.rot` 0:0 20:-72 34:-50 48:-80 62:-50 76:-80 90:-58 104:-64 126:0<br>`root.rot` 0:0 20:-2 104:-2 126:0<br>`tail.rot` 0:-10 21:12 42:-10 63:12 84:-10 105:12 126:-10<br>`shell.sy` 0:1 63:1.011 126:1<br>`root.sy` 0:1 126:1<br>`root.y` 0:0 126:0<br>`root.sx` 0:1 126:1 |
| `blink` | 3.6 s (216 f) | yes | `eye_l_open.op` 0:1 160:0 167:1 216:1<br>`eye_l_closed.op` 0:0 160:1 167:0 216:0<br>`eye_r_open.op` 0:1 160:0 167:1 216:1<br>`eye_r_closed.op` 0:0 160:1 167:0 216:0 |
| `face_idle` | 3.0 s (180 f) | yes | `mouth_neutral.op` 0:1 180:1<br>`mouth_happy.op` 0:0 180:0<br>`mouth_open.op` 0:0 180:0 |
| `face_happy` | 1.4 s (84 f) | no | `mouth_neutral.op` 0:0 84:0<br>`mouth_happy.op` 0:1 84:1<br>`mouth_open.op` 0:0 84:0 |
| `face_greet` | 2.1 s (126 f) | no | `mouth_neutral.op` 0:0 126:0<br>`mouth_happy.op` 0:1 126:1<br>`mouth_open.op` 0:0 126:0 |
| `face_tap` | 0.7 s (42 f) | no | `mouth_neutral.op` 0:0 42:0<br>`mouth_happy.op` 0:0 42:0<br>`mouth_open.op` 0:1 42:1 |

---

## Appendix B — Spoken lines (BUILT, `src/audio/lines.ts` + monkey `say()` calls)
| Id / where | Line |
| --- | --- |
| welcome (title) | "Welcome to tiny zoo! Tap the big green button." |
| hub | "Tap an animal to play." |
| sleep (animal without a game) | "Shh. This friend is sleeping." *(line exists; hub no longer shows sleeping animals — keep or remove, OPEN)* |
| elephantIntro | "Look carefully!" |
| elephantHint | "Tap a card." |
| elephantClear | "You found them!" |
| elephantWin | "Hooray! The elephant is so happy. Here is a sticker." |
| monkeyIntro | "Pop the balloons! Tap them." |
| monkeyHint | "Tap a balloon." |
| monkeyWin | "Hooray! The monkey loved that. Here is a sticker." |
| monkeyRetry | "Let's try again!" |
| monkey cue (`promptLine`) | "Pop the {colour} balloons!" · "Pop the {shapes}!" · "Pop the {colour} {shapes}!" · "Pop {n} balloons!" · "Pop the big/little ones!" · "Pop the ones with a gift!" |
| monkey wrong (`oopsLine` / say) | "Hmm, find this one!" · "Try the {colour} ones!" · "Try the {shapes}!" · "Try another one!" · "Keep going!" |
| monkey swap | "Now {colour}!" / "Now {shape}!" |
| monkey missed | "Bye, balloon!" |
| break card | the next level's cue (`promptLine`) |

## Appendix C — Where things are
| Thing | Location |
| --- | --- |
| Approved code | GitHub `awkwardFish/tinyzoo` `main` |
| Monkey v4c build | branch `monkey-v4` (`d0cd0b2`) |
| Agent guide | branch `docs/agent-guide` → `AGENTS.md` (+ `CLAUDE.md` symlink), `docs/art-requests.md` |
| Art v1 + Rive | branch `art/v1` (`5644b79`) → `art/v1/` |
| This spec | branch `docs/spec` → `docs/SPEC.md` |
| Live test build | https://tinyzoo-1364.netlify.app |
| Older design docs | `docs/balloon-levels.md`, `docs/balloon-play.md`, `docs/balloon-v2-design.md`, `docs/balloon-v3-design.md`, `docs/jungle-twist-options.md`, `mockup/*.html` |
