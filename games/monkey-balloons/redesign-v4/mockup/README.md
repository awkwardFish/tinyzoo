# Monkey balloons v4 Phase 1 (round 3) — moving mockup (PROPOSED, prototype art)

- `monkey-balloons-v4-phase1-390x844.mp4`: 99 s, 30 fps, portrait 390x844. A title card (5 s), the 7 levels (L1 Pop the colour 8 s and L2 Pop the shape 8 s, both re-enacting today's v3 L1/L4; L3 Find the twins 14 s; L4 Where's the banana? 14 s; L5 What comes next? 11 s; L6 Fly up! 17 s; L7 The big climb 18 s), then a Phase 2 + rejected card (4 s).
- `mock.html` + `mock.js`: a deterministic canvas mock. `window.setup(dpr, plan)`, `window.step()` returns one frame, and `window.still(level, t)` returns a still.
- `art/`: approved scenes (beach/night/snow/candy/old jungle from `main`; jungle, river and finale tree from art v1), art v1 friends (no longer used by the round-3 levels), the monkey poses from `compose_poses.py` (built from the art v1 parts), and the **prototype** bananas. Clouds, the rope and the see-through balloons are code-drawn prototypes.
- The white circle is the child's finger, shown for the mock only.

Rebuild:
```
cd games/monkey-balloons/redesign-v4/mockup
python3 -m http.server 8797 --bind 127.0.0.1 &
node record.js /tmp/frames video && ffmpeg -framerate 30 -i /tmp/frames/f%05d.jpg -c:v libx264 -pix_fmt yuv420p -crf 20 monkey-balloons-v4-phase1-390x844.mp4
node record.js ../stills stills && (cd .. && python3 make_sheet.py)
```

The pop levels in this mock are a re-enactment of today's v3 L1/L4 (lanes, slot row, wobble + pause, cues), drawn with the same scenes and balloon colours; the real game keeps the v3 code as it is.
