# monkey-v4.riv — the v3 monkey rig plus 4 moves for balloons v4

Artboard `Monkey` (1500x1500), state machine `monkey`. It is built from the approved monkey parts (`art/v1/animals/monkey`) with the headless kit (`art/v1/rive/_kit`) and contains no new drawn parts except the banana images used inside `munch` (`banana_0..2` = `../banana-peeled-0..2`).

## v3 compatibility
- Inputs, states, transitions and animations of `art/v1/rive/monkey/monkey.riv` (v3) are an **exact prefix** of this file's spec (`monkey-v4.spec.json`); the new ones are appended. The only change to the existing animations is a hidden (opacity 0) banana track.
- The regression render ran the v3 sequence (tap, happy, sad, hold, hold-tap, flying, rise, land; 270 frames, Rive web runtime 2.55.1, 540x752). It gave **max pixel difference 0** and identical state logs against `monkey.riv`.
- So the game can load this file in place of `monkey.riv` for all monkey levels. `npm run check:layout` must still match `main`.

## Inputs
| Input | Type | v3? |
| --- | --- | --- |
| `tap`, `happy`, `greet`, `sad`, `rise` | trigger | yes, unchanged |
| `holdBalloon`, `flying` | bool | yes, unchanged |
| `clap` | trigger | **new** |
| `munch` | trigger | **new** |
| `leanLeft`, `leanRight` | bool | **new** |

## New states and transitions
- any → `clap` (120 ms) when `clap` fires, **only if `holdBalloon` and `flying` are false**; back to `idle` at exit (250 ms). Arms come in front, three claps, a little hop, ^^ eyes (1.6 s).
- any → `munch` (120 ms) when `munch` fires, same guard; back to `idle` at exit (200 ms). The raised hand brings a half-peeled banana to his mouth, three bites (the banana gets shorter at frames 42 / 72 / 102), chew, arm down (2.7 s).
- `fly` ↔ `fly_lean_l` while `leanLeft` (250 ms each way; a direct left ↔ right switch is 300 ms). Feet trail right, he looks left, the free arm reaches left. 3 s loop, leaning 13°.
- `fly` ↔ `fly_lean_r` while `leanRight`: the mirror.
- From a lean: `flying = false` goes to `fly_land` (120 ms, as from `fly`), and `rise` goes to `fly_rise` (150 ms).

## Game use
- **Steer (Fly up!):** set `holdBalloon = true`, then `flying = true`. Every frame, from the monkey's sideways speed `vx` (css/s, smoothed):
  - set `leanLeft` when `vx < -45`, `leanRight` when `vx > 45`;
  - clear them below 15 (hysteresis);
  - never set both.

  A bump can fire `tap` (the "oh"), but that leaves the fly state. Keep it to the boing + nudge, or test it first. On the banana cloud: `flying = false` (lands), `holdBalloon = false`, then `munch`, then `clap`.
- **Twins / track / pattern rewards:** `happy` as today for a right action, and `clap` for a finished round. Fire `munch` when the banana is won in `track-banana`: the game's banana sprite flies to his raised hand, hide it, then `munch`. Wrong = `tap` as today (no sad face in new levels unless today's v3 uses it).

Samples: `contact-sheet-moves.jpg`, `sample-moves-540x752.mp4`, `../sample-steer-lean-{portrait-390x844,landscape-844x390}.mp4`.
Rebuild: `art/v1/work/monkey-v4/build_rig.py` on the art box, not in the repo (it writes into a sandbox copy of the monkey parts, so the approved files are never rewritten).
