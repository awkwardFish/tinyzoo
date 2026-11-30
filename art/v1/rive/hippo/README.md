# hippo.riv
Built by `rive/_kit/animals.py hippo`, verified in @rive-app/canvas 2.55.1. Spec: `hippo.spec.json`.
Artboard `Hippo`; state machine `hippo`: triggers `tap`, `happy`, `greet`; layers body / face (hard mouth swaps) / blink.
idle 3.0s loop (breathing, head bob and sway, tail swish) | happy 1.4s (hops, tail wag, brows up) | greet "big yawn hello" 2.1s (snout lifts, wide-open mouth, front foot lifts and paddles, tail wags) | tap 0.7s | blink every 3.6s.
No part changes. Ears are baked into the head part, so they don't move on their own.
