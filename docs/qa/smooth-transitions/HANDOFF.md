# Handoff: `smooth-transitions` (Claude Code → Grok Bot, 2026-12-03)

## Branch state
- `smooth-transitions`: round 2 (`9fc017f`), the handoff notes (`d4068c9`), then a check:layout clock fix. Built on `scene-webp` @ `20ec6e9` (WebP scenery), which is built on `main` @ `5bbcec2`.
- Commits: `6272ab4` ready-gated screen switches + preloading · `c6f27ef` canvas-lite Rive runtime (separate, droppable) · `00ee77c` check:layout installs main's own packages · `9fc017f` round 2 (instant switches).
- **Not merged, and round 2 is not deployed.** The preview at https://preview--tinyzoo-1364.netlify.app is still round 1 (`00ee77c`, deploy `6b10b8c9…`).

## Round 2 (Erez: "even 0.5 s is noticeable"): done in `9fc017f`
1. The zoo's animals no longer show over the next screen. Each `.screen` has `isolation: isolate`, and the old screen is removed before the fade starts.
2. The hippo board no longer slides in late: the first tray of a visit is placed directly (later trays still slide).
3. No stacked waits: `ctx.go(route, { hold: 150 })` runs the animal's tap reaction while the next screen prepares (it was a 420 ms wait first). The fade is 100 ms.
4. The Play button "morph" was the idle hint hand being hidden at the tap. The hand and sparkles are now cleared when the next screen shows.
5. The 404 for `/assets/sky-portrait-*.jpg`: no current build references it. It comes from a page (or the home-screen app) opened before a newer deploy, still running old code that asks for files the new deploy no longer has. It's harmless; a reload fixes it. `public/sw.js` now serves the cached copy when a hashed `/assets/` file 404s.

## Numbers: tap → complete screen, 390x844, fresh visit, about 3 s on each screen
| Step | fast 4G, round 1 | **fast 4G, round 2** | Slow 4G, round 2 |
|---|---:|---:|---:|
| Play → zoo | 0.20 s | **0.19 s** | 0.17 s |
| zoo → elephant | 0.51 s | **0.21 s** | 10.2 s (loader 9.1 s, download-bound) |
| zoo → monkey map | 0.47 s | **0.20 s** | 10.7 s (loader 9.6 s, download-bound) |
| monkey level changes | 0.02–0.05 s | **0.02–0.05 s** | 0.02–0.06 s |
| zoo → hippo | 0.52 s | **0.21 s** | 2.0 s |
| back to the zoo | 0.06–0.07 s | **0.06–0.07 s** | 0.07–0.09 s |

No half-drawn frames anywhere. The 0.2 s for opening a game is the 150 ms tap reaction plus about 50 ms. Frame strips (10 fps from each tap): `transitions-before.jpg` (round 1) and `transitions-after.jpg` (round 2) in this folder.

## Layout check: the two balloon diffs

The game was not late. `page.clock.install()` does not stop the clock: `performance.now()` and timers keep moving with wall time, and `runFor` adds more on top. The check waits on files and takes a screenshot at 1.5 s and at 3.0 s before the 4.5 s capture, and that wall time counted as game time. The two builds don't spend the same amount (different bundles, and whichever side the machine gets to a little later). A balloon rises at about 1/11 of the field per second, so about 100 ms is about 7 px. The 1.5 s capture has no earlier screenshot, so it matches. The 3.0 s capture has one, usually still inside the 6 px balloon tolerance. The 4.5 s capture has both, which is enough to put one balloon 7–9 px off, or to cross the 3 s hint and add `show-ripple` on one side only. The check puts the class in the element key, so that reads as a different element.

The 150 ms hold and the skipped `mk-enter` fade do not move the balloons. With the clock actually paused, main and this branch match on v3 L4 and v3 L12 (v4 level 7), at 390×844 and at 844×390:

- Level click to `data-ready`: 2912 ms on both.
- Spawns, relative to ready. L4: −12, −12, +15, +1855 ms. L12: −12, −12, +14 or +15, +2014 or +2015 ms.
- Balloon `data-y` at 1.5 s, 3.0 s and 4.5 s: the same to 0.001.

The level is already on screen when it is clicked. Play begins 2.9 s of page time later on both sides, and the first balloons spawn in that same turn.

Fix, in `scripts/compare-games.mjs` only. Game code is unchanged. `pauseAt` right after `install`, so only `runFor` moves the clock. A paused clock also does not decode images or fire the 150 ms switch timer, so a wait that has not succeeded yet steps one frame and then keeps waiting on the wall clock. Thresholds are unchanged. `docs/qa/**` is ignored by eslint, the same way `scripts/**` already is: the handoff scripts are plain Node and were failing `npm run lint`. `frames.cjs` reads `CHROME_PATH` and loads Playwright from this repo.

Pictures in this folder:

- `layout-before-844x390-monkey-L04-4.5s.png` — the old check, unforced, from the first full run here. The guide balloon has the hint ripple on the branch only, and sits about 2 px lower.
- `layout-before-390x844-monkey-L04-4.5s.png` and `layout-before-390x844-monkey-L12-4.5s.png` — the old check again, with 60 ms of extra wall time on the branch after each snapshot. That is the same clock bug. On this machine those two captures passed 10 targeted runs when both sides were equally fast, so the 7–9 px case had to be forced. The branch clock ran ahead, so the balloon is higher, not lower: 6 px on L4 (515.3 → 509.2) and 8 px on L12 (243.2 → 234.8). The 1.5 s captures still matched.
- `layout-after-*.png` — the same three captures with the paused clock. They match.

## Checks after the fix
- Unit tests 150/150, lint, typecheck: pass.
- Playwright `--project=phone`: **58/58**. First run, 44 passed and 14 video tests failed before the browser opened, because this machine had no Playwright ffmpeg. After `npx playwright install ffmpeg`, those 14 passed.
- `npm run check:layout`, three times in a row: each exited 0, "All games match main", no DIFF line. 44 result lines each (matching captures, the v4 map, and the retired v3 levels).

## Timings remeasured (this build, fast 4G, 390×844, fresh visit)
`halfShown` was 0.00 on every step: no half-drawn frame.

| Step | round 2 | remeasured |
|---|---:|---:|
| Play → zoo | 0.19 s | 0.12 s |
| zoo → elephant | 0.21 s | 0.19 s |
| zoo → monkey map | 0.20 s | 0.19 s |
| monkey level changes | 0.02–0.05 s | 0.04–0.08 s |
| zoo → hippo | 0.21 s | 0.31 s |
| back to the zoo | 0.06–0.07 s | 0.04–0.10 s |

Same shape as round 2. Opening a game is still about 0.2 s, the 150 ms tap reaction plus a little. Hippo was 0.31 s on this machine. Level changes stayed under a tenth of a second. Nothing moved back toward the round 1 half-second.

## Flag, don't decide (still open)
1. canvas-lite (`c6f27ef`): all nine rig files draw identically on their first frame; it can be dropped on its own.
2. Main's zoo pens are 1.5% smaller than the painting's spots (main measures them during its old 0.985 zoom-in). Reproduced exactly via `.hub-screen.preparing { transform: scale(0.985) }`.
3. The monkey rig downloads twice: `monkey.riv` in the zoo, `monkey-v4.riv` in the game (2.7 MB).
4. Slow 4G first open of elephant and the monkey map is about 10 s, behind the soft loader (download-bound).
5. The zoo preloads all three games (about 4 MB) unless the phone asks to save data.
6. The very first page load shows the page background until the title is ready (0.85 s on fast 4G, 5.5 s on Slow 4G). An inline splash could cover it.
7. Monkey v3 L1's hello wave still plays before its balloons; it's kept, because v3 L1 must stay unchanged.

## Other open items
- **Monkey v4 is merged to `main` (`5bbcec2`) but not live:** Netlify returned "Account credit usage exceeded" for production deploys. After adding credits, deploy main and check that the live site loads the hub, monkey L1, hippo and elephant.
- `scene-webp` @ `20ec6e9`: preview delivered, not merged.

## How to run things
- Netlify: token in `~/.tinyzoo-netlify.env`; source it silently. Previews are draft deploys with `?draft=true&branch=preview`, which serve at the fixed home-screen address. Check the response's `error` field.
- e2e: `E2E_ARTIFACTS=<dir> CHROME_PATH=<chrome> npx playwright test --project=phone`.
- Timings: `CHROME_PATH=<chrome> node frames.cjs <url> <label>` (`FAST=1` for 4G). Strips: `node strips.cjs <url> <outdir>`, then `node stack.cjs <outdir> <out.jpg> "<title>"`. Serve a build with `python3 -m http.server <port> -d dist`.
