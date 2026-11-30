# monkey.riv  (v2)

Built headlessly by `rive/_kit/animals.py monkey` (shared kit: `riv.py` .riv writer, `rivkit.py` rig/state-machine builder),
verified in the official web runtime `@rive-app/canvas@2.55.1` (headless Chrome). Spec with every pivot/keyframe: `monkey.spec.json`.

- Artboard `Monkey` 1500x1500; parts canvas (1150x1220) at offset (175, 280).
- State machine `monkey`: inputs `tap`, `happy`, `greet` (triggers), `holdBalloon` (bool).
  Layers: `body` (blended transitions), `face` (mouth + hand swaps, 0 ms = hard switch), `blink`.
- States: idle 3.0s loop | happy 1.4s | greet = wave 2.2s | tap 0.7s | hold_in 0.6s -> hold_balloon 3.0s loop -> hold_out 0.9s; blink every 3.6s.
- Props: `animals/monkey/props/arm_r_grip.png` (gripping fist arm, swapped in for arm_r while holding), `props/balloon.png` (string end trimmed into the fist, draws above the head).
