# giraffe.riv
Built by `rive/_kit/animals.py giraffe`, verified in @rive-app/canvas 2.55.1. Spec: `giraffe.spec.json`.
Artboard `Giraffe`; state machine `giraffe`: triggers `tap`, `happy`, `greet`; layers body / face (hard mouth swaps) / blink.
idle 3.0s loop (breathing, neck sway with counter head sway, tail swish) | happy 1.4s (hops, neck lag) | greet "neck bow" 2.1s (two polite bows) | tap 0.7s | blink every 3.6s.
Part fix: front-leg caps no longer faded (removed a semi-transparent fringe over the background).
