# turtle.riv
Built by `rive/_kit/animals.py turtle`, verified in @rive-app/canvas 2.55.1. Spec: `turtle.spec.json`.
Artboard `Turtle`; state machine `turtle`: triggers `tap`, `happy`, `greet`; layers body / face (hard mouth swaps) / blink.
idle 3.0s loop (breathing, slow curious head bob, tail wiggle) | happy 1.4s (small hops) | greet "flipper wave" 2.1s (head stretches up and out, front-right flipper lifts and waves) | tap 0.7s (head ducks back toward the shell and pops out) | blink every 3.6s.
Part fix: front and back-left leg caps no longer faded (removed a semi-transparent fringe over the plastron). Backup: work/turtle/rig.v1.json.
Note: on tap the head ducks down and back in front of the shell rather than retracting inside it (the parts have no inside-shell layer).
