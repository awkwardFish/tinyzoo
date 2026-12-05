# Monkey balloons

The monkey game has five sub-games, played in this order:

1. **Balloon Pop**
2. **Twins** (match & connect)
3. **Banana Tracking**
4. **Pattern**
5. **Fly Up**

Balloon Pop is one game. It uses colours only. Shapes are not part of Balloon Pop.

The same description is in `docs/SPEC.md` §7.4.

## Balloon Pop

### Overview

Balloon Pop is a single round that lasts 2:00 in total. Across that round it introduces every Balloon Pop feature, in the phase order below. The round timer is never shown. There is nothing to read anywhere in the round: no words, no timer, and no numeric score on screen while balloons are in play.

The scene is the beach. It uses the existing Toca-Boca-style clay art and the existing sitting monkey. The monkey holds a balloon in the target colour. The child pops balloons of that colour. The score is the number of bananas collected in the basket beside the monkey.

### Balloons on screen

Balloons drift upward from the bottom edge. Each one starts at a random horizontal position, anywhere across the screen. They sway gently from side to side as they rise. There are no fixed lanes.

A normal balloon is about 110–130 pt across. Nothing the child can tap is smaller than 80 pt. Tap targets never overlap the monkey or the basket.

The number in the phase table is how many balloons are on screen at once, not a total to spawn. When a balloon is popped or floats off the top, a new balloon enters from the bottom about 0.5 s later, so during play the screen is never empty. At least one balloon in the target colour is always on screen. A rainbow balloon counts as the target colour for this.

The colours are red, yellow, blue, and green, in strongly distinct hues. They come in as the phase table says. A balloon that floats off the top does nothing to the score or the streak.

The small gold balloon tied to the basket is not one of these drifting balloons, and it does not count toward the on-screen number. Helpers do not count toward that number either.

Each phase opens with a breather of 1–2 s, and the phase times below include that breather. During the breather, balloons still on screen float quickly off, the monkey shows the target balloon with a little wave, and then balloons enter.

### Right pop

A balloon of the target colour pops with a confetti burst and a pop sound. Bananas fly from that balloon into the basket beside the monkey and land with a little bounce. The number of bananas is the current streak value, from the streak rules below. The basket's banana count goes up by that many. The same pop also adds 1 to the gold balloon's stored count.

### Wrong pop

A balloon of another colour pops with a dull "pfft". There is no confetti and no bananas. The monkey gives a small "oops" reaction. The streak resets to 1. Bananas already in the basket stay there. The basket never loses bananas.

### Streak

The streak counts consecutive right pops. The round starts at streak 1.

Bananas per right pop:

- Streak 1 and streak 2 each give 1 banana. These are the 1st and 2nd consecutive right pops.
- Streak 3, 4, and 5 each give 2 bananas. The 2-banana pay starts on the 3rd consecutive right pop.
- Streak 6 and every streak after it each give 3 bananas. The 3-banana pay starts on the 6th consecutive right pop. 3 is the maximum.

A right pop pays the bananas for the streak it reaches, and that number is the streak value. The first right pop of a run reaches streak 1 and gives 1 banana. The next reaches streak 2 and gives 1 banana. The one after that reaches streak 3 and gives 2 bananas. A wrong pop sets the streak back to 1. The following right pop is streak 1 again and gives 1 banana.

The basket glows in three levels to show the bananas per pop:

- No glow: 1 banana.
- Warm glow: 2 bananas.
- Bright glow: 3 bananas.

A small rising chime plays when the glow steps up. A soft drop sound plays when the streak resets and the glow returns to none.

Helpers do not break the streak. A balloon that floats off the top does not break the streak.

### Helpers

Helpers are earned. Each time the streak reaches a multiple of 5 — the 5th, 10th, 15th consecutive right pop, and so on — one helper floats in from the bottom. It is chosen at random from the helpers the current phase has unlocked. Tapping a helper is never a wrong pop. A helper that floats off untapped has no penalty. Only one helper is on screen at a time. If a helper is already on screen when the streak next hits a multiple of 5, another helper does not enter.

- **Snail balloon**, unlocked from phase 2. Tapping it slows every balloon's movement to half speed for 5 s. The snail shell shows on it, and the screen takes a slow-motion tint. The snail itself gives no bananas and does not change the streak.
- **Storm cloud**, unlocked from phase 3. Tapping it sends lightning that pops every target-colour balloon on screen at once. Each of those pops is a right pop, resolved in order: the streak advances one step per balloon, that balloon pays bananas at the streak value it reaches, and the gold balloon gains 1 for each. The bananas shower into the basket. When target-changing is active, the target changes once after the whole burst, not once per balloon.

### Target changes

From phase 3, the target changes after every pop, right or wrong. The monkey's held balloon puffs and becomes a new target colour, picked at random from the colours currently on screen. About 1 time in 3 it "changes" to the same colour it already is, and it still does the puff. The change finishes instantly on the pop, before any other tap is judged. The target never changes on a timer.

A dent on a tough balloon is not a pop, so it does not change the target. The change happens when that balloon pops.

### Tough balloons

From phase 4, about 1 in 4 newly spawned balloons is tough. A tough balloon is thicker, slightly bigger, and visibly patched. It needs 2 taps. The first tap dents it: it squashes and plays a crack sound. The second tap pops it.

A tough balloon of the target colour gives double bananas: 2 times the streak value for that pop. It is still one right pop, so the gold balloon gains 1. The first tap only dents it: no confetti, no bananas, no streak change, and no gold-balloon increase.

A tough balloon of a wrong colour pops on the first tap. That tap already counts as a wrong pop: the streak resets to 1, the balloon pops with the dull "pfft", and there is no second tap.

The first tough balloon of the round enters alone. Other balloons wait to spawn until that tough balloon is popped or has floated off. While it is the only balloon on screen, it is the target colour.

### Bunch balloon

From phase 5, a bunch balloon appears about 1 time per 8 spawns, and only one bunch balloon is on screen at a time. It is a big multicolour cluster. Tapping it is never wrong. It splits into 3 small balloons, each at least 80 pt, in mixed colours. At least one of the three is the target colour. Those three then drift up as normal balloons.

### Rainbow balloon

In phase 6, a rainbow balloon appears about 1 time per 6 spawns. It counts as the target colour for any target, so popping it is a right pop whichever colour the monkey is holding.

### Phases

Everything from an earlier phase stays active in later phases. Times include the 1–2 s breather at the start of the phase.

Tuning values:

| Phase | Time | Balloons on screen | Colours | Rise time (bottom to top) | New in this phase |
| --- | --- | --- | --- | --- | --- |
| 1 | 0:00–0:15 | 3 | red, yellow | ~8 s | Pop the target colour |
| 2 | 0:15–0:35 | 4 | red, yellow, and blue | ~7 s | Snail can be earned |
| 3 | 0:35–0:55 | 4 | red, yellow, blue (3) | ~7 s | Target changes after every pop; storm cloud can be earned |
| 4 | 0:55–1:15 | 5 | red, yellow, blue, and green | ~6 s | Tough balloons. The first tough balloon of the round enters alone; other spawns wait until it is popped or gone |
| 5 | 1:15–1:35 | 5 | red, yellow, blue, green (4) | ~6 s | Bunch balloons |
| 6 | 1:35–1:55 | 6 | red, yellow, blue, green (4) | ~5 s | Rush: the fastest stretch, and rainbow balloons |
| 7 | 1:55–2:00 | gold balloon only | — | — | Gold finale |

### Gold balloon and finale

From the start of the round, a small gold balloon is tied to the basket. It holds a banana count. That count goes up by 1 for every right pop, including each balloon a storm cloud pops, and it never goes down. A tough target-colour pop is one right pop, so the gold balloon gains 1 while the basket receives double bananas. The gold balloon's size grows with its stored count, between a minimum size and a maximum size.

At 1:55 every other balloon floats off, and the gold balloon floats to the centre of the screen at a large size. For 5 s, each tap shakes it — a wobble and a jingle — and drops 1 stored banana into the basket, until its stored bananas run out. When it empties, it bursts in big gold confetti. Stored bananas that are not shaken out when the round time ends are lost: the gold balloon floats away. Taps during the finale are never wrong.

### End of round

The basket is shown big, with the banana pile and the banana count as a large number, plus a marker for the child's best score. The best score is stored locally on the device, per profile. A new best gets an extra celebration: sparkles, and the monkey cheers. Then the normal tinyZoo celebration and next flow runs.

### Test builds

Test builds show a small overlay with the phase number, the elapsed time, the streak value, and the gold-balloon count. The released game never shows this overlay. The round timer stays hidden in the released game.

### Art

Balloons are clay picture sprites, not drawn in code. The files are in `art/v1/games/monkey/v4/balloon-pop/`. Each sprite exists as a PNG and a WebP.

The balloon sprites are `balloon-red`, `balloon-blue`, `balloon-yellow`, `balloon-green`, `balloon-orange`, `balloon-purple`, `balloon-pink`, `balloon-gold`, `balloon-rainbow`, and `balloon-snail`. `balloon-snail` is a lilac base with a snail. `balloon-lilac` is that base only, and it is not a gameplay colour. All of them are 512×666, with the same silhouette and the knot tip at (256, 626). They share one anchor, so they swap and overlay with no offset.

Palette: red `#ff4b5c`, blue `#3aa0ff`, yellow `#ffd23a`, green `#3dce5a`, orange `#ff8a2a`, purple `#b06bff`, pink `#ff8ab8`, lilac `#c7a9ee`, knot `#c4843a`, gold knot `#a86a12`.

`balloon-bunch` is a 900×720 cluster of red, yellow, and blue balloons. On tap it splits into three single balloon sprites.

`tough-overlay` and `tough-overlay-dented` are 512×666, with the same anchor, drawn over any colour balloon. The overlay is a brown rim and two plasters. `tough-overlay-dented` adds a dent and cracks after the first tap.

The basket is `basket-back` and `basket-front`, both 600×400, on the same canvas. `banana-pile-1`, `banana-pile-2`, `banana-pile-3`, and `banana-pile-4` are on that same canvas, with 3, 6, 10, and 15 bananas. Draw order is back, pile, front, with no offsets. The basket is shown small beside the monkey, and up to about 300 px wide on the end-of-round card.

`storm-cloud` is 400×300, a grey cloud with a bolt. `lightning-stroke` is 128×384, the zap that hits each balloon.

Art sheet: [`games/monkey-balloons/redesign-v4/balloon-pop-art.png`](balloon-pop-art.png).

## Twins (match & connect)

Snow scene. Six balloons hover still. The child drags a glowing rope from a balloon to its twin. A twin matches in both colour and shape. The twins tie together and float up. A rope let go on a balloon that is not the twin wiggles back.

The monkey shows the action once, with the voice. There is no hand pointer. If nothing happens for 4 s, the balloon to touch wiggles toward its twin and back.

Twin balloons are 72 pt. The rope end snaps onto a balloon within 48 pt. A miss takes nothing away.

## Banana Tracking

Candy scene. A banana sits inside a see-through balloon. Then all of the balloons turn red and swap places. The child taps the balloon that has the banana. This happens first with 2 balloons, then with 3. A wrong tap peeks into an empty balloon ("Not here!").

The monkey shows the action once, with the voice. There is no hand pointer. If nothing happens for 4 s, the balloon that has the banana wiggles.

Tracking balloons are 80 pt, with a hit area of 96 pt. A miss takes nothing away.

## Pattern

Night scene. A garland shows red, blue, red, blue, and a gap. Two balloons wait still beside the monkey. The child taps the balloon that comes next. A wrong choice bounces back.

The monkey shows the action once, with the voice. There is no hand pointer. If nothing happens for 4 s, the balloon that comes next wiggles.

The choice balloons are 74 pt, with a hit area of 96 pt. A miss takes nothing away.

## Fly Up

Rising sky, from jungle to blue to sunset. The monkey rises steadily with his bunch, past branches that stick out from the left and from the right. The child slides a finger anywhere on the screen and the monkey follows that finger's sideways movement, collecting bananas on the safe side. The gaps narrow, and the speed rises slowly. A bump on a branch is a boing and a nudge. It never takes bananas away. He lands on a banana cloud.

The control is a relative drag. Wherever the finger touches, the monkey follows its sideways movement. Holding the left half or the right half of the screen is a settings fallback. Tilt is not used. Steering works anywhere on the screen.

The monkey shows the action once, with the voice. There is no hand pointer. If nothing happens for 4 s, he wiggles toward the open side and back.
