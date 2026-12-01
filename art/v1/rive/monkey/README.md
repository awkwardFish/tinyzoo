# monkey.riv  (v3)

Built headlessly by `rive/_kit/animals.py monkey` (+ `rive/_kit/monkey_v3.py` for the hold/fly poses; shared kit `riv.py`, `rivkit.py`),
verified in the official web runtime `@rive-app/canvas@2.55.1` (headless Chrome). Spec with every pivot/keyframe: `monkey.spec.json`.
v2 backup (riv, spec, README, samples, parts.json, animals.py): `art/v1/work/monkey/fly/v2-backup/`.

- Artboard `Monkey` 1500x1500; parts canvas (1150x1220) at offset (175, 280).
- State machine `monkey`. Inputs (all v2 inputs unchanged, three added):
  - `tap`, `happy`, `greet` (triggers), `holdBalloon` (bool) - as before
  - **`sad`** (trigger, new) - "oops" for a wrong pop: frown, eyes down, small shoulder droop, no scaling. 1.6 s.
  - **`flying`** (bool, new) - hang from the balloon bunch. Needs `holdBalloon` true (he flies by the balloons he holds).
  - **`rise`** (trigger, new) - one more balloon while flying: step-up reaction (1.0 s) while the game eases him up one step.
- Layers: `body` (blended; blends can now be interrupted by a trigger, see below), `face` (mouth / hand / leg swaps, hard),
  `blink` (now with a `joy` state: ^^ closed happy eyes for 0.9 s whenever `happy` fires).
- States: idle 3.0s loop | happy 1.4s | greet = wave 2.2s | tap 0.7s | sad 1.6s
  | hold_in 0.6s -> hold_balloon 3.0s loop -> hold_out 0.9s | hold_tap 0.7s | hold_happy 1.4s | hold_sad 1.6s
  | fly_up 0.8s -> fly 3.0s loop (-> fly_rise 1.0s on `rise`) -> fly_land 0.8s | blink every 3.6s.

## What changed in v3
(a) **tap / happy while holding keep the balloon.** With `holdBalloon` true, `tap` -> `hold_tap` (fist pump, little hop) and
`happy` -> `hold_happy` (other arm up + wiggle, two hops, ^^ eyes); both return to `hold_balloon`. The plain `tap`/`happy`/`sad`
states now require `holdBalloon` false, so the hold can no longer be interrupted. The balloon node is keyed to the fist on
every frame (checked frame by frame in the runtime).
(c) **New holding pose.** The arm is raised out to the side at a relaxed angle (fist beside the ear, wrist tilted 22 deg),
the fist (`props/arm_up_fist.png`, z above the balloon) closes over the string end, and the string goes straight up
(net tilt 0; v2 leaned it 40 deg). The raised arm is three parts (fist / stretchable tube / shoulder cap, `props/arm_up_*`),
drawn in the same clay style from a generated plate and colour-matched to the v2 arm. v2's `arm_r_grip` is no longer shown.
v3.1 (Erez): the fist is now a clean closed clay mitten seen from the back of the hand, no separate fingers or knuckle bumps
(`work/monkey/fly/mitten.py`: same canvas, grip point and fur cuff, so nothing else moved). The string comes down into the top
of the fist and its end is hidden inside; the same fist is used in every pose (hold, tap, happy, sad, fly, rise, landing).
Large old/new crop: `fist-before-after.png`.
(d) **Expressions.** `happy` is bigger: both arms up (+-140 deg) with wiggles, hops, open smile, ^^ eyes. New `sad`/`hold_sad`:
frown (`props/mouth_sad.png`), eyes look down, head dips, shoulders drop ~1 cm, no scaling; neither drops the balloon.
(b) **Fly / hang.** `flying` true: `fly_up` (legs swap to hanging legs at 0.2 s, body swings up under the fixed fist) ->
`fly` (hangs from the raised fist, legs dangle and sway, pendulum +-4 deg about the fist, which never moves).
`flying` false: `fly_land` (legs back to sitting at 0.13 s, small squash-free settle and arm wobble) -> `hold_balloon`
(or `hold_out` if `holdBalloon` was already switched off). The fist stays at one point for the whole fly, so the balloon art
the game swaps in hangs physically correct above it.
(b2) **Finale rise, no lift-off threshold** (Erez's correction): height is a function of the balloon count. Balloon 1 already
lifts him (feet just off the log); every further balloon fires `rise` and the game eases the badge up one equal step
(0.85 s, ease-in-out), then he hangs and sways; balloon N brings him over the upper branch, `flying` false, he drops onto it
and sits holding the bunch. `fly_rise`: while the badge accelerates the body lags the fist (arm stretches, legs trail and swing
forward, mouth open), overshoots a little as the climb slows, settles back into the hang. A balloon added mid-reaction restarts it.
Triggers arriving during a body blend used to be dropped by the body layer (face reacted, body didn't); body transitions
now set EnableEarlyExit so a trigger interrupts the blend.

## Finale rise: height per balloon count (for placing the branch)
Units: body-box heights (`RIGS.monkey.box` height, 985 artboard px; multiply by the badge's on-screen box height).
Measured from the log top to the seat line (the artboard y that rests on the wood when seated = box top + 0.93 x box height).
Hanging feet are 0.255 below the seat line.  Formula: `seat(n) = S1 + (SN - S1) * (n - 1) / (N - 1)`,
`S1 = 0.255 + 0.10` (feet 0.10 above the log), `SN = branch + 0.255 + 0.015` (feet just clear of the branch).
With N = 5 and the branch top 2.5 box heights above the log (all in `rise-heights.json`):

| balloons | seat above log | feet above log |
|---|---|---|
| 1 | 0.355 | 0.100 |
| 2 | 0.959 | 0.704 |
| 3 | 1.562 | 1.307 |
| 4 | 2.166 | 1.911 |
| 5 | 2.770 (hover) -> lands, seat = 2.500 on the branch | 2.515 |

The branch must not be directly above his column (the bunch and body pass it on the way up): the samples put it in from the
side and the last step (1.4 s) drifts him over it before `flying` false and the 0.3 s drop (u^2). Any branch height works:
set `branch` and recompute (N any >= 2). The sample box height is 158 css px (portrait), so 2.5 box heights = ~395 px; in
landscape (118 px box) the camera pans up with him like the climb scene.
Game sequence per balloon: 1 -> `holdBalloon` true, after 0.6 s `flying` true + ease to seat(1); n >= 2 -> repaint the held
bunch with n balloons (`setHeld`), fire `rise`, ease to seat(n); at N: ease up + over the branch, `flying` false, drop, then
`holdBalloon` false after ~1.3 s and `happy` 0.95 s later (as now).

## Game integration notes (src/fx/rive.ts, src/games/monkey/*) - not changed here
- `HELD.fist` (artboard px): holding **(1080, 750)** (v2: 850.6, 835.2); flying **(897, 292)**.
- `HELD.heldTilt` -> **0** and the bunch `lean` -> **0** (the balloon node is upright now; with 40 the art would hang 40 deg off).
  `fistFromCentre` and the 1700x2400 paintHeld canvas are unchanged.
- `holdBalloon` + `flying`: set `holdBalloon` true first; `flying` true at the first balloon, `rise` for each further one,
  false to land on the branch. The sprite cut to `proto-float.webp`, the lift-off threshold and the CSS squash on landing
  are no longer needed (the rig has both poses, the step reaction and the settle).
- While flying the bunch top reaches ~710 artboard px above the artboard top: `RIGS.monkey.pad` top needs ~760 (now 420).
  Hanging feet bottom ~1472 artboard px (inside the 1500 artboard).
- `view.ts` can now fire `tap`, `happy`, `sad` while holding (instead of the CSS wiggle); `sad` for a wrong pop.
- Samples render the swap with `rive-tools/www/render-v3.html` (port of paintHeld, tilt/lean parameters).

## Files
- Samples (Rive runtime, game balloon art, jungle clearing): `sample-v3-hold-{portrait-390x844,landscape-844x390}.mp4`
  (holdBalloon, tap, happy, sad while holding; let go; happy, sad), `sample-v3-rise-{portrait-390x844,landscape-844x390}.mp4`
  (balloons 1..5, a step up per balloon, lands on the branch at 5, lets go, happy; the branch is a placeholder cut from the
  clearing's log until request 3 is drawn). `rise-heights.json`: the per-count heights and timeline used.
- `sample-v3-contact-sheet.png` (hold), `sample-v3-rise-contact-sheet.png` (rise),
  `sample-v3-hold-before-after.png` (v2 vs v3 holding, tap, happy, sad).
- Props: `animals/monkey/props/` arm_up_fist, arm_up_tube, arm_up_ball, leg_l_hang, leg_r_hang, mouth_sad (+ v2 balloon,
  arm_r_grip); listed in `animals/monkey/parts.json` -> `props`. Plate and prep: `work/monkey/fly/`.
- The older `monkey-sample-*.mp4` / `monkey-contact-sheet.png` here are v2 renders.

## Limits
- The raised arm is a plain cylinder scaled along its length between shoulder and fist: 0.9x of the drawn tube when holding,
  ~1.87x while hanging, so the hanging arm reads long and straight (cartoon stretch). The cylinder has no texture along its
  length, so the stretch shows only as length.
- Hanging legs are a hard swap at lift-off / landing (no in-between), hidden by the motion at 30 fps.
- `greet` while flying is ignored; `tap`/`happy`/`sad` while flying are ignored (he is holding on).
- The vertical climb itself is the game's (badge position); the rig supplies the hang, the per-balloon reaction and the landing.
