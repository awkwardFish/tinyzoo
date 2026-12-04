# tinyZoo — Penguin ski: design and level generator spec

**Status:** words-only design, plus an approved design sheet (`DESIGN.md`, `design-overview.png`). Not built. No moving mockup or code yet. On 2026-12-04, Erez said “you decide on all” about the four open questions, and “in general no help in the game (like animations that guide).” Those four were **decided by Grok** on that delegation. Later that day Erez liked design sheet v1, asked to put the level-shape design into this spec, and asked to confirm that shelves and other objects are separate objects that can be moved. The **object model** and the **level 1 shape** are locked. The object **counts** in the first-guess shape table are playtest knobs that Erez will correct by label after he skis. Still no code until a moving mockup.

**What this is:** the agreed rules for a pure-fun downhill ski game for the penguin, and the rules a level generator should follow so Erez can playtest and then point at exact pieces by label.

**What this is not:** a moving mockup or a build. The design sheet is approved; a moving mockup comes next, then code. Nothing here is a locked pixel size, speed, piece duration, or jump height. Where a later build will need a starting value, it is listed as a **playtest knob**, not as a decision. Object **counts** in §12.3 are first-guess knobs; slope **lengths**, speeds and hop height stay knobs too.

---

## 1. Place in tinyZoo

tinyZoo is a production 2D kids' zoo game, mainly for phones, in portrait and landscape. It is in English, with no reading required, spoken cues, and big tap targets. Erez's bar is no cutting corners.

The other animal games stay aimed at younger kids. **This penguin game is allowed to be the one game aimed at ages 4–6, and even 7–8.** It can have a real fail (the water gap) and a little more to think about (speed, shelves, path choice). It should still be immediately fun for a younger child who mostly just taps to jump. **This game is the exception** to other tinyZoo games' hint rules: it has no guiding help (see §3). That does not change the hint rules of the other games.

The current product spec still describes an older, never-designed idea: "slide on ice and catch fish" on a flat ice sheet. **This document replaces that direction.** Fish collectibles are out for now. Do not mix the two ideas.

**Process, unchanged:** this words stage first; then a design sheet and a moving mockup; then code. No code until Erez has seen the sheet and the mockup.

---

## 2. Art that is needed (not designed yet)

Current penguin art is front-facing, with orange feet, and no skis or goggles. The current penguin scene is a flat ice sheet with a water hole. There is no side view and no ski pose in the existing rigs.

This game needs **new art**, not yet designed:

- A **side view** of the penguin in ski boots, skis, and goggles.
- A **slope scene** (downhill ice, not the flat ice sheet).
- Pieces the course will use: snow bumps, snowmen, wind swirls, ice shelves, a ramp, a water gap, and slush (from level 8).
- A finish after the gap. A cozy end (for example an igloo) was mentioned in earlier talk; the exact end scene is **not decided**.

The penguin should be **smaller on screen** than the animals in the other games, so a good stretch of slope is visible ahead, in a Fun Run style. Erez said small is fine. The same idea has to work in portrait and in landscape: enough track ahead to see the next jump coming, in both orientations. How small he is, and how much slope is shown ahead, are **playtest knobs**. They are not designed in this document.

Spoken intro and win lines may still be needed later, as in the other games. This game does not get a guiding spoken hint. The exact lines are **not written here**.

---

## 3. The feel of the ride (locked)

This is a short downhill ski ride, seen from the **side, in 2D**.

- The penguin is **always sliding**. There is no accelerate button.
- A **downhill** makes him faster.
- **Ice** keeps most of that speed.
- An **uphill** slows him down.
- He **never slides backwards**. If he comes into an uphill very slowly, he either crests it or comes to a gentle stop. A downhill, or the next try, gets him moving again. There is **no brake** control.
- On a normal generated course that ends at the water, running out of speed should show up as a short jump and a splash at the gap, not as getting stuck in the middle. The generator must not place an uphill that can fully stall him with no way forward before the gap.

How much a downhill adds, how much ice keeps, and how much an uphill takes away are **playtest knobs**. The rule is only the direction of those effects.

The only control is **one tap to jump**. The whole playfield is the tap target. There is no steering in this version, no crouch, and no second button.

**No guiding help (locked).** This game has no guiding help of any kind. No ghost line, no hint hand, no demo animation, no “you should jump” cue, no extra speed or assist after repeated splashes, and no ramp that lights up or glows to say he is fast enough. Natural physical juice is fine and is not help: snow spray that simply looks bigger when he is going faster, squash, landing, and sound.

---

## 4. Jumping (locked)

**A tap on the slope** is a small hop of about the **same height every time**. That hop is high enough to clear a snow bump, and, at a fair speed, a snowman. **Speed mostly changes how far he travels while he is in the air, not how high he goes.**

**Only a ramp** turns speed into a big jump.

- If he reaches a ramp going fast, he flies farther.
- If he reaches a ramp very slowly, he still goes **forward**. The ramp still launches him, but the jump is short, so he comes up short and splashes. He does not stop on the ramp and he does not slide back.
- **Tapping right at the lip of the ramp** adds extra air. That is the grown-up timing skill. A child who taps whenever still gets the ordinary ramp launch from whatever speed they have.

**A second tap** does a trick (a flip or a grab, with sparkles) **only once he is clearly already in the air**. The trick is just for fun. It **never** changes whether he makes the landing or clears the gap. A **double-tap on the ground is just one jump**, not a trick and not a higher jump. The delay before an in-air tap counts as a trick, and the timing window for a lip tap, are **playtest knobs**.

There is no 2-tap higher jump, and no hold-to-crouch. Height of an ordinary hop is a **playtest knob**, within the locked rule above: one small, reliable height that clears a bump and, at a fair speed, a snowman.

---

## 5. The only fail: the water gap (locked)

A **water gap** is a gap of sea in the ice, seen from the side in this 2D game. "Narrow" or "short" means a short gap that is easy to clear. "Wider" or "longer" means a longer gap that needs more speed. It is never a 3D sea.

**The water gap is the only way to fail.** If he reaches the crossing too slowly, or his jump is too short, he comes up short, does a **comic splash** into the sea, shakes the water off his goggles, and the **level restarts right away**. There is no "you lost" screen, no sad face, and no fail message to read.

Anything else in the way only costs speed. Missing a shelf is not a fail. Hitting a snowman is not a fail. Falling off a shelf is not a fail by itself.

After a clear run he reaches the **finish** and gets the usual kind of tinyZoo celebration. The exact celebration is not designed here.


---

## 6. Obstacles (locked kinds)

Obstacles steal speed. They do not end the run.

| Kind | What it is | Clearing it | Hitting it |
| --- | --- | --- | --- |
| **Snow bump** | Low and round. | A small hop clears it. At speed he might ski over it with a little pop. | A slight wobble and a **small** loss of speed. |
| **Snowman** | Taller, about the penguin's own height. He must actually jump it. | A hop at a fair speed clears it. | A bigger giggle-bounce and a **larger** loss of speed. |
| **Slush** | The third obstacle type, introduced in **level 8**. Not in levels 1–7. He cannot jump over it. | The way around it is a shelf. | Skiing through it **drags** him (costs speed for as long as he is in it). |

The difference between a bump and a snowman is only **how high it is** and **how much speed it steals**. Exact heights (beyond "low" vs "about his height") and exact speed-loss amounts are **playtest knobs**. The speed at which a bump can be skied over with a little pop is also a **playtest knob**.

---

## 7. Wind (locked)

A wind swirl is something he **crosses on the path**. He skis through it, or makes a small hop into a swirl that sits slightly in the air, and gets a speed boost **at that moment**.

It is **not** a stored boost to pick up and use later. Because the boost happens where the swirl is, **which path he takes matters**: one line may have the wind, and the other may not.

Younger kids can ignore it. **A level that introduces wind must still be clearable without it.** In general, wind should not be the only way to clear a level, unless Erez later says otherwise. For now, the generator must always keep a clearing line that does not use the wind.

How strong the boost is, and whether a swirl sits on the ice or slightly in the air, are **playtest knobs**. The first time wind appears, a swirl that is easy to cross (on the path, or only a small hop up) is the safer starting point, but that placement is for playtest, not locked.

---

## 8. Shelves (locked)

A **shelf** is a raised strip of ice he can hop onto and ski along, above the main slope. He uses the same jump he already has. There is **one extra height**, not a stack of many routes, and not a Fun Run-style maze. A shelf is a **separate placed object** (labelled **H**), not painted into a slope piece. It can be moved or changed on its own (§12.2). How many shelves appear on each level follows the first-guess shape table in §12.3 (one shelf on levels 4, 6, 7 and 8 in that first guess).

A shelf can do two jobs:

1. **A high path on the way.** The shelf runs above an obstacle (a bump, a snowman, or, from level 8, slush). Hopping on lets him ski above it and keep his speed.
2. **A second way across the water.** The shelf starts before the gap and continues over it as a bridge. If he hopped up in time, he skis across on the shelf and does not need ramp speed. If he did not, he stays on the slope, where the ramp still works if he is fast enough, and he splashes if he is not.

**Speed rules for shelves:**

- Simply **not taking a shelf does not slow him**. He stays on the lower path at whatever speed he already has.
- A **clean drop off the end** of a shelf **keeps his speed**.
- He **only loses speed if he catches the edge** of the shelf.
- Falling off a shelf drops him onto the **slope below**, a bit slower only if he caught the edge; it is **never a fail by itself**. Only the water gap restarts the level.

How wide a shelf is, how high "one extra height" sits, and how much an edge-catch costs are **playtest knobs**.

---

## 9. What a level is (locked)

Each level is **one short slope** that ends at a **ramp and a water gap**, then the **finish**.

- Every level targets **about 60 seconds of skiing**. That is a design decision and a **playtest target**, not a locked physics number. Later levels get **slightly busier** (a few more objects in the same minute), not longer. How long each slope piece is remains a playtest knob.
- Erez will playtest and say what to change, by label. He will not specify every "slope, then flat, then up" by hand, so **an algorithm builds the levels**.
- **Each level introduces one new concept.** Difficulty rises only **very slightly** between levels.
- **Do not introduce several new things at once**, and do not introduce several new things at level 2.
- Known concepts may be reused in later levels once they have been introduced, **only at the counts in the first-guess shape table (§12.3)**, unless a later playtest changes that table.
- At least one line through the level must always clear. A level is never impossible.

---

## 10. Level 1 (locked structure)

Erez locked the shape of level 1. The stretch-to-a-minute choice was **decided by Grok** on 2026-12-04, on Erez's delegation (“you decide on all”). The generator must follow this structure, and must not silently add new concepts or new obstacle types.

1. The penguin starts sliding on a **small, fairly gentle slope**, going **fairly slowly**.
2. There is **one snow bump** to jump. Level 1 obstacles are snow bumps. The snowman is introduced in level 2, not here.
3. The slope then gets a **bit bigger and steeper**, and he **speeds up**.
4. There is **another snow bump** to jump.
5. At the end there is a **ramp across a short water gap**, and he reaches the finish.

The child is **jumping throughout**. The ramp at the end is the first time he really flies. The gap is **short enough that he almost always makes it**. Lip-tap extra air exists as a control from the first ramp, but level 1 must not depend on it.

To stretch toward about 60 seconds, **lengthen slope pieces of the same kinds**. Do not add a new concept, and do not add a new obstacle type. **Do not add a third bump.** Keep exactly two bumps. Level 1 will have **long quiet stretches on purpose** until Erez says it feels empty; only then can another bump of the same kind be added.

The locked labels, in order, are **`S1` (gentle), `O1 bump`, `S2` (steeper), `O2 bump`, `R1`, `G1`**: six labelled pieces. `S1` and `S2` are the chained ground. The bumps, the ramp and the gap are **separate objects** on that ground (§12.2).

---

## 11. Levels 2–8 (locked order)

The order below is **locked**. It was **decided by Grok** on 2026-12-04, on Erez's delegation (“you decide on all”). Each entry is one new concept, with only a slight rise in difficulty. This section is the concept. First-guess object counts, and which objects appear on which level, are in the shape table in §12.3. This section does not specify every slope, flat, and uphill, or the length of each slope piece.

Known concepts may repeat once they have been introduced. Early levels should still have a **downhill before the ramp**, so there is a moment to recover after a hit. Early levels must not feel unlucky.

| Level | New concept | What this level is | Notes |
| --- | --- | --- | --- |
| **2** | A **snowman among the bumps** | The same kind of short slope as level 1, still ending in a ramp and a short-enough gap, but one of the things to jump is now a snowman (taller, costs more speed if hit). Bumps from level 1 may also appear. | This is where the snowman is introduced. Do not also add wind, shelves, or a longer gap here. |
| **3** | **Wind on the path** | A visible wind swirl on the slope gives a boost if he crosses it. The level is still clearable without the wind. | This is the first boost. It is crossed, not stored. |
| **4** | A **shelf over an obstacle** | A short ice shelf sits above a bump or a snowman. Hopping up lets him ski over it and keep speed for the ramp. Missing the shelf leaves him on the low path; he does not lose speed just for staying low. | This teaches "raised ice is something I can stand on" before a shelf is ever the way across the water. |
| **5** | A **longer water gap** | Speed at the ramp matters more. A clean, fast line clears. A slow or badly hit line often comes up short. Lip-tap extra air is more useful here, but should not be the only hidden trick required if a clean fast line already clears. | This is still one concept: the gap is longer. Do not make this the first path-choice maze. |
| **6** | A **real path choice** | Two lines, for example a shelf line versus the low path. The wind may sit on one of the lines so the choice matters, but a clearing line without wind must still exist. | First time "which way do I take?" is the new idea. Still one extra height, not many stacked routes. |
| **7** | A **shelf that crosses the water** | A long shelf starts before the gap and continues over it as a bridge. Hopping up in time lets him ski across. Missing it leaves him on the slope, where the ramp still works if he is fast enough, and he splashes if he is not. | The shelf is now a second way across the sea, not only a bypass on the approach. |
| **8** | **Slush** | Reuses what came before, plus slush as the third obstacle type: he cannot jump over it, skiing through it drags, and a shelf is the way around. | This is the one new concept on this level. |

---

## 12. The generator

### 12.1 What it is for

The generator strings a chain of slope segments and a set of separately placed objects into a playable level that follows the rules above. Erez plays the result and asks for changes by label ("L4 H1, move it later" or "L2 O3, make it a bump"). "Fun" is not something the algorithm can guarantee. The real pass is Erez playing and saying what to change.

### 12.2 Object model (locked)

Yes: **shelves and the other objects are separate objects that can be moved.** This answers Erez's question directly. It is locked.

- **Slope segments (`S`)** are the **chained ground**. Each `S` has a kind (gentle, steeper, flat, or uphill) and a length. The length of each segment is a **playtest knob**, not a locked number. The penguin skis along this chain.
- **Obstacles (`O`)**, **shelves (`H`)**, **winds (`W`)**, the **ramp (`R`)** and the **water gap (`G`)** are **separate placed objects**. Each has its own **stable ID** and a **position along the course**. They are not painted into a slope piece, and they are not baked into the last slope.
- A **shelf** also has a **length** and sits at the **one extra height**, over a span of the course (above an obstacle, or continuing over the water as a bridge). Moving the shelf moves that span. It does not rewrite the slope under it.
- **Moving or changing one object does not rewrite the slope or the other objects.** `L4 H1, move it later` only moves that shelf. `L2 O3, make it a bump` only changes that obstacle's kind. The slope pieces and every other object stay as they were.
- **IDs never renumber** when something is inserted or moved. A new object gets a new ID. Old IDs stay as they were.
- The **ramp** and the **gap** are also separate objects at the end of the course, not baked into the last slope piece. They can be moved or have the gap made longer without rewriting `S` pieces.

| Piece | Label letter | What it is | Variants / notes |
| --- | --- | --- | --- |
| Slope segment | **S** | Chained ground | Gentle, steeper, flat, or uphill. Has a length (knob). |
| Obstacle | **O** | Separate object on the slope | Snow bump, snowman, or slush. Slush from level 8. Kind shown on the label, for example `O3 snowman` or `O5 slush`. |
| Shelf | **H** | Separate object at one extra height | High path over an obstacle, or a bridge over the water. Has a length and a span (knobs). |
| Wind | **W** | Separate object on a path | A swirl crossed on a path. |
| End ramp | **R** | Separate object at the end | The launch (and the only place speed becomes a big jump). |
| Water gap | **G** | Separate object at the end | The sea crossing. The only fail. Short or longer. |

### 12.3 Duration and first-guess shapes

Every level targets **about 60 seconds of skiing**. That is a design decision, and still a **playtest target**, not a locked physics number. How long each `S` piece is, and the exact length of a short or longer gap, stay playtest knobs. **Later levels get slightly busier** (a few more objects in the same minute), **not longer**.

The **counts** in the table below are a **first guess**, **decided by Grok** on 2026-12-04 after Erez asked to put the level-shape design into this spec. Erez will correct them **by label** after he skis. They are playtest knobs. The generator must not add extra objects beyond this table unless a later playtest changes the table.

The **level 1 shape** is **locked** (it was already locked in §10): gentle `S1`, `O1 bump`, steeper `S2`, `O2 bump`, `R1`, short `G1`. Do **not** add a third bump. Level 1 will have **long quiet stretches on purpose** until Erez says it feels empty.

| Lv | Slope pieces S | Bumps | Snowmen | Wind | Shelf | Slush | Ramp | Gap | Labelled pieces | New idea |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **1** | 2 | 2 | 0 | 0 | 0 | 0 | 1 | short | **6** (`S1` `O1 bump` `S2` `O2 bump` `R1` `G1`) | Locked shape: gentle `S1`, bump, steeper `S2`, bump, ramp, short gap |
| **2** | 3 | 2 | 1 | 0 | 0 | 0 | 1 | short | **8** | Snowman among the bumps |
| **3** | 3 | 2 | 1 | 1 | 0 | 0 | 1 | short | **9** | Wind on the path, still clearable without it |
| **4** | 4 | 2 | 1 | 0 | 1, over an obstacle | 0 | 1 | short | **10** | Shelf over an obstacle. Do **not** also add wind this level, so the new idea stays alone |
| **5** | 4 | 2 | 1 | 1 | 0 | 0 | 1 | longer | **10** | Longer gap. No path choice yet. Do not require a shelf |
| **6** | 4 | 2 | 1 | 1, on one of the two lines | 1 (the choice) | 0 | 1 | longer | **11** | Path choice. A clearing line without wind must still exist |
| **7** | 4 | 2 | 1 | 1 | 1, a bridge over the water | 0 | 1 | longer | **11** | Shelf across the water. Do not require a second shelf. `S` stays at 4 (chosen, not left as a range) |
| **8** | 5 | 2 | 1 | 1 | 1, over the slush | 1 | 1 | longer | **13** | Slush; the shelf is the way around |

**How many labelled pieces, for Erez.** Count both the `S` slope pieces and every placed object (`O`, `H`, `W`, `R`, `G`):

- **L1: 6** — `S1`, `O1 bump`, `S2`, `O2 bump`, `R1`, `G1`
- **L2: 8** — 3 slope pieces, 2 bumps, 1 snowman, 1 ramp, 1 gap
- **L3: 9** — 3 slope pieces, 2 bumps, 1 snowman, 1 wind, 1 ramp, 1 gap
- **L4: 10** — 4 slope pieces, 2 bumps, 1 snowman, 1 shelf, 1 ramp, 1 gap (no wind)
- **L5: 10** — 4 slope pieces, 2 bumps, 1 snowman, 1 wind, 1 ramp, 1 longer gap (no shelf)
- **L6: 11** — 4 slope pieces, 2 bumps, 1 snowman, 1 wind on one of the two lines, 1 shelf (the path choice), 1 ramp, 1 longer gap
- **L7: 11** — 4 slope pieces, 2 bumps, 1 snowman, 1 wind, 1 shelf-bridge, 1 ramp, 1 longer gap
- **L8: 13** — 5 slope pieces, 2 bumps, 1 snowman, 1 wind, 1 shelf over the slush, 1 slush, 1 ramp, 1 longer gap

The exact IDs and order of objects on levels 2–8 are not locked in advance, except that IDs, once assigned, never renumber. Level 1's labels and order are locked.

**Placement rules** (on top of the counts):

- Place the **new concept once, clearly, not buried**. Not as the very first thing, and not only in the last moment before the ramp, **except** when the new concept **is** the crossing (the longer gap on level 5, the shelf-bridge on level 7).
- **Early levels (1–4)** still have a **downhill before the ramp**, so a hit can recover.
- Known pieces may repeat **at these counts only**. The generator must not add extra objects beyond the table unless a later playtest changes the table.

### 12.4 Inputs per level

The generator is driven by the locked concept order in §11 and the first-guess shape table in §12.3, plus these **playtest knobs** (not locked numbers):

- The **length** of each slope segment, so the whole run still aims at about 60 seconds.
- **How much speed he should have** when he meets obstacles (for example, fairly slow at the first bump of level 1, faster after the steeper slope).
- The **exact length** of a short gap or a longer gap (the short/longer choice itself comes from the table).
- The **length and span** of a shelf, and whether a wind sits on the ice or slightly in the air.

Object counts, which objects appear, whether the gap is short or longer, and whether there is a path choice, all come from the table. They are no longer an unspecified "rough obstacle count." Erez may change a count by label after he skis.

Level 1 also follows the locked structure in §10.

### 12.5 How it should build a level

In words, not code:

1. Read the locked concept for that level (§11), the first-guess shape table (§12.3), and, for level 1, the locked structure (§10).
2. Lay down the **chain of slope segments** (`S`), of the kinds the level needs (level 1: a fairly gentle `S1`, then a steeper `S2`).
3. **Place** the counted objects from the table as **separate objects** on that chain: obstacles, shelf, wind, and, at the end, the ramp and the water gap. Give each one a stable ID.
4. Place the **new concept once, clearly**, so it can be felt, not buried, and not as the very first thing, and not only in the last moment before the ramp, except when the new concept is the crossing (levels 5 and 7).
5. Use **only** the objects the table allows, at the table's counts. Do not fill leftover time by adding extra obstacles. Stretch or trim **slope-segment lengths** so the run aims at about 60 seconds.
6. On **levels 1–4**, include a **downhill before the ramp** so a hit still has a moment to recover.
7. If this level has a shelf-bridge (level 7), the bridge is a separate shelf object over the gap, and the ramp remains a separate object as the low path's way across.
8. **Simulate** the course before it is emitted (§12.6). If it fails the checks, adjust positions or slope lengths, or rebuild. Do not add objects the table does not allow. Never emit a level that fails the checks.

The generator may describe a level as the chain of `S` pieces plus a list of placed objects (`O`, `H`, `W`, `R`, `G`), each with its ID and position (and, for a shelf, its length and span). Exact file format is a later build detail, not part of this words spec.

### 12.6 Simulation checks (must pass)

The generator must simulate the penguin's speed along the course, including jumps, hits, winds, shelves, and the final ramp, and **prove** the following before a level is emitted:

- **At least one line clears the water.** Never emit an impossible level.
- **Wind is optional** on the level that introduces it, and in general must not be the only way to clear. There must be a clearing line **without** wind, unless Erez later says otherwise. This still holds on levels 6 and 8.
- A **clean line** (no hits, taking a sensible path) clears.
- On **level 8**, the **shelf line clears**. The low path through the slush must not be the only way. That low path may splash if he is too slow; that is fair.
- On later levels, the objects may be placed so that a **hit plus no recovery** often splashes. That is fair difficulty, not bad luck. On **levels 1–4**, a hit should still often be recoverable because of the downhill before the ramp. Early levels must not feel unlucky.
- He cannot be fully stalled mid-course with no way forward. Running out of speed should show up at the gap.
- Level 1 keeps its locked structure and its six locked labels, a short gap he almost always clears, exactly two snow bumps, and longer slope pieces to stretch toward about 60 seconds. Do not add a third bump unless Erez later says the quiet stretches feel empty.

The simulation will need the same physics knobs as the game (§15). Until those knobs are tuned, the generator and the playable course must share one set of knobs so "the simulator says this clears" matches what Erez plays.

---

## 13. Dev-only labels (test builds only)

These labels are **only for development and playtest**. They never appear in the real game.

- Every placed thing — each slope segment and each separate object — gets a **stable ID** that **does not change** when something else is added or moved. If a new obstacle is inserted between two existing ones, it gets a new ID. The old IDs stay as they were. Do not renumber. Moving or changing one object does not rewrite the slope or the other objects (§12.2).
- IDs are unique within a level, and always referred to with a level prefix: **`L{n}`**.
- Letters:
  - **S** — slope piece (`S1`, `S2`, …)
  - **O** — obstacle, with its kind shown, for example `O3 snowman` or `O3 bump`
  - **H** — shelf
  - **W** — wind
  - **R** — ramp
  - **G** — water gap
- While Erez skis, the **label sits above each thing**.
- Along the **top of the screen**, a small strip shows the **whole level in order**, for example `S1 O1 O2 H1 W1 R1 G1`, so he can still point to something after he has passed it.
- The test build **remembers the last thing he hit or splashed from**, so "the snowman I just hit" is enough even without its number.
- Example feedback language: `L4 O3, make it a bump` or `L2 H1, move it later`.

---

## 14. Not in this game for now

Leave these out of the design, the generator, and the first playable mockup:

- Fish collectibles
- A magnet (fish flying into his beak)
- A stored boost to use later (wind is only a crossed, instant boost)
- A brake
- Reverse / sliding backwards
- A 2-tap higher jump
- A multi-route maze of many stacked paths
- Guiding help of any kind: a ghost line, a hint hand, a demo animation, a “you should jump” cue, extra speed or other assist after repeated splashes, a ramp that lights up or glows to say he is fast enough, or a guiding spoken hint
- The old "catch fish from ice holes" game

---

## 15. Playtest knobs (no values decided)

A later build will need starting numbers for the things below. **None of them are decided in this spec.** Mark any temporary starting value in code or in a mockup as a playtest knob, and expect Erez's playtest to change it.

- Penguin size on screen, and how much slope is visible ahead, in portrait and in landscape
- How much speed a downhill adds, ice keeps, and an uphill removes
- The speed below which an uphill becomes a gentle stop rather than a crest (should almost never happen on a normal course)
- Ordinary hop height, and how much speed changes air distance (not height)
- The speed that counts as "fair" for clearing a snowman, and the speed at which a bump can be skied over with a little pop
- Ramp launch: how speed turns into a big jump
- Lip-tap timing window, and how much extra air it adds
- How long he must already be in the air before a second tap counts as a trick
- Speed lost from a bump hit, a snowman hit, a shelf-edge catch, and (from level 8) slush drag
- Wind boost amount, and whether a swirl sits on the ice or slightly in the air
- Shelf height and length
- Water gap lengths (short vs longer)
- Target level duration (about 60 seconds, a playtest target) and the length of individual slope pieces
- How much speed he has when he meets an obstacle
- The first-guess object counts in the §12.3 table (Erez will correct these by label; they are no longer an unspecified rough count)

---

*Words stage, plus an approved design sheet. Next: a moving mockup. No code before that.*
