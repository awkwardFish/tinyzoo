# Penguin ski — design sheet

How penguin ski looks and plays, shown in the sheet's words and pictures. The rules, with every value, are in [`GENERATOR_SPEC.md`](GENERATOR_SPEC.md); this sheet says the same rules. Level 1 is the implemented course. Levels 2–8 are specified and not implemented.

**Overview picture:** [`design-overview.png`](design-overview.png) (one composed sheet, 2600 px wide).

**Source stills** (in [`sheet/`](sheet/)):

| File | What it is |
| --- | --- |
| `sheet/penguin-ski-side.png` | The ski pose (transparent cutout). The game uses it as `art/v1/games/penguin/ski-side.webp` |
| `sheet/play-390x844.png` | Portrait play still, 390×844 pt drawn at @3x (1170×2532 px) |
| `sheet/play-844x390.png` | Landscape play still, 844×390 pt drawn at @3x (2532×1170 px) |
| `sheet/pieces/*.png` | Piece callouts: `bump`, `snowman`, `slush`, `wind`, `shelf`, `ramp`, `gap-short`, `gap-long`, `splash` |
| `sheet/levels/L1.png` … `L8.png` | Concept diagram for each level |
| `sheet/parts/*.png` | Cutout parts (penguin, bump, snowman, slush, wind, splash). The game uses `bump` and `splash` as `art/v1/games/penguin/bump.webp` and `splash.webp` |

`node games/penguin-ski/tools/make-game-art.mjs` makes the game's WebP copies from the sheet cutouts.

---

## 1. The game in one line

The penguin skis downhill, left to right. **One tap = one hop.** Downhill speeds him up gradually, ice keeps most of that speed, and uphill slows him slowly without ever stopping him. A ramp turns speed into a big jump over the sea. **The water is the only fail:** a comic splash and an instant restart. Bumps burst and cost speed; a wall makes him wait for the next hop. Crossing the flag gate on the far ice is the finish.

The loop:

1. The level starts and he is already sliding. There is no start button and no accelerate button.
2. Tap anywhere = one hop of the same height every time. Speed changes how far he travels, not how high. A double tap on the ground is one hop.
3. Downhill speeds him up gradually, ice keeps most of it, and an uphill slows him slowly. On an uphill he never stops and never slides back. There is no brake.
4. Bumps: hop them, or plow through them: the bump bursts in snow, he wobbles and slows down. A long bump needs a fast hop to clear its whole length.
5. A wall: hop it and keep going, or bump into it and wait against it. The next tap is the ordinary hop; he rises over it and goes on slowly.
6. A ramp turns speed into a big jump. A tap at the takeoff, the last bit of the ramp, adds extra air.
7. Once he has been in the air a moment, a second tap does a flip with sparkles. It never changes whether he lands.
8. Fast enough at the lip: he clears the sea, lands on the far ice and skis through the flag gate, then the celebration. Not fast enough: he comes up short, splashes, and the level restarts at once.

## 2. Screen layout

The same world at the same scale and the same penguin size in both orientations. Only the frame changes; landscape shows more track ahead.

| | Portrait 390×844 | Landscape 844×390 |
| --- | --- | --- |
| Penguin position | 22 % in from the left; his ground 42 % down | 22 % in from the left; his ground 36 % down |
| What you see ahead | The slope about 320 pt ahead and the next thing to jump | A longer stretch ahead; near the end, the ramp, the sea and the far ice with the gate |
| Below the slope | The ice slab (110 pt deep, soft underside), then the hazed far hills down to the bottom of the screen | The same |
| Chrome | Standard back-to-zoo button, top-left, under the safe area | Standard back-to-zoo button, top-left, inside the left safe area |

- **Side view, skiing left to right.** The penguin is **small**: 58 pt tall at the base scale.
- **Camera:** world scale is the short screen side ÷ 390 (0.85–1.6). It keeps him 22 % in from the left, frames the ground 320 pt ahead and follows height changes smoothly.
- **No HUD and no words** on the play screen. No score, no speed bar, no lives, no progress bar. The whole screen is the tap target (Space and ↑ on a keyboard).
- **Back button:** the existing tinyZoo back-to-zoo button (72 px cream circle, brown chevron, top-left, `src/ui/icons.ts`, `.icon-btn`). It is the only chrome.
- **Backdrop:** the existing penguin scene sky and far snow hills under a light white haze. The far hills fill from a little above the run to the bottom of the screen and pan once across their width over the whole run. The penguin scene's flat pond and foreground rocks are not used.
- **Below the run:** a shallow ice slab 110 pt deep with a soft darker underside line and faint strata, not ice down to the bottom of the screen. The sea fills only the gap between the cliffs, a little deeper than the slab's underside.
- The sheet's play stills show the framing, scale and penguin size. Their course contents (a snowman ahead, a deep ice body) are illustrations, not the Level 1 layout.

## 3. The penguin (art)

The overview card "Same penguin, ready to ski" shows the art v1 front penguin next to the side-view ski pose.

- **From art v1:** navy body, cream belly and face, orange beak, pink cheek, big glossy black eyes with white highlights, smooth matte clay with no outlines.
- **Ski gear:** coral-red goggles with a sky-blue lens worn **over his eyes**, coral ski boots, teal clay skis with curled tips. He faces right.
- **In the game** the ski pose (`sheet/penguin-ski-side.png`) is the penguin. Code squashes, stretches, tilts and flips it. The ski game does not use the Rive rig `penguin.riv`.
- **Splash pose** (`sheet/parts/splash.png`): he pops up laughing, with the goggles knocked crooked.
- The celebration after the finish uses the shell's standard front-facing penguin.

## 4. Pieces (callouts)

Each sheet callout shows the piece in a small side-view scene with the penguin for scale. Sizes on the callouts are illustrative; the game's sizes are in the spec §15.

| Piece | Picture | What it does |
| --- | --- | --- |
| **Snow bump** | `pieces/bump.png` | Low and round (64×22 pt). A hop clears it at no cost and leaves it whole. Skiing into it: he plows straight through without popping up; the mound bursts in white snow chunks and spray and stays a low, broken mound; he rocks a little (a wobble, not a spin) with a soft crunch; he keeps 55 % of his speed and holds that for 1 s, then speeds up again gradually. Never a fail. |
| **Long bump** | No sheet picture; the bump cutout stretched | A bump 220 pt long, the same 22 pt height, flat on top. Only a fast hop stays above it for its whole length (a hop at 375 pt/s clears it; at 150 pt/s it does not). Otherwise the same burst, wobble and speed cost as a bump. |
| **Ice wall / small cliff** | No sheet picture; drawn in code | A block of packed ice across the path, 46 pt tall and 34 pt thick, with a flat snow-capped top: pale-blue ice, rounded top corners, soft blue outline, two white ice lines on its face. Taller than a bump, lower than the hop. Hop it in time: he keeps his speed (he may ski along its top and drop off the back). Bump into it: he stops with his ski tips against it and waits, with a small squash and wobble, a snow puff and a soft bonk. No bounce, no going back, no splash, no fail. The next tap is the ordinary hop: he rises straight up until he clears the top, then goes on at a slow 130 pt/s for 1.3 s, then the downhill speeds him up again gradually. |
| **Snowman** (level 2 on) | `pieces/snowman.png` | About the penguin's own height, so he must really jump it. A hit is a bigger giggle-bounce and a larger loss of speed. Never a fail. |
| **Slush** (level 8) | `pieces/slush.png` | A low, wide, grey-lilac mushy strip. It cannot be jumped; skiing through it drags him for as long as he is in it. A shelf is the way around. |
| **Wind swirl** (level 3 on) | `pieces/wind.png` | Mint/aqua clay swirl on the path, or slightly in the air so a small hop reaches it. He gets the boost **at the moment he crosses it**. Nothing is stored, and it is always optional. |
| **Ice shelf** (level 4 on) | `pieces/shelf.png` | A raised strip of ice at **one extra height**. He hops up and skis along it. A clean drop off the end keeps his speed; only catching the edge costs speed. Not taking it never slows him. |
| **Ramp** | `pieces/ramp.png` | A packed-ice kicker at the edge of the sea, 110 pt long, lip 34 pt up. His speed holds on it, and a tap on it never lifts him off early. It is the only place speed becomes a big jump; a slow approach gives a short launch. A tap at the takeoff (the last 16 pt, up to leaving the lip) adds extra air, more the faster he is. |
| **Sea, wide (Level 1)** | `pieces/gap-long.png` shows the idea | A wide stretch of sea after the ramp (380 pt on Level 1), with ice cliffs on both sides; the water sits 60 pt below the cliff tops with a gentle wave. A clean, fast line clears it; a line that is not fast enough at the lip comes up short. |
| **Water gap, short** (level 2 on) | `pieces/gap-short.png` | A short gap of sea in the ice, easy to clear. |
| **Water gap, longer** (level 5 on) | `pieces/gap-long.png` | The same ramp with a longer gap, which needs more speed. |
| **Splash (the only fail)** | `pieces/splash.png` | A comic splash with a crown of droplets. He pops up laughing, goggles knocked crooked, shakes off, and 1.25 s after the splash the level restarts at once. No fail screen, no sad face, no "you lost". |
| **Finish gate** | No sheet picture; drawn in code | Two short ice posts on the far ice in the wall's ice language, a rope between them and a small coral flag. He skis (or flies) through it; crossing it is the finish. |

The second-tap **trick** is a full flip around his middle with star sparkles. There is no trick picture on the sheet.

## 5. Feedback, without guiding help

This game has **no guiding help of any kind**: no ghost line, no hint hand, no demo animation, no "jump now" cue at a bump, the wall or the ramp, no glow, no extra speed or any help after repeated splashes, no ramp that lights up to say he is fast enough, no spoken hint, no idle hint hand. The other tinyZoo games keep their hints.

**No voice and no music** in this game, including the intro and the celebration. Sound effects only. The other games keep their voice and music.

Natural physical juice is allowed. It is never a meter, a number or a "fast enough" signal.

| Moment | What you see | Sound |
| --- | --- | --- |
| Skiing | **Ski trail** (the main speed read): a groove pressed into the snow with kicked-up white snow just above it, laid behind the skis and fading over 0.4 s, so it is short and thin when he is slow and about 3× longer, thicker and lifting higher at the steeper cruise. **Snow spray** behind the skis, denser and bigger when fast. **Wind wisps**, soft white streaks streaming off him, only above 230 pt/s, more and longer the faster he goes; none when slow. He leans into the run when fast. | — |
| Tap = hop | A short stretch and a snow puff; on landing a squash and a puff | Whoosh; crunch on landing |
| Bump hit | He plows through; the bump bursts in white chunks and spray and stays broken; a small rock of the body; visibly slower (shorter trail). With reduced motion the burst is smaller and the rock stays | Soft low crunch |
| Wall hit | Stops with his ski tips against the wall: a short squash, a small brief wobble, a snow puff at the face. He waits until the next tap; that hop lifts him straight up and over, and he goes on slowly with a short trail | Soft crunch and a boop |
| Snowman hit (level 2 on) | Bigger giggle-bounce; the snowman wobbles | Comic boing |
| Wind crossed (level 3 on) | The swirl wraps around him as he passes | Whoosh |
| Ramp launch | A stretch and a puff; he lifts off, the jump size coming from his speed | Whoosh |
| Lip tap (at the takeoff) | Extra air, more when fast | A second, higher whoosh |
| Second tap in the air | A flip with star sparkles | Chime |
| Shelf edge caught (level 4 on) | Small stumble; he lands on the slope below | Soft bump |
| Slush (level 8) | He slows the whole way through; the spray goes grey and mushy | Squelch |
| Came up short | Comic splash, droplet crown, goggles knocked crooked, shake-off, instant restart with a soft flash | Splash, then a short happy blip |
| Cleared the sea | Lands on the far ice with a squash and a big puff and keeps skiing through the flag gate (or flies through it); 0.35 s after the gate, the shell's standard celebration | Landing crunch; the celebration's win sound |

With reduced motion: fewer puffs and sparkles, a smaller bump burst, lighter spray, no wind wisps, no splash shake and no restart flash.

## 6. Levels 1–8

Each card on the overview has a small side-view **concept diagram** for that level. The diagrams are not full layouts. The dotted lines are sheet notation and never appear in the game.

**Legend:** navy dots = a line that clears · teal dots = another line that also clears · coral dots = comes up short, splash, restart.

| Level | Diagram | What the level is (spec §10–11) |
| --- | --- | --- |
| **L1** Bumps, a long bump, an uphill, a wall and the sea | `levels/L1.png` (does not show the Level 1 layout; the layout is in this row and spec §10) | Gentle `S1`, fairly slow: hop `O1`, `O2`, `O3`. Long, steeper `S2`, speeding up gradually to about 2.5×: hop `O4`, `O5`, `O6`, then the long bump `O7`, which only a fast hop clears. `S3` uphill right after it: he slows gradually, never stops, never slides back. `S4` steeper downhill with the `C1` wall: hop it, or stop against it until the next tap (the ordinary hop), then go on slowly. Then `R1` and the wide sea `G1`: a clean line is fast enough and clears it, a slow line splashes. On the far ice he skis through the flag gate `F1`. A clean run is about 24 s. |
| **L2** The snowman | `levels/L2.png` | A snowman among the bumps. It is about his height, so it needs a real jump, and hitting it costs more speed. The gap stays short. |
| **L3** Wind on the path | `levels/L3.png` | A wind swirl he crosses gives a boost at that moment. Teal crossed the wind; navy skipped it and **still clears**. |
| **L4** Shelf over an obstacle | `levels/L4.png` | A shelf above a snowman. Hopping up skips it and keeps his speed. Staying low costs nothing by itself; only hitting the snowman does. |
| **L5** A longer gap | `levels/L5.png` | A longer water gap, so speed at the ramp matters more. Navy: a clean, fast line clears. Coral: a slow or hit line comes up short and splashes. |
| **L6** Pick a path | `levels/L6.png` | A choice of two lines: a shelf line with the wind on it (teal) or a low line with a bump (navy). A line without wind always clears. Still one extra height. |
| **L7** Shelf across the water | `levels/L7.png` | The shelf continues over the gap as a bridge. Hop up in time and ski across (navy). If he stays low, the ramp still works when he is fast enough (teal). |
| **L8** Slush | `levels/L8.png` | Slush on the low path. It cannot be jumped and drags him. The shelf above is the way around. |

Levels 1–4 have a downhill before the ramp, where a hit can win back speed.

**Finish:** the flag gate `F1` on the flat far ice. Crossing it, on the snow or in the air, runs the shell's standard celebration. There is no igloo.

## 7. Dev labels (test builds only)

The last piece card on the overview (yellow border, "TEST BUILDS ONLY" badge) shows the idea: a tag above each thing and an order strip along the top. The tags on that card are illustrative; the Level 1 labels are the ones below.

- On by default in local dev, off in production. `?labels=1` turns them on (remembered on the device), `?labels=0` turns them off.
- Stable IDs that never renumber, with a level prefix (`L1 O2`). Letters: `S` slope, `O` obstacle (`O2 bump`, `O7 long bump`), `C` wall (`C1 wall`), `H` shelf, `W` wind, `R` ramp, `G` water gap, `F` finish gate (`F1 gate`).
- Level 1 tags: `S1` `O1 bump` `O2 bump` `O3 bump` `S2` `O4 bump` `O5 bump` `O6 bump` `O7 long bump` `S3` `S4` `C1 wall` `R1` `G1` `F1 gate`.
- Order strip: `L1  S1 O1 O2 O3 S2 O4 O5 O6 O7 S3 S4 C1 R1 G1 F1`, current piece in brackets, plus the last thing hit or splashed from (`last: L1 C1 wall (hit)`, `last: L1 G1 (splash)`), remembered across restarts. The last-hit tag is highlighted.
- **These labels never appear in the real game**, and they are not drawn in the phone-frame play stills.

## 8. How the sheet relates to the game

- No fish, magnet, stored boost, brake, reverse, 2-tap higher jump, multi-route maze, voice, music or guiding help appears anywhere.
- The game's sizes, speeds and positions are the values in spec §15 (`src/games/penguin/knobs.ts`). Sizes drawn on the sheet (penguin, bump, snowman, shelf, ramp, gaps) are drawing choices for the sheet.
- The arcs in the diagrams are illustrations, not the game's physics.

## 9. Art needed

The game runs on temporary art: the sheet's ski pose, bump and splash cutouts, and slope, slab, long bump, burst bumps, wall, ramp, cliffs, sea and finish gate drawn in code. Final art to make:

- **Rive ski rig for the penguin, side view,** built from art v1 parts, matching art v1 clay exactly: glide on skis, hop (anticipation, squash), landing squash, in-air trick (flip and grab variants), bump wobble, wall bonk and wait, snowman giggle-bounce, edge stumble, slush slow-down, splash pop-up with goggle shake-off, and finish.
- **Slope kit:** gentle, steeper, flat and uphill slope pieces with the snow cap and the shallow ice slab; the ice wall; the ramp; the ice cliffs at gap edges; the sea surface; the finish gate with its flag; and the ice shelf (with ends and icicles) at one extra height.
- **Pieces as final sprites:** snow bump and long bump (each whole and burst), snowman (plus wobble), slush (plus drag spray), wind swirl (plus a short swirl animation when crossed).
- **FX:** ski trail, snow spray and wind wisps (natural only, scaled with speed), bump burst chunks and spray, landing puff, trick sparkles, splash crown and droplets.
- **Backdrop:** the existing penguin sky and far hills are used. A slope-specific mid layer is not designed.

## 10. Not designed

- A finish scene beyond the flag gate (no igloo) and any penguin-specific celebration. The shell's standard celebration runs.
- Final sounds beyond the current effects (§5), including the snowman, wind, shelf and slush sounds.
- Sizes and values for the level 2–8 pieces (snowman, wind, shelf, slush, longer gap), spec §15.

## 11. Not in this game

Fish · magnet · stored boost · brake · reverse · 2-tap higher jump · hold-to-crouch · steering · multi-route maze · voice · music · any guiding help (ghost line, hint hand, demo, ramp glow, "fast enough" cue, jump-now cue, help after splashes, spoken hint).

## 12. Notes on the sheet art

- **Penguin match:** the ski pose reads as the same character (same palette, eyes, cheeks, beak and soft clay). The body is in a slight three-quarter profile rather than a strict flat side view. Next to the art v1 render, its clay is slightly less smooth and its lighting a touch flatter.
- **Splash pose:** on-model in colour; its clay texture is a little grainier than art v1.
- **Slope, shelf, ramp and water** on the sheet are painted in the white-cap, pale-blue-ice language of the far strip, flatter than hand-made clay art. The sheet's portrait still shows a large plain ice body below the slope; in the game the ice is the 110 pt slab (§2).
- **Level diagrams** are small at full-sheet size; open `sheet/levels/L*.png` for a closer look.
