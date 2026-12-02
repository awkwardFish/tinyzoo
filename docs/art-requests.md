# Art requests

## Layered parts and Rive animations (art/v1)

The parts and Rive animations for all 8 animals under `art/v1/` are APPROVED by Erez and ready for integration. Each animal has its own state machine. Triggers: `tap`, `happy`, `greet`. The monkey state machine also has bools `holdBalloon` and `flying`, and triggers `sad` and `rise` (v3, approved Dec 1, 2026).

Monkey v3, the panda head-upright fix, and the sharper turtle parts landed on `rive-v1` on Dec 1, 2026 (Erez approved the moving samples). Integration notes are in `art/v1/rive/monkey/README.md`, `art/v1/rive/panda/README.md`, and `art/v1/rive/turtle/README.md`.

Each animal is `art/v1/animals/<animal>/` (`parts/*.png`, `parts.json`, `assembled.png`) and `art/v1/rive/<animal>/` (`.riv`, spec, README, sample MP4s, contact sheet). Shared Rive tools are in `art/v1/rive/_kit/`. Scenes are `art/v1/scenes/<scene>/`. Contact sheets are `art/v1/sheets/`. Part lists and layout rules are in `art/v1/MANIFEST.md`.

## Requests from the Rive integration (branch `rive-v1`)

Raised while wiring art/v1 into the game. Nothing here was drawn or edited by the coding agent; each row is what the build does in the meantime.

### 1. monkey.riv: tap and happy keep the balloon in his hand — DELIVERED (Dec 1, 2026)

- **Asset:** `art/v1/rive/monkey/monkey.riv`, state machine `monkey` (animation change from existing parts).
- **States:** `tap` and `happy` while `holdBalloon` is true. Today any→`tap` / any→`happy` hides `balloon_img` on the first frame, then `hold_in` re-inflates it from 0.2 scale about 1.3 s later (checked frame by frame in the 2.55.1 web runtime).
- **Wanted:** a tap and a happy that play while holding (for example a `hold_tap` / `hold_happy`, or tap/happy on their own layer that leaves `arm_r`, `hand_r` and `balloon` alone), so the balloon never leaves the fist.
- **Used in:** monkey levels 1–11 (he holds the target balloon all level) and the finale perches.
- **Why:** the target balloon must stay in his fist; nothing pops in. Until then the game does not fire `tap`/`happy` while he holds: a touch or a right pop plays the old CSS wiggle on the whole rig, and `happy` fires after he lets the balloon go when the slot row is full.
- **Status: delivered and wired (v3 wiring commit).** Monkey v3: with `holdBalloon` true, `tap` plays `hold_tap` and `happy` plays `hold_happy`; both keep the balloon in the fist and return to `hold_balloon`. The plain `tap`/`happy`/`sad` states require `holdBalloon` false. The balloon node is keyed to the fist on every frame. Game can now fire `tap` and `happy` while he is holding (drop the CSS wiggle). See `art/v1/rive/monkey/README.md`.

### 2. Monkey hang / fly pose in Rive — DELIVERED (Dec 1, 2026)

- **Asset:** `monkey.riv`, new state (for example `hang`) from the monkey parts: one arm up holding the bunch, legs hanging, gentle swing loop; a lift-off and a land transition to the sitting pose.
- **Size:** same artboard and scale as the sitting rig, so it cuts or blends without a size change.
- **Used in:** level 12 finale (lift-off, climb, landing).
- **Why:** the flight still uses `src/assets/proto/proto-float.webp`. The build matches its head size and position to the Rive head and cuts in one frame at lift-off and just before touchdown, but the two drawings are different styles and the cut is visible.
- **Status: delivered and wired.** The game no longer uses `proto-float.webp`. New bool `flying` (needs `holdBalloon` true) and trigger `rise`. `flying` true: `fly_up` → `fly` hang/sway loop; `rise` plays `fly_rise` (one step-up reaction) while the game eases him up; `flying` false: `fly_land` back to the sitting hold. The proto-float sprite swap, the lift-off threshold, and the CSS squash on landing are no longer needed. Per-balloon seat heights: `art/v1/rive/monkey/rise-heights.json`. Fist positions and padding: see the monkey README (holding fist `(1080, 750)`, flying fist `(897, 292)`, `heldTilt` 0, bunch lean 0, top pad ~760).

### 3. Finale tree in the clearing style

- **Asset:** a tall trunk (tileable vertically, or ~2.5× screen height) plus one branch that grows out of it, transparent PNG at the art/v1 scene scale. The branch: about 0.45× portrait width long and at least ~16 pt thick at 390×844, cut end hidden in the trunk, leafy tip.
- **Used in:** level 12 (the branch he lands on).
- **Why:** the build uses `proto-trunk.webp` and `proto-branch.webp`. They are attached (one group that never separates) and the trunk is built from copies of the sheet, every other one flipped so the joins meet. In portrait the branch is only ~10–12 pt thick, because it has to end beside the hanging monkey. The old pieces also do not match the clearing's soft style.
- **Status: open.** The v3 rise samples use a placeholder branch cut from the clearing's log until this is drawn. The branch should come in from the side (not directly above his column), because the bunch and body pass it on the way up.

### 4. Layered scenes for beach, night and snow

- **Asset:** `art/v1/scenes/<beach|night|snow>/` in the same format as `scenes/monkey` (sky-portrait, sky-landscape, far, mid with a seat for the monkey, fg-left, fg-right, layout.json).
- **Used in:** monkey levels 1–3 (beach), 7–9 (night, glowing balloons), 10–11 (snow).
- **Why:** art/v1 has one monkey scene (the jungle clearing with the log). Every level now uses it; the night levels keep their glowing balloons on a day sky.
- **Status: open.**

### 5. Held balloon art per target

- **Asset:** either balloon props for every target (red, blue, yellow, green, orange, purple, pink; star, heart, moon in the shared shape ink; a glowing variant), or the rig's `balloon_img` made a referenced (out-of-band) image so the game supplies it by design.
- **States:** held upright above the fist with the string hanging into it, clear of the head. In the delivered rig the balloon is tilted ~40° (arm_r + balloon rotation) and drawn inside the artboard.
- **Used in:** monkey levels 1–11 (the target in his hand) and the finale bunch.
- **Why:** the rig ships one red balloon. The build replaces `balloon_img` at runtime with the game's own balloon drawing for the current target, turned back by the rig's tilt so it floats upright, and draws it in headroom above the artboard. It is code drawing into the rig's image slot, and needs your OK or a proper asset.
- **Status: open** (per-target art still needed). **Tilt update (v3):** the balloon node is now upright (`heldTilt` 0, bunch `lean` 0). The game should stop applying the old 40° counter-tilt or the art will hang 40° off. The string goes straight up into the top of the mitten fist.

### 6. Hub pens on the layered meadow

- **Asset:** `scenes/hub` with eight pens (fence, ground pad) and their positions for portrait and landscape.
- **Used in:** hub.
- **Why:** the delivered hub is a side-view meadow with no pens. The build keeps the current pen map paintings with the Rive animals in the pens (hub rule: each animal centred in its pen; landscape places each animal again).
- **Status: open.**

### Notes (not drawing requests)

- `art/v1/MANIFEST.md` still says "awaiting Erez approval" for every animal and scene; this file says approved. The build follows this file.
- Scene layers are 2560-px PNGs (about 4 MB per scene). They load as delivered; a WebP export of the same layers would cut that a lot.

## Requests from Erez's playtest of `rive-v1` (round 2)

### 7. monkey.riv: a sad / oops trigger — DELIVERED (Dec 1, 2026)

- **Asset:** `art/v1/rive/monkey/monkey.riv`, state machine `monkey`: a new trigger named `oops` (or `sad`).
- **States:** a short, gentle "oh no" (about 0.6–0.8 s), face plus a small body reaction, then back to the state he was in. It must play **while `holdBalloon` is true without hiding `balloon_img` or moving `arm_r` / `hand_r`**, the same contract as request 1. Nothing that reads as a punishment.
- **Used in:** monkey levels 1–12, on a wrong pop.
- **Wired:** the game already fires `oops` (or `sad`) on a wrong pop whenever the file has that input. Until the file lands the monkey stays still on a miss (the CSS grow/shrink and tilt are removed per Erez).
- **Also:** once request 1 lands (a `happy` that keeps the balloon in his fist), the game will fire `happy` on every correct pop, as Erez asked. Today `happy` fires only when he lets the balloon go at the end of a level, because the delivered `happy` hides the balloon.
- **Status: delivered and wired:** `sad` fires on every wrong pop and `happy` on every correct pop (levels 1–11; on the finale `rise` is the reaction). The trigger is named **`sad`** (not `oops`). 1.6 s: frown (`props/mouth_sad.png`), eyes down, head dips, shoulders drop ~1 cm, no scaling. While holding it plays `hold_sad` and keeps the balloon in the fist. Fire `sad` on a wrong pop. Once this file is wired, also fire `happy` on every correct pop (request 1 is delivered).

### Playtest part fixes — DELIVERED (Dec 1, 2026)

These were in progress with Grok Bot from the same playtest; Erez approved the samples on Dec 1. Wire them in from the files in this commit; do not redraw.

- **The monkey's balloon-holding hand.** Delivered: a clean closed clay mitten seen from the back of the hand, no separate fingers or knuckle bumps. The string comes down into the top of the fist and its end is hidden inside. Same fist in hold, tap, happy, sad, fly, rise, and landing. Crop: `art/v1/rive/monkey/fist-before-after.png`. Game: fist `(1080, 750)` while holding, `(897, 292)` while flying; `heldTilt` 0; bunch lean 0.
- **The panda's head tilt.** Delivered: head, eyes and mouths recentered in `panda.riv` (head pivot under the head centre). Game: `RIGS.panda.box` should become `[380, 193, 1108, 1165]` (was `[284, 193, 1108, 1165]`). Keeping the old box also works but leaves ~96 px of empty space on the left of the pen. Before/after: `art/v1/rive/panda/panda-head-before-after.png`.
- **The turtle is blurry in portrait.** Delivered: soft keyed parts (head/neck, plastron, legs, tail) super-resolved; geometry, artboard, pivots and `RIGS.turtle.box` unchanged. Before/after: `art/v1/rive/turtle/turtle-sharpness-before-after.png`. Optional (all animals): `fx/rive.ts` caps the rig drawing surface at dpr 2; raising the hub cap to 3 would sharpen all pens on 3x phones (cost: ~2.25× pixels per rig).
- **The monkey's expressions.** Delivered: bigger `happy` (both arms up, wiggles, hops, open smile, ^^ eyes) and the new `sad` / `hold_sad` described in request 7.

## Round 3 (Erez, `rive-v1`)

### 8. monkey: `rise-heights.json` — DELIVERED (Dec 1, 2026, in body-box heights; see the monkey README)

- **Asset:** `art/v1/rive/monkey/rise-heights.json`, one number per climb step, low to high.
- **Format the build reads (since the v3 wiring):** the delivered file as is: `N`, `feet_below_seat_when_hanging`, `branch_top_above_log`, `feet_above_log_by_count` (first and last entries), `step_ease_s`, `last_step_s`. Seats follow the README formula `seat(n) = S1 + (SN − S1)(n − 1)/(N − 1)`. Missing fields fall back to the README numbers.
- **Used in:** monkey level 12 (the finale). `N` sets how many balloons the finale asks for: one balloon, one step.
- **Framing (code, not art):** the branch goes as high as the screen allows (his bunch reaches the top margin on the last step), never lower than the file's `branch_top_above_log`; when it cannot fit, the camera lifts with him. The hanging figure (bunch top to feet) is at most 40% of the screen height, so on a 390-px-tall landscape screen the finale monkey is drawn smaller than on other levels. Measured landings: branch about 34% down in portrait (390×844) and about 41% down in landscape (844×390).

### Note: the test host's corner badge

- Netlify's plan adds a "Powered by Netlify" badge (bottom-right, about 200x64 px) that cannot be turned off. Accepted for test builds; hosting without a badge is to be picked before launch.
- Meanwhile, in portrait nothing that can be tapped sits under it: balloons rise into view above a 72 px strip over the log (plus the home-indicator inset), the hub's sign is bottom-left, and the level map has room underneath its last row.

## Loading on a slow connection (`hub-lazy-load`)

### 9. Lighter copies of the layered scene layers — DELIVERED (Dec 3, 2026), wired on `scene-webp`

- **Why:** a game can't open until its scene has loaded (the scene and the animal fade in together). The PNG layers are about 4.8 MB per scene, which takes about 27 s on Chrome's "Slow 4G" (180 KB/s) and is now most of the wait after a tap.
- **Asked for:** WebP (or AVIF) copies of `far.png`, `mid.png`, `fg-left.png` and `fg-right.png` in `art/v1/scenes/<scene>/`, same pixel size and alpha, next to the PNGs, for `monkey` and `elephant` (and later scenes). Aim for about 1 MB a scene with no visible banding on the sky edges and leaves. The code will prefer them when present.
- **Not changing:** the PNGs stay the source.
- **Delivered:** `sky-portrait`, `sky-landscape`, `far`, `mid`, `fg-left` and `fg-right` as `.webp` for all nine scenes (elephant, monkey, hippo, hub, giraffe, lion, panda, penguin, turtle), same pixel size and alpha, next to the masters (see `art/v1/work/scene-webp/MANIFEST.md`). About 0.4–0.9 MB a scene instead of 4–7 MB. `src/ui/layeredScene.ts` now loads only the WebPs for the scenes a game draws (monkey, elephant, hippo). `monkey-finale` was left out: its masters are not on `main` yet.

### Note: hub stills (code, not art)

- `src/assets/hub-stills/` holds small WebP copies (160/320/480 px wide) of each `art/v1/animals/<animal>/assembled.png`, made by `scripts/make-hub-stills.mjs`, so the hub shows every animal without the Rive files. They are cropped to the rig body box and are not new drawings. If an animal's rest pose changes, rerun the script; hand-made stills can replace them at the same paths.

## Hippo Toy Slide (`hippo-toyslide`)

v2 uses `art/v1/games/hippo/` as delivered on Dec 2 (`320a014`): Duplo bricks, baseplate bank trays 3×3–6×7, v4 rim doors (`doors.json`), rock, poof, waterline and ripples, rubber duck — all from the WebP copies. Not used: `tray/raft/`, `alternates/`, `fx/splash.png`.

### 10. Hippo "in water" overlay (DESIGN A4) — DELIVERED (Dec 2, 2026), wired
- `fx/waterline` (lip at y 160 on her waterline, 1.15× her width; the code softens its two ends so the strip's sides never show over the reeds) and `fx/ripples` (4 frames at 8 fps, drawn as a flat ellipse). The ~24% body fade below artboard y 880 stays.

### 11. Rubber-duck sticker (DESIGN A6) — DELIVERED (Dec 2, 2026), wired
- `sticker/rubber-duck.webp` shows on the celebration after tray 15.

### 12. Lighter copies of the tray and toy PNGs — DELIVERED (Dec 2, 2026), wired
- The game loads only the WebP copies (toys, trays, doors, rock, FX, sticker).

### 13. Assembled trays: thin seam on the right rim — DELIVERED (Dec 2, 2026)
- Fixed in `assembled_{3x3,3x4,4x4}` and their WebPs.
