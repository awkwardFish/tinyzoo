# Hippo — "Toy Slide" (easy Block Out / Colour Out) — design sheet

**Status: IN PROGRESS** (2026-12-01, Grok Bot), **v2** after Erez playtest (t116u). Replaces the old "bath bubbles" idea for the hippo; that idea is in the backlog (SPEC §10.5).
Erez (t106u, 2026-12-01) approved the theme, kept a rising finale, and chose Hippo's existing surprised "oh" (`tap`) for wrong moves — no sad face. Erez (t111u, 2026-12-01) delegated the tray-placement pick; **the bank tray is the default**. The floating raft is a dropped alternative (art kept under `art/v1/games/hippo/tray/raft/` and comparison stills under `art/v1/games/hippo/alternates/`). Erez (t116u) asked for toy-sized doors, a slide-out-and-vanish exit (not a fall into the pond), harder levels with more rocks, and a bigger board whose toys don't start next to their own door. Erez (t119u) liked the v2 levels, and asked that doors be openings built into the wooden frame (not mini football goals covering the board) and that touching a toy has no white circle — it just moves. Erez (t120s858) approved the look-dev: colour-only IDs (no symbols), chunky Duplo-style clay bricks, and a cream Lego baseplate floor. Doors (t121u / t122u) are a thick, uniform, saturated clay frame in the matching brick colour with a dark inner opening, snapped to the exact cell span the level assigns (they are not centred on the side). Clay production art: `art/v1/games/hippo/`.
Overview picture: `design-overview.png` · moving mockup (bank tray, v2 exit, mid L8 + hard L15): `mockup/hippo-toyslide-v2-mockup-portrait-390x844.mp4`, `mockup/hippo-toyslide-v2-mockup-landscape-844x390.mp4` · levels: `levels.json` (+ `levels.txt`, `renders/levelNN.png`).

## 1. The genre and what we keep
In Block Out / Color Block Jam / "Color Out" games, coloured blocks sit on a grid and leave through gates of the same colour in the board's rim. Blocks can't pass through each other, so you clear a path first. The adult versions add timers, lives, coins, arrow blocks, chains, ice and colour-changing gates.

**For ages 3–5 we keep only the core:** drag a coloured thing through its matching door, and sometimes move something else out of the way first. **We drop:** timers, lives, move limits, fail screens, coins and power-ups. We also drop every special block type except fixed rocks.

## 2. Theme and goal (why clear the blocks)
Hippo is in her pond and wants to play. Her bath toys are stuck in a wooden **toy tray** on the bank. The doors are **openings cut into the tray's wooden rim** (a toy-sized gap, as wide as the matching toy's leading face). Each door is a thick, chunky clay frame in the matching brick colour — one uniform saturated hue, clean shading only — with a darker inner opening so it reads as a doorway, standing slightly proud of the rim. Colour alone identifies the door; there are no symbols (t120u). The frame is snapped to the exact cell span the level assigns so a brick lines up cleanly; doors sit wherever the levels place them, not centred on the side (t122u). Not a separate goal or arch sitting on the board, and not a thin outline (t119u). **Slide each toy out through its own door; it slides through the opening and disappears** (a small clay sparkle / poof at the door). She cheers every time (`happy`). When the tray is empty she does her big yawn hello (`greet`), bubbles rise, and the next tray slides in.

The goal is visible without words: toys on the tray, doors of the same colour, and an empty tray at the end. Each toy that leaves gives a reward right away (slide-out, sparkle, cheer), so a 3-year-old gets payoff on every drag, not only at the end.

Toys do **not** fly or fall into the pond, and they do not bob in the water afterwards (v1 splash/arc/bob is a dropped alternative; splash art lives under `art/v1/games/hippo/alternates/` if we want it later). Hippo still sits in the pond with a waterline overlay and ripples.

## 3. Core rule (the decision) — FREE slide
- **Drag a toy:** it lifts slightly (scale 1.06) and follows the finger along the main axis of the drag. It snaps cell to cell and stops when it hits a toy, a rock or the rim. It stays wherever the child lets go. One straight drag = one move.
- **Leaving:** if the toy reaches the rim and its whole leading face lines up with doors of its **own** colour, it slides through the opening and vanishes (clipped at the door, then a short poof). A 2-cell toy goes lengthwise through a 1-cell door. Going sideways, it needs a door as tall as it is (level 6 teaches this).
- **Wrong door = shut door:** the toy bonks it. The door wobbles, Hippo makes the "oh" face (`tap`), the toy's own door glows for ~1.5 s, and the voice says *"Oops! Find the yellow door!"*.
- **Why this rule and not the classic "ice slide"** (a flick sends the toy until it hits something):
  - **No dead ends, ever.** Any drag can be undone by dragging back, and a toy leaving only frees space. So **no reset button, no undo button and no "stuck" state.** That fits "no punishment" (SPEC §1.2). Late boards are built backwards from the exits so they stay solvable with 0 dead ends by construction; early boards were fully BFS-checked.
  - The same early boards under the ice-slide rule have many dead-end states (and some are unsolvable). A toddler would get stuck all the time.
  - **The toy follows the finger, like a real object.** Nothing slides on its own, which matches the physical-correctness rules (§1.3).
  - **Fine motor:** a 3-year-old can drag to "about there"; the snap does the precision.
- **Fallback control (PROPOSED):** tap a toy, then tap a highlighted cell or door it can reach. This is for motor-impaired kids and mouse/trackpad users. Off by default; Claude Code decides whether it's needed after a phone playtest.
- A drag that wanders (an L-shaped finger path) is allowed: the toy follows each straight part in turn. The solver counts each straight part as one move.

## 4. Screen, scene and Hippo
- **Scene:** the art v1 `hippo` pond, using the approved layout rule (sky / far / mid / fg).
- **Hippo:** the Rive rig `hippo.riv` (artboard `Hippo`, state machine `hippo`). She sits **in the water**: the waterline cuts her at the shoulders (artboard y 880 / parts-canvas y ≈ 720). Below the line she is drawn at ~22 % opacity, with the painted `fx/waterline.png` lip and `fx/ripples.png` ring at the line. Portrait: centre-bottom. Landscape: right third, facing the tray.
- **Tray:** a warm wooden bank tray with a cream Duplo/Lego **baseplate floor** (low, flat, lower-contrast studs so the brick studs stay primary) and a soft contact shadow. Doors are **chunky coloured frames in the wooden rim** (toy-sized; one uniform saturated clay colour matching the bricks, a darker opaque opening, no symbols). They are snapped to the cell span they serve and **do not overlap playable cells**; a modest pride hangs off the outer rim. Overlay the sprite (`doors/doors.json`); do **not** punch through to grass (a grey-green strip through a hole does not read as a door at phone size). While a brick is being dragged, its matching door pulses with a soft colour glow.
  - Portrait: centred above the pond, bottom edge on the grass, with a clear gap above Hippo's head.
  - Landscape: left-centre.
- **Cell sizes** (layout.ts, iPhone 14 safe insets, 390×844 / 844×390), all ≥ 44 pt in both orientations for the sizes we use:

| Board | Portrait (390×844) | Landscape (844×390) |
| --- | --- | --- |
| 3×3 | 84 | 84 |
| 3×4 | 83 | 72 |
| 4×4 | 77 | 71 |
| 5×5 | 63 | 58 |
| 5×6 | 58 | 51 |
| 6×6 | 54 | 50 |
| 6×7 | 51 | 44 |

7-wide boards drop below 44 pt in landscape and are not used. Smaller cells are OK (t116u); keep tap targets at least ~44 pt.
- **Same composition in both orientations:** same pond, same Hippo in the water, same tray. Landscape moves the tray to the side; it doesn't crop or zoom.
- **Toy exit:** the toy slides through its door and disappears (clip / mask at the opening, then a short poof). It does not arc into the pond or bob in the water.
- **Between trays:** the whole tray slides out to the left while the next slides in from the right (1.0 s). Nothing pops in.

## 5. Feedback, voice and Rive mapping
| Event | Visual | Sound (PROPOSED) | Hippo (Rive input) | Voice |
| --- | --- | --- | --- | --- |
| Level start | tray slides in | wooden slide | `greet` (first level only) | "Help Hippo! Slide the toys out!" / later trays: "Each toy to its door!" |
| Touch a toy | no ring, circle or highlight; the toy only moves under the finger | soft "tok" | — | — |
| Drag | follows finger, snaps | wood slide, pitch rises with speed | — | — |
| Hits a toy/rim | tiny squash | soft bump | — | — |
| Wrong door | bonk, door wobble, own door glows | "boop" | `tap` ("oh") | "Oops! Find the {colour} door!" |
| Toy leaves | squash through the door, clip, vanish, poof | whoosh + sparkle + giggle | `happy` | (optional) colour name: "Red!" |
| Tray empty | bubbles rise around Hippo | fanfare | `greet` (big yawn hello) | "All out! The tray is empty!" |
| Idle 5 s | a soft warm glow on the next useful toy itself (not a white circle) | — | — | repeat the cue once |
| Idle 12 s | ghost hand demonstrates the hint drag once | — | — | — |
| Tap Hippo | — | giggle | `tap` | repeats the cue |
- Hippo's rig has **no sad state**, and Erez (t106u) confirmed we should not add one. Wrong door = `tap` (the existing surprised "oh" / open-mouth face).
- **Hint engine:** early boards are tiny and can use a live BFS. From 5×5 up, do **not** run a full-space BFS on the phone — use the recorded line while the child is still on it, and a capped A* (see `solver.solve_to_goal`) if they wander. If the search cap is hit, fall back to a soft glow on any toy that can still move. There is **no** touch ring, circle or highlight when the child presses a toy (t119u); the toy only moves.

## 6. The 15-level ramp (generated and verified)
Generated by `generate.py` / `pick_v2.py`: templates require a rising min-drag curve, few or no one-move exits at the start (at most 1 in levels 1–4, **0 from level 5**), rocks from level 4, and a blocking-depth floor. Late boards (5×5–6×7) are built backwards from the doors so they are solvable by construction, then scored with A*. A DP pick keeps difficulty rising. First two levels stay gentle tutorials for 3-year-olds. Erez (t106u) did not want the finale capped at 5 drags; v2 goes on to 12 min drags on the 6×7 boards, with real setup work (toys do not start next to their own exit).

| Lv | Name | Introduces | Board | Toys (long) | Colours | Rocks | Min drags | Setup | Exits at start | Blocking depth | Difficulty |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | First slide | drag one toy through its door | 3×3 | 1 | 1 | – | 1 | 0 | 1 | 0 | 1.35 |
| 2 | Two colours | colour matching; a wrong door is shut | 3×3 | 2 | 2 | – | 3 | 1 | 1 | 2 | 8.41 |
| 3 | Who goes first | order: the toy in the way must leave first | 3×3 | 3 | 3 | – | 4 | 1 | 1 | 2 | 10.80 |
| 4 | The rock | a fixed stump that never moves | 3×4 | 2 (1) | 2 | 1 | 4 | 2 | 1 | 3 | 12.59 |
| 5 | Step aside | move a toy that cannot leave yet | 4×4 | 3 | 3 | 1 | 5 | 2 | 0 | 3 | 16.27 |
| 6 | Tall door | a tall toy leaves sideways only through a door as tall as it is | 4×4 | 3 (1) | 3 | 1 | 6 | 3 | 0 | 3 | 19.03 |
| 7 | Busy bank | four toys and a rock; plan a path | 4×4 | 4 (2) | 4 | 1 | 7 | 3 | 0 | 3 | 21.71 |
| 8 | Bigger tray | a 5×5 tray | 5×5 | 4 (2) | 4 | 2 | 8 | 4 | 0 | 1 | 24.23 |
| 9 | Two stumps | two rocks force a longer detour | 5×5 | 5 (2) | 4 | 2 | 9 | 4 | 0 | 8 | 31.34 |
| 10 | Wide bank | a 5×6 tray | 5×6 | 5 (3) | 4 | 2 | 10 | 5 | 0 | 5 | 32.39 |
| 11 | Traffic | five toys, two rocks, paths cross | 5×6 | 5 (3) | 4 | 2 | 10 | 5 | 0 | 6 | 33.05 |
| 12 | The yard | a 6×6 tray | 6×6 | 6 (4) | 4 | 3 | 11 | 5 | 0 | 4 | 34.16 |
| 13 | Tight corners | three rocks and long toys on a 6×6 | 6×6 | 6 (3) | 4 | 3 | 12 | 6 | 0 | 4 | 37.46 |
| 14 | Deep bank | a 6×7 tray | 6×7 | 6 (4) | 4 | 3 | 12 | 6 | 0 | 5 | 39.16 |
| 15 | Big bath | finale: four colours, three rocks, plan several moves ahead | 6×7 | 6 (4) | 4 | 3 | 12 | 6 | 0 | 9 | 42.95 |

ASCII boards and one solution per level are in `levels.txt`. The JSON solution is the hint/demo line. Blocking depth on levels 9–15 is from the A* search (an upper bound on "fewest moves before some toy can exit") and is used only for scoring; the hard guarantees are **0 start exits from L5**, rising min/setup drags, and solvability with 0 dead ends.

## 7. Difficulty model (knobs)
`difficulty = 1.0·min_drags + 1.6·setup + 0.7·(colours−1) + 0.35·(toys−1) + 0.5·long_toys + 0.25·(cells−9)/3 + 0.08·toddler_drags + 3·dead_end_ratio − 0.4·min(exits_at_start, 2) + 0.15·branching + 0.9·blocking_depth`
- **Knobs per level template** (`generate.py → TEMPLATES`): board size, toy list (colour:shape), rocks, min-drag range, setup range, how many toys can leave at the start, min blocking depth, door length, doors on different sides, "wide door" for tall toys.
- **Board-picking aesthetics:** doors on different sides, not in corners; a bonus for bottom doors; toys spread out; deeper blocking; a penalty for huge state spaces.
- **v2 rock rule:** rocks from level 4; they do not have to change the min-move count (a stump that only shapes the path is allowed). They must never sit on a door cell.
- Regenerate: `python3 fill_late.py` (or `python3 generate.py`) → `python3 pick_v2.py` → `python3 render.py` → `python3 overview.py`. Pools are cached in `pools/`.

## 8. Edge cases
- Two toys can't be dragged at once (multi-touch): the first touch wins and others are ignored until release.
- A drag released between cells snaps to the nearest cell along the path (never back past the start).
- A toy dragged at a wrong door bonks every time (no lock-out). The hint shows after 5 s idle, not after mistakes, so there's no "you did it wrong" pressure.
- Taps during a toy's exit animation are fine; the board stays live. Level end waits for the last poof.
- Rotating the phone mid-level keeps the board state (same grid; layout recomputed).
- Same-coloured toys are interchangeable (the solver treats them as one kind).
- `prefers-reduced-motion`: no tray slide (crossfade the board contents instead), shorter exit, no bubbles; Hippo keeps face swaps.
- Sound off: everything is still readable (glows, colours, Hippo's face). Colour alone identifies toys and doors (t120u; open question 7).

## 9. Accessibility
- **Colour identifies toys and doors** (t120u, in production): no symbols on the toys or the doors — colour alone is the match. We rely on distinct hues and a shape-safe palette (red and green also differ a lot in lightness; blue is a cyan-blue, yellow is a strong gold). Whether this is enough for red-green colour blindness, or whether a second cue should come back, is an **open question**.
- Targets: cells 84 pt on 3×3 down to **51 / 44 pt** on 6×7 (portrait / landscape). Keep ≥ 44 pt. A drag starts from anywhere on the toy plus an 8 pt margin.
- Screen-reader labels mirror the voice ("red toy", "red door").
- No reading, no timers, no fail.

## 10. Rewards and replay
- Per level: the slide-out sparkle and Hippo's yawn hello. Level map stars: always 3 (no strikes; same OPEN QUESTION as the monkey game).
- End of the 15: sticker = the painted rubber duck (`art/v1/games/hippo/sticker/rubber-duck.png`).
- **Replay:** after level 15, "bonus trays" can be drawn from the same generator pools, so replaying a level can give a fresh board of the same difficulty. **PROPOSED; needs Erez's OK.**

## 11. Art requests
| # | Request | Notes |
| --- | --- | --- |
| A1 | Clay toy pieces: 1×1, 2×1 and 1×2 in red/blue/yellow/green, each with an embossed symbol | first painted with symbols 2026-12-01; **replaced** (t120u, approved t120s858) by symbol-free chunky Duplo-style clay bricks in `art/v1/games/hippo/toys/`. Symbol toys archived under `alternates/toys-v1-symbols/`. |
| A2 | Wooden toy tray (9-slice rim + floor tile), door pieces per colour, rock/stump | painted 2026-12-01 — `art/v1/games/hippo/`. **Bank tray** is the default (t111u). Raft is a dropped alternative. Floor is now a cream baseplate with flattened secondary studs (t120s858); checker tiles archived under `alternates/floor-v1-checker/`. Seamless assembled 3×3–6×7 (and 7×5 / 7×6). |
| A3 | Hippo "oh no" / sad face (`mouth_sad`, brows down) + a `sad` trigger | **declined** (t106u): use existing `tap` / "oh" face |
| A4 | Hippo "in water" variant: waterline mask + ripple sprite sheet | painted 2026-12-01 — `art/v1/games/hippo/fx/waterline.png`, `fx/ripples.png` |
| A5 | Splash / droplet sprite sheet, bubbles | splash painted then moved to `alternates/` for v2 (exit no longer splashes). Bubbles still procedural. Exit sparkle: `fx/poof.png`. |
| A6 | Rubber-duck sticker | painted 2026-12-01 — `art/v1/games/hippo/sticker/rubber-duck.png` |
| A7 | Toy-sized door openings built into the wooden rim (1-cell and 2-cell, all colours, all sides) | v4 2026-12-02 — `art/v1/games/hippo/doors/` (chunky uniform clay frame in the brick colour, dark opaque opening, no symbols, snapped to the cell span; anchors in `doors.json`). Do not punch to grass. v3 insert+symbol in `alternates/doors-v3-insert-symbol/`; v2 archways in `alternates/doors-v2-archway/`; v1 plaques in `alternates/doors-v1/`. |
| A8 | WebP copies of tray, toy, door and FX PNGs | painted 2026-12-01 — sit beside the PNGs |

## 12. Open questions for Erez
1. **Theme OK?** **Yes** (t106u). Bath toys slide out of the tray for Hippo. Approved. Exit is now slide-out-and-vanish (t116u), not a splash into the pond.
2. **Is the top of the ramp right?** **Do not cap at 5** (t106u). v2's last levels are 12 min drags on a 6×7 tray, with 0 start exits and several setup moves (t116u).
3. **Tray placement:** **bank tray** (t111u, Erez delegated the pick).
4. **Tap-to-move fallback:** on by default, or only in settings?
5. **Bonus trays** from the generator for replay, yes/no?
6. **Should Hippo get a real sad face (A3)?** **No** (t106u). The existing surprised "oh" (`tap`) is enough for wrong moves.
7. **Colour-only IDs, no symbols** (t120u, now in production after t120s858): we drop symbols on toys and doors and rely on distinct hues plus a shape-safe palette. Is that enough for colour-blind play, or should a second cue come back?
