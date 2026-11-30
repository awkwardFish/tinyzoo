# panda.riv
Built by `rive/_kit/animals.py panda`, verified in @rive-app/canvas 2.55.1. Spec: `panda.spec.json`.
Artboard `Panda`; state machine `panda`: triggers `tap`, `happy`, `greet`; layers body / face (hard mouth swaps) / blink.
idle 3.0s loop (breathing, head sway; ears are baked into the head part) | happy 1.4s (hops, arms flap out) | greet "wave" 2.2s (left arm slides out from under the head and waves sideways at head height) | tap 0.7s | blink every 3.6s.
Part fix: new bent-elbow arms with relaxed paws (raw/panda-arms2.jpg) replace the stiff tube arms.
Note: the big head covers the shoulders, so the wave is a side wave with the paw at cheek height, not an overhead wave.
