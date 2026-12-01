# games/hippo-blockout — Hippo "Toy Slide" (IN PROGRESS)

Theme, 6–7-drag finale and "oh" face approved (Erez, t106u, 2026-12-01). Bank tray chosen (t111u, Erez delegated the pick); the floating raft is a dropped alternative.

- `DESIGN.md` — the design sheet; `design-overview.png` — the one-page overview (`python3 overview.py`).
- `solver.py` — puzzle model + BFS (min drags, optimal lines, dead ends, branching, toddler sim) for the FREE rule (used) and the ice-SLIDE rule (for comparison).
- `generate.py` — level templates → random boards → filter → DP ramp pick → `levels.json`, `levels.txt`, `candidates_stats.json`. Pools are cached in `pools/` (delete one to regenerate that level).
- `render.py` — PNG per level in `renders/`.
- `mockup/` — `mock.html` (canvas + the real `hippo.riv` + production clay art), `record.js` (headless Chrome, 30 fps), `make_layers.py`, `plan.json`.
  Bank mockups: `hippo-toyslide-mockup-portrait-390x844.mp4`, `hippo-toyslide-mockup-landscape-844x390.mp4`.
  To re-record: serve `rive-tools/www` on :8765, then `node record.js 390 844 /tmp/fp bank` and ffmpeg.
- Production clay art: `art/v1/games/hippo/` (toys, doors, bank tray, rock, splash, README). Raft art and bank-vs-raft comparisons are under `tray/raft/` and `alternates/` (dropped alternative).
- `test_solver.py` — small sanity checks.
