# games/hippo-blockout — Hippo "Toy Slide" (IN PROGRESS, v2)

Theme, rising finale and "oh" face approved (Erez, t106u, 2026-12-01). Bank tray chosen (t111u, Erez delegated the pick); the floating raft is a dropped alternative. v2 after playtest (t116u): toy-sized doors, slide-out-and-vanish exit, 15 levels on boards up to 6×7, more rocks, no one-move exits from level 5.

- `DESIGN.md` — the design sheet; `design-overview.png` — the one-page overview (`python3 overview.py`).
- `solver.py` — puzzle model + BFS / A* (`solve_to_goal`) for the FREE rule (used) and the ice-SLIDE rule (comparison, early boards only).
- `generate.py` / `backward.py` / `fill_late.py` / `pick_v2.py` — templates → backward-built boards → A* filter → DP ramp pick → `levels.json`, `levels.txt`, `candidates_stats.json`. Pools are cached in `pools/` (delete a v2-hash pickle to regenerate that level).
- `render.py` — PNG per level in `renders/`.
- `mockup/` — `mock.html` (canvas + the real `hippo.riv` + production clay art), `record.js` (headless Chrome, 30 fps), `plan.json` (mid L8 + hard L15).
  v2 mockups: `hippo-toyslide-v2-mockup-portrait-390x844.mp4`, `hippo-toyslide-v2-mockup-landscape-844x390.mp4`.
  To re-record: serve `rive-tools/www` on :8765, then `node record.js 390 844 /tmp/fp bank` and ffmpeg.
- Production clay art: `art/v1/games/hippo/` (toys, v2 doors, bank trays 3×3–6×7, rock, waterline, ripples, poof, rubber-duck sticker, WebP copies, README). Raft art, v1 door plaques and the unused splash live under `tray/raft/` and `alternates/`.
- `test_solver.py` — small sanity checks.
