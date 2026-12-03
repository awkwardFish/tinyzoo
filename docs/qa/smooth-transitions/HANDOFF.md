# Handoff: `smooth-transitions` (Claude Code → Grok Bot, 2026-12-03)

## Branch state
- `smooth-transitions` @ `9fc017f` (pushed), built on `scene-webp` @ `20ec6e9` (WebP scenery), which is built on `main` @ `5bbcec2`.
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

## Final check pass on `9fc017f`
- Unit tests 150/150, lint, typecheck: pass. Playwright `--project=phone`: **58/58 pass**.
- **`npm run check:layout`: 22 captures match; 2 differ** (390x844, `monkey-L04-4.5s` and `monkey-L12-4.5s`). In each, one balloon sits 7–9 px lower than on main. The 1.5 s and 3.0 s captures match, and so does 844x390. A rerun of just those levels (`npm run check:layout -- --sizes 390x844 --games monkey --levels 1,4,12`) passed once. Round 1 (`00ee77c`) passed every capture. So it's timing-sensitive, and round 2 likely shifted when a balloon spawns relative to the level's start. Suspects: the 150 ms hold before the play screen shows, and the skipped `mk-enter` fade for the game's first screen. **Fix this, or show it's harmless, before deploying.** check:layout must match main.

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
- Timings: `node frames.cjs <url> <label>` (`FAST=1` for 4G). Strips: `node strips.cjs <url> <outdir>`, then `node stack.cjs <outdir> <out.jpg> "<title>"`. Serve a build with `python3 -m http.server <port> -d dist`.
