# Claude Code — Hippo Toy Slide v2 (Lego bricks, baseplate floor, chunky colour doors)

Work on the existing branch **`hippo-toyslide`**, on top of **`e0bbb70`**. Pull the staged tree from `/cursor/stores/bc-5abe49e6-d69e-5dac-a59d-9418616b3168/hippo-v2-push/` into the checkout, mirroring repo paths (`art/`, `docs/`, `games/`). Do not start a fresh branch from `main`. **Do not merge to `main`** without Erez's OK.

Do not push this box's work yourself — this prompt is for the GitHub agent after the files are in the branch.

## What to build

Update the already-wired Hippo "Toy Slide" game to **v2**, per `games/hippo-blockout/DESIGN.md` and SPEC §7.7 (draft 6), using the production clay art in `art/v1/games/hippo/` and the **15** verified levels in `games/hippo-blockout/levels.json`. Erez liked the v2 levels (t119u) — **do not change the 15-level ramp**. Erez approved the look-dev (t120s858): colour-only IDs, Duplo-style bricks, cream baseplate floor. Doors were then tightened (t121u / t122u).

## Must-haves

- **No symbols.** Colour alone identifies toys and doors. Do not draw hearts, drops, stars or leaves on bricks or doors. Flag the colour-blind note as an open question (DESIGN.md §12.7, SPEC §7.7): we rely on distinct hues plus a shape-safe palette; a second cue may come back later.

- **Toys are chunky clay Duplo / Lego-style bricks.** Use `toys/toy_{red,blue,yellow,green}_{1x1,2x1,1x2}.png` (or sibling `.webp`). One stud per cell, rounded clay edges, almost top-down, no logo. Same four colours as the doors.

- **Floor is the cream Lego baseplate**, not a chessboard / checker. Use the assembled bank trays (`tray/bank/assembled_{3x3,3x4,4x4,5x5,5x6,6x6,6x7}.png` and `.webp`; 6×5 is also present). Plate studs are low, flat and lower-contrast so the **brick** studs stay primary. Do not use `tray/raft/`. Do not bake level doors into the shared assemblies.

- **Doors are openings in the wooden rim, not mini football goals.** Use the v4 chunky rim-frame art (`doors/door_{colour}_{1,2}_{n,e,s,w}.png` or `.webp`, anchors in `doors/doors.json` version 4). Each sprite is one **uniform, saturated clay colour** (the same hue as the matching brick) with a **darker opaque inner opening** — clean clay shading only (soft highlight on top, slight shade below), no wood stains, texture noise or semi-transparency. A thick frame / arch stands slightly proud of the rim (pride hangs outward, never over playable cells; a symmetric overhang sits only on neighbouring rim wood). The inner edge is flush with the floor/cell join.

  **Snap each door to the exact cell span it serves** (`start` + `length` in the level) so a brick lines up cleanly. Doors sit wherever the levels place them along the rim; they are **not** centred on the side (t122u). Place at `floor_origin + start×cell − overhang` along that edge (see `doors.json`).

  **Do not punch the opening through to grass.** The dark hollow is already in the sprite; a grey-green show-through does not read as a door at phone size. Colour must stay obvious at 1× on a 390×844 6×7 board (cell 51 pt). Do not use `alternates/doors-v3-insert-symbol/`, `alternates/doors-v2-archway/` or `alternates/doors-v1/`.

  While a brick is being dragged, pulse a **subtle colour glow on its matching door** (not a white ring or rectangle). On a wrong-door bonk, the toy's own door may keep that same coloured pulse.

- **Slide-out-and-vanish exit.** When a toy leaves: it slides out through the rim gap, is clipped / masked at the opening, disappears, and plays the short clay poof (`fx/poof.png`, 4×512 frames). Hippo still plays `happy`. **Do not** fly or arc the toy into the pond, **do not** splash, and **do not** leave toys bobbing in the water. When the tray is empty, bubbles may still rise and Hippo plays `greet`; the next tray slides in (nothing pops in). Voice: *"All out! The tray is empty!"*.

- **No touch ring/circle/highlight on press; the toy only moves.** Erez (t119u) saw a weird white circle that hid the clay when he touched it. Do not draw a finger/hand circle, a white ring, a lift halo, or any other highlight when a toy is pressed or dragged — the toy just follows the finger. The 5 s idle hint may stay, but if it used that same white circle, change it to a **soft glow on the toy itself** (no white ring).

- **15 levels** from `levels.json`, all solvable with 0 dead ends. Bank tray only (ignore `tray/raft/`). Boards include 5×5, 5×6, 6×6 and 6×7 — use `tray/bank/assembled_{5x5,5x6,6x5,6x6,6x7}.png` (and the existing 3×3 / 3×4 / 4×4). Prefer the sibling `.webp` files where the loader allows it (toys, trays, doors, FX, rock).

- **FREE slide** is unchanged: finger-follow, cell snap, reversible; a toy leaves only when its whole leading face lines up with same-colour doors; wrong door = bonk, wobble, Hippo `tap` / "oh", own door glows, *"Oops! Find the {colour} door!"*. No sad face.

- **Portrait and landscape**, same composition as today's hippo layout (do not "fix" hippo framing by touching shared camera/stage code). Portrait: tray on the grass bank, clear gap above Hippo's head. Landscape: tray left-centre, Hippo in the right third.

- **Cell sizes** (layout.ts, 390×844 / 844×390), all ≥ 44 pt for the sizes we use: 3×3 84/84, 3×4 83/72, 4×4 77/71, 5×5 63/58, 5×6 58/51, 6×6 54/50, 6×7 51/44. Do not use 7-wide boards (landscape drops below 44 pt).

- **Waterline + ripples:** `fx/waterline.png` and `fx/ripples.png`, anchors in `fx/waterline.json`. Keep the ~22–24% fade on the rig below artboard y 880.

- **Rubber-duck sticker** at the end of the 15: `sticker/rubber-duck.png` (prefer `.webp`).

- **Hints on large boards:** do **not** run a full-space BFS on 5×5–6×7 boards on the phone. Use the recorded `solution` in `levels.json` while the child is still on that line, and a capped A* (see `games/hippo-blockout/solver.py` → `solve_to_goal`) if they wander. If the cap is hit, fall back to a soft glow on any toy that can still move. After 12 s idle, a ghost hand may demo the hint drag once — but that demo must not use a white touch circle over the toy.

- **Rive mapping unchanged:** first tray in → `greet`; toy leaves → `happy`; wrong door or tap Hippo → `tap`; tray empty → `greet`.

## No regressions in other games (required)

Do not change any other game or shared layout/stage/camera/loading code in a way that affects other games; compare every existing game against main at 390x844 and 844x390 before deploying.

Erez playtested an earlier `hippo-toyslide` preview and reported two regressions he did not ask for (t117u):

1. **Monkey Balloons looks worse than `main`:** less screen, less room for the balloons to travel, top balloons sit lower. `main` looks better. Find whether anything on `hippo-toyslide` changed shared layout, stage, camera, safe-area, or loading in a way that shrank the monkey playfield. Revert or isolate that. Do not "fix" monkey by changing shared code if the fix would move other games; keep hippo-only layout in the hippo game module.
2. **Loading order:** when entering a game, the animal appears first and the scenery only a few seconds later. The animal and the scene should appear together (or the scene first). If this delay was introduced on this branch, fix it; do not introduce it.

Before deploying the v2 preview, open every existing game (at least monkey and elephant) at **390×844 and 844×390**, side by side with `main`, and fix any framing / loading regression.

## After it's playable

- Record every level at 390×844 and 844×390 (and/or refresh the mid L8 + hard L15 mockups if the in-game look matches `mockup/hippo-toyslide-v2-mockup-*.mp4`).
- Deploy a **new** preview (Netlify or the current host). Do not overwrite `main`.
- Do **not** merge to `main` without Erez's OK.

## Don't decide these

Leave as open questions (flag them): tap-to-move fallback on by default vs settings-only; bonus trays from the generator for replay; whether colour-only IDs (no symbols) are enough for colour-blind play, or a second cue should come back. Voice lines are proposed.
