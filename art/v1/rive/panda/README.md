# panda.riv
Built by `rive/_kit/animals.py panda`, verified in @rive-app/canvas 2.55.1. Spec: `panda.spec.json`.
Artboard `Panda`; state machine `panda`: triggers `tap`, `happy`, `greet`; layers body / face (hard mouth swaps) / blink.
idle 3.0s loop (breathing, head sway; ears are baked into the head part) | happy 1.4s (hops, arms flap out) | greet "wave" 2.2s (left arm slides out from under the head and waves sideways at head height) | tap 0.7s | blink every 3.6s.
Part fix: new bent-elbow arms with relaxed paws (raw/panda-arms2.jpg) replace the stiff tube arms.
Note: the big head covers the shoulders, so the wave is a side wave with the paw at cheek height, not an overhead wave.

## v1.1 head upright (Dec 2026)
The head drawing itself is level (ears within ~1 deg), but it was placed ~95 px left of the torso/leg axis (head centre x 380 vs
torso 471 / legs+arms 514 in canvas px), with its pivot off-centre, so the panda read as tilting its head. Fix in
`work/panda/rig.json`: head + eyes + mouths moved +65 master px (+97 canvas px); `tools/assemble.py panda` rebuilt the parts
(head pivot now under the head centre, 473.5,584) and `animals.py panda` rebuilt panda.riv. Animations unchanged (idle head sway
+-1.2 deg, greet tilt -6). Before/after: `panda-head-before-after.png`. Backup: `work/panda/v1-backup/`.
Game: the body box left edge moved; `RIGS.panda.box` should become [380, 193, 1108, 1165] (was [284, 193, 1108, 1165]).
Keeping the old box also works but leaves ~96 px of empty space on the left of the pen.
