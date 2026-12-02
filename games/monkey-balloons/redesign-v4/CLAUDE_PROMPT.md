# Claude Code — Monkey Balloons v4, Phase 1 (7 levels)

Don't change other games or shared layout/stage/camera/loading code; compare every existing game against main at 390x844 and 844x390 (npm run check:layout)

**Branch:** a new branch `monkey-balloons-v4` from the current `main`. Never commit to, merge to or deploy over `main`. Erez merges only with a plain-words OK. The staged files (art, docs, this prompt) come from `/cursor/stores/bc-5abe49e6-d69e-5dac-a59d-9418616b3168/monkey-v4-push/` (see its `MANIFEST.md`).

## What to build
Build **Phase 1** exactly as in `games/monkey-balloons/redesign-v4/DESIGN.md` and SPEC §7.4 "Level redesign v4, round 3" (Erez approved it, t151u). Phase 2 is not built. The **design-sheet**, **stills** and **mockup video** in that folder show the play; their bananas, clouds, rope and balloon are prototypes. Use the production art below.

| # | Level id | Module | Scene |
| --- | --- | --- | --- |
| 1 | `pop-colour` | `pop` | beach |
| 2 | `pop-shape` | `pop` | jungle |
| 3 | `twins` | `twins-rope` | snow |
| 4 | `track` | `track-banana` | candy |
| 5 | `pattern` | `pattern` | night |
| 6 | `steer` | `steer` | rising sky |
| 7 | `climb` | `climb` | finale tree |

- **Levels 1–2 are today's v3 L1 and L4 code and config, unchanged.** That means the same engine, lanes, speeds, slots, cues, guides, hint and wrong-tap wobble. **Level 7 is today's v3 L12 finale, unchanged**: the same 8 steps, landing constants and held tree. Wrap that code; don't rewrite or retune it.
- Levels are addressed by **fixed string ids**, never by index. The map order is one list. Progress is keyed by id. There is **one module per action**: `pop`, `twins-rope`, `track-banana`, `pattern`, `steer`, `climb`. Today's v3 L2–3 and L5–11 leave the level list, but their code stays.
- **Save migration (one time, idempotent):** map v3 `monkey.unlocked` (1–12) and `stars[]` to the new ids using the table in DESIGN.md. Finished v3 L12 → all 7 open. Nobody loses access they had. Keep the old fields readable and don't delete them. Add unit tests for every row of the table.
- **Rules for the new levels (L3–L6):**
  - No reading: spoken cues only, as in the design sheet.
  - No punishment: wrong = wiggle back or peek empty, never a loss, timer or fail.
  - Every target is **≥ 44 pt**, with the sizes in DESIGN.md.
  - The monkey shows each new verb once; there is no hand pointer.
  - After 4 s idle, the target wiggles toward its goal.
- **Steer (L6):** relative **drag anywhere**. Wherever the finger lands, the monkey follows its sideways movement; he rises by himself. The settings fallback is hold-left/right-half, with no tilt. A branch bump is a boing plus a sideways nudge, and he keeps rising. Bananas sit on the safe side. Gaps narrow and the speed rises slowly. He lands on the banana cloud, then munches, then claps.

## Art (already in the repo paths; load the `.webp`, keep the masters)
- `art/v1/games/monkey/v4/`: steer sky (`steer-sky-bottom` + `steer-sky-tile` × N + `steer-sky-top`), `steer-canopy`, `cloud-puff-*`, `banana-cloud`, `banana-single`/`-upright`/`-bunch`, `branch-side-{left,right}-{long,short}`, `rope-tile` + caps + `rope-knot`, `balloon-clear-{banana,empty}`.
- **`README.md` and `layout.json` there are the reference** for anchors, the 8 px/css branch scale, branch hit boxes (wood capsule; leaves don't bump), rope tiling, and the banana cloud seat point.
- Keep the sky stack as **separate images**; never one bitmap taller than 4096 px.
- L3–L5 use today's `snow`, `candy`, `night` (+ `-land`) backgrounds; L3–L5 balloons are today's `balloonSvg`. Don't generate, redraw or edit any image. A missing drawing is an entry in `docs/art-requests.md`.

## Rive
Load `art/v1/games/monkey/v4/rive/monkey-v4.riv` for the monkey game instead of `monkey.riv`. It is v3 plus new inputs, and it was pixel-identical to v3 for every v3 input (see `rive/README.md`).

Mapping:
- right action → `happy`;
- wrong → `tap`;
- round or level done → `clap`;
- banana won (track, steer landing) → `munch`. Hide the game's banana sprite at the hand first.
- **Steer:** `holdBalloon` = true, then `flying` = true. Set `leanLeft`/`leanRight` from the sideways speed (on above 45 css/s, off below 15; never both). Landing: `flying` = false, then `holdBalloon` = false, then `munch`, then `clap`.
- L1, L2 and L7 keep today's mapping exactly.

## The monkey ships later as an app-store app
**`main`'s full-screen look is the reference.** The play area must fill the screen like `main`, at the same size and with the top balloons at the same height, in portrait and landscape and when opened from the home screen. Erez saw a preview where it looked smaller.

## Test and deliver
- `npm test`, lint, typecheck, Playwright.
- **`npm run check:layout`: every existing game identical to `main`, plus monkey L1, L2 and L7 identical to today's v3 L1, L4 and L12.**
- Play all 7 levels to the end at 390x844 and 844x390. Record a video of each, with 10 fps contact sheets, per SPEC §3.2.
- **Safari engine check:** run Playwright **WebKit** (iPhone) at 390x844 and 844x390. Screenshot the balloons in L1, L3, L4, L5 and L6 and the held bunch. One preview showed **cut-off balloons**: check that no balloon, knot or string is clipped.
- Deploy a **NEW** Netlify preview (a new deploy or site, not the live `main` site). Never deploy over `main`. Report the URL, what you played and inspected, and what is still wrong.

## Flag, don't decide (ask Erez)
- If `npm run check:layout` doesn't exist on your `main`: my local `main` snapshot (2026-11-23) has no such script, though SPEC §2.1 lists it. Don't invent a different check silently; say what you ran.
- Landscape steering: the size of the monkey and branches, and how wide the corridor is (the sample uses monkey 0.085 of the width and branches at 0.62 scale).
- Where the munch banana comes from in `track-banana` (from the popped balloon, or flying in from the cloud pile).
- Whether leaves bump in steering (proposed: no, they only rustle).
- Whether to replace `monkey.riv` with `monkey-v4.riv` app-wide or only inside the monkey game (proposed: only inside the monkey game).
- Optional finale bananas at the top (cosmetic only; not required, no flag needed). Phase 2 items (Copy the tune, harder patterns, pop variants as replay options) are **not** built.
