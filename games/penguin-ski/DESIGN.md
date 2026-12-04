# Penguin ski — design sheet v1 (words + pictures)

**Status:** design sheet v1, 2026-12-04, Grok Bot. Erez liked this sheet. Words and still pictures only. The overview art is unchanged. **No code and no moving mockup yet.** Nothing is committed, pushed or deployed.

**Source of truth for the rules:** [`GENERATOR_SPEC.md`](GENERATOR_SPEC.md), which is locked. This sheet only shows those rules. It adds no mechanics. If the two ever disagree, the spec wins. First-guess level shapes, object counts, and the locked object model (shelves and other objects are separate and can be moved) are in the spec at **§12.2–12.3**.

**Overview picture:** [`design-overview.png`](design-overview.png) (one composed sheet, 2600 px wide).

**Source stills** (in [`sheet/`](sheet/)):

| File | What it is |
| --- | --- |
| `sheet/penguin-ski-side.png` | The one ski pose used everywhere on the sheet (transparent cutout) |
| `sheet/play-390x844.png` | Portrait play still, 390×844 pt drawn at @3x (1170×2532 px) |
| `sheet/play-844x390.png` | Landscape play still, 844×390 pt drawn at @3x (2532×1170 px) |
| `sheet/pieces/*.png` | Piece callouts: `bump`, `snowman`, `slush`, `wind`, `shelf`, `ramp`, `gap-short`, `gap-long`, `splash` |
| `sheet/levels/L1.png` … `L8.png` | Concept diagram for each level's one new idea |
| `sheet/parts/*.png` | Cutout parts (penguin, bump, snowman, slush, wind, splash) |
| `sheet/src/*.jpg` | Raw generated images before cutout, kept for traceability |
| `sheet/tools/*.py` | The Python/PIL compositor that drew the sheet. It is picture-making only, not game code |

---

## 1. The game in one line

The penguin is always skiing downhill, left to right. **One tap = one small hop.** Downhill speeds him up, ice keeps most of that speed, and uphill slows him down. A ramp turns speed into a big jump over a water gap. **The water gap is the only fail:** a comic splash and an instant restart. Everything else only costs speed.

The loop, as shown on the sheet:

1. The level starts and he is already sliding. There is no start button and no accelerate button.
2. Tap anywhere = one small hop of about the same height every time. Speed changes how far he travels, not how high. A double-tap on the ground is still one hop.
3. Downhill speeds him up, ice keeps most of it, and uphill slows him. He never slides backwards. There is no brake.
4. A ramp turns speed into a big jump. A tap right at the lip adds extra air.
5. Once he is clearly in the air, a second tap does a trick (a flip or a grab, with sparkles). It is just for fun and never changes whether he lands.
6. He clears the gap and reaches the far ice: finish. If he comes up short, he splashes and the level restarts right away.

## 2. Screen layout

The play stills are at the top-left of the overview. They show the **same world, at the same scale, with the same penguin size** in both orientations. Only the frame changes.

| | Portrait 390×844 | Landscape 844×390 |
| --- | --- | --- |
| Penguin position (drawn) | About 22 % in from the left, about 42 % down | About 22 % in from the left, about 36 % down |
| What you see ahead | The snowman coming up and the start of the downhill | The snowman, the downhill, **the ramp, the water gap and the far ice** |
| Below the slope | The slope's cut-away ice body, with the penguin scene's existing snowy fg rocks in both bottom corners (same layout rule as the other scenes) | The slope and the water |
| Chrome | Standard back-to-zoo button, top-left, under the safe area | Standard back-to-zoo button, top-left, inside the left safe area |

- **Side view, skiing left to right.** The penguin is **small** (about 58 pt tall in these stills), so a good stretch of slope shows ahead, Fun Run style. Erez said small is fine.
- **The camera** keeps him about a quarter in from the left and looks a little downhill, so the next obstacle, ramp or gap is visible before he reaches it. Landscape simply shows more track ahead. It is not a different game.
- **No HUD and no words** on the play screen. There is no score, no speed bar, no lives and no progress bar. The whole screen is the tap target.
- **Back button:** it is the existing tinyZoo back-to-zoo button (72 px cream circle, brown chevron, top-left, from `src/ui/icons.ts` and the `.icon-btn` style). It is the only chrome drawn. Whether this game also gets a level-map or settings button like some other games is **not decided** and is not drawn.
- **Backdrop:** the existing penguin scene's sky and far snow hills, slightly hazed so the slope reads in front. The play surface is a **new downhill slope**, not the flat pond from the old scene.
- The penguin size, camera position and look-ahead are **playtest knobs**, not locked.

## 3. The penguin (art)

The overview has a card titled "Same penguin, ready to ski". It shows the existing art v1 front penguin next to the new side-view ski pose.

- **Kept from art v1:** navy body, cream belly and face, orange beak, pink cheek, big glossy black eyes with white highlights, and smooth matte clay with no outlines.
- **New:** coral-red goggles with a sky-blue lens worn **over his eyes**, coral ski boots, and a pair of teal clay skis with curled tips. He faces right.
- **One pose** (`sheet/penguin-ski-side.png`) is used in every still and diagram, so the sheet stays consistent. The splash card uses a second, separate pose: he pops up laughing, with the goggles knocked crooked.
- This is **concept art for the sheet**. The final rig still has to be made (see §9).

## 4. Pieces (callouts)

Each piece is drawn in a small side-view scene with the penguin for scale. These are design-sheet callouts, not screen UI. Sizes are illustrative and remain playtest knobs.

| Piece | Picture | What it does (from the spec) |
| --- | --- | --- |
| **Snow bump** | `pieces/bump.png` | Low and round. A small hop clears it, and at speed he may ski over it with a little pop. A hit is a slight wobble and a small loss of speed. |
| **Snowman** | `pieces/snowman.png` | About the penguin's own height (drawn next to him), so he must really jump it. A hit is a bigger giggle-bounce and a larger loss of speed. Never a fail. |
| **Slush** (level 8) | `pieces/slush.png` | A low, wide, grey-lilac mushy strip. It cannot be jumped, and skiing through it drags him for as long as he is in it. A shelf is the way around. |
| **Wind swirl** | `pieces/wind.png` | Mint/aqua clay swirl on the path, or slightly in the air so a small hop reaches it. He gets the boost **at the moment he crosses it**. Nothing is stored, and it is always optional. |
| **Ice shelf** | `pieces/shelf.png` | A raised strip of ice at **one extra height**. He hops up and skis along it. A clean drop off the end keeps his speed; only catching the edge costs speed. Not taking it never slows him. |
| **Ramp** | `pieces/ramp.png` | A packed-ice kicker (aqua, white lip) at the edge of the gap. It is the only place speed becomes a big jump. A slow approach gives a short launch. A tap right at the lip adds extra air. |
| **Water gap, short** | `pieces/gap-short.png` | A gap of sea in the ice, seen from the side in 2D, with ice cliffs on both sides. Short = easy to clear. |
| **Water gap, longer** | `pieces/gap-long.png` | The same ramp with a longer gap, which needs more speed. Introduced in level 5. |
| **Splash (the only fail)** | `pieces/splash.png` | A comic splash in the gap. He pops up laughing, with the goggles knocked crooked, does a shake-off, and the level restarts at once. No fail screen, no sad face, no "you lost". |

The second-tap **trick** (flip or grab, with sparkles) is described in words only. No trick pose was drawn for this sheet.

## 5. Feedback, without guiding help

**Locked:** this game has **no guiding help of any kind**. That rules out a ghost line, a hint hand, a demo animation, a "you should jump" cue, extra speed or any help after repeated splashes, a ramp that lights up or glows to say he is fast enough, and a guiding spoken hint. **This game is the exception** to the tinyZoo idle-hint rule; the other games keep their hints.

Natural physical juice is allowed and is not help. The sound column below is **PROPOSED** and still open.

| Moment | What you see | Sound (PROPOSED) |
| --- | --- | --- |
| Skiing | Small snow spray behind the skis. It simply looks bigger when he is faster. It is never a "fast enough" signal. | Soft ski hiss, rising with speed |
| Tap = hop | He hops a little, then squashes on landing with a snow puff | Light "hup" whoosh, soft crunch on landing |
| Bump hit | Slight wobble | Soft crunch |
| Snowman hit | Bigger giggle-bounce; the snowman wobbles | Comic boing |
| Wind crossed | The swirl wraps around him as he passes | Whoosh |
| Ramp launch | He lifts off; the jump size comes from his speed | Bigger whoosh |
| Second tap in the air | Flip or grab, with sparkles | Sparkle chime |
| Shelf edge caught | Small stumble; he lands on the slope below | Soft bump |
| Slush (L8) | He slows the whole way through; the spray goes grey and mushy | Squelch |
| Came up short | Comic splash, goggles knocked crooked, shake-off, instant restart | Big splash, a giggle |
| Cleared the gap | Lands on the far ice and reaches the finish | Landing crunch; the celebration is not designed yet |

## 6. Levels 1–8: one new idea each

Each card on the overview has a small side-view **concept diagram** of that level's one new idea. These are **not** full one-minute layouts; the generator builds each full level around its idea, using the first-guess shape table in the spec at **§12.3**. The dotted lines are designer notation on the sheet. They never appear in the game.

**Legend:** navy dots = a line that clears · teal dots = another line that also clears · coral dots = comes up short, splash, restart.

| Level | Diagram | The one new idea (locked order, spec §10–11) |
| --- | --- | --- |
| **L1** Bumps, an uphill, a wall and a short gap | `levels/L1.png` (still the older two-bump picture) | Changed after Erez's playtests 1 and 2 (2026-12-04). Gentle `S1`, fairly slow: hop `O1`, `O2`, `O3`. Longer, steeper `S2`, speeding up gradually to about 2.5x: hop `O4`, `O5`, `O6`. `S3` uphill right after it: he slows gradually, never stops, never slides back. `S4` downhill with the `C1` wall: hop it, or stop against it until the next tap (the ordinary hop), then go on slowly. Then `R1` and a **short** `G1` he almost always clears. Six ordinary snow bumps and one wall, something about every 2 s. It does not aim at a minute. |
| **L2** The snowman | `levels/L2.png` | A snowman among the bumps. It is about his height, so it needs a real jump, and hitting it costs more speed. The gap stays short. |
| **L3** Wind on the path | `levels/L3.png` | A wind swirl he crosses gives a boost at that moment. Teal crossed the wind; navy skipped it and **still clears**. |
| **L4** Shelf over an obstacle | `levels/L4.png` | A shelf above a snowman. Hopping up skips it and keeps his speed. Staying low costs nothing by itself; only hitting the snowman does. |
| **L5** A longer gap | `levels/L5.png` | A longer water gap, so speed at the ramp matters more. Navy: a clean, fast line clears. Coral: a slow or hit line comes up short and splashes. |
| **L6** Pick a path | `levels/L6.png` | A real choice of two lines: a shelf line with the wind on it (teal) or a low line with a bump (navy). A line without wind always clears. Still one extra height. |
| **L7** Shelf across the water | `levels/L7.png` | The shelf continues over the gap as a bridge. Hop up in time and ski across (navy). If he stays low, the ramp still works when he is fast enough (teal). |
| **L8** Slush | `levels/L8.png` | Slush on the low path. It cannot be jumped and drags him. The shelf above is the way around. |

Early levels keep a downhill before the ramp, so a hit still has a moment to recover. The diagrams show that, but the exact slope shapes are the generator's job.

**Finish scene:** shown only as plain far ice after the gap. The finish is **not designed**, and an igloo is **not** locked.

## 7. Dev labels (test builds only)

The last piece card, with a yellow border and a "TEST BUILDS ONLY" badge, shows the level 1 example with tags `S1`, `O1 bump`, `S2`, `O2 bump`, `R1`, `G1` above each thing, plus the order strip along the top. This follows spec §13: stable IDs, a level prefix (`L1 O2`), labels above each thing, an order strip, and memory of the last thing he hit or splashed from. **These labels never appear in the real game.** They are also deliberately **not** drawn inside the phone-frame play stills.

## 8. How the sheet follows the spec

- No fish, magnet, stored boost, brake, reverse, 2-tap higher jump, multi-route maze or guiding help appears anywhere.
- No numbers are locked. The 58 pt penguin, the bump and snowman sizes, the shelf height, the ramp size, the gap lengths and the camera are all **drawing choices for this sheet** and stay **playtest knobs** (spec §15).
- The arcs in the diagrams are illustrations, not tuned physics.

## 9. Art needed (art request, not made yet)

- **Rive ski rig for the penguin, side view:** glide/idle on skis, hop (anticipation, squash), landing squash, in-air trick (flip and grab variants), bump wobble, snowman giggle-bounce, edge stumble, slush slow-down, splash pop-up with goggle shake-off, and finish. It must match art v1 clay exactly.
- **Slope kit:** downhill, steeper, flat and uphill slope pieces with the snow cap and cut-away ice body; the ramp; the ice cliffs at gap edges; the water gap surface; and the ice shelf (with ends and icicles) at one extra height.
- **Pieces as final sprites:** snow bump, snowman (plus wobble), slush (plus drag spray), and the wind swirl (plus a short swirl animation when crossed).
- **FX:** ski spray (natural only, scaled with speed), landing puff, trick sparkles, splash crown and droplets.
- **Finish scene:** not designed.
- **Backdrop:** the existing penguin sky and far strip are reused. A slope-specific mid layer may be wanted later; not decided.

## 10. Not decided yet

- The finish scene after the gap (plain far ice here; no igloo locked) and the celebration.
- Exact sounds (the table above is a proposal), and the spoken intro and win lines. There is no guiding spoken hint.
- Whether this game gets a level-map or settings button. Only the standard back-to-zoo button is drawn.
- All sizes, speeds, hop height, ramp launch, lip-tap window, trick delay, gap lengths, shelf height and camera (playtest knobs, spec §15).

## 11. Not in this game

Fish · magnet · stored boost · brake · reverse · 2-tap higher jump · multi-route maze · any guiding help (ghost line, hint hand, demo, ramp glow, "fast enough" cue, help after splashes, guiding spoken hint).

## 12. Honest notes on the art

- **Penguin match:** the ski pose clearly reads as the same character (same palette, eyes, cheeks, beak and soft clay). The body is in a slight three-quarter profile rather than a strict flat side view, which suits a side-scroller. Next to the art v1 render, the new pose's clay is slightly less smooth and its lighting a touch flatter. The final Rive rig should be built from art v1 parts so the match is exact.
- **Splash pose:** charming and on-model in colour, but its clay texture is a little grainier than art v1.
- **Slope, shelf, ramp and water** were painted with the compositor in the same white-cap, pale-blue-ice language as the existing far strip. They read clearly, but they are flatter than hand-made clay art, and the portrait still has a large plain ice body below the slope. Final art should give those surfaces more sculpted clay detail.
- **Level diagrams** are small and busy at full-sheet size; open `sheet/levels/L*.png` for a closer look.

## 13. Re-making the sheet

From `sheet/`: run `python3 tools/play_stills.py`, then `python3 tools/cards.py`, then `python3 tools/compose.py`. This rebuilds the stills, pieces, level diagrams and `../design-overview.png`. These scripts only draw pictures for this sheet; they are not game code.
