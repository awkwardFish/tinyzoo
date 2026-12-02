"""v3/final_partial.json (from finalize.py) -> ../levels-v3.json with the documented schema."""
import json
from pathlib import Path
HERE = Path(__file__).resolve().parent
lv = json.load(open(HERE / 'final_partial.json'))
doc = {
 "game": "hippo-toy-slide", "version": 3, "rule": "free",
 "legend": {"R": "red", "B": "blue", "Y": "yellow", "G": "green", "X": "grey pebble toy (no door; furniture; never exits; poofs away when the level is won)"},
 "schema_v3": {
  "same_as_v2": "level, name, introduces, board{w,h}, rocks[[x,y]], bricks[{colour,shape,x,y}], doors[{side,start,length,colour}], solution[{brick,dir,cells}] (cells -1 = exit through the door; brick = index into bricks[]), metrics{...}",
  "colour_X": "New brick colour 'X' = grey pebble toy. No door has colour X, so a grey toy can never leave. It is slid aside like a rock that can be pushed. The level is complete when every non-grey toy is out; the remaining grey toys then vanish with a poof (Erez t137u).",
  "shape_3x1_1x3": "New brick shapes '3x1' (3 wide, 1 tall) and '1x3'. Anchor x,y is the top-left cell. A long toy leaves lengthwise through a 1-cell door, or sideways only if a door of its colour spans its whole face (3 cells).",
  "door_length": "door.length may now be 3 (was 1-2). Twin doors = two doors of the same colour, always on different sides; any one of them lets that colour out.",
  "mechanics_new": "list of strings: the ONE new idea this level introduces.",
  "mechanics_used": "auto tags: rock, wide_door, twin_doors, grey, long3.",
  "metrics.min_moves": "exact minimum drags (A* with an admissible heuristic; also an exact BFS where the state space fits in 4M states, see verified_by).",
  "metrics.h0": "sum over toys of the drags each would need if it were alone on the board (rocks only). min_moves == h0 means no real toy-on-toy planning (all v2 levels).",
  "metrics.interaction": "min_moves - h0 = extra drags forced by other toys. The v3 planning measure.",
  "metrics.unlock_depth": "max over coloured toys of the fewest drags (any toys) before that toy can exit for the first time.",
  "metrics.chain_depth": "longest simple chain of toys where each must move before the next (edge B->A if removing B shortens A's unlock). Counts toys, so 1 = no chain.",
  "metrics.blocked_at_start": "coloured toys that cannot exit within 1 drag at the start.",
  "metrics.branching": "average legal drags per explored state.",
  "metrics.optimal_solutions": "number of distinct shortest solutions (null where only A* was run).",
  "metrics.dead_end_samples_bad": "random-walk dead-end check: 60 random positions x 30 steps, each re-solved. 0 = never stuck. Moves are reversible, so dead ends are impossible by construction; this is a sanity check.",
  "hints": "Use the stored `solution` while the child is on that line; otherwise capped A* from the current position (reference: v3/hints_ref.py). If the cap is hit, softly glow any toy that can still move."
 },
 "levels": lv}
json.dump(doc, open(HERE.parent / 'levels-v3.json', 'w'), indent=1)
print(len(lv), [L['metrics']['min_moves'] for L in lv])
