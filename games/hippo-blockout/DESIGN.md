# Hippo — "Toy Slide" (easy Block Out / Colour Out) — design sheet

**Status: IN PROGRESS** (2026-12-01, Grok Bot). Replaces the old "bath bubbles" idea for the hippo; that idea is in the backlog (SPEC §10.5).
Erez (t106u, 2026-12-01) approved the theme, kept the 6–7-drag finale, and chose Hippo's existing surprised "oh" (`tap`) for wrong moves — no sad face. Erez (t111u, 2026-12-01) delegated the tray-placement pick; **the bank tray is the default**. The floating raft is a dropped alternative (art kept under `art/v1/games/hippo/tray/raft/` and comparison stills under `art/v1/games/hippo/alternates/`). Clay production art: `art/v1/games/hippo/`.
Overview picture: `design-overview.png` · moving mockup (bank tray, real art): `mockup/hippo-toyslide-mockup-portrait-390x844.mp4`, `mockup/hippo-toyslide-mockup-landscape-844x390.mp4` · levels: `levels.json` (+ `levels.txt`, `renders/levelNN.png`).

## 1. The genre and what we keep
In Block Out / Color Block Jam / "Color Out" games, coloured blocks sit on a grid and leave through gates of the same colour in the board's rim. Blocks can't pass through each other, so you clear a path first. The adult versions add timers, lives, coins, arrow blocks, chains, ice and colour-changing gates.

**For ages 3–5 we keep only the core:** drag a coloured thing through its matching door, and sometimes move something else out of the way first. **We drop:** timers, lives, move limits, fail screens, coins and power-ups. We also drop every special block type except one fixed rock.

## 2. Theme and goal (why clear the blocks)
Hippo is in her pond and wants to play. Her bath toys are stuck in a wooden **toy tray** on the bank. The doors in the tray's rim are coloured and each one has a symbol. **Slide each toy out through its own door, and it flies into the pond with a SPLASH next to Hippo.** She cheers every time. When the tray is empty, all her toys bob around her. She does her big yawn hello (`greet`), bubbles rise, and the next tray slides in.

The goal is visible without words: toys on the tray, doors with the same colour and symbol, and an empty tray at the end. Each toy that leaves gives a reward right away (splash, cheer, toy floating by Hippo), so a 3-year-old gets payoff on every drag, not only at the end.

## 3. Core rule (the decision) — FREE slide
- **Drag a toy:** it lifts slightly (scale 1.06) and follows the finger along the main axis of the drag. It snaps cell to cell and stops when it hits a toy, a rock or the rim. It stays wherever the child lets go. One straight drag = one move.
- **Leaving:** if the toy reaches the rim and its whole leading face lines up with doors of its **own** colour, it slides through (squash), flies out in an arc and splashes into the pond. A 2-cell toy goes lengthwise through a 1-cell door. Going sideways, it needs a door as tall as it is (level 8 teaches this).
- **Wrong door = shut door:** the toy bonks it. The door wobbles, Hippo makes the "oh" face (`tap`), the toy's own door glows for ~1.5 s, and the voice says *"Oops! Find the yellow door!"*.
- **Why this rule and not the classic "ice slide"** (a flick sends the toy until it hits something):
  - **No dead ends, ever.** Any drag can be undone by dragging back, and a toy leaving only frees space. So **no reset button, no undo button and no "stuck" state.** That fits "no punishment" (SPEC §1.2). The solver checks this: every one of the 12 levels has 0 dead-end states.
  - The same boards under the ice-slide rule (also modelled in `solver.py`) have **17–94 % dead-end states in levels 1–9**, and 2 levels are even **unsolvable**. A toddler would get stuck all the time.
  - **The toy follows the finger, like a real object.** Nothing slides on its own, which matches the physical-correctness rules (§1.3).
  - **Fine motor:** a 3-year-old can drag to "about there"; the snap does the precision.
- **Fallback control (PROPOSED):** tap a toy, then tap a highlighted cell or door it can reach. This is for motor-impaired kids and mouse/trackpad users. Off by default; Claude Code decides whether it's needed after a phone playtest.
- A drag that wanders (an L-shaped finger path) is allowed: the toy follows each straight part in turn. The solver counts each straight part as one move.

## 4. Screen, scene and Hippo
- **Scene:** the art v1 `hippo` pond, using the approved layout rule (sky / far / mid / fg).
- **Hippo:** the Rive rig `hippo.riv` (artboard `Hippo`, state machine `hippo`). She sits **in the water**: the waterline cuts her at the shoulders (parts-canvas y ≈ 720). Below the line she is drawn at ~22 % opacity, with an animated ripple ring at the line. That is physically right for a hippo and keeps her big on a phone.
  - Portrait: centre-bottom, ≈310 pt wide, drawn in front of the cattail corners.
  - Landscape: right third, ≈330 pt wide, facing the tray.
- **Tray:** a warm wooden tray with a cream checker floor and a soft contact shadow. Doors are coloured, protrude slightly from the rim, and carry a white symbol.
  - Portrait: centred above the pond, bottom edge resting on the grass line (y ≈ 586 pt).
  - Landscape: left-centre. Cell = 64–84 pt (≥ 64 pt targets everywhere; 4×4 boards are 70–78 pt per cell).
- **Same composition in both orientations:** same pond, same Hippo in the water, same tray. Landscape moves the tray to the side; it doesn't crop or zoom.
- **Toy flight:**
  - Side and bottom doors: the toy arcs down into the pond in front of Hippo.
  - Top doors: the toy hops over the top of the (standing) tray and falls **behind** it into the pond. It never flies across the board.
  - Landed toys bob in a row in front of Hippo, half under water.
- **Between trays:** the whole tray slides out to the left while the next slides in from the right (1.0 s). The floating toys drift off with the current behind the cattails. Nothing pops in.

## 5. Feedback, voice and Rive mapping
| Event | Visual | Sound (PROPOSED) | Hippo (Rive input) | Voice |
| --- | --- | --- | --- | --- |
| Level start | tray slides in | wooden slide | `greet` (first level only) | "Help Hippo! Slide the toys out!" / later trays: "Each toy to its door!" |
| Touch a toy | lifts 6 %, soft ring | soft "tok" | — | — |
| Drag | follows finger, snaps | wood slide, pitch rises with speed | — | — |
| Hits a toy/rim | tiny squash | soft bump | — | — |
| Wrong door | bonk, door wobble, own door glows | "boop" | `tap` ("oh") | "Oops! Find the {colour} door!" |
| Toy leaves | squash through door, arc, splash, bob | whoosh + splash + giggle | `happy` | (optional) colour name: "Red!" |
| Tray empty | bubbles rise around Hippo | big splash + fanfare | `greet` (big yawn hello) | "Splash! All in the pond!" |
| Idle 5 s | soft pulsing ring on the next useful toy (live BFS hint) | — | — | repeat the cue once |
| Idle 12 s | ghost hand demonstrates the hint drag once | — | — | — |
| Tap Hippo | — | giggle | `tap` | repeats the cue |
- Hippo's rig has **no sad state**, and Erez (t106u) confirmed we should not add one. Wrong door = `tap` (the existing surprised "oh" / open-mouth face).
- **Hint engine:** the boards are tiny (≤ 22k states), so the game runs the same BFS live in TS (see `mock.html` → `solve()`). It always knows the next useful toy, even after the child wanders.

## 6. The 12-level ramp (generated and verified)
Generated by `generate.py`: random boards per level template → BFS → filter → score → a DP pick that keeps difficulty strictly rising (≥ 0.25 per level) and picks the best-looking board. All 12: solvable, **0 dead ends**, ≥ 64 pt cells. "Setup" = drags that don't send a toy out (moving something aside). "Toddler" = simulated drags for a child who always takes an obvious exit and otherwise half-guesses.

| Lv | Name | Introduces | Board | Toys (long) | Colours | Rock | Min drags | Setup | Optimal lines | Toddler ≈ | Difficulty | Why here |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | First slide | drag one toy through its door | 3×3 | 1 | 1 | – | 1 | 0 | 1 | 1.3 | 1.35 | one toy, door straight below it (towards the pond) |
| 2 | Two colours | colour + symbol matching | 3×3 | 2 | 2 | – | 2 | 0 | 2 | 2.6 | 3.46 | red goes down, blue goes up; both obvious |
| 3 | Long brick | a 2-cell toy, lengthwise through a door | 3×3 | 2 (1) | 2 | – | 2 | 0 | 2 | 2.4 | 3.71 | new shape, still no planning |
| 4 | Around the corner | two drags for one toy (L path) | 3×3 | 1 | 1 | – | 2 | 1 | 1 | 3.1 | 4.50 | first "move, then out", with nothing else on the board |
| 5 | Who goes first | order: the toy in the way can leave first | 3×3 | 3 | 2 | – | 3 | 0 | 2 | 3.9 | 5.54 | blue is blocked by two reds that can leave |
| 6 | Step aside | move a toy that can't leave yet | 3×3 | 2 | 2 | – | 3 | 1 | 1 | 4.8 | 7.03 | yellow blocks blue's door; step yellow down, then out |
| 7 | Three colours | a third door | 3×4 | 3 | 3 | – | 4 | 1 | 3 | 5.7 | 9.25 | three doors on three sides |
| 8 | Tall brick, wide door | a tall toy leaves sideways through a tall door | 3×4 | 3 (1) | 3 | – | 4 | 1 | 8 | 5.8 | 9.51 | forgiving (8 optimal lines) while teaching door height |
| 9 | The rock | a stump that never moves | 3×4 | 2 (1) | 2 | 1 | 4 | 2 | 1 | 9.9 | 10.56 | only 2 toys, but the rock forces a detour (checked: without it the board is shorter) |
| 10 | Busy pond | 4 toys, 2 long ones | 4×4 | 4 (2) | 3 | – | 5 | 1 | 5 | 6.8 | 12.20 | bigger board, but every step is fairly obvious |
| 11 | Two steps aside | two toys must step aside | 4×4 | 4 (2) | 3 | – | 6 | 2 | 15 | 10.3 | 15.49 | real planning, many ways to win |
| 12 | Big bath | finale: 4 colours + rock | 4×4 | 4 (2) | 4 | 1 | 7 | 3 | 31 | 11.4 | 18.57 | everything together; 31 optimal lines keep it forgiving |

Erez (t106u) kept this ramp: **do not cap the last levels at 5**. Levels 11–12 stay at 6 and 7 min drags.

ASCII boards and one solution per level are in `levels.txt`. The JSON solution is the hint/demo line.
Under the classic ice-slide rule the same boards would have 17–94 % dead-end states in levels 1–9 (L4 and L7 unsolvable). See `levels.json → metrics.slide_rule`.

## 7. Difficulty model (knobs)
`difficulty = 1.0·min_drags + 1.6·setup + 0.7·(colours−1) + 0.35·(toys−1) + 0.5·long_toys + 0.25·(cells−9)/3 + 0.08·toddler_drags + 3·dead_end_ratio − 0.4·min(exits_at_start, 2) + 0.15·branching`
- **Knobs per level template** (`generate.py → TEMPLATES`): board size, toy list (colour:shape), rocks, min-drag range, setup range, how many toys can leave at the start, door length, doors on different sides, "wide door" for tall toys.
- **Board-picking aesthetics:**
  - doors on different sides, never in corners;
  - a bonus for bottom doors (they point at the pond);
  - toys spread out, few optimal lines once past level 4;
  - the solution uses more than one direction;
  - a low toddler-sim count for the same min drags.
- **Rock rule:** a rock is only accepted if removing it makes the board shorter or lets more toys leave at once (no decoration rocks).
- Regenerate: `python3 generate.py` (cached pools in `pools/`, ~10 min cold on 8 cores) → `python3 render.py` → `python3 overview.py`.

## 8. Edge cases
- Two toys can't be dragged at once (multi-touch): the first touch wins and others are ignored until release.
- A drag released between cells snaps to the nearest cell along the path (never back past the start).
- A toy dragged at a wrong door bonks every time (no lock-out). The hint shows after 5 s idle, not after mistakes, so there's no "you did it wrong" pressure.
- Taps during a toy's flight are fine; the board stays live. Level end waits for the last splash.
- Rotating the phone mid-level keeps the board state (same grid; layout recomputed).
- Same-coloured toys are interchangeable (the solver treats them as one kind).
- `prefers-reduced-motion`: no tray slide (crossfade the board contents instead), shorter flight, no bubbles; Hippo keeps face swaps.
- Sound off: everything is still readable (glows, symbols, Hippo's face).

## 9. Accessibility
- **Colour + symbol on every toy and every door:** red ♥ heart, blue drop, yellow ★ star, green leaf. The shapes have different silhouettes, so the game works in greyscale and for red-green colour blindness. The red/green pair also differs a lot in lightness.
- Targets ≥ 64 pt (cells 64–84 pt). A drag starts from anywhere on the toy plus an 8 pt margin.
- Screen-reader labels mirror the voice ("red heart toy", "red heart door").
- No reading, no timers, no fail.

## 10. Rewards and replay
- Per level: toys in the pond and Hippo's yawn hello. Level map stars: always 3 (no strikes; same OPEN QUESTION as the monkey game).
- End of the 12: sticker = a rubber duck (or Hippo with all her toys).
- **Replay:** after level 12, "bonus trays" are drawn from the same generator pools (each level has 30–60 verified alternatives), so replaying a level can give a fresh board of the same difficulty. **PROPOSED; needs Erez's OK.**

## 11. Art requests
| # | Request | Notes |
| --- | --- | --- |
| A1 | Clay toy pieces: 1×1, 2×1 and 1×2 in red/blue/yellow/green, each with an embossed symbol | painted 2026-12-01 — `art/v1/games/hippo/toys/` |
| A2 | Wooden toy tray (9-slice rim + floor tile), door pieces per colour, rock/stump | painted 2026-12-01 — `art/v1/games/hippo/`. **Bank tray** is the default (t111u, delegated pick). Raft art is a dropped alternative. |
| A3 | Hippo "oh no" / sad face (`mouth_sad`, brows down) + a `sad` trigger | **declined** (t106u): use existing `tap` / "oh" face |
| A4 | Hippo "in water" variant: waterline mask + ripple sprite sheet, maybe a splash-in-face reaction | still open; the mockup fakes it with a clip + ripple rings |
| A5 | Splash / droplet sprite sheet, bubbles | splash painted 2026-12-01 — `art/v1/games/hippo/fx/`; bubbles still procedural |
| A6 | Rubber-duck sticker | the end reward; not painted yet |

## 12. Open questions for Erez
1. **Theme OK?** **Yes** (t106u). Bath toys slide out into the pond for Hippo. Approved.
2. **Is the top of the ramp right?** **Keep 6–7 drags** on the last levels (t106u). No cap at 5. Levels 11–12 stay as generated.
3. **Tray placement:** **bank tray** (t111u, Erez delegated the pick). The tray stands on the bank in front of the sky (portrait) or beside Hippo (landscape). A floating raft was explored and dropped; comparison stills and raft art live under `art/v1/games/hippo/alternates/` and `tray/raft/`.
4. **Tap-to-move fallback:** on by default, or only in settings?
5. **Bonus trays** from the generator for replay, yes/no?
6. **Should Hippo get a real sad face (A3)?** **No** (t106u). The existing surprised "oh" (`tap`) is enough for wrong moves.
