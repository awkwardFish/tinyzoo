# tinyZoo — Hippo Toy Slide — production clay art

**Date:** 2026-12-01 · Grok Bot · not pushed to GitHub.
**Style:** same soft matte modeling-clay look as the art v1 animals (Toca Boca). Straight-alpha RGBA PNGs, no baked drop shadows, no text.
**Cell size:** 512 px per board cell (enough for 84 pt @3x ≈ 252 px, with headroom). Sprites have a 12 px transparent pad.

Used by the Toy Slide design in `games/hippo-blockout/` (DESIGN.md, SPEC §7.7). Erez (t106u) approved the theme, kept the 6–7-drag finale, and chose Hippo's existing surprised "oh" (`tap`) for wrong moves. Erez (t111u) delegated the tray-placement pick: **the bank tray is the default**. The floating raft is a dropped alternative.

## Colours and symbols
| Colour | Code | Symbol | Files |
| --- | --- | --- | --- |
| red | R | heart | `toys/toy_red_*.png`, `doors/door_red_*` |
| blue | B | drop | `toys/toy_blue_*.png`, `doors/door_blue_*` |
| yellow | Y | star | `toys/toy_yellow_*.png`, `doors/door_yellow_*` |
| green | G | leaf | `toys/toy_green_*.png`, `doors/door_green_*` |

Every colour has every shape the generator can emit (1×1, 2×1, 1×2), even if a given level only uses a subset. The symbol is a slightly raised white clay inlay, large enough to read at phone size and in greyscale.

## File list and sizes

### Toys — `toys/`
| File | Size (px) |
| --- | --- |
| `toy_{red,blue,yellow,green}_1x1.png` | 512×512 |
| `toy_{red,blue,yellow,green}_2x1.png` | 1024×512 |
| `toy_{red,blue,yellow,green}_1x2.png` | 512×1024 |

Contact sheet: `contact-toys.png` (also `.jpg`).

### Doors — `doors/`
South-facing doors were painted. N/E/W start as 90°/180° rotations of south, then are relit so the highlight stays on the upper-left (matching the hippo and the toys).

| File | Size (px) | Use |
| --- | --- | --- |
| `door_{colour}_1_s.png` | 512×240 | 1-cell door, south |
| `door_{colour}_2_s.png` | 1024×240 | 2-cell door, south |
| `door_{colour}_{1,2}_{n,e,w}.png` | same canvas, rotated + relit | north / east / west |

Scale uniformly into the rim slot (along-rim ≈ 0.90 × length × cell, thickness ≤ 0.55 × cell). One symbol per door, even on 2-cell doors.

### Rock and splash
| File | Size (px) |
| --- | --- |
| `rock.png` | 512×512 |
| `fx/splash.png` | 1024×1024 |

The splash is a single clay-water crown (scale + fade for the landing). Bubbles in the mockup stay procedural. A doors/rock/splash sheet is at `contact-doors-rock-splash.png`.

### Trays — `tray/bank/` (default) and `tray/raft/` (dropped alternative)
The **bank** tray is what the game uses. Both folders have a 9-slice plus pre-assembled boards for 3×3, 3×4 and 4×4 (the three sizes the 12 levels use). Prefer the assembled PNGs.

| File | Bank (px) | Raft (px) |
| --- | --- | --- |
| `assembled_3x3.png` | 1945×1945 | 2148×2220 |
| `assembled_3x4.png` | 1945×2457 | 2148×2732 |
| `assembled_4x4.png` | 2457×2457 | 2660×2732 |
| `floor_4x4.png` | 2048×2048 | 2048×2048 |
| `floor_light.png` / `floor_dark.png` | 512×512 | 512×512 |
| `corner_{nw,ne,sw,se}.png` | ~186×197 | ~297×304 |
| `edge_{n,e,s,w}.png` | rim × 2048 | rim × 2048 |
| `slice.json` | rim sizes in px, cell = 512 | same |

Assembled PNGs include a 20 px transparent pad. `slice.json → rim_px` is the rim thickness in production pixels (already scaled to cell=512). Floor origin in an assembled image is `(20 + rim_px.w, 20 + rim_px.n)`.

Prefer `assembled_WxH.png` for the three official sizes. The 4×4 assembled trays are the photographed pieces. 3×3 and 3×4 are cropped (not stretched) from the same 4×4 parts so the rim-floor lip stays on the checker grid. Use the 9-slice (corners + edges + a crop of `floor_4x4.png`) only if a bonus tray needs another size — crop edges to length when you can, don't scale a 4-cell edge down.

### Alternates (dropped raft)
Bank-vs-raft comparison stills and individual frames live in `alternates/` (not used by the game):
- `alternates/compare-bank-vs-raft-portrait.png` — side-by-side, 390×844 framing @3x.
- `alternates/compare-bank-vs-raft-landscape.png` — stacked, 844×390 framing @3x.
- Individual frames: `alternates/compare-{bank,raft}-{portrait,landscape}.png` (+ `.jpg`).

## Mockups
Re-rendered with this art, bank tray. Portrait framing keeps Hippo's head in the pond, clearly below the tray:
- `games/hippo-blockout/mockup/hippo-toyslide-mockup-portrait-390x844.mp4`
- `games/hippo-blockout/mockup/hippo-toyslide-mockup-landscape-844x390.mp4`

`mock.html` draws these PNGs (serve `rive-tools/www` on :8765, then `node record.js W H outdir bank`).

## How to place a sprite
- Toy: draw in the cell (or 2 cells) with a ~6% inset so the rounded clay doesn't kiss the rim.
- Door: sit it on the rim, slightly protruding (~40–58% of its thickness past the inner floor edge).
- Rock: one cell, ~10% inset.
- Lighting is authored as soft daylight from the upper left, matching the hippo.

## Limits
- **Assembled trays:** 3×3 and 3×4 are cropped from the 4×4 photograph (no stretched edges). A first build should use `assembled_WxH.png`. Inner floor corners on the cropped sizes are slightly squarer than the photographed 4×4 (which has a rounded wood lip).
- **Door lighting:** N/E/W are rotations of the painted south door, then relit with a soft upper-left gradient so the highlight is not stuck on the wrong side. Relief on the symbol is rotated with the door, so a few beads of the original sculpted light remain; fine at phone size. Unique painted orientations can wait.
- **Raft** is a dropped alternative (t111u). Its 9-slice and assembled PNGs remain under `tray/raft/` if we ever want them.
- Not painted yet: rubber-duck sticker (A6), Hippo waterline/ripple overlay (A4), bubble sprites (A5, still procedural). A sad face (A3) was declined.

## Rebuild
Raw generations and the key/9-slice scripts live in `art/v1/work/games-hippo/` (`process.py`, `fix_and_compose.py`). Production output is only the files in this folder.
