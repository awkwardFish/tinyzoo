"""Generate candidate boards per level template, solve them, score them, pick a smooth ramp.
usage: python3 generate.py            -> levels.json, levels.txt, candidates_stats.json
Deterministic (fixed seeds). v2 (2026-12-01): harder curve, bigger boards, blocking rules."""
import json, random, math
from solver import Puzzle, metrics, SHAPES, DIRS, quick
from backward import backward_board

# 15-level v2 ramp. Levels 1–2 stay gentle tutorials for 3-year-olds.
# Constraints: at most 1 one-move exit early, 0 later; rocks from L4; rising min drags;
# toys do not start with a clear run to their own door except the allowed one-move exits;
# a minimum blocking_depth (moves before the most-locked toy can leave).
TEMPLATES = [
 dict(lv=1, name='First slide', introduces='drag one toy through its door',
      w=3, h=3, bricks=['R:1x1'], rocks=0, min=(1, 1), setup=(0, 0),
      exits_at_start=(1, 1), min_block_depth=0, door_len=1),
 dict(lv=2, name='Two colours', introduces='colour and symbol matching; a wrong door is shut',
      w=3, h=3, bricks=['R:1x1', 'B:1x1'], rocks=0, min=(2, 3), setup=(0, 1),
      exits_at_start=(1, 1), min_block_depth=0, door_len=1, distinct_sides=True, tempting=True),
 dict(lv=3, name='Who goes first', introduces='order: the toy in the way must leave first',
      w=3, h=3, bricks=['R:1x1', 'B:1x1', 'Y:1x1'], rocks=0, min=(3, 4), setup=(0, 1),
      exits_at_start=(0, 1), min_block_depth=1, door_len=1, distinct_sides=True),
 dict(lv=4, name='The rock', introduces='a fixed stump that never moves',
      w=3, h=4, bricks=['B:2x1', 'Y:1x1'], rocks=1, min=(3, 4), setup=(1, 2),
      exits_at_start=(0, 1), min_block_depth=1, door_len=1, distinct_sides=True),
 dict(lv=5, name='Step aside', introduces='move a toy that cannot leave yet',
      w=4, h=4, bricks=['Y:1x1', 'B:1x1', 'R:1x1'], rocks=1, min=(4, 5), setup=(1, 2),
      exits_at_start=(0, 0), min_block_depth=1, door_len=1, distinct_sides=True),
 dict(lv=6, name='Tall door', introduces='a tall toy leaves sideways only through a door as tall as it is',
      w=4, h=4, bricks=['G:1x2', 'R:1x1', 'B:1x1'], rocks=1, min=(4, 6), setup=(1, 3),
      exits_at_start=(0, 0), min_block_depth=1, door_len=1, need_wide_door=True, distinct_sides=True),
 dict(lv=7, name='Busy bank', introduces='four toys and a rock; plan a path',
      w=4, h=4, bricks=['R:2x1', 'B:1x2', 'Y:1x1', 'G:1x1'], rocks=1, min=(5, 7), setup=(2, 3),
      exits_at_start=(0, 0), min_block_depth=2, door_len=(1, 2), distinct_sides=True),
 dict(lv=8, name='Bigger tray', introduces='a 5×5 tray',
      w=5, h=5, bricks=['R:2x1', 'B:1x2', 'Y:1x1', 'G:1x1'], rocks=2, min=(6, 8), setup=(2, 4),
      exits_at_start=(0, 0), min_block_depth=1, door_len=(1, 2), distinct_sides=True),
 dict(lv=9, name='Two stumps', introduces='two rocks force a longer detour',
      w=5, h=5, bricks=['R:2x1', 'B:1x1', 'Y:2x1', 'G:1x1', 'B:1x1'], rocks=2, min=(6, 10), setup=(1, 5),
      exits_at_start=(0, 0), min_block_depth=1, door_len=(1, 2), distinct_sides=True),
 dict(lv=10, name='Wide bank', introduces='a 5×6 tray',
      w=5, h=6, bricks=['R:2x1', 'B:1x2', 'Y:1x1', 'G:2x1', 'R:1x1'], rocks=2, min=(6, 11), setup=(1, 6),
      exits_at_start=(0, 0), min_block_depth=1, door_len=(1, 2), distinct_sides=True),
 dict(lv=11, name='Traffic', introduces='five toys, two rocks, paths cross',
      w=5, h=6, bricks=['R:2x1', 'B:1x2', 'Y:2x1', 'G:1x1', 'R:1x1'], rocks=2, min=(6, 11), setup=(1, 6),
      exits_at_start=(0, 0), min_block_depth=1, door_len=(1, 2), distinct_sides=True),
 dict(lv=12, name='The yard', introduces='a 6×6 tray',
      w=6, h=6, bricks=['R:2x1', 'B:1x2', 'Y:2x1', 'G:1x2', 'R:1x1', 'Y:1x1'], rocks=3, min=(7, 12), setup=(1, 7),
      exits_at_start=(0, 0), min_block_depth=1, door_len=(1, 2), distinct_sides=True),
 dict(lv=13, name='Tight corners', introduces='three rocks and long toys on a 6×6',
      w=6, h=6, bricks=['R:2x1', 'B:1x2', 'Y:1x1', 'G:2x1', 'B:1x1', 'G:1x1'], rocks=3, min=(7, 13), setup=(1, 7),
      exits_at_start=(0, 0), min_block_depth=1, door_len=(1, 2), distinct_sides=True),
 dict(lv=14, name='Deep bank', introduces='a 6×7 tray',
      w=6, h=7, bricks=['R:2x1', 'B:1x2', 'Y:2x1', 'G:1x2', 'R:1x1', 'Y:1x1'], rocks=3, min=(7, 13), setup=(1, 8),
      exits_at_start=(0, 0), min_block_depth=1, door_len=(1, 2), distinct_sides=True),
 dict(lv=15, name='Big bath', introduces='finale: four colours, three rocks, plan several moves ahead',
      w=6, h=7, bricks=['R:2x1', 'B:1x2', 'Y:2x1', 'G:1x2', 'R:1x1', 'Y:1x1'], rocks=3, min=(8, 14), setup=(2, 8),
      exits_at_start=(0, 0), min_block_depth=1, door_len=(1, 2), distinct_sides=True),
]
SIDES = 'NESW'


def _door_lane(side, start, length, w, h):
    """Cells on the board that sit against this door (the last row/col before the rim)."""
    if side == 'N':
        return [(i, 0) for i in range(start, start + length)]
    if side == 'S':
        return [(i, h - 1) for i in range(start, start + length)]
    if side == 'W':
        return [(0, i) for i in range(start, start + length)]
    if side == 'E':
        return [(w - 1, i) for i in range(start, start + length)]
    return []


def rand_doors(t, rng):
    w, h = t['w'], t['h']
    bricks = [b.split(':') for b in t['bricks']]
    cols = []
    for c, sh in bricks:
        if c not in cols:
            cols.append(c)
    # needed door length per colour: 2 if that colour has a long brick that may leave sideways
    need = {c: 1 for c in cols}
    shapes_of = {c: [] for c in cols}
    for c, sh in bricks:
        shapes_of[c].append(sh)
        if t.get('need_wide_door') and c == 'G' and sh == '1x2':
            need[c] = 2
        if sh == '2x1' or sh == '1x2':
            # a long toy must be able to enter its door: either a 2-cell door
            # on the long face, or a 1-cell door on an end (lengthwise).
            need[c] = max(need[c], 1)
    doors, used, sides_used = [], set(), []
    for col in cols:
        long = set(shapes_of[col])
        for _ in range(80):
            side = rng.choice(SIDES)
            if t.get('need_wide_door') and col == 'G' and side in 'NS':
                continue
            # 2x1 cannot enter a 1-cell N/S door; 1x2 cannot enter a 1-cell E/W door
            if '2x1' in long and side in 'NS' and need[col] < 2:
                need[col] = 2  # force a wide door if we picked a side face
            if '1x2' in long and side in 'EW' and need[col] < 2:
                need[col] = 2
            if t.get('distinct_sides') and side in sides_used and len(sides_used) < 4:
                continue
            n = h if side in 'EW' else w
            L = need[col]
            if L > n:
                continue
            # prefer not-in-corner: leave 1 cell when possible
            if n - L >= 2 and rng.random() < 0.75:
                st = rng.randrange(1, n - L)
            else:
                st = rng.randrange(0, n - L + 1)
            cells = [(side, i) for i in range(st, st + L)]
            near = [(side, i) for i in range(st - 1, st + L + 1)]
            if any(c in used for c in near):
                continue
            used.update(cells)
            doors.append((side, st, L, col))
            sides_used.append(side)
            break
        else:
            return None
    return doors


def rand_board(t, rng):
    w, h = t['w'], t['h']
    bricks = [b.split(':') for b in t['bricks']]
    doors = rand_doors(t, rng)
    if doors is None:
        return None
    occ, placed, rocks = set(), [], []
    lanes = {c: [] for c in {d[3] for d in doors}}
    for side, st, L, col in doors:
        lanes[col].extend(_door_lane(side, st, L, w, h))

    # rocks: prefer door lanes so they actually block, but not stacking
    for _ in range(t.get('rocks', 0)):
        prefs = [c for col, cells in lanes.items() for c in cells if c not in occ]
        # also a few interior cells
        prefs += [(rng.randrange(w), rng.randrange(h)) for _ in range(4)]
        rng.shuffle(prefs)
        for c in prefs:
            if 0 <= c[0] < w and 0 <= c[1] < h and c not in occ:
                rocks.append(c); occ.add(c)
                break
        else:
            return None

    # place toys: try not to leave a clear path to their door unless we still need
    # the allowed one-move exits (handled by the accept filter; here we bias).
    for col, sh in bricks:
        options = []
        for y in range(h):
            for x in range(w):
                cells = [(x + dx, y + dy) for dx, dy in SHAPES[sh]]
                if all(0 <= a < w and 0 <= b < h and (a, b) not in occ for a, b in cells):
                    options.append((x, y, cells))
        if not options:
            return None
        rng.shuffle(options)
        # score: prefer not sitting entirely on the colour's door lane
        def score(opt):
            x, y, cells = opt
            on_lane = sum(1 for c in cells if c in lanes.get(col, []))
            return on_lane  # lower better
        options.sort(key=lambda o: (score(o), rng.random()))
        # take from the better half, with some randomness
        cut = max(1, len(options) // 2)
        x, y, cells = options[rng.randrange(cut)]
        placed.append((col, sh, x, y)); occ.update(cells)
    return Puzzle(w, h, placed, doors, rocks)


def ok(t, m):
    if m is None:
        return False
    if not (t['min'][0] <= m['min_moves'] <= t['min'][1]):
        return False
    if not (t['setup'][0] <= m.get('setup_moves', m['min_moves'] - 99) <= t['setup'][1]):
        return False
    if not (t['exits_at_start'][0] <= m['exits_at_start'] <= t['exits_at_start'][1]):
        return False
    if m.get('dead_end_states', 0):
        return False
    if 'blocking_depth' in m and m['blocking_depth'] < t.get('min_block_depth', 0):
        return False
    return True


def aesthetics(t, pz, m):
    """Higher is better. Readability for a 3-year-old first, prettiness second."""
    s = 0.0
    sides = [d[0] for d in pz.doors]
    s += 1.0 * (len(set(sides)) == len(sides))
    for side, st, L, _ in pz.doors:
        n = pz.h if side in 'EW' else pz.w
        if st == 0 or st + L == n:
            s -= 0.4
    s += 0.2 * sum(1 for d in pz.doors if d[0] == 'S')
    cx, cy = (pz.w - 1) / 2, (pz.h - 1) / 2
    s += 0.2 * sum(math.hypot(x - cx, y - cy) for _, _, x, y in pz.blocks) / len(pz.blocks)
    if t['lv'] <= 4:
        s += 0.15 * min(m['optimal_solutions'], 4)
    else:
        s += 0.3 * (m['optimal_solutions'] <= 6)
    if t.get('tempting'):
        s += 1.0 * tempting(pz)
    s += 0.15 * len({d for _, d, _ in m['solution']})
    s -= 0.05 * (m['toddler_drags'] - m['min_moves'])
    # prefer deeper blocking (up to the template floor, already required)
    s += 0.2 * m.get('blocking_depth', 0)
    s -= 0.2 * max(0, (m.get('states', 0) - 40000) / 40000.0)
    # prefer rocks that sit on a door lane
    if pz.rocks:
        lanes = set()
        for side, st, L, col in pz.doors:
            lanes.update(_door_lane(side, st, L, pz.w, pz.h))
        s += 0.4 * sum(1 for r in pz.rocks if r in lanes)
    return round(s, 3)


def tempting(pz):
    for col, sh, x, y in pz.blocks:
        for side, st, L, dc in pz.doors:
            if dc != col and ((side in 'EW' and st <= y < st + L) or (side in 'NS' and st <= x < st + L)):
                return True
    return False


def generate(t, n=None, seed=0, cap=None):
    import pickle, hashlib, os
    os.makedirs('pools', exist_ok=True)
    key = hashlib.md5(repr(sorted(t.items())).encode()).hexdigest()[:10]
    path = f"pools/L{t['lv']:02d}-{key}.pkl"
    if os.path.exists(path):
        return pickle.load(open(path, 'rb'))
    pool = _generate(t, n, seed, cap)
    pickle.dump(pool, open(path, 'wb'))
    return pool


def _budget(t):
    area = t['w'] * t['h']
    if area >= 42:
        return 1800, 10
    if area >= 36:
        return 2200, 12
    if area >= 25:
        return 2800, 16
    if area >= 16:
        return 4000, 30
    return 5000, 40


def _generate(t, n, seed, cap):
    bn, bc = _budget(t)
    if n is None:
        n = bn
    if cap is None:
        cap = bc
    rng = random.Random(1000 + 17 * t['lv'] + seed)
    seen, pool = set(), []
    import time as _time
    t_end = _time.time() + 120
    for _ in range(n):
        if _time.time() > t_end and pool:
            break
        if _time.time() > t_end + 60:
            break
        pz = backward_board(t, rng) if rng.random() < 0.7 else rand_board(t, rng)
        if pz is None:
            continue
        key = (tuple(sorted(pz.blocks)), tuple(sorted(pz.doors)), tuple(sorted(pz.rocks)))
        if key in seen:
            continue
        seen.add(key)
        # cheaper pre-filter on large boards: drop unsolvable / too-deep searches early
        area = t['w'] * t['h']
        qlim = 25000 if area >= 25 else 200000
        qk = quick(pz, max_depth=t['min'][1], limit=qlim)
        if qk is None:
            continue
        pre = {'min_moves': qk[0], 'setup_moves': qk[0] - len(pz.blocks),
               'exits_at_start': qk[1], 'dead_end_states': 0}
        if not ok(t, pre):
            continue
        m = metrics(pz, max_depth=t['min'][1])
        if m is not None and not ok(t, m):
            m = None
        # v2: do not drop boards whose rock is "decorative". Blocking depth and
        # zero start-exits already force planning; a stump that doesn't change the
        # min-move count still shapes the path the child sees.
        if m is not None:
            pool.append((pz, m, aesthetics(t, pz, m)))
            if len(pool) >= cap:
                break
    return pool


def to_json(t, pz, m, a, pool_size):
    keys = ('min_moves', 'setup_moves', 'optimal_solutions', 'states', 'dead_end_states',
            'branching', 'start_moves', 'good_first_moves', 'exits_at_start',
            'blocking_depth', 'blocked_at_start',
            'toddler_drags', 'colours', 'blocks', 'long_blocks', 'difficulty', 'slide_rule')
    return {
        'level': t['lv'], 'name': t['name'], 'introduces': t['introduces'],
        'board': {'w': pz.w, 'h': pz.h}, 'rocks': [list(r) for r in sorted(pz.rocks)],
        'bricks': [{'colour': c, 'shape': s, 'x': x, 'y': y} for c, s, x, y in pz.blocks],
        'doors': [{'side': sd, 'start': st, 'length': L, 'colour': c} for sd, st, L, c in pz.doors],
        'solution': [{'brick': i, 'dir': d, 'cells': k} for i, d, k in m['solution']],
        'metrics': {k: m[k] for k in keys if k in m},
        'aesthetics': a, 'candidates_considered': pool_size,
    }


if __name__ == '__main__':
    from render import ascii_board
    import time
    from multiprocessing import Pool
    t0 = time.time()
    with Pool(8) as P:
        pools = P.map(generate, TEMPLATES)
    for t, pool in zip(TEMPLATES, pools):
        print(f"L{t['lv']} pool {len(pool)}", flush=True)
        if not pool:
            raise SystemExit(f"no candidates for level {t['lv']}")
    print(f'generated in {time.time() - t0:.0f}s', flush=True)
    STEP = 0.25
    best = [{j: (p[2], None) for j, p in enumerate(pools[0])}]
    for li in range(1, len(pools)):
        cur = {}
        for j, p in enumerate(pools[li]):
            dj = p[1]['difficulty']; opt = None
            for k, (sc, _) in best[-1].items():
                dk = pools[li - 1][k][1]['difficulty']
                if dj - dk >= STEP:
                    v = sc + p[2] - 0.15 * abs((dj - dk) - 1.2)
                    if opt is None or v > opt[0]:
                        opt = (v, k)
            if opt:
                cur[j] = opt
        if not cur:
            # fall back: allow a smaller step rather than failing the whole ramp
            for j, p in enumerate(pools[li]):
                dj = p[1]['difficulty']; opt = None
                for k, (sc, _) in best[-1].items():
                    dk = pools[li - 1][k][1]['difficulty']
                    if dj >= dk:
                        v = sc + p[2] - 0.4 * max(0, 0.25 - (dj - dk))
                        if opt is None or v > opt[0]:
                            opt = (v, k)
                if opt:
                    cur[j] = opt
        if not cur:
            raise SystemExit(f'no rising ramp at level {li + 1}')
        best.append(cur)
    j = max(best[-1], key=lambda k: best[-1][k][0]); picks = []
    for li in range(len(pools) - 1, -1, -1):
        picks.append(j); j = best[li][j][1]
    picks.reverse()
    chosen, stats = [], []
    for t, pool, j in zip(TEMPLATES, pools, picks):
        pz, m, a = pool[j]
        chosen.append(to_json(t, pz, m, a, len(pool)))
        ds = sorted(p[1]['difficulty'] for p in pool)
        stats.append({'level': t['lv'], 'valid_candidates': len(pool),
                      'difficulty_min': ds[0], 'difficulty_max': ds[-1],
                      'picked': m['difficulty']})
        print(flush=True, *[
            f"L{t['lv']:2d} {t['name']:<22} pool={len(pool):4d} "
            f"board={t['w']}x{t['h']} min={m['min_moves']} setup={m['setup_moves']} "
            f"aes={a:4.2f} exits0={m['exits_at_start']} depth={m['blocking_depth']} "
            f"rocks={t.get('rocks',0)} D={m['difficulty']:5.2f} toddler={m['toddler_drags']}"
        ])
    json.dump({'game': 'hippo-toy-slide', 'version': 2, 'rule': 'free',
               'legend': {'R': 'red / heart', 'B': 'blue / drop', 'Y': 'yellow / star', 'G': 'green / leaf'},
               'levels': chosen}, open('levels.json', 'w'), indent=1)
    json.dump(stats, open('candidates_stats.json', 'w'), indent=1)
    with open('levels.txt', 'w') as f:
        for L in chosen:
            f.write(f"Level {L['level']}: {L['name']} — {L['introduces']}\n")
            f.write(ascii_board(L) + '\n')
            f.write('solution: ' + ', '.join(
                f"{L['bricks'][s['brick']]['colour']}{s['brick']} {s['dir']}"
                + (' OUT' if s['cells'] == -1 else f" {s['cells']}") for s in L['solution']) + '\n')
            mm = L['metrics']
            f.write(
                f"min {mm['min_moves']} | setup {mm['setup_moves']} | "
                f"exits_at_start {mm['exits_at_start']} | blocking_depth {mm['blocking_depth']} | "
                f"optimal lines {mm['optimal_solutions']} | states {mm['states']} | "
                f"dead ends {mm['dead_end_states']} | toddler drags ~{mm['toddler_drags']} | "
                f"difficulty {mm['difficulty']}\n\n")
