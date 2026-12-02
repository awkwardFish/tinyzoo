# tinyZoo — Hippo Toy Slide — production clay art

**Date:** 2026-12-02 · Grok Bot · not pushed to GitHub.
**Style:** same soft matte modeling-clay look as the art v1 animals (Toca Boca). Straight-alpha RGBA PNGs, no baked drop shadows, no text.
**Cell size:** 512 px per board cell (enough for 84 pt @3x ≈ 252 px, with headroom). Sprites have a 12 px transparent pad.

Used by the Toy Slide design in `games/hippo-blockout/` (DESIGN.md, SPEC §7.7). Erez (t106u) approved the theme, kept the 6–7-drag finale, and chose Hippo's existing surprised "oh" (`tap`) for wrong moves. Erez (t111u) delegated the tray-placement pick: **the bank tray is the default**. The floating raft is a dropped alternative.

## Colours (no symbols)
Colour alone identifies toys and doors (t120u, approved t120s858). There are no hearts, drops, stars or leaves on the bricks or the doors. We rely on distinct hues plus a shape-safe palette (red and green also differ in lightness; blue is a cyan-blue, yellow is a strong gold). Whether that is enough for colour-blind play is an open question (DESIGN.md §12.7).

| Colour | Code | Approx. RGB | Files |
| --- | --- | --- | --- |
| red | R | 230, 65, 46 | `toys/toy_red_*.png`, `doors/door_red_*` |
| blue | B | 74, 174, 223 | `toys/toy_blue_*.png`, `doors/door_blue_*` |
| yellow | Y | 242, 186, 38 | `toys/toy_yellow_*.png`, `doors/door_yellow_*` |
| green | G | 111, 168, 59 | `toys/toy_green_*.png`, `doors/door_green_*` |

Every colour has every shape the generator can emit (1×1, 2×1, 1×2), even if a given level only uses a subset. Toys are chunky Duplo-style clay bricks: one soft stud per cell, rounded clay edges, almost top-down so they sit on the board, no logo. Symbol-era toys are in `alternates/toys-v1-symbols/`.

## File list and sizes

### Toys — `toys/`
| File | Size (px) |
| --- | --- |
| `toy_{red,blue,yellow,green}_1x1.png` | 512×512 |
| `toy_{red,blue,yellow,green}_2x1.png` | 1024×512 |
| `toy_{red,blue,yellow,green}_1x2.png` | 512×1024 |
| `toy_{red,blue,yellow,green}_3x1.png` (v3) | 1536×512 — long toy; seamless, built from the 2×1 (studs at 330 / 768 / 1206) |
| `toy_{red,blue,yellow,green}_1x3.png` (v3) | 512×1536 |
| `toy_grey_{1x1,2x1,1x2}.png` (v3) | grey pebble toys: no door, never leave, vanish with a poof at the end of the level |

Contact sheets: `contact-toys.png` (also `.jpg`) and, for the v3 long and grey bricks, `contact-toys-v3.jpg`. Stills at phone scale: `qa-long-bricks-3cell-doors-6x7.jpg`.

### Doors — `doors/` (v4, chunky rim frames — t121u / t122u)
v4 doors are **openings built into the tray's wooden rim**, not standalone arches or mini football goals. Each production PNG is a **chunky clay frame** in one uniform, saturated colour (the same hue as the matching brick) with a **darker opaque inner opening**, so it reads as a doorway. Clean clay shading only (a soft highlight on top, a slight shade below) — no wood-grain stains, texture noise, or semi-transparency. No symbols. Do **not** punch the opening through to grass; a grey-green strip does not read as a door at phone size.

The frame is clearly bigger and brighter than the wooden rim: a modest **pride** hangs off the outer edge, and a symmetric **overhang** sits on neighbouring rim wood only. The inner edge is flush with the floor/cell join. Nothing overlaps playable cells.

**Snap to the cell span, not to the middle of the side.** Doors sit wherever the level places them (`start` + `length` in `levels.json`). The opening is centred on cells `[start, start+length)` of that row or column so a brick lines up cleanly (t122u).

South is authored at art resolution; N/E/W are rotations (with the e/w swap so the inner edge is right of west and left of east), then gently relit so the highlight stays on top, then scaled to that side's `rim_px + pride`. Earlier styles: v3 insert+symbol in `alternates/doors-v3-insert-symbol/`; v2 football-goal archways in `alternates/doors-v2-archway/`; v1 plaques in `alternates/doors-v1/`. Contact: `contact-doors-v4.png`. Review stills: `qa-doors-v4-closeup.jpg` and a 1× 6×7 phone frame `qa-doors-v4-phone-6x7-390x844.jpg`.

| File | Size (px) | Use |
| --- | --- | --- |
| `door_{colour}_1_s.png` (+ `.webp`) | 624×216 | 1-cell south (cell + 2×56 overhang, rim.s 172 + 44 pride) |
| `door_{colour}_2_s.png` (+ `.webp`) | 1136×216 | 2-cell south |
| `door_{colour}_3_s.png` (+ `.webp`) (v3) | 1648×216 | 3-cell south, for 3×1 / 1×3 toys going sideways |
| `door_{colour}_{1,2,3}_{n,e,w}.png` (+ `.webp`) | along = length×512+2×56; thick = rim_px[side]+44 | rotated + relit + scaled |
| `doors/doors.json` | — | placement anchors (version 4) |

**Place.** `rim_px` is `{n:197, e:183, s:172, w:186}`, pad 20 (outer transparent margin of the assembled tray, not a gap between rim and cells), cell 512. Overhang 56 px each side, pride 44 px, opening inset 20 px from the cell edges, sill 0.50 of (rim + pride). Floor origin = `(20 + rim_px.w, 20 + rim_px.n)`. Place the sprite so the inner edge is flush with that join and the cell-span mapping is `origin + start×cell − overhang`. Toys slide out through the opening and vanish. While a brick is being dragged, pulse a soft colour glow on its matching door (not a white ring).

The blank `assembled_WxH` trays stay doorless (door positions are per-level). Overlay at runtime — do not bake a level's doors into the shared assemblies, and do not punch the tray to grass.

### Rock, splash (alternate) and exit poof
| File | Size (px) |
| --- | --- |
| `rock.png` / `.webp` | 512×512 |
| `fx/poof.png` / `.webp` | 2048×512 (4 × 512 clay sparkle frames) |
| `fx/splash.png` | 1024×1024 — v1 landing crown; **not used in v2** (exit is slide-out-and-vanish). Keep / copy under `alternates/`. |

The v2 exit is a slide through the door, a clip at the opening, and a short poof. Bubbles at tray-clear stay procedural. A doors/rock/splash sheet (v1) is at `contact-doors-rock-splash.png`.

### Trays — `tray/bank/` (default) and `tray/raft/` (dropped alternative)
The **bank** tray is what the game uses. Both folders have a 9-slice. Bank also has pre-assembled boards for every size the v2 levels use (3×3 through 6×7), plus 7×5 / 7×6 if needed later. Prefer the assembled PNGs. The floor is a cream Duplo/Lego **baseplate** (`floor_baseplate.png`, a seamless 512 cell with a low, flat, lower-contrast stud dead-centred in the cell so brick studs stay primary). Large assemblies are seamless 9-slice (start/end edge blend, not stretch; wood-only seam blend). The old cream checker tiles are in `alternates/floor-v1-checker/`.

| File | Bank (px) | Raft (px) |
| --- | --- | --- |
| `assembled_3x3.png` | 1945×1945 | 2148×2220 |
| `assembled_3x4.png` | 1945×2457 | 2148×2732 |
| `assembled_4x4.png` | 2457×2457 | 2660×2732 |
| `assembled_5x5.png` | 2969×2969 | — |
| `assembled_5x6.png` | 2969×3481 | — |
| `assembled_6x5.png` | 3481×2969 | — |
| `assembled_6x6.png` | 3481×3481 | — |
| `assembled_6x7.png` | 3481×3993 | — |
| `assembled_7x5.png` | 3993×2969 | — (not used; landscape < 44 pt) |
| `assembled_7x6.png` | 3993×3481 | — (not used; landscape < 44 pt) |
| `floor_baseplate.png` | 512×512 | — (bank only; production floor) |
| `floor_baseplate_4x4.png` | 2048×2048 | — |
| `floor_4x4.png` | 2048×2048 | 2048×2048 (bank is now a baseplate tile) |
| `floor_light.png` / `floor_dark.png` | 512×512 | 512×512 |
| `corner_{nw,ne,sw,se}.png` | ~186×197 | ~297×304 |
| `edge_{n,e,s,w}.png` | rim × 2048 | rim × 2048 |
| `slice.json` | rim sizes in px, cell = 512 | same |

Assembled PNGs include a 20 px transparent pad. `slice.json → rim_px` is the rim thickness in production pixels (already scaled to cell=512). Floor origin in an assembled image is `(20 + rim_px.w, 20 + rim_px.n)`. Each assembled file has a sibling `.webp` (q82 / alpha 85).

Prefer `assembled_WxH.png`. The 4×4 assembled trays are the photographed pieces. 3×3 and 3×4 are cropped (not stretched) from the same 4×4 parts. 5×5–7×6 are 9-sliced from those parts with blended joins. A faint floor tone shift can remain at the 4-cell tile join if you zoom the PNG; it is acceptable at phone size.

### Alternates (dropped raft)
Bank-vs-raft comparison stills and individual frames live in `alternates/` (not used by the game):
- `alternates/compare-bank-vs-raft-portrait.png` — side-by-side, 390×844 framing @3x.
- `alternates/compare-bank-vs-raft-landscape.png` — stacked, 844×390 framing @3x.
- Individual frames: `alternates/compare-{bank,raft}-{portrait,landscape}.png` (+ `.jpg`).

## Mockups
v2 mockups (bank tray, toy-sized doors, slide-out-and-vanish on mid L8 and hard L15):
- `games/hippo-blockout/mockup/hippo-toyslide-v2-mockup-portrait-390x844.mp4`
- `games/hippo-blockout/mockup/hippo-toyslide-v2-mockup-landscape-844x390.mp4`

v1 splash/arc mockups are kept beside them as `hippo-toyslide-mockup-portrait-390x844.mp4` / `…-landscape-844x390.mp4`.

`mock.html` draws these PNGs (serve `rive-tools/www` on :8765, then `node record.js W H outdir bank`). Cell sizes at 390×844 / 844×390: 3×3 84/84, 3×4 83/72, 4×4 77/71, 5×5 63/58, 5×6 58/51, 6×6 54/50, 6×7 51/44.

## How to place a sprite
- Toy: draw in the cell (or 2 cells) with a ~6% inset so the rounded clay doesn't kiss the rim.
- Door (v4): overlay the chunky coloured frame sprite (`doors.json`) on the rim, snapped to the exact cell span (`start` + `length`), inner edge flush with the cell join, pride hanging outside the rim. Do not punch through to grass. Do not draw over playable cells.
- Rock: one cell, ~10% inset.
- Lighting is authored as soft daylight from the upper left, matching the hippo.

### Sticker — `sticker/` (art request 10)
Reward sticker for clearing tray 15, in the same die-cut style as `src/assets/characters/*.webp`.

| File | Size (px) | Bytes |
| --- | --- | --- |
| `sticker/rubber-duck.png` | 651×768 | 362,917 |
| `sticker/rubber-duck.webp` | 651×768 | 40,026 (q90) |

Classic yellow rubber duck, 3/4 view, soft matte clay, blush, open beak, single crest (not teddy ears). Soft tan ground oval, ~6–8 px transparent pad, straight-alpha RGBA. Height matches the character stickers (768 px); width is in the same family (those range ~458–744). Prefer the WebP in the game; the PNG is the master.

### Waterline and ripples — `fx/` (art request 9)
A clay waterline overlay and a 4-frame ripple sheet, plus anchors in `fx/waterline.json`.

| File | Size (px) | Notes |
| --- | --- | --- |
| `fx/waterline.png` / `.webp` | 2048×512 | horizontal strip, transparent above the lip |
| `fx/ripples.png` / `.webp` | 2048×512 | 4 frames × 512, left → right |
| `fx/waterline.json` | — | lip + ripple anchors |

**Waterline placement.** `lip_y` is **160** — that row is the *top edge* of the water (the brighter meniscus highlight sits just below it). Map `lip_y` to the screen waterline (`layout.hippo.waterline` = artboard y 880, parts-canvas y 720, parts offset 160). Center on hippo.cx (artboard x ≈ 750). Recommended drawn width ≈ 1.15 × hippo.w; height follows the 2048×512 aspect. Keep the existing ~24% fade on the rig below y 880. This overlay sits at the waterline, in front of the faded body. v2 no longer bobs toys in the pond in front of it. Do not treat the brightest highlight as the lip — that sits a few pixels below and will cover her snout if you align to it.

**Ripples.** Horizontal strip of 4 frames (512×512). The centre of each frame is the ring centre. Place at `(hippo.cx, waterline)`. Draw as a **flat ellipse**: width ≈ 0.74 × hippo.w, height ≈ 0.20 × that width (a circle or a tall oval covers her face). Play frames 0–3 at about 8 fps, or spawn one cycle when she greets / a toy lands.

### WebP copies of trays and toys (art request 11)
Every PNG under `toys/` and `tray/bank/` has a sibling `.webp` (PIL, quality 82, alpha_quality 85, method 6, exact=True, alpha kept). 26 pairs.

| Set | PNG | WebP | Saved |
| --- | --- | --- | --- |
| Toys (12) | 4.66 MB | 0.18 MB | 4.48 MB (96.1%) |
| Bank tray (14, assembled + 9-slice) | 7.90 MB | 0.37 MB | 7.53 MB (95.3%) |
| **Total** | **12,559,955 B (12.56 MB)** | **555,952 B (0.56 MB)** | **12,004,003 B (12.00 MB, 95.6%)** |

Phone-3x QA (cell 84 pt × 3 = 252 px): yellow 1×1 max/mean abs diff 39 / 1.59; tray cell 13 / 0.82 — no visible loss, so q82 is kept. The game currently `import.meta.glob`s the PNGs and can switch to the WebPs when it opens this set. Doors, FX and rock now also have WebP siblings (doors q90). Prefer WebP in the game; PNG is the master.

A full per-file table is in `art/v1/work/games-hippo/debug/webp-size-report.json`.

### Seam fix on assembled trays (art request 12)
The photographed 4×4 9-slice left a faint vertical join at `x = W − pad − rim_e` (floor / `corner_ne` edge) and a small transparent nick at the inner top-right corner. On 4×4 the nick was open to the exterior through a 1 px gap, so a first interior-hole inpaint missed it. Unconstrained blending also smeared the inner lip.

The production `assembled_{3x3,3x4,4x4}.png` (and their WebPs) are now closed with a 5×5 morph, TELEA-inpainted, then wood-grain blended with clearance from the inner lip. Originals are backed up at `art/v1/work/games-hippo/refs/trays-before/`.

### QA stills
- `qa-doors-v4-closeup.jpg` — L8 close-up of the north yellow 1-cell door (start 2) and the south red 2-cell door (start 1), snapped to their cell spans.
- `qa-doors-v4-phone-6x7-390x844.jpg` — L15 at 1× on a 390×844 frame, for affordance at the smallest cell size (51 pt).
- `qa-waterline-before-after.jpg` — fade + CSS rings vs clay waterline + ripples, portrait pond framing.
- `qa-seam-before-after.jpg` — 4×4 and 3×3 NE corner, before vs after, on magenta.
- `contact-toys.png` — symbol-free Duplo bricks, all colours and sizes.
- `contact-doors-v4.png` — chunky colour-only doors.

## Limits
- **Assembled trays:** 3×3 and 3×4 are cropped from the 4×4 photograph (no stretched edges). A first build should use `assembled_WxH.png`. Inner floor corners on the cropped sizes are slightly squarer than the photographed 4×4 (which has a rounded wood lip). After the seam fix, the filled 4×4 inner-NE nick is a soft patch rather than a hole — fine at phone size, visible if you zoom the PNG. The 3×3/3×4 inner floor corner stays a slightly hard right angle meeting the round rim.
- **Door lighting:** N/E/W are rotations of the south-authored door, then gently relit so the highlight sits on top and a slight shade sits below. Unique painted orientations can wait.
- **Doors, FX and rock** have WebP copies. Use v4 chunky rim-frame doors (`doors.json`); do not punch to grass; do not use v3 insert+symbol, v2 512×512 archways or v1 240 px plaques.
- **Large assembled trays:** 5–7 cell edges are a start-copy + end-copy crossfade (never a stretched 4-cell edge). A slight floor tone shift can remain at a 4-cell tile join at PNG zoom; fine on a phone.
- **Waterline** is a generic horizontal strip, not a body-silhouette meniscus that wraps her chest. Draw it as a flat band at the waterline.
- **Ripple frames** are similar sizes (not a strong small → large progression). Some frames have a slightly ragged outer stroke. Always draw them as a flat ellipse (height ≈ 0.20 × width) or they sit on her face.
- **Sticker** is 651×768, in family with the 458–744 × 768 character stickers, not an exact 744×768 clone of Hippo's usual sticker.
- **Raft** is a dropped alternative (t111u). Its 9-slice and assembled PNGs remain under `tray/raft/` if we ever want them. Raft files were not WebP'd.
- Bubble sprites (A5) are still procedural. A sad face (A3) was declined.

## Rebuild
Raw generations and the key/9-slice scripts live in `art/v1/work/games-hippo/` (`process.py`, `fix_and_compose.py`, `art_requests_9_12.py`). Production output is only the files in this folder. v2 doors, poof, large trays and WebP copies are not pushed from this box; they are staged for the GitHub agent in `hippo-v2-push/`.
