# Balloon v3 — design for approval

Proposal only. The shipping game is unchanged, and this round does not add a playable prototype. The mockup in `mockup/balloon-v3.html` is a timed picture of the idea, using the clay monkey, the scene paintings, and the branch art we already have.

Erez played the live sitting game and the flying prototype. The sitting monkey, holding the balloon that is the answer, is the clearer toy. The flying climb is worth keeping, but only as the last level, and only if the landing is one smooth motion. The jar goes away. The animals that climb out of balloons go away. The sandcastle, the vine, the constellations, and the snowman go away too: each one would need a pile of new art before it looked finished. What stays is a slow sky, a silly pose, and one row of balloon slots that fills up.

## What this changes

| Playtest note | Design answer |
| --- | --- |
| Balloons jump sideways, like a teleport | A balloon picks a lane once. Its sideways motion is a sway of a few pixels. It never gets close enough to another balloon to need a shove. |
| The jar is unclear | No jar and no candies. A row of empty balloon outlines at the top is the progress. A correct pop fills the next one. |
| Every level feels like the same game | Four scenes, each with one twist, then one flying finale. The twists are in the sky, not in a different meter. |
| Surprise animals are not working | A correct pop throws confetti in that balloon's own colour. Nothing else comes out. |
| In the air, the child cannot tell which balloon to pop | For eleven levels the monkey sits and holds the target. The finale keeps a big copy of that same balloon beside the slot row. |
| The branch ending stalls, then teleports him onto it | The high branch is the height of the last step. He rises past it and the same spring settles him onto the seat. |

## Who it is for

Ages 3 to 5. Nothing to read on the play screen. No timer, no fail, no lives. A balloon that floats away is not a mistake. A wrong tap never pops, never empties a slot, and never makes a scary mark. The thing to tap is a balloon at least 72px across on a phone, and larger on a laptop. The balloon in his hand is just as big.

Voice is allowed. Words on the screen are not. The picture in his hand is the rule. A short spoken word can name it ("Red.", "Star.") and, on the snow levels, announce the change.

## The loop

The monkey sits on the left, on the scene's ground. One balloon on a short string is the answer. Two or three balloons drift up the right-hand sky. They only move up, plus that tiny sway.

A matching tap:

- The balloon pops where it is.
- Confetti of that balloon's colour bursts and falls, about 0.6 seconds.
- A pop, then a short happy chime.
- As that confetti is falling, a small copy of the popped balloon (same colour, same shape) lifts off the pop and flies up into the next empty slot. The flight is about 0.7 seconds, eased, with a small arc.
- The slot fills, gives a soft bounce, and plays a second little pop.
- He plays one silly pose (cheer, giggle, dance, bonk) for about 1 second, then sits again with the same target in his hand.
- He does not rise, except on the finale.

A miss:

- The balloon stays on its path. It only squashes and wobbles. It does not jump to a new place.
- A soft boop.
- The oops face, then he looks at the balloon in his hand.
- No confetti. No flight. The row does not change. A filled slot is never removed.

When the last slot fills, the whole row does a small wave from left to right, he cheers, a big confetti puff plays, and the win chime sounds. Then the same break card as today (stars, the monkey, play again, next, home) and the map, with the next level unlocked. Nothing starts the next level by itself.

## The slot row

One meter for every level, including the finale. Empty slots are balloon outlines: cream fill, a dashed brown edge, a small knot at the bottom. Filled slots are the balloon that flew in, colour and shape included. A child who cannot read can see how many holes are left, and can see when the row is finished. There is one slot per correct pop, so level 1 has six.

The row is centred in the band directly under the corner buttons. The back button is the live game's 72px button, 12px from the top-left. The pause / levels button is reserved at the same 72px on the top-right (the live map button is 64px, so a row that clears 72px also clears it). The row starts 16px below that band. The hop at the end lifts a slot about 8px, and that still stays clear of both buttons. The buttons and the slots never share pixels, on a phone or on a laptop, including during the wave.

Slot size is one rule. The row uses the width between 10px side margins, the gaps stay small and even, and a slot never grows past 54px on a phone or 58px on a laptop:

| Slots | About this wide on a 390px phone |
| --- | --- |
| 6 (level 1) | 54px, the large size |
| 8 | 41px |
| 9 | about 36px |
| 10 | 33px |

Thirty-two pixels is the floor. Ten slots still read as balloons because the shape, the cream empty state, and the saturated fill are doing the work, not a number. On a 1440px laptop every level sits at the 58px cap with empty space on both sides, still clear of the buttons.

Wrong taps do not empty a slot, do not shake one out, and do not grey the row.

## Spacing, so nothing has to snap

This is the fix for the sideways teleport.

- Two lanes on the early levels, three only where the table says cap 3. Lane centres are at least 1.4 balloon-widths apart, and the whole set sits clear of the monkey.
- A balloon's lane is chosen at spawn and never changed.
- Sideways motion is `sin(time)` of about 6px. That is the whole of its drift.
- A new balloon enters from below the screen only when that lane's previous balloon is at least 1.5 balloon-heights above it.
- There is no repulsion, no retarget, and no correction step. If a lane is not free, the game waits. The match lane is filled first, so a right answer is on screen before a decoy.
- Cap is 2 for most levels and 3 only on the later ones in the table. Fewer balloons is what makes the gap possible.

## Twelve levels

Crossing time is how long a balloon takes to travel one screen height. A bigger number is slower. Goal is how many correct pops finish the level, and it is also the number of slots.

| Level | Scene | What he holds | Goal | Cross | Cap | The twist |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Beach | A red round balloon | 6 | 14 s | 2 | Plain and slow. The big six-slot row. |
| 2 | Beach | One colour, three colours in the sky | 8 | 13 s | 2 | More colours, same row. |
| 3 | Beach | One colour, with a near colour beside it (red and pink) | 8 | 12 s | 2 | A near colour to ignore. |
| 4 | Jungle | One shape, two shapes in the sky | 8 | 13 s | 2 | Shapes. The row fills with that shape. |
| 5 | Jungle | One shape. Some balloons drift behind a leaf and peek out | 9 | 12 s | 2 | The leaf. |
| 6 | Jungle | One shape, leaves a little larger | 9 | 11 s | 3 | The leaf, three lanes. |
| 7 | Night | A colour. Balloons glow | 8 | 13 s | 2 | Glow, so they read at night. |
| 8 | Night | A colour. They glow | 9 | 12 s | 2 | Glow. |
| 9 | Night | A colour. They glow | 10 | 11 s | 3 | Glow, three lanes. |
| 10 | Snow | A colour, then a different colour halfway | 10 | 12 s | 2 | The target swap. |
| 11 | Snow | A shape, then a different shape halfway | 10 | 11 s | 3 | The swap, on shapes. |
| 12 | Finale | A colour, shown big beside the slot row | 8 | 14 s | 2 | The climb. |

That is three beach, three jungle, three night, two snow, and one finale.

Level 1 is the shortest and the slowest. Later levels add one idea at a time: more colours, a near colour, a shape, a leaf, a glow, a rule that changes, then the flight. The slot row does not change its job. Levels 10 and 11 are the only ones whose answer changes while the level is going. The change happens after pop 5 of 10, not at random.

A child popping as soon as they see a match, with the pose, the confetti, and the flight into the slot, spends about half a minute on level 1 and under a minute on level 11. The map is still how they stop.

## What is different in each scene

The meter is the same row everywhere. Variety is only in how the sky behaves.

**Beach.** No extra rule. Balloons are slow, round, and easy to tell apart. This is where the six big slots teach the toy: pop one, watch it fly home, see the hole fill.

**Jungle.** The match is a shape. Some balloons take a lane that passes behind the leaves already painted in the jungle corners. The leaf is that painting, in a layer above the lane, not a new drawing and not a second meter. A balloon slides behind it and peeks out the other side. The leaf never covers every match at once, and the balloon does not change lane to avoid it. The slot fills with the shape he popped, so a star in the sky becomes a star in the row.

**Night.** The balloons glow. The glow is light so they read on the dark painting. It is not a second rule. The row is the same cream outlines, which stay visible on the night sky.

**Snow.** Halfway, after the fifth correct pop, the monkey swaps the balloon in his hand. He does a silly "ta-da" (the cheer pose, balloon changing colour or shape in the hand) and the voice says the new one, for example "Now blue!" or "Now star!" The sky is not cleared. Balloons of the old answer stop counting. The new answer is already drifting, because the match lane is kept filled. Slots already filled stay filled. The new pops continue along the same row.

**Finale.** He flies, so his hand is not showing the answer. See below.

## The finale top

The slot row does not replace the corner balloon. On levels 1 to 11 the hand is the target, so the row only has to say how many are left. On the finale he is in the air and is not holding a balloon. A row of empty outlines does not say red from yellow. A non-reader would be guessing, which is the playtest failure this design is fixing.

So the big target stays, and the row sits beside it.

- The target is a still copy of the answer, at least 88px on a phone and about 104px on a laptop. It does not move and it is not a button.
- It sits on the left of the slot row, in the same band under the corner buttons, with an 8px gap between them. The pair is centred.
- The back button stays above that band on the left. The pause button stays above it on the right. At 390px the pair is almost the full width, the target keeps its 88px, and the eight slots land at 32px. That is the smallest the row gets, and it is the cost of keeping the answer big enough to match. They still do not touch each other or either button.
- On a laptop the same pair is centred with room to spare, slots at the 58px cap.

A side-by-side squeeze into the button row itself was rejected: the 72px buttons plus an 88px balloon plus eight readable slots do not fit at 390px. Dropping the target was rejected because the colour would be gone. The band under the buttons is the fit that keeps both.

The rule is one colour for all eight pops. The corner balloon never changes on this level. Each correct pop fills the next slot and lifts him one step.

## Correct, wrong, and the snow change

| | Correct | Wrong | Snow change |
| --- | --- | --- | --- |
| Balloon | Pops | Wobbles on its own path | Keeps drifting. The new match is already up |
| Confetti | Yes, in that balloon's colour | None | None |
| Flight | A small copy flies into the next empty slot | None | None |
| Pose | Cheer, giggle, dance, or bonk, about 1 s, then sit | Oops, then a look at the hand | The ta-da, about 1.2 s |
| Sound | Pop, happy chime, then a pop as the slot fills | Boop | The spoken "Now …!" plus a small chime |
| Row | The next slot fills and bounces | Nothing | Nothing. Filled slots stay |
| Voice | Optional "Yes!" | None required | The new target, spoken once. It can repeat once if the next tap is wrong |

The pose list rotates so the same face does not play twice in a row. Confetti is paper dots, not animals, and it is gone within 0.7 seconds. It never stacks with another burst: a new pop finishes the old dots.

## The finale landing

Eight correct pops, each the same step. The seat of the high branch is exactly eight steps up. One spring moves him the whole time. A second pop before the first step has finished adds a step to the target and keeps his speed. He does not restart, and he does not wait beside the branch for extra pops.

On the eighth pop the spring is allowed to carry him a little above the seat, about a tenth of one step, and then ease back down onto it. That pass-and-settle is the landing. It is the same motion as the climb, not a cut to a new pose. The low branch is part of the ground and scrolls away as he rises. The last slot fills during that same pop, then the row waves and the big confetti plays as he settles. Sky balloons left in the air drift up and fade once he has landed. Then the break card.

He starts sitting on the low branch. The high branch is above, out of sight, and it slides into view only over the last part of the climb.

## End of a level

1. The last slot fills and bounces.
2. The row waves. He cheers. One big confetti puff. The win chime. On the finale, this is him sitting on the high branch.
3. The break card. Next opens the map. The new level's tile is unlocked and shown. Play does not start until it is tapped.

The map tiles can carry a tiny scene picture (beach, jungle, night, snow, and the branch for level 12) so the place is visible before the number is read. The number can stay. The picture is the clue.

## Not in this proposal

No jar. No candy. No animal climbing out of a balloon. No sandcastle, no flower vine, no constellation, no snowman. No sideways correction. No fail screen. No timer. The flying climb is not the loop of levels 1 to 11. It is level 12 only.
