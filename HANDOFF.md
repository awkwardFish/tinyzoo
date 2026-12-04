# Handoff: penguin ski, level 1 (branch `penguin-ski`)

The first playable penguin ski, **level 1 only**, retuned after Erez's playtest 1 (2026-12-04): a clearly faster steep slope, felt bump hits, floatier hops, a busier L1 with six bumps, a shallow ice slab, and no voice or music. It follows `games/penguin-ski/GENERATOR_SPEC.md` (the rules) and `DESIGN.md` (the look). It is not merged and not deployed. There is no level 2 yet, and no generator for levels 2–8.

## Run it

```
npm install
npm run dev          # http://127.0.0.1:43123
```

Tap Play, then tap the penguin in the zoo. He is already sliding. Tap anywhere to hop. Tap again once he is clearly in the air to do a flip. On a computer, Space or ↑ also works.

Checks: `npm test`, `npm run lint`, `npm run typecheck`, `npm run check:layout -- --base origin/main`.

## What L1 is

`S1` (gentle) → `O1` `O2` `O3` bumps → `S2` (steeper) → `O4` `O5` `O6` bumps → `R1` ramp → `G1` short water gap → far ice. All six are ordinary snow bumps, about one every 2 s. When he stops on the far ice, the play shell's usual celebration runs (`api.onWin()`, default stars and sticker).

- Always sliding. Downhill speeds him up, ice drag keeps most of it, and he never goes backwards (a minimum speed floor). There is no brake, steering or second button. The steeper slope cruises at **2.5x** the gentle one (150 → 375 pt/s), and he reaches most of it within about a second of the hill steepening.
- One tap = a hop of the same height every time. Speed only changes how far he goes. A double tap on the ground is one hop.
- A tap once he has been in the air at least `trickDelay` = a flip with sparkles. It is drawn only and never changes the physics.
- A bump hit = a clear 30 pt pop, a big wobble and a **45% speed loss** that he holds for `bumpSlowTime` (1.4 s from the hit) before the hill speeds him up again. It is never a fail. Hopping a bump costs nothing.
- A hop is 90 pt high and hangs **1.0 s** on level ground (about 1.26 s on the steep slope, where the ground drops away). Gravity is low (720).
- In the air over the slope, the hill can still bring his forward speed back up after a hit (never down). Without this, a child who taps nonstop would never recover. A hop's height never depends on speed.
- Only the ramp turns speed into a big jump. Taps on the ramp never lift him off early. A tap within `lipWindow` of the lip (just before or just after) adds `lipBonusLift`. L1 never needs it.
- The water gap is the only fail. He splashes, laughs, shakes off his goggles, and L1 restarts at once (`splashTime`, about 1.25 s). There is no fail screen and no text.
- No guiding help: no hint hand (`play.ts` skips the idle hand for penguin), no spoken hint, no ghost, no ramp glow and no extra help after splashes. The spray simply grows with speed, and he tucks forward a little when fast.
- **No voice and no music.** For penguin, `play.ts` skips the intro and win lines, hushes any line still speaking when the game opens, and holds the background melody silent (`engine.holdMusic(true)`) until the game closes. Then it plays again at the saved volume. `musicVolume` and `voiceOn` are never changed, and every other game speaks and plays music as before. The ski sound effects and the celebration's win sound stay.

With the current knobs (checked in `src/games/penguin/logic.test.ts`):

- A clean run takes about **16 s**; a no-tap run (all six bumps hit) takes about 21 s. Neither aims at a minute any more.
- He reaches the lip at about 375 pt/s and needs about 210 to clear the 200 pt gap. A clean jump lands about 330 pt past the gap.
- The ramp jump hangs about **1.42 s** and peaks about 165 pt above the lip, against a hop's 1.0 s and 90 pt.
- He **clears even if he never taps and hits all six bumps**.
- All 300 seeded random-tapping runs clear (the test needs 97%).
- A deliberately slow approach (`?skiFrom=R1&skiSpeed=120`) launches short and splashes.

## Where the knobs live

**`src/games/penguin/knobs.ts`**: one module with every number. It covers slope lengths (`s1Length`, `s2Length`), slope steepness, each bump's position (`o1At`…`o6At`, in pt from the start of its slope piece), bump size, ramp, gap length, start speed, downhill pull, ice drag, min speed, bump speed loss and slow time, pop, wobble, hop height, gravity, ramp launch, lip window and bonus, trick delay, splash time, penguin size, ice slab depth, spray, lean, camera anchor and look-ahead, and scale. The tests run the real course with these knobs. If a change breaks "the clean line clears", "steeper is about 2.5x gentle", "a hop hangs about a second" or "a bump every 1.5–2.5 s", `npm test` says so.

Code map (`src/games/penguin/`):

- `course.ts`: the object model. `S` pieces are the chained ground. `O`, `R` and `G` are separate placed objects with stable ids, each anchored to a slope piece by a distance from its start (or its end, for `R1` and `G1`). Moving one never moves the others (there is a test for this). `H` and `W` exist in the types only.
- `logic.ts`: the rules as pure functions (`tap`, `step`), plus `simulate` for the tests and any later generator.
- `view.ts` and `ski.css`: the canvas slope, the sprites, and a game-local camera.
- `dev.ts`: the labels switch.

## Dev labels (test builds only)

Labels sit above each thing: `S1`, `O1 bump` … `O6 bump`, `S2`, `R1`, `G1`. An order strip runs along the top (`L1 S1 O1 O2 O3 [S2] O4 O5 O6 R1 G1`, where the brackets mark where he is). It also shows the last thing he hit or splashed from (`last: L1 O2 bump (hit)` / `last: L1 G1 (splash)`). That label turns red.

- They are **on by default in `npm run dev`** and **off by default in a production build**.
- `?labels=1` turns them on and remembers that on the device, so a home-screen preview keeps them. `?labels=0` turns them off and forgets.
- While labels are on: `?skiFrom=S2|O5|R1|G1` (any label) starts there, and `&skiSpeed=120` sets the starting speed. For example, `?skiFrom=R1&skiSpeed=120` tries a slow ramp; it splashes and restarts at that same spot.

## Art: TEMPORARY

- **Penguin:** the design-sheet still `games/penguin-ski/sheet/penguin-ski-side.png`, as a trimmed WebP at `art/v1/games/penguin/ski-side.webp`. Code squashes, tilts and flips it. It is a slight three-quarter view. There is **no Rive ski rig yet** (DESIGN.md §9).
- **Bump and splash:** the sheet cutouts `sheet/parts/bump.png` and `sheet/parts/splash.png`, as WebPs in the same folder. The splash's own square of clay water is faded out in code.
- To regenerate the WebPs: `node games/penguin-ski/tools/make-game-art.mjs`.
- **Slope, ice slab, ramp, cliffs, water:** drawn in code (`view.ts`) in the sheet's white-cap, pale-blue ice language until a slope kit exists. The ice under the run is now a **shallow slab** (`iceSlabDepth`, 110 pt), not a mountain down to the bottom of the screen. The water fills the gap down to the slab's underside.
- **Backdrop:** the existing `art/v1/scenes/penguin` sky and far hills, imported from this game only and hazed. The far hills are bottom-anchored and sized to fill from a little above the run to the bottom of the screen, behind the slab. The old full-screen ice fill (`.ski-far` box-shadow) is gone. They pan once across the run. The old flat pond (`mid`) and the fg rocks are not used.
- **Sounds:** `whoosh`, `crunch` and `splash` were added to `src/audio/engine.ts` (synthesized, gentle). The flip reuses `chime`, and the splash giggle reuses `happy`. The sounds are not designed. There is no continuous ski hiss yet.
- `art/v1/rive/penguin/penguin.riv` is untouched. The hub and the win celebration still use the front-facing rig.

## Not designed

- **The finish and the celebration.** After the gap there is only plain far ice; then the shell's standard celebration (stars, sticker, front penguin) runs on the shell's usual green background, the same as hippo's. No igloo.
- Music for this game (Erez: "music will be added later").
- `penguinIntro`, `penguinHint` and `penguinWin` in `src/audio/lines.ts` exist only because every game module names its lines. None of them is ever spoken.

## Shared files touched (only these)

- `src/games/registry.ts` and `registry.test.ts`: the penguin is awake, with `create` and `warm` set, and no layered `scene`.
- `src/audio/lines.ts`: the three (unspoken) penguin lines.
- `src/audio/engine.ts`: three new sound effects, `holdMusic(held)` (silences the melody without changing `musicVolume`), and `hush()` (stops a line being spoken).
- `src/scenes/play.ts`: for `animal === 'penguin'` only, it skips the idle hand, skips the intro and win lines, calls `hush()`, and holds the music while the screen is open (released in cleanup). Nothing else changed.

Not touched: the hub layout, pen positions, the warmup list, `layeredScene.ts`, the play-shell loader, the celebration overlay, and the other games.

## Layout check

`npm run check:layout -- --base origin/main` (origin/main 0b31818) passes: **all games match** (hub, hippo, the monkey map and levels, elephant) at 390×844 and 844×390. Use `origin/main` as the base.

One run after the playtest-1 changes flagged monkey L12 at 3.0 s (844×390), where a balloon's `show-ripple` class was a frame apart. It was on the branch side this time, and on the base side in an earlier run. Two monkey-only reruns and a full rerun all matched, so it is timing flake in that capture, not this branch.

The hub's penguin pen is no longer `data-locked` because the penguin is awake. The check does not flag it. It is expected and was not "fixed".

Also checked by hand in Chrome at both sizes (`npm run dev`):
- The slab is shallow and the sky and hills fill the rest.
- The steep slope reads as steep and fast.
- A bump hit shows the pop, the wobble and the red last-hit label.
- The ramp jump is big.
- A slow ramp splashes and restarts.
- With voice and music on, penguin ski (including its celebration) made no speech calls and played no melody. Back in the zoo the music resumed, and elephant still spoke its intro.
