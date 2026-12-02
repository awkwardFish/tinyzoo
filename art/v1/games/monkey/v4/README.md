# Monkey balloons v4 — Phase 1 art (new parts only)

Production art for the **new** parts of the approved 7-level Phase 1 (`games/monkey-balloons/redesign-v4/DESIGN.md`, SPEC §7.4).
Same soft Toca Boca clay / painted-storybook look as `art/v1` (the monkey, the jungle clearing, the finale tree).
Masters are straight-alpha **PNG** (cutouts) or **JPEG** (the three opaque sky plates, like `scenes/*/sky-*.jpg`).
Every master has a **WebP sibling at the same pixel size**: cutouts q90, `alpha_quality` 92, method 6, `exact`; opaque skies q90, method 6.
**The game should load the WebP files.** All 29 WebP siblings together: **1.3 MB** (masters 9.1 MB).

**Not pushed.** Local only, until Erez OKs the art. Positions, anchors and hit boxes are in `layout.json`.

## What is reused (no new art painted)

| Need | Reused from | Notes |
| --- | --- | --- |
| L1 Pop the colour (beach), L2 Pop the shape (jungle) | today's v3 L1 / L4 on `main` | unchanged: scenes, SVG balloons, slots, cues |
| L3 Find the twins: **snow** scene | `src/assets/backgrounds/snow.webp` + `snow-land.webp` on `main` | production scene already (v3 L10–11) |
| L4 Where's the banana?: **candy** scene | `src/assets/backgrounds/candy.webp` + `candy-land.webp` on `main` | production scene already |
| L5 What comes next?: **night** scene | `src/assets/backgrounds/night.webp` + `night-land.webp` on `main` | production scene already (v3 L7–9) |
| L7 The big climb | today's finale + `art/v1/scenes/monkey-finale/` (held tree art) | unchanged |
| Balloons (red/blue/... in L3–L5) | today's `balloonSvg` in `view.ts` | the see-through balloon below uses the **same silhouette** |
| Side branches | `art/v1/scenes/monkey-finale/branch.png` + `leaves-tip.png` | recut (long/short) and mirrored; same wood, light on top |
| Monkey | `art/v1/animals/monkey` parts + `rive/monkey/monkey.riv` (v3) | v4 rig = v3 + 4 additive moves (below) |

None of the twins/candy/night scenes had to be painted: they exist on `main` as production scenes (not under `art/v1/scenes`, which only holds the animal-home scenes).

## New files

| File (+ `.webp`) | Size (px) | Master | WebP | Use |
| --- | --- | ---: | ---: | --- |
| `steer-sky-bottom.jpg` | 2560x2560 | 732 KB | 53 KB | Fly up!: start of the sky (blue at the top → mint at the bottom) |
| `steer-sky-tile.jpg` | 2560x2560 | 745 KB | 45 KB | **vertically seamless** blue tile, repeat 0..N times |
| `steer-sky-top.jpg` | 2560x2560 | 769 KB | 66 KB | blue → peach → pink → lilac sunset with warm clouds |
| `steer-canopy.png` | 2560x756 | 2.0 MB | 182 KB | jungle treetops he rises out of (bottom of `steer-sky-bottom`) |
| `cloud-puff-1..5.png` | 434–948 wide | 45–113 KB | 13–28 KB | white cloud puffs (decor / parallax, never obstacles) |
| `cloud-puff-sunset-1,3,4.png` | 434–948 wide | 48–119 KB | 14–29 KB | warm-tinted puffs for the sunset part |
| `banana-cloud.png` | 1716x1186 | 537 KB | 85 KB | the pink landing cloud with a banana pile (top of Fly up!) |
| `banana-single.png` | 684x684 | 154 KB | 31 KB | collectible banana (Fly up!, finale bananas) |
| `banana-single-upright.png` | 456x784 | 139 KB | 28 KB | banana inside the see-through balloon |
| `banana-bunch.png` | 846x760 | 298 KB | 47 KB | bunch (reward, optional top of the finale tree) |
| `banana-peeled-0/1/2.png` | 522x794 | 149–195 KB | 27–34 KB | half-peeled banana, 3 bite stages, same canvas (munch) |
| `branch-side-left-long.png` / `-right-long` | 1931x769 | ~515 KB | ~93 KB | steering branch from the left / right edge (~241 css incl. leaves) |
| `branch-side-left-short.png` / `-right-short` | 1371x769 | ~460 KB | ~86 KB | shorter branch (~171 css) for the wide early gaps |
| `rope-tile.png` | 210x149 | 33 KB | 5 KB | golden twisted rope, **horizontally seamless** (2 twists) |
| `rope-cap-left.png` / `rope-cap-right.png` | 110 / 119 x149 | 16–17 KB | 3 KB | rounded rope ends |
| `rope-knot.png` | 296x352 | 98 KB | 11 KB | golden knot when the twins tie |
| `balloon-clear-banana.png` | 480x749 | 129 KB | 53 KB | see-through balloon with the banana peeking inside |
| `balloon-clear-empty.png` | 480x749 | 65 KB | 36 KB | the same, empty ("Not here!") |
| `layout.json` | — | — | — | anchors, hit boxes, stacking rules, display hints |
| `rive/monkey-v4.riv` (+ `monkey-v4.spec.json`) | 1500x1500 artboard | 1.52 MB | — | v3 rig + clap, munch, lean left/right |

Scales: the branches keep the finale authoring scale (**8 px per CSS px** at the 390x844 reference; draw at `s = 1/8` at 1x, `3/8` at 3x).
The sky, canopy and cloud puffs are 2560 wide, like the scene layers (3x landscape 2532 + margin; portrait centre-crops).
Bananas, the cloud, the rope and the balloon are authored well above 3x for their display sizes (hints in `layout.json`).

## How to use

**Steering sky (L6 Fly up!).** Stack, bottom to top: `steer-sky-bottom`, `steer-sky-tile` × N (N ≥ 0), `steer-sky-top`. Then put `steer-canopy` bottom-anchored on `steer-sky-bottom` and `banana-cloud` near the top. The joins are invisible: mean |Δ| < 0.25 per channel at every join (see `contact-sheet-art.jpg`). Cover by width (`scale = max(1, screenW / 2560)` at 3x), centre-crop horizontally. Scroll the stack as separate images. **Never merge it into one bitmap taller than 4096 px** (iOS Safari / WebKit canvas and texture limits). It is landscape-safe: `still-steer-landscape-844x390.jpg`.

**Side branches.** The left ones have their cut end at the left edge: put the image's left edge on (or just past) the screen edge. The right ones are mirrors; the light stays on top. Do not flip vertically. `layout.json → hit` gives:
- `wood_capsule`: the bump zone, the wood only.
- `leaves_circle`: the tip leaves. The game decides whether leaves bump; I suggest **no**, they just rustle.

A bump is a boing and a sideways nudge; he keeps rising.

**Rope (L3 twins).** Draw `rope-cap-left`, then `rope-tile` repeated along the drag path, then `rope-cap-right`. Draw it as a strip along the path, or as tiled segments rotated to the path. Scale it so the rope is about 12–14 css thick. `rope-knot` pops in where the pair ties.

**See-through balloon (L4).** It has today's round-balloon silhouette (viewBox 0 0 100 156, 4.8 px per unit). The string starts at (50,126), so the game draws the string exactly as today. Cross-fade with today's red SVG balloon:
- before the swap: show the banana inside, then fade to red;
- wrong tap: red, then `balloon-clear-empty`, then red.

**Banana cloud.** `layout.json → banana-cloud.landing` is the seat point for the sitting monkey (seat line = box top + 0.93 × box height, as in the finale).

## Monkey rig additions (`rive/monkey-v4.riv`)

Built with the same headless kit (`rive/_kit`) as v3. **Every v3 input, state, transition and animation is unchanged and in the same order**; the new ones are appended. Regression check: the same v3 input sequence was rendered with `monkey.riv` (v3) and `monkey-v4.riv` in the Rive web runtime 2.55.1 (270 frames: tap, happy, sad, hold, hold-tap, fly, rise, land). The result was **0 pixel difference** and identical state logs. The approved `art/v1/rive/monkey/monkey.riv` and `art/v1/animals/monkey` were not touched; the build runs on a sandbox copy.

| Input | Type | When | What he does |
| --- | --- | --- | --- |
| `clap` | trigger | sitting, not holding, not flying | arms lift in front of the tummy, three claps, ^^ eyes, little hop at the end (1.6 s) |
| `munch` | trigger | sitting, not holding, not flying | the raised hand brings a half-peeled banana (rig images `banana_0..2`) to his mouth; three chomps (banana gets shorter), chew, arm down (2.7 s) |
| `leanLeft` | bool | while `flying` | hang and lean: feet trail right, he looks left, the free arm reaches left (3 s loop) |
| `leanRight` | bool | while `flying` | the mirror lean (feet trail left, looks right) |

Notes for the game:
- Set `leanLeft` / `leanRight` from the monkey's sideways speed, with hysteresis. The sample uses on above 45 css/s and off below 15 css/s. Never set both at once.
- Both lean states return to `fly` when the bool goes false. `flying = false` lands, as today, and `rise` still works.
- `munch` uses its own banana inside the rig. The game flies its own banana sprite to his hand, then fires `munch` and hides the sprite.

Samples (Rive runtime frames composited with this art):
- `sample-steer-lean-portrait-390x844.mp4` and `sample-steer-lean-landscape-844x390.mp4` (23 s). Each shows: rise out of the canopy, steer between 6 branches with lean left/right, one bump ("Boing!", nudge, keeps rising), bananas collected on the safe side, landing on the banana cloud, let go, munch, clap. The white circle is the finger (mock only).
- `rive/sample-moves-540x752.mp4`: clap, munch, hang, lean left, lean right, landing.
- `rive/contact-sheet-moves.jpg` and `contact-sheet-art.jpg`.

## Limits
- The sky plates are procedural gradients with the generated cloud puffs scattered on them (deterministic seed). The tile repeats every 2560 px; add parallax puffs from `cloud-puff-*` if a long run shows the pattern.
- In `munch` the hand is the v3 raised-arm mitten in front of the chest. The arm tube is very short (foreshortened), which reads as "hand up to the mouth" at phone size but is not a full arm.
- In `clap` the hands meet low in front of the tummy, because his arms are drawn behind his big head. An overhead clap would hide the hands.
- Bananas, clouds, the canopy, the rope and the peeled bananas are generated plates keyed off flat magenta or green (`art/v1/tools/key.py`), upscaled 2x (Lanczos) like the scene layers. The magenta caught inside the knot and the peel was removed.
- Rebuild: `art/v1/work/monkey-v4/make.sh` on the art box (look-dev scratch, not in the repo, same as the other `art/v1/work/` builders).
