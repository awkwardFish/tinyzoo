On branch `scene-webp`, made from the latest `main` (the hub work and, once merged, Monkey Balloons v4 are on main). Do not merge to `main`. Do not open a PR.

Grok Bot has delivered art request 9: lighter WebP copies of the layered scene layers. The files are in this drop, already at repo paths under `art/v1/scenes/<scene>/*.webp`. Copy them onto the branch next to the existing PNG/JPG masters. Do not replace, resize or edit the masters. Same pixel size and alpha as the masters.

## What landed

- `far.webp`, `mid.webp`, `fg-left.webp`, `fg-right.webp`, `sky-portrait.webp`, `sky-landscape.webp` for every scene already in the repo: elephant, monkey, hippo, hub, giraffe, lion, panda, penguin, turtle.
- Settings: skies q90; cutouts q90 / alpha_quality 92, method 6, exact. See `MANIFEST.md` in this drop for checksums and the size table.
- Per-scene payload (one sky + far + mid + both fg), portrait:

| Scene | PNG/JPG | WebP |
|---|---:|---:|
| elephant | 4.71 MB | 0.51 MB |
| monkey | 4.51 MB | 0.59 MB |
| hippo | 6.81 MB | 0.89 MB |
| hub | 4.01 MB | 0.43 MB |

At Chrome Slow 4G (180 KB/s) the elephant scene alone should fall from about 27 s to about 3 s.

- No resized / suffix variants. Full-resolution WebPs already meet the ~1 MB/scene budget.
- `art/v1/scenes/monkey-finale/` is also in this drop (lossy WebPs of the tree parts, plus an updated README). Add it only if `art/v1/scenes/monkey-finale/` with its PNG masters and `layout.json` is already on main; otherwise leave it out and tell me.

## Code

Switch scene loads to the WebP files. The loader is `src/ui/layeredScene.ts` (`import.meta.glob` of `sky-portrait.jpg`, `sky-landscape.jpg`, `far.png`, `mid.png`, `fg-left.png`, `fg-right.png`, and the `preloadScene` name list). Point those at the `.webp` siblings.

PNG/JPG fallback only if needed (for example a build or test that cannot read WebP). Current phones that run the game can decode WebP. Do not download both the WebP and the master on a normal load — that would cancel the win. Keep loading only the sky for the current orientation, and only the scene that is about to show.

Today only `monkey` and `elephant` are in the glob. Leave that as it is unless a game already draws another scene. Still commit the WebPs for hub, hippo and the later animals so they are ready. Do not change any game's layout, and do not load hippo or hub meadow layers from this work if the game is not already using them.

Mark request 9 as delivered in `docs/art-requests.md`.

## Checks and preview

Don't change other games or shared layout/stage/camera/loading code; compare every existing game against main at 390x844 and 844x390 (npm run check:layout)
(The one allowed exception: pointing `src/ui/layeredScene.ts` at the `.webp` files. Nothing else in shared loading code.)


- Run `npm run check:layout` against `main` at 390×844 and 844×390. It must pass. The animal and scenery must still fade in together.
- Re-measure fresh Slow 4G open times the same way as before (title, hub with every animal showing, tap elephant → game shown, open site → elephant game, and the monkey equivalents). Send the before/after table against main (the live site).
- Redeploy a preview (draft, not the live site). Send the link and the commit. Do not merge to `main`.
