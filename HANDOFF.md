# Handoff: penguin ski, Level 1 (branch `penguin-ski`)

Penguin ski Level 1 is playable from the zoo. The rules and every value are in `games/penguin-ski/GENERATOR_SPEC.md`; the look is in `games/penguin-ski/DESIGN.md`. Levels 2–8 are specified, not built.

## Run it

```
npm install
npm run dev          # http://127.0.0.1:43123
```

Tap Play, then the penguin. He is already sliding. Tap anywhere to hop; tap again once he is in the air for a flip. Space or ↑ also tap.

Checks: `npm test`, `npm run lint`, `npm run typecheck`, `npm run check:layout -- --base origin/main`.

## Level 1

`S1 O1 O2 O3 S2 O4 O5 O6 O7 S3 S4 C1 R1 G1 F1`: gentle slope with three bumps, a long steeper slope with three bumps and the long bump `O7`, an uphill, a steeper slope with the wall `C1`, the ramp, a wide sea, and the flag gate `F1` on the far ice. Course x for everything is in spec §10.

| Line | Result | Lip speed |
| --- | --- | --- |
| Clean (hop every bump, `O7` and the wall), no lip tap | clears, reaches `F1` at about 24 s | about 352 |
| Hit `O7` only | clears | about 349 |
| Hit the wall (bumps hopped, or everything hit) | splashes | about 303 |
| A wall-hit line with the lip tap | clears | about 303 |
| 120 pt/s at the lip | splashes | 120 |

Clearing the 380 pt sea takes about 305–310 pt/s at the lip without the lip tap.

## Code

`src/games/penguin/`:
- `knobs.ts`: every value (same list as spec §15).
- `course.ts`: the course model and `level1()`.
- `logic.ts`: the rules as pure functions, plus `simulate()` and the test tap policies.
- `view.ts` and `ski.css`: the canvas slope, sprites, juice and a game-local camera.
- `dev.ts`: the labels switch.

`logic.test.ts` rides the real course.

Shared files touched for this game:
- `src/games/registry.ts` and its test: the penguin is awake.
- `src/audio/lines.ts`: three penguin lines, never spoken.
- `src/audio/engine.ts`: the whoosh, crunch and splash sounds, `holdMusic` and `hush`.
- `src/scenes/play.ts`, for penguin only: no idle hand, no intro or win line, speech hushed and music held while the game is open.

## Dev labels

- **Default:** on in `npm run dev`, off in a production build.
- **Switch:** `?labels=1` turns them on and remembers it on the device; `?labels=0` turns them off.
- **Test starts (labels on):** `?skiFrom=<id>` starts near any label, for example `O7`, `C1`, `R1` or `F1`, and `&skiSpeed=<pt/s>` sets the starting speed.

## Art

All temporary:
- **Sprites:** the sheet's ski pose, bump and splash cutouts, as WebPs in `art/v1/games/penguin/`, made by `node games/penguin-ski/tools/make-game-art.mjs`.
- **Drawn in code:** the slope, slab, long bump, burst bumps, wall, ramp, cliffs, sea and finish gate.
- **Backdrop:** the penguin scene's sky and far hills.
- **Not used:** `penguin.riv` is not used for skiing.
- **Celebration:** the shell's standard one, unchanged.

## Layout check

`npm run check:layout -- --base origin/main` compares hub, hippo, monkey and elephant at 390×844 and 844×390.
- **Flaky captures:** monkey's 3.0 s captures sometimes differ by one frame of a balloon's `show-ripple` class, on either side. A rerun matches.
- **Hub:** the penguin pen is no longer `data-locked`, because the penguin is awake.
