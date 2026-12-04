# tinyZoo — Penguin ski: rules and level generator spec

**What this is:** the rules of penguin ski and the rules a level generator follows. [`DESIGN.md`](DESIGN.md) shows the same rules and the look. The two documents say the same thing.

**Current state:** Level 1 is the implemented course (`src/games/penguin/`). Levels 2–8 are specified here and are not implemented. No level generator is implemented; Level 1 is placed by hand in `course.ts` from the values in `knobs.ts` (§15).

**Units:** distances and heights in pt (CSS px at the base phone scale, §2.3), speeds in pt/s, times in seconds. Heights are measured up.

---

## 1. Place in tinyZoo

tinyZoo is a 2D kids' zoo game for phones, in portrait and landscape, in English, with no reading required and big tap targets.

Penguin ski is aimed at ages 4–8. It has one real fail (the water gap) and a little more to think about than the other animal games (speed, shelves, path choice). A younger child who only taps to jump still has fun: a splash restarts at once, and on Level 1 a run that gets over the wall without hitting it clears the sea.

Penguin ski has **no guiding help** (§3.4). The other tinyZoo games keep their own hint rules.

---

## 2. Presentation

### 2.1 View

- Side view, 2D. The penguin skis **left to right**.
- The penguin is **small**: 58 pt tall (skis to the top of his head) at the base scale. A long stretch of slope is visible ahead.
- **No HUD and no words** on the play screen: no score, no speed bar, no lives, no progress bar. The whole screen is the tap target. Space and ↑ also tap on a keyboard.
- **Chrome:** only the standard tinyZoo back-to-zoo button, top-left inside the safe area.

### 2.2 Art in the game

- **Penguin:** the design-sheet ski still (`games/penguin-ski/sheet/penguin-ski-side.png`, used in game as `art/v1/games/penguin/ski-side.webp`): navy body, cream belly and face, orange beak, pink cheek, coral-red goggles with a sky-blue lens over his eyes, coral ski boots, teal skis with curled tips. Code squashes, stretches, tilts and rotates it. There is no Rive ski rig. `art/v1/rive/penguin/penguin.riv` is not used for skiing.
- **Bump** and **splash pose:** the sheet cutouts (`art/v1/games/penguin/bump.webp`, `splash.webp`).
- **Slope, ice slab, ramp, wall, cliffs, water and finish gate:** drawn in code in the white-cap, pale-blue ice language of the penguin scene. A long bump is the bump cutout stretched to its length. A burst bump is drawn as a low, broken mound with lumps of snow around it.
- **Backdrop:** the existing penguin scene sky (`sky-portrait` / `sky-landscape`) and far hills (`far`), with a light white haze over them. The far hills are bottom-anchored and scaled to fill from a little above the run down to the bottom of the screen. They pan once across their width over the whole run, with no repeat. The penguin scene's flat pond (`mid`) and foreground rocks are not used.
- **Ice slab:** under the snow surface the ice is a slab 110 pt deep with a soft darker underside line and two faint strata lines. Below the slab the far hills show. The slope surface also continues 2400 pt behind the start; the screen left of him is never empty.
- **Water:** the sea fills the gap between the two cliffs only. Its surface sits 60 pt below the cliff tops, with a gentle moving wave line, and it is drawn down to 170 pt below the cliff tops, a little deeper than the slab's underside, so it reads as sea.
- **Finish gate:** two short ice posts (one a little behind the other) with snow caps, a coral rope between their tops and a small coral flag on the front post. He passes between them.

### 2.3 Camera

- World scale = the screen's short side ÷ 390, clamped to 0.85–1.6. Portrait and landscape show the same world at the same scale; landscape shows more track ahead.
- The penguin sits 22 % in from the left. His ground sits 42 % down the screen in portrait and 36 % down in landscape.
- The camera frames the ground 320 pt ahead of him, so the slope ahead stays in view, and follows height changes with an ease of 5 per second.

### 2.4 Sound and voice

- **No voice and no music** in penguin ski, from opening to closing, including the celebration. No intro line, no win line, no spoken hint. Any line still being spoken when the game opens is stopped. Background music is held silent while the game is open and plays again at the saved volume when it closes. The player's music and voice settings are not changed. Every other tinyZoo game keeps its voice and music.
- Sound effects: hop = whoosh; landing = crunch (lower for the ramp landing); bump hit = soft low crunch; wall hit = soft crunch plus a boop; ramp launch = whoosh, plus a higher whoosh when the lip tap counts; trick = chime; splash = splash, then a short happy blip 0.38 s later. The celebration's own win sound plays.

---

## 3. The feel of the ride

### 3.1 Always sliding

- The level starts with him already sliding at **130 pt/s**. There is no start button and no accelerate button.
- He is always moving forward while skiing. The one mid-course stop is a **wall hit** (§6.2): he waits against the wall until the next tap. He also stops in the splash (§5). He keeps moving through the finish gate.
- He **never moves backwards**. There is **no brake**.
- While skiing on the course his speed never drops below **60 pt/s**.

### 3.2 Downhill, ice and uphill

On the snow, each second his speed changes by `slopePull × grade − iceDrag × speed²` (slopePull 450, iceDrag 0.0008), never below 60.

- **Downhill** speeds him up, **gradually**. Ice drag keeps a cruise speed per slope kind: cruise = √(slopePull × grade ÷ iceDrag).
  - Gentle (grade 0.04): cruise **150 pt/s**.
  - Steeper (grade 0.25): cruise **375 pt/s**, 2.5× the gentle cruise.
  - Going from the gentle cruise to 90 % of the steeper cruise takes about **3.6 s**.
- **Ice** keeps most of his speed: on flat ice (grade 0) only the drag slows him.
- **Uphill** (grade −0.06) slows him **slowly**. It **never stops him** and **never sends him back**; the 60 pt/s floor holds. On the Level 1 uphill `S3` (650 pt):
  - entering at 375 pt/s he reaches the top at about 187 pt/s;
  - entering at 300 he reaches the top at about 132;
  - entering at 200 or 150 he reaches the top at about 73, just above the floor, still sliding forward.
- Slope kinds ease into each other over 160 pt at each joint.
- On the ramp his speed holds (§4.2).

### 3.3 Controls

The only control is **one tap to jump**. The whole playfield is the tap target. No steering, no crouch, no second button, no brake.

### 3.4 No guiding help

No ghost line, no hint hand, no demo animation, no "jump now" cue (at a bump, the wall or the ramp), no glow, no extra speed or other assist after repeated splashes, no ramp that lights up to say he is fast enough, no guiding spoken hint, no idle hint hand.

### 3.5 Natural juice and the speed read

Natural physical juice is allowed. It is never a meter, a number, a "fast enough" cue, ramp lighting or guiding help.

- **Ski trail (the main speed read):** a groove pressed into the snow, with a line of kicked-up white snow just above it, laid behind the skis while he is on the snow. Each part of it fades out over **0.4 s**, so the trail's length grows with speed: about 3× longer at 375 pt/s than at 130 pt/s. It is thicker at speed (7 pt groove at the steeper cruise, at least 1.5 pt when slow), and the kicked-up snow lifts a little higher the faster he went. When slow the trail is thin and short.
- **Snow spray** behind the skis: more particles and bigger ones the faster he goes (spray rate 0.16).
- **Wind wisps:** soft white curved streaks streaming off him only above **230 pt/s**. Above that, more of them and longer the faster he goes. None at or below 230.
- **Speed lean:** on the snow he leans into the run, from none at 150 pt/s up to 0.12 rad at 375 pt/s. He also tilts with the slope on the snow, and in the air eases toward his flight line.
- Hop stretch, landing squash and snow puff (§4), bump burst and wobble (§6.1), wall bonk (§6.2), trick sparkles (§4.3), splash (§5), and the sounds in §2.4.
- With reduced motion: about half the puffs and sparkles, a smaller bump burst (the wobble stays), spray at 40 %, no wind wisps, no splash shake and no restart flash.

---

## 4. Jumping

### 4.1 The hop

- **A tap on the snow** is a hop of the **same height every time: 90 pt**, with gravity 720 pt/s². A hop on level ground stays in the air about **1.0 s**.
- **Speed changes how far he travels in the air, not how high he goes.**
- The hop clears a bump. A long bump is cleared only by a hop fast enough to stay above it for its whole length (§6.1). The wall (46 pt) is lower than the hop, so the hop is how he gets past it.
- **A double tap on the ground is one jump**: a tap within the first 0.22 s of a jump does nothing.
- **In the air over a downhill**, the hill may raise his forward speed (the same pull as on the snow) and never lowers it.
- **In the air over an uphill**, his forward speed changes exactly as on the snow: he loses speed.
- Hop height, the trick and the landing do not depend on that air speed rule.
- Hop: a short stretch and a whoosh. Landing: a squash, a snow puff and a crunch.

### 4.2 The ramp

- **Only the ramp** turns speed into a big jump.
- The ramp `R1` is a packed-ice kicker 110 pt long that rises 34 pt to its lip, at the near edge of the water gap. The ramp counts as level ground: his speed **holds** on it, so even a slow approach reaches the lip.
- At the lip he always launches **forward**: upward speed = 1.3 × his speed at the lip; forward speed = his speed at the lip. Fast = farther and higher. Slow = a short jump that comes up short and splashes. He never stops on the ramp and never slides back.
- A tap on the ramp never lifts him off early.
- **Lip tap:** extra air only when both are true: this jump is the ramp launch (his feet leaving the lip), and the tap comes at the **takeoff**: the last **16 pt** of the ramp, up to the instant he leaves the lip. Extra upward speed = **0.35 × his speed at the lip** (about 123 pt/s at 352 pt/s, about 42 pt/s at 120 pt/s), so it is noticeable when he is fast and small when he is slow.
  - A tap earlier on the ramp does nothing to the jump and is not remembered.
  - A tap after he has left the lip is not a lip tap. A later tap in the air is the trick (§4.3).
  - A child who taps whenever still gets the ordinary ramp launch. Level 1 never needs the lip tap.
- If he hops just before the ramp and passes the lip in the air, he gets the ordinary ramp launch only, with no lip bonus.
- Off the ramp (over the gap and the far ice) his forward speed is fixed.
- The ramp jump hangs longer and goes higher than a hop.

### 4.3 Tricks

- **A second tap once he has been in the air at least 0.22 s** does a trick: a full flip around his middle over 0.6 s, with star sparkles and a chime. One trick at a time.
- The trick is visual only. It **never** changes whether he lands or clears the gap.
- No 2-tap higher jump, no hold-to-crouch.

---

## 5. The only fail: the water gap

- A **water gap** is a stretch of sea in the ice seen from the side, with ice cliffs on both sides. "Short" means easy to clear; "longer" or "wide" means it needs more speed. The Level 1 sea `G1` is wide (380 pt): a clean line clears it; a line that is not fast enough at the lip splashes.
- **The water gap is the only way to fail.** Hitting a bump, hitting the wall, hitting a snowman, missing a shelf or falling off a shelf is never a fail.
- **Landing:** if his feet reach the far cliff no more than 12 pt below its top, he lands on the far ice. Lower than that, he meets the cliff face, drops into the water and splashes.
- **Splash:** a comic splash with a crown of droplets. He pops up laughing from the water with his goggles knocked crooked and shakes off. The splash lasts 1.25 s, then the level restarts at once from the start at 130 pt/s, with a soft flash over the cut. No fail screen, no sad face, no "you lost", no message to read.
- **Finish:** the finish is the **gate** `F1` on the far ice (§6.3). Landing on the far ice is not the finish by itself. After a clearing landing he keeps skiing (no braking) until he passes the gate; flying through the gate in the air also counts. 0.35 s after he passes it, the shell's standard tinyZoo celebration runs (`api.onWin()`), unchanged. A splash never reaches the gate. The far ice is plain flat ice 1400 pt long; there is no igloo.
- Taps during the splash or after the finish do nothing.

---

## 6. Things on the course

### 6.1 Obstacles (O)

Obstacles cost speed. They do not end the run.

| Kind | What it is | Clearing it | Hitting it |
| --- | --- | --- | --- |
| **Snow bump** | Low and round: 64 pt wide, 22 pt high, a soft rounded profile. | A hop clears it. A hop that clears it does not burst it and costs no speed. | Only the middle counts as a hit (14 pt at each end never does). He **plows through it**: he does not pop up, he stays on the snow and keeps moving forward. The mound **bursts** in white snow chunks and fine spray thrown up and forward, and stays a low, broken mound. He **wobbles**: a small rock of the body (0.35 rad, 2.5 rocks per second, easing out over 0.8 s), not a spin. A soft low crunch. He keeps 55 % of his speed (never below 60) and holds that lower speed for 1.0 s, on the snow and in the air, before the hill speeds him up again gradually. A hop that is too low over the bump also counts as a hit. |
| **Long bump** | A bump 220 pt long: the same 22 pt height, flat on top, with the same rounded ends. | A hop clears it only if he stays above it for its whole length (past the 14 pt at each end). A hop at 375 pt/s does; a hop at 150 pt/s does not. | The same as a bump: plow through, burst, wobble, 55 % of his speed held for 1.0 s. |
| **Snowman** (from level 2) | About the penguin's own height. | A hop at a fair speed clears it. | A bigger giggle-bounce and a larger loss of speed than a bump. |
| **Slush** (from level 8) | A low, wide, grey-lilac mushy strip. Cannot be jumped. | A shelf is the way around it. | Skiing through it drags him for as long as he is in it; the spray goes grey and mushy. |

A bump and a snowman differ only in height and in how much speed a hit costs. A wall hit is not a snow burst (§6.2). Snowman and slush values are in §15.

### 6.2 Wall (C)

The wall is a small ice cliff across the path. It is not an obstacle that costs speed and it is not a fail.

- **Look:** a block of packed ice standing on the slope, 34 pt thick and 46 pt tall above the slope, with a flat top: pale-blue ice gradient, rounded top corners, a soft blue outline, two vertical white ice lines on its face, and a white snow cap along the top. Temporary art in the same ice language as the slope and ramp. Not a snowman.
- It is taller than a bump and lower than the ordinary hop.
- **Clearing it:** if his feet are at or above the wall's top when his ski tips reach its face, he goes over and **keeps his speed**. He may land on its flat top; skiing off its back edge drops him to the slope.
- **Hitting it:** his ski tips reach the face (feet 22 pt before it) with his feet below the top, on the snow or in the air. He **stops against the wall**: speed 0, a short squash and a small brief wobble, a soft crunch and boop, a snow puff at the face. He **waits there**. No bounce, no going backwards, no splash, no fail screen, no sad face.
- **Restart:** the next tap is the **ordinary hop** (same height). While climbing he rises **straight up** and does not move forward until his feet clear the top. Then he continues at **130 pt/s**, held for **1.3 s** counted from the tap, and then the downhill speeds him up again gradually.
- No jump cue, no glow, no hand.
- In dev labels the wall is `C1 wall`, and a wall hit is remembered as the last thing hit.

### 6.3 Finish gate (F)

- An ice gate with a flag on the far ice: two short ice posts in the ice language of the wall, a rope between them and a small coral flag (§2.2). Temporary art.
- **Crossing it is the finish**, on the snow or in the air (§5). He keeps moving through it.
- It sits 140 pt past the far cliff edge: a clean clearing landing comes down before it while he is still moving fast, and a bigger jump (for example with the lip tap) may fly through it.
- In dev labels the gate is `F1 gate`.

---

## 7. Wind (W, from level 3)

- A wind swirl is something he **crosses** on the path. He skis through it, or makes a small hop into a swirl that sits slightly in the air, and gets a speed boost **at that moment**. The swirl wraps around him as he passes, with a whoosh.
- It is **not** stored for later. Which path he takes decides whether he gets it.
- **A level that has wind must be clearable without it.** The generator always keeps a clearing line that does not use the wind.
- The first time wind appears, the swirl is easy to cross (on the path, or a small hop up).

---

## 8. Shelves (H, from level 4)

A **shelf** is a raised strip of ice at **one extra height** above the main slope, which he hops onto with the ordinary hop and skis along. There is one extra height only, not a stack of routes and not a maze. A shelf is a **separate placed object** (§12.2).

A shelf does one of two jobs:

1. **A high path on the way:** it runs above an obstacle (a bump, a snowman, or from level 8 slush). Skiing along it keeps his speed.
2. **A second way across the water:** it starts before the gap and continues over it as a bridge. If he hopped up in time, he skis across and does not need ramp speed. If not, he stays on the slope, where the ramp works if he is fast enough and he splashes if he is not.

Speed rules:

- **Not taking a shelf does not slow him.**
- A **clean drop off the end** keeps his speed.
- He loses speed **only if he catches the edge** (a small stumble, landing on the slope below).
- Falling off a shelf is **never a fail by itself**.

---

## 9. What a level is

- Each level is **one slope run**: a chain of slope pieces with placed objects, ending at a **ramp and a water gap**, then the far ice and the finish gate.
- **Level 1** contains bumps, a long bump, an uphill, a wall, the ramp, a wide sea and the finish gate (§10).
- **From level 2 on, each level introduces one new concept** (§11). Difficulty rises only **very slightly** between levels. A level never introduces several new things at once.
- Known concepts may reappear in later levels **only at the counts in the shape table (§12.3)**.
- At least one line through every level clears. A level is never impossible.
- Things to jump come about every 1.5–2.5 s at the speed he has there, with no long empty stretches.
- Levels 2–8 each target about 60 seconds of skiing; later levels are slightly busier (a few more objects), not longer.

---

## 10. Level 1

### 10.1 Order

`S1` `O1` `O2` `O3` `S2` `O4` `O5` `O6` `O7` `S3` `S4` `C1` `R1` `G1` `F1`.

Labelled pieces: `S1`–`S4`, `O1`–`O6` (ordinary snow bumps), `O7` (long bump), `C1` (wall), `R1` (ramp), `G1` (wide sea), `F1` (finish gate). 15 labels.

### 10.2 Slope pieces (the chained ground)

| ID | Kind | Grade | Length | Course x |
| --- | --- | --- | --- | --- |
| `S1` | gentle | 0.04 | 1010 | 0–1010 |
| `S2` | steeper | 0.25 | 2800 | 1010–3810 |
| `S3` | uphill | −0.06 | 650 | 3810–4460 |
| `S4` | steeper | 0.25 | 1300 | 4460–5760 |

Joints ease over 160 pt. After `S4` comes the sea `G1`, then 1400 pt of flat far ice at the cliff-top height.

### 10.3 Placed objects

| ID | Kind | On | Position on that piece | Course x |
| --- | --- | --- | --- | --- |
| `O1` | bump | `S1` | 260 | 260 |
| `O2` | bump | `S1` | 560 | 560 |
| `O3` | bump | `S1` | 860 | 860 |
| `O4` | bump | `S2` | 250 | 1260 |
| `O5` | bump | `S2` | 850 | 1860 |
| `O6` | bump | `S2` | 1550 | 2560 |
| `O7` | long bump, 220 long | `S2` | 2150 (center) | 3050–3270 |
| `C1` | wall | `S4` | 480 (front face) | 4940–4974 |
| `R1` | ramp | `S4` | end (lip) | 5650–5760 |
| `G1` | sea, 380 long | `S4` | end (near edge) | 5760–6140 |
| `F1` | finish gate | `G1` | 140 past the far edge | 6280 |

### 10.4 The ride

1. He starts sliding on the gentle `S1`, fairly slowly (130 pt/s, cruise 150). He hops `O1`, `O2`, `O3`. `O1` comes about 1.95 s in.
2. `S2` is long and steeper. He speeds up gradually toward 375 pt/s while hopping `O4`, `O5`, `O6`, then meets the long bump `O7` near the cruise: a hop at that speed clears it and lands on `S2`, and he skis a little before `S3`.
3. `S3` is the uphill right after `S2`. He slows gradually, never stops and never slides back (§3.2). A fast entry is clearly faster at the top than a slow entry.
4. `S4` goes downhill again (steeper). On it stands the wall `C1`: hop it and keep speed, or hit it, wait, tap, and go on slowly (§6.2).
5. The rest of `S4` speeds him up again, then the ramp `R1` launches him over the wide sea `G1`. Fast enough: he lands on the far ice and skis through the gate `F1`. Not fast enough: he splashes and the level restarts.

On a clean line a bump comes every 1.6–2.3 s, about 4.5 s pass from `O7` across the uphill to the wall, and about 2.2 s from the wall to the ramp.

### 10.5 Level 1 outcomes

| Line | Result | Speed at the lip | Time to `F1` or splash |
| --- | --- | --- | --- |
| Clean: hop every bump, `O7` and the wall, no lip tap | clears, lands about 92 pt past the far edge, skis through `F1` | about 352 | about 24 s |
| Hit `O7` only | clears | about 349 | about 26 s |
| Hit only the wall (tap to get over it) | splashes | about 303 | about 26 s |
| Hit every bump, `O7` and the wall, tap only at the wall | splashes | about 303 | about 37 s |
| The wall-hit line with the lip tap | clears | about 303 | about 26 s |
| A slow approach, 120 pt/s at the lip | splashes | 120 | — |

- Clearing the sea needs about 305–310 pt/s at the lip without the lip tap.
- A clean line clears without the lip tap. Level 1 does not need the lip tap.
- A line that is not fast enough at the lip comes up short and splashes. The water is the only fail.
- Level 1 has no snowman, wind, shelf or slush.

---

## 11. Levels 2–8 (concept order)

Each entry is one new concept, with only a slight rise in difficulty. Object counts are in §12.3. Levels 1–4 have a **downhill before the ramp**, where a hit can win back speed.

| Level | New concept | What this level is | Notes |
| --- | --- | --- | --- |
| **2** | A **snowman among the bumps** | A short slope ending in a ramp and a short gap; one of the things to jump is a snowman (taller, costs more speed if hit). Bumps also appear. | No wind, shelves or longer gap on this level. |
| **3** | **Wind on the path** | A visible wind swirl on the slope gives a boost if he crosses it. Clearable without the wind. | The boost is crossed, not stored. |
| **4** | A **shelf over an obstacle** | A short ice shelf sits above a bump or a snowman. Hopping up lets him ski over it and keep speed for the ramp. Staying on the low path costs nothing by itself. | The shelf is a bypass on the approach, not a way across the water. |
| **5** | A **longer water gap** | Speed at the ramp matters more. A clean, fast line clears. A slow or badly hit line often comes up short. The lip tap helps more here, and a clean fast line clears without it. | One concept: the gap is longer. No path choice. |
| **6** | A **real path choice** | Two lines, for example a shelf line and the low path. The wind may sit on one line; a clearing line without wind exists. | Still one extra height, not stacked routes. |
| **7** | A **shelf that crosses the water** | A long shelf starts before the gap and continues over it as a bridge. Hop up in time and ski across; stay low and the ramp works if he is fast enough, otherwise he splashes. | The shelf is a second way across the water. |
| **8** | **Slush** | Slush as the third obstacle kind: it cannot be jumped, skiing through it drags, and a shelf is the way around. | The one new concept on this level. |

---

## 12. The generator

### 12.1 What it does

The generator strings a chain of slope pieces and a set of separately placed objects into a playable level that follows the rules above. Changes to a level are asked for by label, for example `L4 H1, move it later` or `L2 O3, make it a bump`.

### 12.2 Object model

- **Slope pieces (`S`)** are the **chained ground**. Each has a kind (gentle, steeper, flat or uphill) and a length. The penguin skis along the chain.
- **Obstacles (`O`)**, **walls (`C`)**, **shelves (`H`)**, **winds (`W`)**, the **ramp (`R`)**, the **water gap (`G`)** and the **finish gate (`F`)** are **separate placed objects**. Each has its own stable ID and a position: the slope piece it sits on, and either a distance in pt from that piece's start or `end` (the ramp's lip and the gap's near edge sit at the end of the last piece). The finish gate sits on the gap instead: a distance past its far edge. Objects are not painted into a slope piece.
- An **obstacle** position is its center. A **wall** position is its front face. A **ramp** position is its lip; it rises over the 110 pt before it. A **gap** has a length; a **shelf** has a length and sits at the one extra height over a span of the course.
- **Moving or changing one object does not change the slope or any other object.** `L4 H1, move it later` moves only that shelf. `L2 O3, make it a bump` changes only that obstacle's kind.
- **IDs never renumber.** A new object gets a new ID; existing IDs stay as they are. Level 1's `O1`–`O6` keep those IDs; the long bump is `O7`.

| Piece | Letter | What it is | Variants / notes |
| --- | --- | --- | --- |
| Slope piece | **S** | Chained ground | Gentle, steeper, flat or uphill. Has a length. |
| Obstacle | **O** | Separate object on the slope | Snow bump, long bump, snowman or slush (slush from level 8). Kind shown on the label, e.g. `O3 snowman`, `O7 long bump`. |
| Wall | **C** | Separate object on the slope | Small ice cliff: hop it or wait against it until the next tap (§6.2). Label `C1 wall`. |
| Shelf | **H** | Separate object at one extra height | High path over an obstacle, or a bridge over the water. Has a length and a span. |
| Wind | **W** | Separate object on a path | A swirl crossed on a path. |
| Ramp | **R** | Separate object at the end | The only place speed becomes a big jump. |
| Water gap | **G** | Separate object at the end | The sea crossing. The only fail. Short, longer or wide. |
| Finish gate | **F** | Separate object on the far ice | Crossing it is the finish. Label `F1 gate`. |

### 12.3 Shapes for levels 2–8

The counts below are the shape of levels 2–8. The generator does not add objects beyond this table. The table places no wall (`C`) on levels 2–8.

| Lv | Slope pieces S | Bumps | Snowmen | Wind | Shelf | Slush | Ramp | Gap | Labelled pieces | New idea |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **2** | 3 | 2 | 1 | 0 | 0 | 0 | 1 | short | **8** | Snowman among the bumps |
| **3** | 3 | 2 | 1 | 1 | 0 | 0 | 1 | short | **9** | Wind on the path, clearable without it |
| **4** | 4 | 2 | 1 | 0 | 1, over an obstacle | 0 | 1 | short | **10** | Shelf over an obstacle. No wind on this level |
| **5** | 4 | 2 | 1 | 1 | 0 | 0 | 1 | longer | **10** | Longer gap. No path choice. No shelf required |
| **6** | 4 | 2 | 1 | 1, on one of the two lines | 1 (the choice) | 0 | 1 | longer | **11** | Path choice. A clearing line without wind exists |
| **7** | 4 | 2 | 1 | 1 | 1, a bridge over the water | 0 | 1 | longer | **11** | Shelf across the water. No second shelf required |
| **8** | 5 | 2 | 1 | 1 | 1, over the slush | 1 | 1 | longer | **13** | Slush; the shelf is the way around |

Labelled pieces count every `S` and every placed object:

- **L1: 15** — `S1`–`S4`, `O1`–`O6` bumps, `O7` long bump, `C1` wall, `R1`, `G1`, `F1` (§10)
- **L2: 8** — 3 slope pieces, 2 bumps, 1 snowman, 1 ramp, 1 gap
- **L3: 9** — 3 slope pieces, 2 bumps, 1 snowman, 1 wind, 1 ramp, 1 gap
- **L4: 10** — 4 slope pieces, 2 bumps, 1 snowman, 1 shelf, 1 ramp, 1 gap
- **L5: 10** — 4 slope pieces, 2 bumps, 1 snowman, 1 wind, 1 ramp, 1 longer gap
- **L6: 11** — 4 slope pieces, 2 bumps, 1 snowman, 1 wind on one of the two lines, 1 shelf (the path choice), 1 ramp, 1 longer gap
- **L7: 11** — 4 slope pieces, 2 bumps, 1 snowman, 1 wind, 1 shelf-bridge, 1 ramp, 1 longer gap
- **L8: 13** — 5 slope pieces, 2 bumps, 1 snowman, 1 wind, 1 shelf over the slush, 1 slush, 1 ramp, 1 longer gap

The IDs and order of objects on levels 2–8 are assigned when the level is generated; once assigned they never renumber.

**Placement rules:**

- The new concept is placed **once, clearly**: not as the very first thing, and not only in the last moment before the ramp, except when the new concept **is** the crossing (the longer gap on level 5, the shelf-bridge on level 7).
- **Levels 1–4** have a **downhill before the ramp**.
- Known pieces repeat **only at the table's counts**.

### 12.4 Inputs per level

- The concept for that level (§11) and its row in the shape table (§12.3).
- The **length** of each slope piece and the **position** of each object.
- **How fast he should be** when he meets each obstacle (for example fairly slow at the first bump, faster after a steeper slope).
- The **length** of a short or longer gap (short or longer comes from the table).
- The **length and span** of a shelf, and whether a wind sits on the ice or slightly in the air.

### 12.5 How it builds a level

1. Read the level's concept (§11) and its shape row (§12.3).
2. Lay down the **chain of slope pieces** of the kinds the level needs.
3. **Place** the counted objects as separate objects on the chain, each with a stable ID: obstacles, shelf, wind, and at the end the ramp and the water gap.
4. Place the **new concept once, clearly** (§12.3 placement rules).
5. Use **only** the objects the table allows, at its counts. Fit the run by changing slope-piece lengths and object positions, not by adding objects.
6. On **levels 1–4**, include a **downhill before the ramp**.
7. On a level with a shelf-bridge (level 7), the bridge is a separate shelf over the gap, and the ramp stays a separate object as the low path's way across.
8. **Simulate** the level (§12.6). If it fails a check, change positions or slope lengths, or rebuild. Never emit a level that fails the checks.

A level is the chain of `S` pieces plus a list of placed objects (`O`, `C`, `H`, `W`, `R`, `G`, `F`), each with its ID and position (and, for a gap or shelf, its length). Level 1 is written this way in `course.ts` (`level1()`).

### 12.6 Simulation checks (must pass)

The simulator rides the course with the game's own rules and values (`simulate()` in `logic.ts`, same `knobs.ts` as the game), including hops, hits, the wall, winds, shelves and the ramp, and proves:

- **At least one line clears the water.**
- A **clean line** (no hits, a sensible path, no lip tap) clears.
- **Wind is never the only way to clear**: a clearing line without wind exists, including on levels 6 and 8.
- On **level 8** the shelf line clears. The low path through the slush may splash if he is too slow.
- On later levels a hit with no recovery may often splash. On **levels 1–4** a hit is still often recoverable on the downhill before the ramp.
- **He never stops mid-course except waiting at a wall**, never goes backwards, and an uphill never brings him to 0. Running out of speed shows up as a short jump and a splash at the gap.
- Things to jump come about every 1.5–2.5 s with no long empty stretch.
- **Level 1:** the order and positions in §10; a clean line (no lip tap) clears and reaches `F1`; a line not fast enough at the lip splashes, including a slow approach at 120 pt/s; a hop at 375 pt/s clears `O7` and lands on `S2`, and a hop at 150 pt/s does not clear it; a tap earlier on the ramp than the last 16 pt adds no air; the steeper cruise is about 2.5× the gentle cruise; reaching it takes about 3–4 s; a fast entry to `S3` is clearly faster at the top than a slow entry.

---

## 13. Dev-only labels

Labels exist only in dev and test builds. They never appear in the real game.

- **On** by default in local dev (`npm run dev`), **off** by default in a production build. `?labels=1` turns them on and remembers that on the device; `?labels=0` turns them off and forgets it.
- Every slope piece and placed object has a **stable ID** that never changes when something else is added or moved. A new object gets a new ID. IDs are unique within a level and are referred to with a level prefix: `L1 O2`.
- Letters:
  - **S** — slope piece (`S1`, `S2`, …)
  - **O** — obstacle, with its kind: `O3 bump`, `O3 snowman`, `O5 slush`
  - **C** — wall: `C1 wall`
  - **H** — shelf
  - **W** — wind
  - **R** — ramp
  - **G** — water gap
  - **F** — finish gate: `F1 gate`
- A small rounded label sits **above each thing**. A slope piece's label repeats along it every 900 pt. The label of the last thing hit (or the gap after a splash) is highlighted.
- An **order strip** along the top of the screen (right of the back button) shows the whole level in order, with the current piece in brackets, and the last thing hit or splashed from. Level 1: `L1  S1 O1 O2 O3 S2 O4 O5 O6 O7 S3 S4 C1 R1 G1 F1`, and after a hit, for example, `  ·  last: L1 O7 long bump (hit)`, `  ·  last: L1 C1 wall (hit)` or `  ·  last: L1 G1 (splash)`.
- The last thing hit or splashed from is remembered across restarts.
- With labels on, two test switches work: `?skiFrom=<id>` starts just before that labelled thing (a slope piece at its start, an obstacle or wall 400 pt before it, the ramp or sea 30 pt before the ramp, the finish gate on the far ice 10 pt past the sea), and `?skiSpeed=<pt/s>` sets the starting speed. A splash restarts at that same test start.
- Feedback form: `L4 O3, make it a bump`, `L2 H1, move it later`, `L1 C1, move it earlier`.

---

## 14. Not in this game

- Fish collectibles, or catching fish from ice holes
- A magnet
- A stored boost (wind is only a crossed, instant boost)
- A brake
- Reverse / sliding backwards
- A 2-tap higher jump, a hold-to-crouch
- Steering or a second button
- A multi-route maze of stacked paths
- Voice or music
- Guiding help of any kind (§3.4)

---

## 15. Values

Every tuning value lives in `src/games/penguin/knobs.ts` and nowhere else. The tests in `logic.test.ts` ride the real course with these values. The values are tunings of the feel described above; the described feel is the rule.

**Course (Level 1)**

| Knob | Value |
| --- | --- |
| `s1Length` / `s2Length` / `s3Length` / `s4Length` | 1010 / 2800 / 650 / 1300 |
| `grade` gentle / steeper / flat / uphill | 0.04 / 0.25 / 0 / −0.06 |
| `slopeBlend` | 160 |
| `farIceLength` | 1400 |
| `o1At` / `o2At` / `o3At` (on S1) | 260 / 560 / 860 |
| `o4At` / `o5At` / `o6At` (on S2) | 250 / 850 / 1550 |
| `o7At` (on S2, center) / `longBumpWidth` | 2150 / 220 |
| `c1At` (on S4, front face) | 480 |
| `wallHeight` / `wallWidth` / `wallStandOff` | 46 / 34 / 22 |
| `wallRestartSpeed` / `wallSlowTime` | 130 / 1.3 |
| `bumpWidth` / `bumpHeight` / `bumpHitInset` | 64 / 22 / 14 |
| `rampLength` / `rampHeight` / `lipTapLength` | 110 / 34 / 16 |
| `gapLength` / `waterDrop` / `seaDepth` | 380 / 60 / 170 |
| `f1At` (past the sea's far edge) | 140 |

**Speed**

| Knob | Value |
| --- | --- |
| `startSpeed` | 130 |
| `slopePull` / `iceDrag` | 450 / 0.0008 |
| `minSpeed` | 60 |
| `bumpSpeedKeep` / `bumpSlowTime` | 0.55 / 1.0 |
| `wobbleTime` / `wobbleAngle` / `wobbleRate` | 0.8 / 0.35 / 2.5 |

**Jumping**

| Knob | Value |
| --- | --- |
| `gravity` / `hopHeight` | 720 / 90 |
| `rampLiftPerSpeed` / `rampCarry` | 1.3 / 1 |
| `lipBonusPerSpeed` | 0.35 |
| `trickDelay` / `trickTime` | 0.22 / 0.6 |
| `landingGrace` | 12 |

**Splash and finish**

| Knob | Value |
| --- | --- |
| `splashTime` | 1.25 |
| `winPause` | 0.35 |

**View and camera**

| Knob | Value |
| --- | --- |
| `iceSlabDepth` | 110 |
| `sprayRate` | 0.16 |
| `trailTime` / `trailWidth` | 0.4 / 7 |
| `wispFrom` | 230 |
| `speedLean` | 0.12 |
| `penguinHeight` | 58 |
| `anchorX` / `anchorYPortrait` / `anchorYLandscape` | 0.22 / 0.42 / 0.36 |
| `lookAhead` / `cameraEase` | 320 / 5 |
| `baseShortSide` / `minScale` / `maxScale` | 390 / 0.85 / 1.6 |

**Levels 2–8 values with no number set**

- Snowman height and the speed a snowman hit costs; the speed that counts as "fair" for clearing a snowman
- Wind boost amount, and whether a swirl sits on the ice or slightly in the air
- Shelf height and length, and the speed an edge-catch costs
- Slush drag
- Longer gap length
- Slope-piece lengths and object positions for levels 2–8
