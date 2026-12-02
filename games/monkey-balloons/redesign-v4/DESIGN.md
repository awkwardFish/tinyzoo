# Monkey balloons v4 — Phase 1, round 3 (7 levels) — **APPROVED-BY-EREZ** (t151u "ok", 2026-12-02); Phase 2 still **PROPOSED**

**Decided (Erez t151u, recommended answers):**
1. **Finale:** stays exactly today's v3 L12. Bananas at the top are an optional cosmetic nice-to-have only. They need no flag and are not required for Phase 1.
2. **Pop variants:** today's v3 L2–3 and L5–6 come back as **replay options in Phase 2**, not as levels. Pop levels 1–2 are exactly v3 L1 / L4.
3. **Length:** **7 levels**. Copy the tune stays in Phase 2.

Production art for the new parts: `art/v1/games/monkey/v4/` (see its README). Build prompt: `CLAUDE_PROMPT.md`.


**Round 3 change (Erez t150u):** "Levels 1-3 I don't like. Drop them. We can still keep 2 levels with the current balloon popping (color, shape)."
- Round 2's L1 Tie & lift, L2 Big or small? and L3 Whoosh! are **removed**. They are not in Phase 2; see the rejected note below.
- Two levels of **today's v3 popping** open the game: Pop the colour and Pop the shape. They use the v3 engine, art, cues and feedback as they are, with no new art.
- Round 2 is backed up in `previous-round2/` and round 1 in `previous-round1/`.

Files:
- `design-sheet.png` / `.pdf`: the 7 level cards in the same style as before. Each card has the verb, goal, action, spoken cue, success, oops, why it's fun and tap targets. The sheet also has the ramp, Phase 2, how it maps to today, the rejected note and the art list.
- `mockup/monkey-balloons-v4-phase1-390x844.mp4`: 99 s, portrait 390x844. The pop levels run 8 s each and the other levels 11–18 s each, with a title card and a Phase 2 card. Rebuild steps are in `mockup/README.md`.
- `stills/L1.png` … `L7.png` (3x).
- `previous-round2/`, `previous-round1/`: the earlier rounds, kept for reference.

## Phase 1

| Lv | Scenery | **Core verb** | What the child does | Why it is fun / what the child learns |
| --- | --- | --- | --- | --- |
| 1 | beach (today's) | **Tap to pop: colour.** This is **today's v3 L1**, unchanged. | Balloons rise in today's lanes. Tap the red ones; each pop fills one of 6 slots. | It's the familiar, instant tap-and-pop the kids already love, and a gentle start that names one colour. |
| 2 | jungle (today's older painting) | **Tap to pop: shape.** This is **today's v3 L4**, unchanged. | All the balloons are blue. Tap the stars among the hearts and moons (8 slots). | It's the same verb, but now colour no longer helps, so the child has to look at the shape. This sets up L3. |
| 3 | snow | **Match & connect** (drag a rope) | Six balloons hover still. Drag a glowing rope from a balloon to its twin (same colour **and** shape). The twins tie together and float up. | It puts the colour and shape seeing from L1–L2 together. It is still and self-paced, and it is the first drag. |
| 4 | candy | **Watch & track** | The banana sits inside a see-through balloon, then all the balloons turn red and swap places. Tap the one with the banana (2 balloons, then 3). | A cup-and-ball surprise. The child follows something moving with the eyes and gets a pop and a munch as the reward. |
| 5 | night | **Pattern** (What comes next?) | A garland reads red-blue-red-blue-gap. Two balloons wait still by the monkey; tap the one that comes next. | A thinking challenge Erez liked. It is the most abstract rule, so it comes after the concrete ones. |
| 6 | rising sky (jungle → blue → sunset) | **Steer** (Fly up!) | He rises steadily with his bunch past branches that stick out from the left and right. Slide a finger anywhere and he follows it left or right, collecting bananas on the safe side. | Flying! The child learns anticipation and motor steering. The gaps narrow and the speed rises slowly. A bump is a boing and a nudge, never a loss. |
| 7 | finale tree (today's) | **Catch to climb.** This is **today's v3 L12** finale. | Tap red balloons in the right-hand lane. Each one is one equal step up the trunk (8 steps), ending with today's pass-and-settle landing. | A calm, step-by-step victory lap that brings back the pop from L1–L2. |

**Every level has a different scene:** beach, jungle, snow, candy, night, rising sky, finale tree.

**Why this order:**
- **L1 → L2:** the same familiar verb, changing one feature (colour, then shape). It is the gentlest possible start, and kids who play today recognise it.
- **L3 Twins next (before tracking):** it uses exactly what L1–L2 trained (colour + shape), but together, with nothing moving and no time pressure. It also introduces the first drag in a calm setting.
- **L4 Tracking:** this needs attention held on motion for several seconds, which is harder than looking at still balloons, so it comes after the still matching.
- **L5 Pattern:** the most abstract rule ("what comes next"), so it goes last among the thinking levels.
- **L6 Fly up!:** the motor thrill, as a release after three thinking levels. It is also the most new-feeling level, so it leads into the end.
- **L7 The big climb:** the finale, as today.

**No 8th level.** None of the remaining ideas is clearly different and fun enough yet. Copy the tune is audio-only and hard for 3-year-olds, so it stays in Phase 2. Phase 1 is about 6 minutes.

**What every new level shares:**
- Each new verb (L3–L6) is shown once by the monkey himself, with the voice; there is **no hand pointer**.
- If nothing happens for 4 s, the object to touch wiggles toward its goal and back.
- L1–L2 keep today's helpers: the first 2 matches glow, and the hint ring appears after 4 s.

**Steering control (settled):** relative drag anywhere is the default. Wherever the finger touches, the monkey follows its sideways movement. Hold-left/right-half is kept as a settings fallback, and tilt is left out.

**Tap targets (all ≥ 44 pt):**
- L1–L2 and L7: today's balloons (hit ≥ 80 pt);
- twin balloons 72 pt, and the rope end snaps within 48 pt;
- track balloons 80 pt (hit 96);
- pattern choices 74 pt (hit 96);
- L6 steer works anywhere on the screen.

**No punishment anywhere:**
- L1–L2 keep today's wobble and 0.7 s pause, with "Try the red ones!" / "Hmm, find this one!";
- a wrong twin's rope wiggles back;
- a wrong tap in tracking peeks empty ("Not here!");
- a wrong pattern choice bounces back;
- a branch bump is a boing;
- the finale never loses a step.

## How this relates to what kids have today (v3 on `main`)
- **Kept as they are:**
  - v3 **L1** (beach, red, 6 slots) becomes new **L1 Pop the colour**;
  - v3 **L4** (jungle, blue stars among hearts and moons, 8 slots) becomes new **L2 Pop the shape**;
  - v3 **L12** (the finale climb, with the same 8 steps, landing constants and held finale tree) becomes new **L7**.
  - These keep the same engine (fixed lanes, 2 alive, the match guarantee, the first 2 glowing), the same cues, the same slot row and the same scenes. Nothing in v3 behaviour changes.
- **Retired from the level list:** v3 L2–3 (more red/blue, pink decoys), L5–6 (heart and moon targets), L7–9 (night glow) and L10–11 (snow swap). The code stays in git. Their variants can come back as **replay knobs** on L1/L2 (Phase 2), not as levels.
- **No separate "Classic pop" mode.** Two pop levels remain in the main path, so a separate mode adds a menu without adding play.
- **New:** L3–L6 (twins, tracking, pattern, steering), each with its own module.
- **Saved progress:** a one-time migration from v3's `unlocked` (1–12) / `stars[]`. Nobody loses access to the finale they had reached.

  | v3 progress | New Phase 1 unlocked |
  | --- | --- |
  | finished v3 L12 | all 7 open |
  | reached v3 L1–3 | L1 |
  | reached v3 L4–6 | up to L2 |
  | reached v3 L7–8 | up to L3 |
  | reached v3 L9 | up to L4 |
  | reached v3 L10 | up to L5 |
  | reached v3 L11 | up to L6 |
  | reached v3 L12 | up to L7 |

  Stars stay 3, as they always were.
- **Build rule (unchanged):**
  - Levels are data with **stable string ids**: `pop-colour`, `pop-shape`, `twins`, `track`, `pattern`, `steer`, `climb`.
  - Progress is keyed by id, and the map reads the order from one list.
  - Each action is one module: `pop`, `twins-rope`, `track-banana`, `pattern`, `steer`, `climb`. `pop-colour` and `pop-shape` are both the `pop` module running today's v3 L1/L4 config, and `climb` wraps v3 L12.

## Phase 2 — held for later (adds levels or knobs, never reworks Phase 1)
| Idea | One line | Slot |
| --- | --- | --- |
| Copy the tune | the monkey bonks 1–3 singing balloons; the child repeats them (listen & repeat) | after L5 |
| Pattern with shapes / ABB | harder L5 patterns | after L5 |
| Replay knobs | today's v3 L2–3 (blue, pink decoys) and L5–6 (heart, moon) as variants of L1/L2; the "Now blue!" swap on the finale | no new level |
| Shoo the birds | held: Erez doubts a 3-year-old gets it, so it only comes back with a clearer idea | not slotted |

## Rejected (not Phase 2)
- **Round 2 (Erez t150u):**
  - **Tie & lift** (drag balloons onto friends, count 1–3), and its "Rescue friends" variant;
  - **Big or small?** (hold to inflate, size = height);
  - **Whoosh!** (swipe as wind).
- **Round 1 (Erez t147u):**
  - inflate by pressing a circle;
  - build-the-bunch with outlines;
  - the counting basket;
  - pop with birds;
  - repeated pop variants.

## Honest notes
- **Two of the 7 levels and the finale are today's game.** Only L3–L6 are new verbs. This is what Erez asked for. It also means the most familiar part comes first, and the new part is the middle of the game.
- **The pop levels in the mockup are a re-enactment, not a capture.** They are drawn in the mock (same lanes, slots, colours, scenes and cues), so details like exact speeds may look slightly different from the real v3. The real build keeps v3 code as it is.
- **The twins level moved from the borrowed hippo river to snow.** Snow was freed when Whoosh! left. Now every level uses monkey scenes, and the old sceneries question is gone.
- **The finale's friends cameo is removed,** because the friends came from the rejected Tie & lift. The finale is back to today's L12. The mock still shows **prototype bananas** at the top as a payoff for "Fly up to the bananas!". **Decided:** this is an optional cosmetic only.
- **L1–L2 are short** (about 40–50 s, like today). Phase 1 is about 6 minutes in total.
- **Colour sorting** is still not used (it is the panda's planned game, §7.6). **Memory pairs** are still replaced by visible twins.

## Art (production, made after approval — `art/v1/games/monkey/v4/`)
1. **L1, L2, L7:** none. They use today's art. **L3–L5 scenes:** today's `snow`, `candy`, `night` (+ `-land`) WebP on `main`, reused with no new painting.
2. **Steering sky:** `steer-sky-bottom` + `steer-sky-tile` (vertically seamless, repeat) + `steer-sky-top` (sunset), `steer-canopy`, `cloud-puff-*`, `banana-cloud` to land on, and side branches `branch-side-{left,right}-{long,short}` recut from the finale branch.
3. **Bananas:** `banana-single`, `banana-single-upright`, `banana-bunch`, `banana-peeled-0/1/2`. These replace the `proto/` banana. **Rope:** `rope-tile`, caps and `rope-knot`. **See-through balloon:** `balloon-clear-banana` and `balloon-clear-empty`, in today's silhouette.
4. **Monkey Rive:** `rive/monkey-v4.riv` is v3 plus `clap`, `munch` (triggers) and `leanLeft`/`leanRight` (bools, while flying). It is pixel-identical to v3 for every v3 input.

The mockup and stills in this folder still use the round-3 prototype art (code-drawn clouds/rope/balloon, `proto/` banana). They are a **design** mock, not the shipped look.

## Decisions (were open questions; decided by Erez t151u)
1. **Pop levels:** keep v3 L1 and L4 exactly. Today's L2–3 / L5–6 variants become **replay options in Phase 2**.
2. **Finale:** exactly as today. The bananas at the top are an optional cosmetic nice-to-have, with no flag needed.
3. **Length:** 7 levels. Copy the tune stays in Phase 2.
