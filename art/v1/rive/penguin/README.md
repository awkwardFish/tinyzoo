# penguin.riv
Built by `rive/_kit/animals.py penguin`, verified in @rive-app/canvas 2.55.1. Spec: `penguin.spec.json`.
Artboard `Penguin`; state machine `penguin`: triggers `tap`, `happy`, `greet`; layers body / face (hard beak swaps) / blink.
idle 3.0s loop (breathing, gentle sway) | happy 1.4s (hops, flipper flaps, feet kick) | greet "flipper wave" 2.0s (right flipper waves, waddle) | tap 0.7s ("oh" beak) | blink every 3.6s.
Beaks v2: happy = open grin, open = new round "oh" beak (was too close to happy).
