# Balloon v3 — design for approval

Proposal only. The shipping game is unchanged, and this round does not add a playable prototype. The mockup in `mockup/balloon-v3.html` is a timed picture of the idea, using the clay monkey, the scene paintings, and the branch art we already have.

Erez played the live sitting game and the flying prototype. The sitting monkey, holding the balloon that is the answer, is the clearer toy. The flying climb is worth keeping, but only as the last level, and only if the landing is one smooth motion. The jar goes away. The animals that climb out of balloons go away. What stays is a slow sky, a silly pose, and a picture that grows when the tap was right.

## What this changes

| Playtest note | Design answer |
| --- | --- |
| Balloons jump sideways, like a teleport | A balloon picks a lane once. Its sideways motion is a sway of a few pixels. It never gets close enough to another balloon to need a shove. |
| The jar is unclear | No jar, no candies, no pile. The scene's own picture is the progress. |
| Every level feels like the same game | Four scenes, each with one twist, then one flying finale. |
| Surprise animals are not working | A correct pop throws confetti in that balloon's own colour. Nothing else comes out. |
| In the air, the child cannot tell which balloon to pop | For eleven levels the monkey sits and holds the target. The finale keeps a big copy of that same balloon in a top corner. |
| The branch ending stalls, then teleports him onto it | The high branch is the height of the last step. He rises past it and the same spring settles him onto the seat. |

## Who it is for

Ages 3 to 5. Nothing to read on the play screen. No timer, no fail, no lives. A balloon that floats away is not a mistake. A wrong tap never pops, never adds a piece, and never makes a scary mark. The thing to tap is a balloon at least 72px across on a phone, and larger on a laptop. The balloon in his hand is just as big.

Voice is allowed. Words on the screen are not. The picture in his hand is the rule. A short spoken word can name it ("Red.", "Star.") and, on the snow levels, announce the change.

## The loop

The monkey sits on the left, on the scene's ground. One balloon on a short string is the answer. Two or three balloons drift up the right-hand sky. They only move up, plus that tiny sway.

A matching tap:

- The balloon pops where it is.
- Confetti of that balloon's colour bursts and falls, about 0.6 seconds.
- A pop, then a short happy chime.
- He plays one silly pose (cheer, giggle, dance, bonk) for about 1 second, then sits again with the same target in his hand.
- One piece of that scene's picture appears. A soft sound goes with the piece: a sand pat, a bloom, a twinkle, or a snow pack.
- He does not rise, except on the finale.

A miss:

- The balloon stays on its path. It only squashes and wobbles. It does not jump to a new place.
- A soft boop.
- The oops face, then he looks at the balloon in his hand.
- No confetti. The picture does not grow.

When the last piece of the picture is in, that picture gives a small finishing bounce, he cheers, one last confetti puff plays in the goal colour, and the win chime sounds. Then the same break card as today (stars, the monkey, play again, next, home) and the map, with the next level unlocked. Nothing starts the next level by itself.

## Spacing, so nothing has to snap

This is the fix for the sideways teleport.

- Two lanes on the early levels, three only where the table says cap 3. Lane centres are at least 1.4 balloon-widths apart, and the whole set sits clear of the monkey.
- A balloon's lane is chosen at spawn and never changed.
- Sideways motion is `sin(time)` of about 6px. That is the whole of its drift.
- A new balloon enters from below the screen only when that lane's previous balloon is at least 1.5 balloon-heights above it.
- There is no repulsion, no retarget, and no correction step. If a lane is not free, the game waits. The match lane is filled first, so a right answer is on screen before a decoy.
- Cap is 2 for most levels and 3 only on the later ones in the table. Fewer balloons is what makes the gap possible.

## Twelve levels

Crossing time is how long a balloon takes to travel one screen height. A bigger number is slower. Goal is how many correct pops finish the level.

| Level | Scene | What he holds | Goal | Cross | Cap | What grows |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Beach | A red round balloon | 6 | 14 s | 2 | Sandcastle, 6 pieces |
| 2 | Beach | One colour, three colours in the sky | 8 | 13 s | 2 | A bigger castle, 8 pieces |
| 3 | Beach | One colour, with a near colour beside it (red and pink) | 8 | 12 s | 2 | Castle, 8 pieces |
| 4 | Jungle | One shape, two shapes in the sky | 8 | 13 s | 2 | A flower vine, 8 blooms |
| 5 | Jungle | One shape. Some balloons drift behind a leaf and peek out | 9 | 12 s | 2 | Vine, 9 blooms |
| 6 | Jungle | One shape, leaves a little larger | 9 | 11 s | 3 | Vine, 9 blooms |
| 7 | Night | A colour. Balloons glow | 8 | 13 s | 2 | 8 stars join into a fish |
| 8 | Night | A colour. They glow | 9 | 12 s | 2 | 9 stars join into a boat |
| 9 | Night | A colour. They glow | 10 | 11 s | 3 | 10 stars join into a house |
| 10 | Snow | A colour, then a different colour halfway | 10 | 12 s | 2 | One snowman, 10 parts |
| 11 | Snow | A shape, then a different shape halfway | 10 | 11 s | 3 | One snowman, 10 parts |
| 12 | Finale | A colour, shown again in the top corner | 8 | 14 s | 2 | The climb itself |

That is three beach, three jungle, three night, two snow, and one finale.

Level 1 is the shortest and the slowest. Later levels add one idea at a time: more colours, a near colour, a shape, a leaf, a glow, a picture in the stars, a rule that changes, then the flight. Levels 10 and 11 are the only ones whose answer changes while the level is going. The change happens after pop 5 of 10, not at random.

A child popping as soon as they see a match, with the pose and the confetti, spends about half a minute on level 1 and under a minute on level 11. The map is still how they stop.

## What each picture means, without reading

The picture is the score. A child who cannot read can still see that it grew, and can see when it is finished.

**Beach — the sandcastle.** It sits on the sand at the right, big enough to see from across the room. It starts as a flat mound. Each correct pop pats on one clay piece, in order: mound, mound, wall, wall, tower, tower, doorway, flag. The flag is only on the levels with eight pieces; level 1 ends on the flag of a smaller castle (mound, mound, wall, tower, tower, flag). A wrong tap does not add sand. When the flag pops on, the castle does one small bounce. That is "done."

**Jungle — the flower vine.** A row of round buds sits along the bottom, one bud per pop needed. A correct pop opens the next bud into a flower. Buds that are still closed are the pops still to go. The vine is full when every bud is a flower. Leaves in the sky are not the meter. They are the twist: a balloon's fixed path passes behind a leaf and comes out the other side. The leaf never covers every match at once, and the balloon does not change lane to avoid it.

**Night — the constellation.** Dim star dots sit in the sky in the shape of the picture (a fish, a boat, a house). A correct pop lights the next dot and draws the line to the previous one. The glow on the balloons is just light, so they read at night. They are not a second rule. When the last star lights, the whole picture twinkles once. A wrong tap does not light a star and does not draw a line.

**Snow — the snowman.** He is built in place and he is not cleared when the rule changes. Parts, in order: big ball, head ball, an eye, an eye, a smile, a button, a button, a scarf, a hat, a stick arm. Halfway, after the fifth correct pop, the monkey swaps the balloon in his hand. He does a silly "ta-da" (the cheer pose, balloon changing colour or shape in the hand) and the voice says the new one, for example "Now blue!" or "Now star!" The sky is not cleared. Balloons of the old answer stop counting. The new answer is already drifting, because the match lane is kept filled. The snowman keeps every part he already has.

**Finale — the height.** There is no second picture. Being higher is the progress. He starts sitting on a low branch. The high branch is above, out of sight, and it slides into view only over the last two steps. The balloon in the top corner is a copy of the one he would be holding. It is at least 88px, it does not move, and it is not a button.

## Correct, wrong, and the snow change

| | Correct | Wrong | Snow change |
| --- | --- | --- | --- |
| Balloon | Pops | Wobbles on its own path | Keeps drifting. The new match is already up |
| Confetti | Yes, in that balloon's colour | None | None |
| Pose | Cheer, giggle, dance, or bonk, about 1 s, then sit | Oops, then a look at the hand | The ta-da, about 1.2 s |
| Sound | Pop, happy chime, then the piece sound | Boop | The spoken "Now …!" plus a small chime |
| Picture | One piece | Nothing | Nothing. The snowman stays |
| Voice | Optional "Yes!" | None required | The new target, spoken once. It can repeat once if the next tap is wrong |

The pose list rotates so the same face does not play twice in a row. Confetti is paper dots, not animals, and it is gone within 0.7 seconds. It never stacks with another burst: a new pop finishes the old dots.

## The finale landing

Eight correct pops, each the same step. The seat of the high branch is exactly eight steps up. One spring moves him the whole time. A second pop before the first step has finished adds a step to the target and keeps his speed. He does not restart, and he does not wait beside the branch for extra pops.

On the eighth pop the spring is allowed to carry him a little above the seat, about a tenth of one step, and then ease back down onto it. That pass-and-settle is the landing. It is the same motion as the climb, not a cut to a new pose. The low branch is part of the ground and scrolls away as he rises. Sky balloons left in the air drift up and fade once he has landed. Then the break card.

The corner balloon never changes on this level. The rule is one colour for all eight pops.

## End of a level

1. The picture finishes (flag, last flower, full constellation, snowman's stick, or the landing).
2. He cheers. One confetti puff in the goal colour. The win chime.
3. The break card. Next opens the map. The new level's tile is unlocked and shown. Play does not start until it is tapped.

The map tiles can carry a tiny scene picture (beach, jungle, night, snow, and the branch for level 12) so the place is visible before the number is read. The number can stay. The picture is the clue.

## Not in this proposal

No jar. No candy. No animal climbing out of a balloon. No sideways correction. No fail screen. No timer. The flying climb is not the loop of levels 1 to 11. It is level 12 only.
