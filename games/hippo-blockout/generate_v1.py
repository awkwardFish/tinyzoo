"""Generate candidate boards per level template, solve them, score them, pick a smooth 12-level ramp.
usage: python3 generate.py            -> levels.json, levels.txt (ASCII), candidates_stats.json
Deterministic (fixed seeds)."""
import json, random, math
from solver import Puzzle, metrics, SHAPES

# One template per level: what it introduces + the knobs. min/setup are TOTAL drags / extra drags.
TEMPLATES = [
 dict(lv=1, name='First slide', introduces='drag one toy brick through its door', w=3, h=3,
      bricks=['R:1x1'], min=(1, 1), setup=(0, 0), exits_at_start=(1, 9), door_len=1),
 dict(lv=2, name='Two colours', introduces='colour (and symbol) matching: each brick has its own door; a wrong door is shut', w=3, h=3,
      bricks=['R:1x1', 'B:1x1'], min=(2, 2), setup=(0, 0), exits_at_start=(2, 9), door_len=1, distinct_sides=True,
      tempting=True),
 dict(lv=3, name='Long brick', introduces='a 2-cell brick slides lengthwise through a 1-cell door', w=3, h=3,
      bricks=['B:2x1', 'R:1x1'], min=(2, 2), setup=(0, 0), exits_at_start=(1, 9), door_len=1),
 dict(lv=4, name='Around the corner', introduces='a brick may need two drags (an L-shaped path)', w=3, h=3,
      bricks=['Y:1x1'], min=(2, 2), setup=(1, 1), exits_at_start=(0, 0), door_len=1),
 dict(lv=5, name='Who goes first', introduces='order: one brick is in the way but can leave first', w=3, h=3,
      bricks=['R:1x1', 'B:1x1', 'R:1x1'], min=(3, 3), setup=(0, 0), exits_at_start=(1, 1), door_len=1, distinct_sides=True),
 dict(lv=6, name='Step aside', introduces='move a brick out of the way (it cannot leave yet)', w=3, h=3,
      bricks=['Y:1x1', 'B:1x1'], min=(3, 3), setup=(1, 1), exits_at_start=(0, 0), door_len=1, distinct_sides=True),
 dict(lv=7, name='Three colours', introduces='a third colour/door', w=3, h=4,
      bricks=['R:1x1', 'B:1x1', 'Y:1x1'], min=(4, 4), setup=(1, 1), exits_at_start=(1, 2), door_len=1, distinct_sides=True),
 dict(lv=8, name='Tall brick, wide door', introduces='a brick can leave sideways only through a door as tall as it is', w=3, h=4,
      bricks=['G:1x2', 'R:1x1', 'B:1x1'], min=(4, 4), setup=(1, 1), exits_at_start=(1, 2), door_len=1, need_wide_door=True,
      distinct_sides=True, v=2),
 dict(lv=9, name='The rock', introduces='a fixed rock (a stump) that never moves', w=3, h=4,
      bricks=['B:2x1', 'Y:1x1'], rocks=1, min=(4, 4), setup=(2, 2), exits_at_start=(0, 1), door_len=1, distinct_sides=True, v=6),
 dict(lv=10, name='Busy pond', introduces='three colours with long bricks together', w=4, h=4,
      bricks=['R:2x1', 'B:1x2', 'Y:1x1', 'R:1x1'], min=(5, 5), setup=(1, 1), exits_at_start=(1, 2), door_len=(1, 2), distinct_sides=True),
 dict(lv=11, name='Two steps aside', introduces='two bricks must step aside before the others can go', w=4, h=4,
      bricks=['G:1x2', 'Y:2x1', 'B:1x1', 'G:1x1'], min=(6, 6), setup=(2, 2), exits_at_start=(1, 2), door_len=(1, 2), distinct_sides=True),
 dict(lv=12, name='Big bath', introduces='finale: four colours and a rock, plan two moves ahead', w=4, h=4,
      bricks=['R:2x1', 'B:1x2', 'Y:1x1', 'G:1x1'], rocks=1, min=(6, 7), setup=(2, 3), exits_at_start=(1, 2), door_len=(1, 2), distinct_sides=True, v=5),
]
SIDES = 'NESW'


def rand_board(t, rng):
    w, h = t['w'], t['h']
    bricks = [b.split(':') for b in t['bricks']]
    occ, placed = set(), []
    rocks = []
    for _ in range(t.get('rocks', 0)):
        c = (rng.randrange(w), rng.randrange(h))  # a rock can sit anywhere; generate() checks that it matters
        rocks.append(c); occ.add(c)
    for col, sh in bricks:
        for _ in range(50):
            x, y = rng.randrange(w), rng.randrange(h)
            cells = [(x + dx, y + dy) for dx, dy in SHAPES[sh]]
            if all(0 <= a < w and 0 <= b < h and (a, b) not in occ for a, b in cells):
                placed.append((col, sh, x, y)); occ.update(cells); break
        else:
            return None
    cols = sorted({c for c, _ in bricks}, key=lambda c: [b[0] for b in bricks].index(c))
    doors, used, sides_used = [], set(), []
    for col in cols:
        for _ in range(40):
            side = rng.choice(SIDES)
            if t.get('need_wide_door') and col == 'G' and side in 'NS':
                continue  # the tall brick's door is a TALL door on a side wall
            if t.get('distinct_sides') and side in sides_used and len(sides_used) < 4:
                continue
            n = h if side in 'EW' else w
            dl = t['door_len']
            L = rng.choice(dl) if isinstance(dl, tuple) else dl
            if t.get('need_wide_door') and col == 'G':
                L = 2
            if L > n:
                continue
            st = rng.randrange(0, n - L + 1)
            cells = [(side, i) for i in range(st, st + L)]
            # keep 1 cell of wall between doors on the same side, so doors read as separate
            near = [(side, i) for i in range(st - 1, st + L + 1)]
            if any(c in used for c in near):
                continue
            used.update(cells); doors.append((side, st, L, col)); sides_used.append(side); break
        else:
            return None
    return Puzzle(w, h, placed, doors, rocks)


def ok(t, m):
    if m is None:
        return False
    if not (t['min'][0] <= m['min_moves'] <= t['min'][1]): return False
    if not (t['setup'][0] <= m['setup_moves'] <= t['setup'][1]): return False
    if not (t['exits_at_start'][0] <= m['exits_at_start'] <= t['exits_at_start'][1]): return False
    if m['dead_end_states']: return False
    return True


def aesthetics(t, pz, m):
    """Higher is better. Readability for a 3-year-old first, prettiness second."""
    s = 0.0
    # every colour's door on a different side reads best
    sides = [d[0] for d in pz.doors]
    s += 1.0 * (len(set(sides)) == len(sides))
    # doors not in the corners (a corner door is ambiguous: which side?)
    for side, st, L, _ in pz.doors:
        n = pz.h if side in 'EW' else pz.w
        if st == 0 or st + L == n: s -= 0.4
    # bottom doors point at the pond (hippo): nice, slight bonus
    s += 0.2 * sum(1 for d in pz.doors if d[0] == 'S')
    # bricks spread out: average distance from board centre
    cx, cy = (pz.w - 1) / 2, (pz.h - 1) / 2
    s += 0.2 * sum(math.hypot(x - cx, y - cy) for _, _, x, y in pz.blocks) / len(pz.blocks)
    # few optimal solutions = one clear idea; many = forgiving. Early levels like forgiving.
    if t['lv'] <= 4: s += 0.15 * min(m['optimal_solutions'], 4)
    else: s += 0.3 * (m['optimal_solutions'] <= 3)
    # a "tempting" wrong door: a brick in line with the other colour's door (teaches the shut door)
    if t.get('tempting'):
        s += 1.0 * tempting(pz)
    # the solution should make the child use more than one side of the board
    s += 0.15 * len({d for _, d, _ in m['solution']})
    # fewer toddler drags for the same min moves = friendlier
    s -= 0.05 * (m['toddler_drags'] - m['min_moves'])
    return round(s, 3)


def tempting(pz):
    for col, sh, x, y in pz.blocks:
        for side, st, L, dc in pz.doors:
            if dc != col and ((side in 'EW' and st <= y < st + L) or (side in 'NS' and st <= x < st + L)):
                return True
    return False


def generate(t, n=5000, seed=0, cap=60):
    import pickle, hashlib, os
    os.makedirs('pools', exist_ok=True)
    key = hashlib.md5(repr(sorted(t.items())).encode()).hexdigest()[:10]
    path = f"pools/L{t['lv']:02d}-{key}.pkl"
    if os.path.exists(path):
        return pickle.load(open(path, 'rb'))
    pool = _generate(t, n, seed, cap)
    pickle.dump(pool, open(path, 'wb'))
    return pool


def _generate(t, n, seed, cap):
    if t['w'] * t['h'] >= 16:
        n, cap = 2500, 30
    rng = random.Random(1000 + 17 * t['lv'] + seed)
    seen, pool = set(), []
    for _ in range(n):
        pz = rand_board(t, rng)
        if pz is None: continue
        key = (tuple(sorted(pz.blocks)), tuple(sorted(pz.doors)), tuple(sorted(pz.rocks)))
        if key in seen: continue
        seen.add(key)
        m = metrics(pz, accept=lambda pre: ok(t, pre), max_depth=t['min'][1])
        if m is not None and pz.rocks:
            # the rock must matter: without it the puzzle gets shorter or more bricks could leave at once
            from solver import quick
            q0 = quick(Puzzle(pz.w, pz.h, pz.blocks, pz.doors, ()), max_depth=t['min'][1])
            if q0 and q0[0] >= m['min_moves'] and q0[1] <= m['exits_at_start']:
                m = None
        if m is not None:
            pool.append((pz, m, aesthetics(t, pz, m)))
            if len(pool) >= cap: break
    return pool


def to_json(t, pz, m, a, pool_size):
    return {
        'level': t['lv'], 'name': t['name'], 'introduces': t['introduces'],
        'board': {'w': pz.w, 'h': pz.h}, 'rocks': sorted(pz.rocks),
        'bricks': [{'colour': c, 'shape': s, 'x': x, 'y': y} for c, s, x, y in pz.blocks],
        'doors': [{'side': sd, 'start': st, 'length': L, 'colour': c} for sd, st, L, c in pz.doors],
        'solution': [{'brick': i, 'dir': d, 'cells': k} for i, d, k in m['solution']],
        'metrics': {k: m[k] for k in ('min_moves', 'setup_moves', 'optimal_solutions', 'states', 'dead_end_states',
                                      'branching', 'start_moves', 'good_first_moves', 'exits_at_start',
                                      'toddler_drags', 'colours', 'blocks', 'long_blocks', 'difficulty', 'slide_rule')},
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
        if not pool:
            raise SystemExit(f"no candidates for level {t['lv']}")
        print(f"L{t['lv']} pool {len(pool)}", flush=True)
    print(f'generated in {time.time() - t0:.0f}s', flush=True)
    # Pick one board per level: difficulty must rise by >= STEP each level (a smooth ramp, no dips),
    # maximise total aesthetics minus a penalty for uneven steps. Simple DP over (level, candidate).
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
                    if opt is None or v > opt[0]: opt = (v, k)
            if opt: cur[j] = opt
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
        stats.append({'level': t['lv'], 'valid_candidates': len(pool), 'difficulty_min': ds[0], 'difficulty_max': ds[-1],
                      'picked': m['difficulty']})
        print(flush=True, *[f"L{t['lv']:2d} {t['name']:<22} pool={len(pool):4d} min={m['min_moves']} setup={m['setup_moves']} "
              f"D={m['difficulty']:5.2f} aes={a:4.2f} toddler={m['toddler_drags']} slide={m['slide_rule']}"])
    json.dump({'game': 'hippo-toy-slide', 'version': 1, 'rule': 'free',
               'legend': {'R': 'red / heart', 'B': 'blue / drop', 'Y': 'yellow / star', 'G': 'green / leaf'},
               'levels': chosen}, open('levels.json', 'w'), indent=1)
    json.dump(stats, open('candidates_stats.json', 'w'), indent=1)
    with open('levels.txt', 'w') as f:
        for L in chosen:
            f.write(f"Level {L['level']}: {L['name']} — {L['introduces']}\n")
            f.write(ascii_board(L) + '\n')
            f.write('solution: ' + ', '.join(f"{L['bricks'][s['brick']]['colour']}{s['brick']} {s['dir']}"
                                             + (' OUT' if s['cells'] == -1 else f" {s['cells']}") for s in L['solution']) + '\n')
            mm = L['metrics']
            f.write(f"min {mm['min_moves']} | setup {mm['setup_moves']} | optimal lines {mm['optimal_solutions']} | "
                    f"states {mm['states']} | dead ends {mm['dead_end_states']} | branching {mm['branching']} | "
                    f"toddler drags ~{mm['toddler_drags']} | difficulty {mm['difficulty']}\n\n")
