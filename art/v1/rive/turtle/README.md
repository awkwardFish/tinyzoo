# turtle.riv
Built by `rive/_kit/animals.py turtle`, verified in @rive-app/canvas 2.55.1. Spec: `turtle.spec.json`.
Artboard `Turtle`; state machine `turtle`: triggers `tap`, `happy`, `greet`; layers body / face (hard mouth swaps) / blink.
idle 3.0s loop (breathing, slow curious head bob, tail wiggle) | happy 1.4s (small hops) | greet "flipper wave" 2.1s (head stretches up and out, front-right flipper lifts and waves) | tap 0.7s (head ducks back toward the shell and pops out) | blink every 3.6s.
Part fix: front and back-left leg caps no longer faded (removed a semi-transparent fringe over the plastron). Backup: work/turtle/rig.v1.json.
Note: on tap the head ducks down and back in front of the shell rather than retracting inside it (the parts have no inside-shell layer).

## v1.1 sharper parts (hub "half blurry" fix, Dec 2026)
Cause: the head/neck, plastron, legs and tail were small keyed crops (head2 394x524, body 252x283, legs ~120x190) that the rig
baked at 1.44-1.73x upscale, with soft keyed edges; the shell (1.25x) and the eyes/mouth (downscaled) stayed crisp, so the
front half of the turtle read soft next to a sharp shell. Nothing in the hub code blurs only the turtle (no filter/backdrop on it).
Fix: `work/turtle/sr/upscale.py` runs Real-ESRGAN x4plus (official weights, ONNX) on those parts -> `work/turtle/k-*-sr.png`
(2x, alpha also super-resolved then 0.8 px gaussian), `rig.json` points at them with `s` halved, so geometry is unchanged
(every part within 2 px; artboard, pivots and `RIGS.turtle.box` unchanged). Before/after: `turtle-sharpness-before-after.png`.
Backup of v1 (parts, rig.json, turtle.riv, samples): `work/turtle/v1-backup/`.
Also worth knowing (all animals): `fx/rive.ts` caps the rig drawing surface at dpr 2, so on a 3x phone every rig is drawn at 2x
and stretched 1.5x by the browser. Raising the hub cap to 3 would sharpen all pens (cost: ~2.25x pixels per rig).
