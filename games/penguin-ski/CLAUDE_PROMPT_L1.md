# For Erez (do not paste this block)

This is the paste-ready Claude Code prompt for tinyZoo penguin ski, **Level 1 only**. It is not game code.

The locked spec, design sheet, and sheet art are **not on GitHub** (checked `awkwardFish/tinyzoo` `main` on 2026-12-04). They live on Grok Bot’s computer at `/workspace/tinyzoo/games/penguin-ski/`. The prompt below already embeds the locked L1 rules and object model, so Claude can start without those files.

Before you paste, add at least `games/penguin-ski/sheet/penguin-ski-side.png` to the new branch. Claude is told to stop and ask for it rather than draw a new penguin. Also add `GENERATOR_SPEC.md`, `DESIGN.md`, `design-overview.png`, and the rest of `sheet/` (play stills and `pieces/`) if you can, as the look reference. The locked Level 1 rules are already in the prompt, so the spec file is optional. Branch name `penguin-ski` was free on the remote that day. Do not use `hippo-toyslide`. Do not merge to `main` or deploy; you will ask when you want a preview.

Paste everything below the line into Claude Code on a checkout of current `main`, and let it create the branch.

---

# ===== PASTE BELOW THIS LINE =====

You are working in the `awkwardFish/tinyzoo` repo. Build the first playable version of the **penguin ski** game, **Level 1 only**, at production quality, mainly for phones. This is allowed to be the one tinyZoo game aimed at ages 4–8, and the one with a real fail (a comic splash and an instant restart). Do not invent later levels.

## Branch and hard rules

Work on the existing branch `penguin-ski`. Erez is pushing the spec, design sheet, and sheet art onto that branch from current `main`. If `penguin-ski` does not exist yet, create it from current `main`. If it exists, use it and keep the files already on it. Do not recreate it, do not overwrite it, and never force-push. Do not work on `hippo-toyslide`. Never merge to `main`. Never force-push. Do not open a PR unless that is already how this repo works; still do not merge. **Do not deploy anything.** Erez will ask when he wants a preview.

Don't change other games or shared layout/stage/camera/loading code; compare every existing game against main at 390x844 and 844x390 (npm run check:layout)

Do not change elephant, monkey, hippo, or hub layout. Do not change shared stage, camera, or loading (including `src/ui/layeredScene.ts` layout rules and the play-shell loader). If this ski game needs a side-view camera, it must live only inside this game's own code, not in shared stage or camera.

The one allowed shared-file touches, and only what this game needs:

- `src/games/registry.ts` and `src/games/registry.test.ts`: wake the penguin and point `create` at this game. On `main`, `penguin` is `asleep('penguin')`. The hub already opens an animal when `available` and `create` are set; do not change hub layout, pen positions, or the warmup list in `hub.ts`.
- `src/audio/lines.ts`: add a short spoken intro and a short win line (English, for speech, not words the child must read). Do not add a guiding “jump now” hint. The registry still needs a `hint` LineId; make it unused and non-guiding.
- `src/scenes/play.ts`: **only** add `penguin` next to `monkey` and `hippo` in the idle-hand skip, because this game must have no guiding help. Change nothing else in that file (not the stage, not loading, not the celebration overlay).
- Do **not** set `scene: 'penguin'` on the module unless you can do it without editing shared scene loading. `LayeredSceneId` on `main` is only `'monkey' | 'elephant' | 'hippo'`. Load this game’s art from inside the game (a `warm` helper is fine if you can hook it without changing the shell). Leave `art/v1/rive/penguin/penguin.riv` as it is for the hub and for the existing win celebration (it is front-facing, no skis).

Follow the code on current `main` as the source of truth for how games are registered and how the play shell works (`src/games/types.ts`, `src/games/registry.ts`, `src/scenes/play.ts`, `src/scenes/hub.ts`). `AGENTS.md` is **not** on `main`; it exists only on `docs/agent-guide` and is stale in places (it still has hippo asleep and no Rive). Prefer `README.md` on `main`, `package.json` scripts, and the code. There is **no** `HANDOFF.md` on `main`; write a short one on this branch when you are done.

This design **replaces** the old README idea “slide on ice and catch fish.” Do not build fish, holes, or a flat pond as the play surface.

## Source of truth for the rules

The locked L1 rules and the object model are in this prompt. Follow them.

If the branch already contains `games/penguin-ski/GENERATOR_SPEC.md`, `games/penguin-ski/DESIGN.md`, and `games/penguin-ski/sheet/`, use those as the **look reference** (this prompt's locked rules win if they ever disagree). These files are being pushed to `penguin-ski` under `games/penguin-ski/`. They are not on `main`. If `penguin-ski-side.png` is missing, stop as the Art section says. Do not invent a penguin.

## Art (temporary, clearly marked)

This is concept / temporary art, not a final Rive ski rig.

- Use the sheet penguin (`games/penguin-ski/sheet/penguin-ski-side.png`, or a copy of it under `src/games/penguin/` or `art/v1/games/penguin/`) as the in-game sprite. Do not invent a different character. The sheet penguin is a slight three-quarter view, not a strict side view; use it anyway as temp art.
- If those sheet files are missing from the repo, stop and tell Erez he needs to add at least `penguin-ski-side.png` (and, if he has them, `sheet/pieces/bump.png`, `ramp.png`, `gap-short.png`, `splash.png`, and the play stills). Do not draw a new penguin.
- Do **not** use `penguin.riv` as the skiing character. Keep it for the hub and for `api.onWin` celebration, which already mounts the front-facing rig in the play shell.
- Slope, ramp, and water may be code-drawn to match the sheet’s white-cap, pale-blue ice language until production art exists. If the sheet piece PNGs are present, you may use them as sprites. Mark all of this as temporary in comments and in the HANDOFF.
- Backdrop: the existing penguin scene art is already on `main` at `art/v1/scenes/penguin/` (sky, far hills, fg rocks). You may import sky (and optionally far / fg rocks) **from this game’s code** as a haze behind a **new downhill slope**. Do not use the existing mid/pond layer as the ski surface. Do not change `src/ui/layeredScene.ts`.
- Splash: comic, not sad; goggles shake, then instant restart. Use `sheet/pieces/splash.png` if present; otherwise a short comic splash with the same penguin sprite and a water crown is acceptable as temp art. No fail screen, no sad face, no “you lost” text.

## What to build (L1 only)

A side-view 2D ski, left to right, mounted in the existing play `stage` like the other games (`createPenguinGame(api: GameApi): RunningGame`). The penguin is **small** so a good stretch of slope shows ahead (Fun Run style). Portrait 390×844 and landscape 844×390 are the same game at the same scale; landscape simply shows more track ahead. The play shell already provides the standard back-to-zoo control (72 px cream circle, top-left). Do not add a score, speed bar, lives, progress bar, or words on the play screen (dev labels below are the only exception).

There is no start button and no accelerate button. He is already sliding when the level starts.

### Feel and controls (locked)

- Always sliding. Downhill speeds up, ice keeps most speed, uphill slows. He never slides backwards. If he is very slow on an uphill he either crests it or comes to a gentle stop; on this course, being too slow should show up as a short jump and a splash at the gap, not as getting stuck mid-slope. No brake. No steering, crouch, or second button.
- One tap anywhere on the playfield = a hop of about the **same height every time**, high enough to clear a snow bump. Speed mostly changes air **distance**, not height. A double-tap on the ground is **one jump**, not a higher jump and not a trick.
- Only the ramp turns speed into a bigger jump. A slow approach still goes **forward**: short launch, comes up short, splash. Tapping right at the lip adds extra air. Lip-tap exists on L1 but **L1 must not depend on it**.
- A second tap **only once he is clearly already in the air** does a trick (flip or grab, sparkles), just for fun. It never changes the landing or whether he clears the gap.
- The water gap is the **only** fail. Comic splash, goggles shake, **instant Level 1 restart**. No fail screen. Hitting a bump is a slight wobble and a small speed loss, not a fail.
- **No guiding help of any kind:** no ghost, hint hand, demo, “jump now” cue, ramp glow or “fast enough” light, extra speed after splashes, or guiding spoken hint. Natural juice is fine and is not help: snow spray that simply looks bigger when he is faster, squash, landing, sound.
- No fish, magnet, stored boost, shelf, wind, slush, or snowman on L1.

### L1 shape (locked)

Exactly this, six labelled pieces, **exactly two bumps**, no third bump. Stretch toward about **60 seconds** by **lengthening the two slope pieces**, not by adding objects. Long quiet stretches are on purpose. He starts fairly slow. After `S2` he is faster. The short gap must be easy enough that he almost always clears it. The clean line (hop both bumps, no need for a lip tap) must always clear.

Order: **`S1` (gentle) → `O1 bump` → `S2` (steeper) → `O2 bump` → `R1` → `G1` (short)**. Then far ice: finish.

Do not build a level generator for levels 2–8 in this pass.

### Object model (locked)

- `S` pieces are the **chained ground** (kind + length). L1 uses gentle `S1` and steeper `S2`.
- `O`, `R`, and `G` are **separate placed objects** with **stable IDs that never renumber**. They are not painted into a slope piece and not baked into the last slope. Moving or changing one object must not rewrite the others. (`H` and `W` exist in the model for later; do not place them on L1.)
- Finish is landing on the far ice after `G1`. The igloo / finish scene is **not designed**. When he clears, call the existing `api.onWin()` so the play shell’s usual celebration runs. Do not change that overlay. If you need to skip stars, follow existing `WinDetail` flags; otherwise the default is fine. Mark the finish celebration art as not designed.

### Dev-only labels (test builds only)

Stable IDs, never renumbered. While skiing: a label above each thing (`S1`, `O1 bump`, `S2`, `O2 bump`, `R1`, `G1`). Along the top, an order strip, e.g. `S1 O1 S2 O2 R1 G1`. Remember the last thing he hit or splashed from, so “the bump I just hit” is enough. Prefix with the level when referring to them (`L1 O2`).

Must be easy to toggle (for example a query flag such as `?labels=1`, or a single knobs/dev switch). **Default them on in local/dev, off in a production build.** They must never ship in the real game.

### Playtest knobs

All speeds, hop height, ramp launch, lip-tap window, trick delay, bump speed-loss, gap length, both slope lengths, penguin size, and camera look-ahead are **playtest knobs in one obvious place** (one module, clearly named). Do not scatter magic numbers. Do not treat this prompt as locking values. You may pick temporary starting values, clearly named as knobs, so a clean L1 line clears and a deliberately slow ramp approach splashes. Target about 60 seconds of skiing by lengthening `S1` and `S2`.

Put logic in pure, tested functions where you can (`logic.ts` + `logic.test.ts` is the existing game pattern). The view mounts into the stage. Prefer the repo’s DOM/CSS style; a game-local canvas for the slope is fine if it stays inside this game’s folder.

Sound may reuse existing synthesized SFX, or add new ones in the existing audio engine if needed. Exact sounds are not designed; keep them gentle. Intro speech may play (the shell already speaks `intro` for non-monkey games). Do not speak a hint that tells the child to jump.

## Done when

- L1 is playable in both orientations from the hub penguin, with the back-to-zoo control working.
- Labels work and can be toggled off.
- A splash restarts L1 instantly, with no fail screen.
- A clean line clears; the gap is short enough he almost always makes it; L1 does not require a lip tap.
- `npm test`, `npm run lint`, and `npm run typecheck` pass (`npm run typecheck`, not a bare `npx tsc`).
- `npm run check:layout` matches `main` for every game playable on `main` (hub, elephant, monkey, hippo) at 390×844 and 844×390. The script itself captures each monkey level three times in flight; you do not need to invoke it three times. If the hub diffs **only** because the penguin pen is no longer `data-locked`, document that in the HANDOFF and do not “fix” it by changing other pens or by leaving the penguin asleep.
- A short `HANDOFF.md` on this branch: how to run (`npm run dev`, http://127.0.0.1:43123), where the knobs live, how to toggle labels, what art is temporary, and that celebration/finish art is not designed.

Do not merge. Do not deploy. Do not start Level 2.
