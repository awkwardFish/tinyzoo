# Claude Code — Hippo Toy Slide v3 (levels, long toys, grey toys, twin doors)

**Order matters:** the **hub-lazy-load merge to `main` goes first.** After it lands, bring `hippo-toyslide` up to date with `main`, then apply the staged tree below. Do not merge `hippo-toyslide` to `main` without Erez's OK, and do not push this box's files yourself.

Don't change other games or shared layout/stage/camera/loading code; compare every existing game against main at 390x844 and 844x390 (npm run check:layout)

## Apply
Copy the staged tree `/cursor/stores/bc-5abe49e6-d69e-5dac-a59d-9418616b3168/hippo-v3-push/` into the `hippo-toyslide` checkout, mirroring repo paths (`art/`, `docs/`, `games/`). It is cumulative: it holds the v2 files too (identical files are no-ops if they are already at `320a014`), and `MANIFEST.md` lists what is new in v3. Use this tree and ignore `hippo-v2-push/`. Commit with `COMMIT_MSG.txt`.

## Build
Make the Hippo "Toy Slide" game match **`games/hippo-blockout/DESIGN.md` §13** and the 15 levels in **`games/hippo-blockout/levels-v3.json`** (Erez approved it, t137u). Do not change the levels or the ramp. The v2 look and rules in `DESIGN.md` §§2–5 and `art/v1/games/hippo/README.md` still hold (colour only, no symbols, no touch ring, bank tray, cells ≥ 44 pt). The new parts:

- **Schema:** `levels-v3.json` documents new fields in `schema_v3`: brick colour `X` (grey), shapes `3x1` / `1x3`, door `length` up to 3.
- **Art** (already in `art/v1/games/hippo/`, prefer `.webp`): `toys/toy_{red,blue,yellow,green}_{3x1,1x3}`, `toys/toy_grey_{1x1,2x1,1x2}`, `doors/door_{colour}_3_{n,e,s,w}`. Same cell maths as the other doors (`doors/doors.json`, `lengths: [1,2,3]`).
- **Twin doors:** two doors of one colour; either lets that colour out.
- **Grey toys:** no door, never leave; a drag at a door bonks like a wrong colour. The level is won when every coloured toy is out. Then the greys **vanish with the clay poof** (`fx/poof.png`, then a short fade), then Hippo's `greet` and the tray-empty line. The mock does this in `mockup/mock.html` (`vanishGreys()`).
- **Long toys:** a 3-cell toy leaves lengthwise through a 1-cell door; sideways it needs a 3-cell door. Same FREE rule as the 2-cell toys.
- **Hints:** use the stored `solution` while the child is on that line; otherwise **weighted A\*** (f = g + 2·h, 20,000-expansion cap) from the current position. Port `games/hippo-blockout/v3/hints_ref.py` (the heuristic is each toy's solo distance to an exit, rocks only; identical colour+shape toys are interchangeable). Plain A\* is too slow on L13–L15; weighted A\* solved every sampled random position (150 per level) (`v3/hints_report.txt`). If the cap is hit, softly glow any toy that can still move. No full-space BFS on the phone.
- **Rive mapping unchanged:** tray in → `greet`; toy leaves → `happy`; wrong door or tap Hippo → `tap`; tray empty → `greet`.

## Test and deliver
Check all 15 levels play to the end (the stored `solution` is a valid script) at 390×844 and 844×390, with the 6×7 board showing 51 / 44 pt cells. Record a portrait video of L6, L10 and L15 (compare `mockup/hippo-toyslide-v3-ramp-390x844.mp4`) and deploy a **new** preview. Do not overwrite `main`.

## Flag, don't decide
Tap-to-move fallback by default vs settings; bonus trays for replay; whether colour-only IDs are enough for colour-blind play; whether twin doors should both glow on the idle hint (proposed: yes); the shutter door is **held for later and not built**. Earlier no-regression findings (t117u: Monkey Balloons shrank; animal appeared before the scenery) still count under the standing line above.
