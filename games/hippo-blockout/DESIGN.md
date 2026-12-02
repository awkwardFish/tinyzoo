# Hippo — "Toy Slide" (easy Block Out / Colour Out) — design sheet

**Status: IN PROGRESS** (2026-12-01, Grok Bot), **v2** after Erez playtest (t116u). Replaces the old "bath bubbles" idea for the hippo; that idea is in the backlog (SPEC §10.5).
Erez (t106u, 2026-12-01) approved the theme, kept a rising finale, and chose Hippo's existing surprised "oh" (`tap`) for wrong moves — no sad face. Erez (t111u, 2026-12-01) delegated the tray-placement pick; **the bank tray is the default**. The floating raft is a dropped alternative (art kept under `art/v1/games/hippo/tray/raft/` and comparison stills under `art/v1/games/hippo/alternates/`). Erez (t116u) asked for toy-sized doors, a slide-out-and-vanish exit (not a fall into the pond), harder levels with more rocks, and a bigger board whose toys don't start next to their own door. Erez (t119u) liked the v2 levels, and asked that doors be openings built into the wooden frame (not mini football goals covering the board) and that touching a toy has no white circle — it just moves. Erez (t120s858) approved the look-dev: colour-only IDs (no symbols), chunky Duplo-style clay bricks, and a cream Lego baseplate floor. Doors (t121u / t122u) are a thick, uniform, saturated clay frame in the matching brick colour with a dark inner opening, snapped to the exact cell span the level assigns (they are not centred on the side). Clay production art: `art/v1/games/hippo/`.
Overview picture: `design-overview.png` · **v3 levels: see §13** (`levels-v3.json`, `mockup/hippo-toyslide-v3-ramp-390x844.mp4`) · moving mockup (bank tray, v2 exit, mid L8 + hard L15): `mockup/hippo-toyslide-v2-mockup-portrait-390x844.mp4`, `mockup/hippo-toyslide-v2-mockup-landscape-844x390.mp4` · levels: `levels.json` (+ `levels.txt`, `renders/levelNN.png`).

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

## 13. Levels v3 — steeper ramp, real planning, three new ideas (t136u, approved t137u, 2026-12-02)
**Status: APPROVED by Erez ("Looks good", t137u) with three picks, staged for the `hippo-toyslide` branch (not pushed).** Erez (t136u): "the hipo game looks nicer now, lets make the levels a bit harder as they progress, and a bit more interesting." Files: `levels-v3.json` (+ `levels-v3.txt`), `renders-v3/levelNN.png` + `renders-v3/overview.png`, `mockup/hippo-toyslide-v3-ramp-390x844.mp4` (L6 → L10 → L15), solver, generator and hint reference in `v3/`. v2's `levels.json` is kept only as the source of v3 L1 and L2 (verbatim). Production art for the new bricks and doors is in `art/v1/games/hippo/` (§13.5).

**Erez's decisions (t137u):**
1. **The finale comes down to 16 min drags** (the first v3 draft had 20). L11–L14 were re-searched at 12, 13, 14, 15 so the ramp stays smooth. L1–L10 are unchanged.
2. **Grey pebble toys vanish with a poof at the end of the level**, once the last coloured toy is out.
3. **The shutter door is held for later**; it is not built, and it has no art.
4. Twin doors (L6), grey pebbles (L8) and 3-cell long toys (L10) stay as designed.

### 13.1 What was wrong with v2 (measured)
We now have an exact C solver (`v3/tsolve.c`, validated against all 15 v2 levels; `v3/hints_ref.py` is an independent pure-Python solver that agrees with it on min drags). For every v2 level, **min drags == h0**, where h0 is the sum of the drags each toy would need if it were alone on the board. So v2's "setup moves" were just each toy's own route: toys never really got in each other's way, and the late levels were long but not deeper. v3 measures **interaction = min − h0**, the drags forced by *other toys*, and requires it from L3.

### 13.2 Mechanics (one new thing at a time, then reused and combined)
All work with colour-only toys and need no reading. Each one changes what the child does, not just how it looks (SPEC §7.7).
| # | Mechanic | Where | Why it works at 3–5 | Art |
| --- | --- | --- | --- | --- |
| **M1** | **Twin doors**: two doors of the same colour on different sides. Either works; one is much closer or easier to reach. | L6, L7, then L11, L13–15 | "Red goes in a red door" still holds. The child just chooses. Each twin door provably matters (removing one raises the min or makes the level unsolvable). | none (existing v4 doors) |
| **M2** | **Grey pebble toys**: no door of that colour, so they never leave. They are furniture you slide aside. **When the last coloured toy is out, the greys vanish with a poof** (t137u), so the tray is empty again. | L8, L9, then L12–15 | Like a rock you can move. It teaches that some things are only in the way. There is no door, so no wrong move and no punishment. | `toy_grey_{1x1,2x1,1x2}` (production) |
| **M3** | **Long toys (3 cells)**: a 3×1 or 1×3 toy. It leaves lengthwise through a normal 1-cell door; sideways it needs a door that spans its whole face (3 cells). It fits into fewer spots, so it blocks more. | L10, L11, then L12–15 | The length is visible, so no text is needed. It is the old "2-cell toy" idea one step bigger. | `toy_{colour}_{3x1,1x3}`, `door_{colour}_3_{n,e,s,w}` (production) |

Already in v2 and kept: rocks (from L4), a 2-cell door for a 2-wide toy (L5, now also a real choice in L7).

**Held for later (t137u): the shutter door**, a door that only opens after another toy leaves. It needs its own art (shut and open) and a state cue for children who cannot read, so it waits for the M1–M3 playtest. *Also rejected:* sliding rocks (breaks "toy follows the finger"); toys that must use a far-side door (twin and wrong-colour doors already give that); two exits in sequence (needs a two-colour toy, which breaks colour-only IDs).

Each is introduced alone (L6 = twin only, L8 = grey only, L10 = long only); L11–L15 combine them.

### 13.3 Difficulty table (all numbers solver-proven)
`Min` is the exact minimum number of drags (A* with an admissible heuristic; "BFS+A*" means an exact full-state BFS agrees, see `metrics.verified_by`). `h0` = drags if the toys were alone. `Inter` = Min − h0 = forced planning drags. `Unlock` = most drags before the hardest toy can leave for the first time. `Chain` = longest simple chain of "this toy must move before that one" (toys, so 1 = no chain). `Branch` = legal drags per state. **From L3 no toy can leave at the start**, and all boards are ≤ 6×7 with cells ≥ 44 pt (same table as §4). Every level is checked by an independent Python rule simulator, and a random-walk dead-end sampler found 0 stuck positions (moves are reversible, so there are none by construction).

| Lv | Name | Board | Toys | Rocks | Min | h0 | Inter | Unlock | Chain | Branch | Proof | New thing |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | First slide | 3×3 | 1 | – | **1** | 1 | +0 | 0 | 1 | 4.75 | BFS+A* | drag to door |
| 2 | Two colours | 3×3 | 2 | – | **3** | 3 | +0 | 2 | 2 | 6.87 | BFS+A* | two colours |
| 3 | Who goes first | 3×3 | 3 | – | **5** | 3 | +2 | 2 | 3 | 8.36 | BFS+A* | order |
| 4 | The rock | 3×4 | 3 | 1 | **6** | 3 | +3 | 3 | 3 | 7.44 | BFS+A* | rock |
| 5 | Wide door | 4×4 | 3 | 2 | **7** | 3 | +4 | 5 | 3 | 6.77 | BFS+A* | wide door |
| 6 | Twin doors | 4×4 | 4 | 1 | **7** | 4 | +3 | 3 | 4 | 10.34 | BFS+A* | twin doors |
| 7 | Pick a door | 4×4 | 4 | 2 | **10** | 4 | +6 | 6 | 4 | 8.88 | BFS+A* | two door sizes |
| 8 | Parking spot | 5×5 | 3 + 1 grey | 1 | **9** | 4 | +5 | 6 | 4 | 16.84 | BFS+A* | grey |
| 9 | Parking lot | 5×5 | 4 + 2 grey | 2 | **12** | 5 | +7 | 6 | 5 | 14.32 | A* | grey+rocks |
| 10 | Long toy | 5×6 | 4 (1 long) | 2 | **11** | 5 | +6 | 6 | 4 | 15.45 | BFS+A* | long toy |
| 11 | Long traffic | 5×6 | 5 (2 long) | 3 | **12** | 7 | +5 | 6 | 5 | 13.67 | BFS+A* | long traffic |
| 12 | The yard | 6×6 | 4 + 1 grey (1 long) | 3 | **13** | 6 | +7 | 9 | 5 | 18.07 | BFS+A* | yard |
| 13 | Tight corners | 6×6 | 5 + 1 grey (1 long) | 4 | **14** | 8 | +6 | 5 | 5 | 17.37 | A* | tight corners |
| 14 | Deep bank | 6×7 | 5 + 1 grey (1 long) | 4 | **15** | 8 | +7 | 8 | 6 | 20.65 | A* | deep bank |
| 15 | Big bath | 6×7 | 6 + 1 grey (2 long) | 4 | **16** | 9 | +7 | 6 | 5 | 19.72 | A* | finale |

**Ramp.** Min drags run 1, 3, 5, 6, 7, 7, 10, 9, 12, 11, 12, 13, 14, 15, 16 (v2 ended at 12). Interaction runs 0, 0, 2, 3, 4, 3, 6, 5, 7, 6, 5, 7, 6, 7, 7. It is never zero after L2, but it does not keep rising at the top: once the finale is capped at 16, the gain over v2 is mostly in interaction (7 forced drags against v2's 0) and in the long, grey and twin-door pieces, not in raw length. **Breathers are deliberate**: L8 (9, after L7's 10) and L10 (11, after L9's 12) each introduce a new object on a smaller puzzle, and L6 repeats L5's 7 while adding twin doors. L11 (12) matches L9, then each level adds one drag to the 16. Early levels stay gentle: L1 is one drag, L2 is three, L3 is five.

### 13.4 Rules for the new bricks (spec for the app)
- `colour: 'X'` (grey): no door has colour X, so it can never exit. A grey toy that is dragged at a door bonks it like a wrong colour. **Win = every non-grey toy gone; then the greys poof together and fade** (the mock does this in `vanishGreys()`, using `fx/poof.png`; add the usual short `wait` before Hippo's `greet`).
- `shape: '3x1' | '1x3'`: anchor x,y is the top-left cell. A drag moves it any number of cells along its axis, like the 2-cell toys. It leaves when its whole leading face meets doors of its own colour: lengthwise that is 1 cell; sideways it is 3.
- `door.length` may be 3. Twin doors are never on the same side, and doors keep a 1-cell gap.
- Cells stay as in §4. 6×7 is the largest board.

### 13.5 Art (production, 2026-12-02)
All in `art/v1/games/hippo/` (PNG + WebP), same pipeline and quality as the approved v2 bricks and v4 doors.
| Item | Files | Notes |
| --- | --- | --- |
| 3×1 / 1×3 bricks, 4 colours | `toys/toy_{red,blue,yellow,green}_{3x1,1x3}` — 1536×512 and 512×1536 | **Seamless.** The 3-cell brick is built from the approved 2-cell art: cut at the plain centre, fill 512 px with the mirror-tiled body (continuous at both joins, keeps the clay grain), clone one stud into the middle. No piece boundaries, so the faint seam of the first prototype is gone. Studs at 330 / 768 / 1206. Builder: `art/v1/work/games-hippo/longbrick_v3.py` (scratch, not staged). |
| Grey pebble bricks | `toys/toy_grey_{1x1,2x1,1x2}` | A warm pebble grey (150,144,136), relit from the blue bricks so the highlight and shade match. It is the only desaturated toy, so it never reads as a door colour, and it is clearly not the brown rock. |
| 3-cell doors | `doors/door_{colour}_3_{n,e,s,w}` | Built with the v4 door maker (`make_south_door(colour, 3)`), same frame, overhang 56 and pride 44. `doors/doors.json` now lists `lengths: [1,2,3]`. |
| Review stills | `contact-toys-v3.jpg`, `qa-long-bricks-3cell-doors-6x7.jpg` | a 6×7 tray at phone scale with 3-cell doors on all four sides and long bricks, greys and a rock. |
Not built, not needed: the shutter door (held).

### 13.6 Hints (verified)
Hints use the stored `solution` while the child is still on that line, and a **capped A\*** from the current position if they wander (reference port target: `v3/hints_ref.py`). Findings from `v3/test_hints.py` (random off-line positions on every level, 20,000-expansion cap):
- The stored solution finishes on every level, and every suffix of it is a valid hint.
- **Plain A\* is too slow on the last levels** (it solved only 3 of 25 random positions on L15 within 20k expansions). **Use weighted A\* (f = g + 2·h)**: it solved every sampled position on L1–L15 within the cap, (150 random positions per level) with hint plans of at most 19 drags. The worst case was 13.6k expansions (L9); most levels needed a few hundred to a few thousand. Plans need not be optimal, because only the next drag is shown.
- **Twin doors:** the A\* hint uses whichever twin door is cheapest from the current position, so it follows the child's side. The plan is recomputed from the current position, and on the twin-door levels (L6, L7, L11, L13–L15) it differs from the stored line in almost every sampled position.
- **Grey toys:** hint plans slide greys aside when needed and never try to exit one. When only greys are left the level is already won.
- If the cap is ever hit, fall back to a soft glow on any toy that can still move (always at least one). After 12 s idle a ghost hand may demo the hint drag once, with no white touch circle.
- Results: `v3/hints_report.txt`.

### 13.7 Regenerate
`cd v3 && gcc -O3 -march=native -shared -fPIC -o libtsolve.so tsolve.c` → `python3 run_v3.py <levels> <seconds> <tag>` (hill-climb search, 7 workers) → `python3 finalize.py` (picks candidates, computes metrics, checks with an independent simulator) → `python3 build_json.py` → `python3 ../render_v3.py` (renders + `levels-v3.txt`) → `WEIGHT=2 python3 test_hints.py`. L1 and L2 are v2 verbatim.

### 13.8 Still open
1. Twin doors: colour alone says "either one". Should the idle hint glow both? (Proposed: yes.)
2. Does the grey pebble fit the "colour = door" language in playtests? If not, rocks alone could replace it in L8, L9 and L12–L15, with a re-search.
3. Shutter door: revisit after the M1–M3 playtest.
