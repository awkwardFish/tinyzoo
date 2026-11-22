# Balloon v2 — design for approval

Proposal only. The shipping game is unchanged. This is the sheet Erez can approve, change, or reject before any play-screen code moves.

The live game is a correct matching toy. It is quiet between taps: balloons drift, a candy drops in a jar, the monkey barely changes his mind. v2 keeps the twelve rules and makes every correct pop an event. Three ideas do that together.

1. A surprise comes out of every correct balloon, and the child cannot predict which one.
2. The monkey rises through the world as the progress. His bunch of balloons is the meter.
3. He reacts with his whole body, in new poses, not a wiggle of the sitting picture.

Wrong taps stay the gentle boop and redirect they are today. No surprise on a miss. No timer. No fail screen. No reading on the play screen. A target is still always in the sky.

## Core loop

A balloon that matches the rule is in the sky. The child pops it.

- Something silly leaves the balloon (under 1.2 seconds) and plays one short sound.
- The monkey answers with a pose (surprised, giggle, slip, dance).
- One more balloon joins the bunch in his hand.
- He lifts a little. The world scrolls down a little (parallax).
- The next match is already drifting, so the laugh and the next choice overlap.

A balloon that does not match boings aside. He shrugs and points at the bunch. Nothing comes out. The bunch does not grow. He does not rise.

When the goal count is met, the level lift plays: a longer rise (about 1.5 seconds), the world slides to the next band of sky, and the break card appears. Next opens the map on the newly unlocked tile. It does not start that level by itself.

The rule is still taught by the lead balloon of the bunch (color, shape, size, gift, pips, gold) and by one spoken line. After a few quiet seconds the hint ring sits behind one live match in the sky. That ring is not wrapped around the monkey. The big ring around the hero was covering the play; it does not come back.

## Pacing

Today a level asks for 3 to 5 pops, balloons cross in 4.5 to 8 seconds, and later levels put 4 or 5 in the sky at once. Erez wants each level a bit longer, the balloons slower, and fewer of them. The surprises and the rise are what keep the longer, emptier sky from feeling empty.

Crossing time is how long a balloon takes to travel one screen height. Slower means a larger number of seconds. Cap is the most balloons in the sky at once. The cloud on level 9 is not a balloon and does not count toward the cap.

| Level | Goal now | Goal v2 | Cross now | Cross v2 | Cap now | Cap v2 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 Any | 5 | 8 | 8 s | 14 s | 3 | 2 |
| 2 Color | 5 | 8 | 8 s | 13 s | 3 | 2 |
| 3 Shape | 5 | 9 | 6 s | 12 s | 4 | 3 |
| 4 Color and shape | 5 | 9 | 6 s | 12 s | 4 | 3 |
| 5 Big or small | 4 | 9 | 6 s | 11 s | 4 | 3 |
| 6 Gift | 4 | 10 | 5 s | 11 s | 4 | 3 |
| 7 Count | 3 | 8 | 7 s | 13 s | 3 | 2 |
| 8 Gold bonus | 4 | 10 | 5 s | 10 s | 4 | 3 |
| 9 Cloud | 4 | 10 | 5 s | 11 s | 4 | 3, plus the cloud |
| 10 Small and quicker | 4 | 11 | 4.5 s | 9 s | 4 | 4 |
| 11 Color and shape, quicker | 4 | 11 | 4.5 s | 8.5 s | 5 | 4 |
| 12 Finale | 3 | 12 | 8 s | 12 s | 3 | 3, then the one big balloon |

In screen-heights per second that is 1/14, 1/13, 1/12, 1/12, 1/11, 1/11, 1/13, 1/10, 1/11, 1/9, 1/8.5, and 1/12. Levels 10 and 11 are still the quick ones inside this set, and they are slower than the quickest level we ship today (4.5 seconds).

Why this does not become a long wait:

- A match stays on screen the whole time, the rule we already have. Slower drift never means an empty sky.
- Two balloons early, and never more than four, so the eye can find the one that matches. The rule (the red heart, the small one, the gift) reads because it is not in a crowd.
- Each correct pop spends about 0.7 to 1.2 seconds on a surprise and a pose, then the world has moved. Eight pops is eight changes of height, not eight candies into the same jar.
- A miss is still under 0.6 seconds. It does not eat the slow pace.
- The level lift is the long beat at the end, about 1.5 seconds of scroll, so finishing feels like arriving somewhere.
- A child who pops as soon as they see a match is busy the whole level. A child who watches the bird fly still has a balloon waiting when they look up.

A full level at a preschool pace of one successful pop every few seconds, including the laugh, lands around half a minute for level 1 and under a minute for level 12. The map is still how they stop. Nothing auto-advances, and nothing times out.

Level 7 stays a counting level, but the count is 8, not 3. Eight pips in two rows of four sit on the lead balloon, and the bunch grows to the same number. The longer goal and the counting lesson are the same object. Three pips would end the level before the new pace has started.

Spawn stays staggered. A new balloon enters only when the ones already up have cleared a lane. With a cap of 2 that lane is wide, which also protects the no-fly zone around the rising monkey.

## Surprise list

Only a correct pop rolls a surprise. The roll is weighted, and it never repeats the one that just played. Common things show up often. Rare things are the stories a child tells later.

Duration is the whole gag, including the pop. Sound sits under the voice line and does not block the next tap. If a new tap lands while a gag is still playing, the gag finishes quietly and the new one starts. Nothing queues up into a pile.

Weights: common 8, uncommon 4, rare 1. Five common, six uncommon, five rare. A rare gag is about 1 in 14 rolls. The fart balloon is the one to confirm before it ships (see open questions).

| | Surprise | Rarity | Sound | Animation | Time |
| --- | --- | --- | --- | --- | --- |
| 1 | Bird flies out and wheels away | Common | Two soft chirps | Flap on an arc up and off | 0.9 s |
| 2 | Frog hops off the string | Common | Three small boings | Hop, hop, hop, then off the side | 1.0 s |
| 3 | Confetti puff | Common | One dry pop | A short burst of paper, no screen shake | 0.7 s |
| 4 | Butterfly | Common | A high soft chime | Two loops, then up | 1.0 s |
| 5 | Soap bubbles | Common | Three quiet blips | Bubbles rise and vanish | 1.1 s |
| 6 | Star shower | Uncommon | A twinkle | A handful of stars fall past the monkey | 1.0 s |
| 7 | Tiny animal on a parachute, waves | Uncommon | A whoosh and a squeak | Drops, swings once, waves, drifts off | 1.2 s |
| 8 | Rain of confetti fish | Uncommon | Watery pops | Fish tumble down like rain | 1.1 s |
| 9 | Balloon dog wiggles out | Uncommon | A squeeze-toy squeak | Wiggle, then a short run | 1.0 s |
| 10 | Flower opens where the balloon was | Uncommon | A soft bloom tone | Petals open and float up | 0.9 s |
| 11 | Bouncy apple | Uncommon | A wooden bonk | One bounce off the bunch, then gone | 0.8 s |
| 12 | Balloon zips around farting, then pops | Rare | A raspberry, then the pop | A tight circle, then the pop | 1.2 s |
| 13 | Rainbow dolphin arc | Rare | A splash and a chime | One leap over the monkey | 1.2 s |
| 14 | Three quiet fireworks | Rare | Three tiny cracks | Small bursts, no flash that fills the screen | 1.1 s |
| 15 | One singing whale note | Rare | A single warm note | A small whale glides through | 1.2 s |
| 16 | Golden fireflies | Rare | A sparkle chord | A swarm rings the bunch, then leaves | 1.1 s |

Gold on level 8 does not roll a rarer table by itself. If the gold balloon matches the color rule it still pops, it still sparkles the way it does now, and it also rolls the normal surprise table. A gold balloon of the wrong color still does not count, and it still gets no surprise.

The cloud and the friendly bird on level 9 are still scenery. They are not surprises and they are not popped.

## The rise

The monkey holds a bunch. He starts near the ground of the level's sky with one lead balloon, the one that shows the rule. Each correct pop adds a string to the bunch and lifts him by a small step. The background scrolls down faster than the far clouds, so the world moves past him. Missed balloons that leave the top of the screen do not lift him and do not add a string. They are still not strikes.

Drawn strings cap at six. After that the bunch is a cluster and the new balloons tuck into it. The count can be 12 without a thicket of strings covering the sky.

Across the twelve levels the scroll is one journey, not four separate posters:

| Levels | Where he is | What scrolls past |
| --- | --- | --- |
| 1 | Jungle floor, log and leaves | Ground, trunks |
| 2 | Among the trunks | Leaves at the sides |
| 3 | Treetops | Canopy, first open sky |
| 4 | Leaving the trees toward the sea | Palms, warm horizon |
| 5 | Beach sky | Sea below, peach clouds |
| 6 | Sunset clouds | Gold sky, the sea small |
| 7 | Dusk | First stars, the sun gone |
| 8 | Night | Moon, big stars |
| 9 | Deeper night | The slow cloud crosses under him |
| 10 | Toward snowy peaks | Pale sky, white ridges |
| 11 | Above the peaks | Mint sky, snow far below |
| 12 | Candy-land clouds | Gumdrop puffs, a candy-cane wisp |

Finishing a level is a clear lift: about one and a half times a normal step, over 1.5 seconds, and the scroll crosses into the next band before the break card. The break card can show the band he just reached. Next then opens the map with that next tile unlocked and gently pulsing, which is what the game does now after the break card, without flashing the next level first.

### What happens to the jar and the ring

The jar stops being the progress meter. The rising monkey is the meter: height plus the bunch. Candies in a jar were a quiet pile. A child can see height change from across the room.

The lead balloon of the bunch keeps today's teaching job. It is the rainbow, the color, the shape, the big or small one, the gift, the eight pips, or the gold shine. It is drawn large enough to read and small enough that it does not own the corner. There is no halo around the monkey.

The hint ring, after a few quiet seconds, stays behind one matching balloon in the sky. It is a thin ring, not a disc, and it never wraps the hero.

On the level lift only, a short candy sparkle can fall past him as a goodbye to the jar. It is not a container and it does not need to be read. If that feels like a second idea, cut it. The rise is enough.

### Layout

Portrait, 390×844. The sky is the top two thirds. Two or three balloons drift there, clear of the bunch. The monkey floats in the lower third, a little left of center, so his bunch sits above his fist and the right side of the sky stays open. Back is top left. Levels is top right. Both sit in the top band, and the first balloons spawn below that band. The no-fly zone is the monkey's body plus the bunch, and it moves up with him. It is not a fixed corner the way the jar was.

Landscape, 844×390. He sits lower left. The bunch is short and rises above his hand without crossing the top buttons. Balloons use the open sky to the right. The world still scrolls vertically: the horizon drops as he lifts. Side art (palms, trees) parallax a little faster than the far clouds. The cap of 2 to 4 matters more here, because the sky is wide and a crowd would undo the calm.

Safe insets match the map work already shipped: nothing tucks under the back button.

## Silly reactions

These are poses of the whole monkey. Scaling or shaking the sitting picture is not a reaction. Each one is readable with the sound off.

| Reaction | When | Frames | Notes |
| --- | --- | --- | --- |
| Surprised face | A surprise leaves a balloon | 1 pose | Eyes wide, mouth round, ears up |
| Giggle | Common surprises, after the face | 2 frames | Eyes shut, shoulders up, then settle |
| Juggle | Uncommon surprises | 1 pose | Both hands in the bunch, strings bouncing |
| Slip | When the lift step is the third in a row | 1 pose | Feet kick, body tilted, bunch pulled tight |
| Bonked | A big matching balloon (level 12, or any large size) | 1 pose | Balloon on the head for a beat, then the surprise |
| Hiccup | Rare surprises | 2 frames | A small jump, ears flap, then the face |
| Spin | Level lift | 3 frames | Front, three-quarter, front. Do not rotate one picture |
| Happy dance | Level lift, after the spin | 2 frames | One foot up, hip over, bunch swaying |
| Wobbly ears | Idle, while he waits | 2 frames | Only the ears. The body stays on the bunch |
| Cheeky shrug and point | Wrong tap | 1 pose | One shoulder up, the other hand points at the lead balloon |
| Bye wave | A match floats off the top | 1 pose | The wave we already imply, drawn as its own frame |

Wrong tap plays only the shrug and point, plus the boop and the balloon boinging aside. It never plays a surprise pose.

Idle ear-wobble is slow and does not play during a gag.

### How the poses get made

The current hero is one transparent clay render, soft rounded body, big eyes, cream muzzle, the same highlight language as the rest of tinyZoo. New poses are new renders of that same monkey, not a second character and not a hand drawn on top.

Production path for each pose:

1. Generate against flat chroma green, in the existing clay style, full body, the bunch or the empty fist as the action requires.
2. Key the green, check the ears, eyes, and hands for leftover fringe.
3. Export one webp per frame, the same way `monkey-raise.webp` is used now.
4. Swap the image on the hero. Do not scale the old sit picture to fake the gag.

That is about 17 frames (the single poses plus the second and third frames listed above). The lead balloon and the extra bunch strings stay as vectors on top of the pose, so one pose works for every rule.

Surprises are drawn as small clay props in the same pass: bird, frog, parachute animal, dolphin, whale, balloon dog, flower, apple. Butterflies, bubbles, fish, stars, fireworks, and fireflies can be vector or particle gags and do not need a character render. The fart balloon is the balloon itself plus a few puff circles. It does not need a new character.

Backgrounds for the rise can start as crossfades of the four skies already in the game (jungle, beach, night, snow, candy), with three painted in-between bands added after the feel is approved: treetops, sunset above the sea, and peaks. Those three bands are the new paintings. The four we have stay.

Sounds: one short clip per surprise, made in the same audio engine as the current pop and boop, each under 0.8 seconds. Voice lines stay. Surprise audio ducks if a voice line is playing.

## What this does to the twelve rules

The rules do not change. Only the reward and the meter change.

- Any, color, shape, both, size, gift, gold, and the cloud still decide what counts.
- A wrong balloon still does not count, still does not pop a surprise, and still does not lift him.
- Counting becomes "fill the bunch to eight," shown as pips and as strings.
- Gold still has to match the color. It sparkles and then rolls an ordinary surprise.
- The cloud still cannot be popped. He rises past it. It is not a bird that scolds him.
- Speed levels are slower than today and still quicker than the early levels in this same table.
- The hint ring, the spoken line, the map, the stars on the break card, and the no-fail rules stay.

## Asset list

New, if this is approved:

- 17 monkey pose frames (webp, transparent).
- 8 small clay props: bird, frog, parachute animal, dolphin, whale, balloon dog, flower, apple.
- 3 scroll bands: treetops, high sunset, snowy peaks. The other skies already exist.
- 16 surprise sounds, plus no new sound for the shrug (the boop stays).
- No new jar art. The jar leaves the play screen.

Not new: balloon vectors, gift box, pips, gold shine, hint ring, map, break card, the twelve rules.

## Risks

- Eight to twelve pops may be long for a three-year-old if the surprises start repeating. Mitigation: no immediate repeat, a lift at the end, and the map as a way out. Level 1 at 8 is the number to watch first.
- A bunch of twelve full-size balloons will cover the portrait sky. The drawn cap of six is there to prevent that. The count can still be twelve.
- The fart gag may be unwelcome in a classroom. It is rare on purpose, and it can be dropped without hurting the table.
- Removing the jar removes a satisfaction some children already understand. The lift has to be obvious on the first level, or the game will feel like it lost its goal.
- Pose art that drifts from the current monkey will look like a different animal. The model sheet (eye size, muzzle, clay highlight, palette) has to be part of every generation.
- The hero moves, so the no-fly zone moves. A zone painted for the bottom corner will not protect a monkey in the middle of the sky.
- Slower balloons make the "a target is always visible" rule more important, not less. The spawn rules stay.

## Research notes

These are references for feel. They are not features to copy one for one.

- **Sago Mini** (Sago Mini World and the pet games). Every tap grows a short, specific animation. There is no fail state and almost no text. The surprise list is that idea, limited to correct pops so the rule still matters.
- **Toca Boca World**. Characters are soft, rounded, and funny with their bodies. Goals are optional. The reaction list is that kind of physical comedy, tied to our matching loop so there is still a game.
- **Khan Academy Kids**. A wrong answer gets a gentle character redirect. The task stays on screen. There is no red X and no timer. That is the shrug, the point, and the boop.
- **Alto's Odyssey**. The character's height and the scrolling world are the progress. The preschool version has no falling and no score chase. A correct pop is the only thing that lifts him.

## Prototype

A playable draft lives at `#proto/balloon-v2` (add `?reel=1` for the guided pass). It uses the real scene paintings, the real balloon drawing, and the game's audio engine. The live game does not open this route. The monkey's screen position is his own: hops and the level lift move him, and the background only parallax-follows. Level 1 in the draft is the first row of the pacing table (8 pops, 14 seconds to cross, 2 balloons) with a red color rule so a wrong tap can be shown.

## Open questions

- Is level 1 really 8 pops, or should the first level stay shorter (6) so a new child meets the map quickly?
- Are eight pips on the lead balloon readable, or is the bunch the only count we show?
- Does the fart balloon ship, or do we swap that rare slot for a sneeze of feathers?
- Does the jar leave completely, or is one candy sparkle allowed on the level lift?
- Is the lead balloon of the bunch enough instruction without any ring on the hero?
- For the first build of the scroll, are crossfades of the skies we already have enough, with the three new bands painted after approval?
