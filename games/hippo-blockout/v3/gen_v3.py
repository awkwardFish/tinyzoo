"""Hill-climb level search for Toy Slide v3 using the C BFS solver (exact min drags)."""
import random, time, json, sys, os, math
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(__file__))
import tsolve as T

DIMS = T.SHAPE_DIM

def cells_of(b):
    w, h = DIMS[b['shape']]
    return [(b['x'] + dx, b['y'] + dy) for dy in range(h) for dx in range(w)]

def door_cells(d):
    return [(d['side'], d['start'] + i) for i in range(d['length'])]

def side_len(side, W, H):
    return W if side in 'NS' else H

def random_door(rng, W, H, colour, length, sides=None):
    side = rng.choice(sides or 'NESW')
    n = side_len(side, W, H)
    if length > n: return None
    return dict(side=side, start=rng.randint(0, n - length), length=length, colour=colour)

def doors_ok(doors, W, H, twin_diff_side=True):
    occ = {}
    for d in doors:
        n = side_len(d['side'], W, H)
        if d['start'] < 0 or d['start'] + d['length'] > n: return False
        for i in range(d['start'] - 1, d['start'] + d['length'] + 1):  # keep a 1-cell gap between doors on a side
            if (d['side'], i) in occ and occ[(d['side'], i)] is not d: return False
        for i in range(d['start'], d['start'] + d['length']):
            occ[(d['side'], i)] = d
    # one side may hold at most 2 doors; same-colour doors on different sides
    if twin_diff_side:
        for i, a in enumerate(doors):
            for b in doors[i + 1:]:
                if a['colour'] == b['colour'] and a['side'] == b['side']: return False
    return True

def bricks_ok(bricks, rocks, W, H):
    occ = set(map(tuple, rocks))
    for b in bricks:
        for c in cells_of(b):
            if not (0 <= c[0] < W and 0 <= c[1] < H) or c in occ: return False
            occ.add(c)
    return True

def random_state(t, rng):
    W, H = t['w'], t['h']
    for _ in range(500):
        bricks = [dict(colour=c, shape=s, x=0, y=0) for c, s in t['toys']]
        occ = set(); ok = True
        rocks = []
        order = list(range(len(bricks))); rng.shuffle(order)
        for i in order:
            b = bricks[i]; w, h = DIMS[b['shape']]
            for _ in range(60):
                x, y = rng.randint(0, W - w), rng.randint(0, H - h)
                cs = {(x + dx, y + dy) for dx in range(w) for dy in range(h)}
                if not cs & occ: b['x'], b['y'] = x, y; occ |= cs; break
            else: ok = False; break
        if not ok: continue
        free = [(x, y) for y in range(H) for x in range(W) if (x, y) not in occ]
        if len(free) < t['rocks']: continue
        rocks = [list(c) for c in rng.sample(free, t['rocks'])]
        doors = []
        for c, ln, sides in t['doors']:
            d = random_door(rng, W, H, c, ln, sides)
            if d is None: ok = False; break
            doors.append(d)
        if not ok or not doors_ok(doors, W, H): continue
        return dict(bricks=bricks, rocks=rocks, doors=doors)
    return None

def to_level(t, st):
    return dict(board=dict(w=t['w'], h=t['h']), rocks=st['rocks'], bricks=st['bricks'], doors=st['doors'])

def mutate(t, st, rng):
    W, H = t['w'], t['h']
    s = json.loads(json.dumps(st))
    for _ in range(rng.choice([1, 1, 2])):
        r = rng.random()
        if r < 0.45:
            b = rng.choice(s['bricks']); w, h = DIMS[b['shape']]
            if rng.random() < 0.5:
                b['x'] = min(W - w, max(0, b['x'] + rng.choice([-2, -1, 1, 2])))
            else:
                b['y'] = min(H - h, max(0, b['y'] + rng.choice([-2, -1, 1, 2])))
            if rng.random() < 0.3:
                b['x'], b['y'] = rng.randint(0, W - w), rng.randint(0, H - h)
        elif r < 0.65 and s['rocks']:
            i = rng.randrange(len(s['rocks'])); s['rocks'][i] = [rng.randrange(W), rng.randrange(H)]
        elif r < 0.9:
            i = rng.randrange(len(s['doors'])); d = s['doors'][i]
            plan = t['doors'][i]
            if rng.random() < 0.4:
                nd = random_door(rng, W, H, d['colour'], d['length'], plan[2])
                if nd: s['doors'][i] = nd
            else:
                n = side_len(d['side'], W, H)
                d['start'] = min(n - d['length'], max(0, d['start'] + rng.choice([-1, 1])))
        else:
            # swap two bricks' positions if same shape size
            if len(s['bricks']) > 1:
                a, b = rng.sample(s['bricks'], 2)
                if a['shape'] == b['shape']: a['x'], a['y'], b['x'], b['y'] = b['x'], b['y'], a['x'], a['y']
    if not bricks_ok(s['bricks'], s['rocks'], W, H) or len({tuple(r) for r in s['rocks']}) != len(s['rocks']): return None
    if not doors_ok(s['doors'], W, H): return None
    return s

def score(t, st, cap):
    L = to_level(t, st)
    r = T.astar(L, cap=cap)
    if r['min'] <= 0: return None, r
    if r['exits_at_start'] > t.get('max_exits', 0): return None, r
    lo, hi = t['target']
    m = r['min']; inter = m - r['h0']
    if inter < t.get('min_inter', 0): 
        return (min(m, hi) * 10 + inter * 30 - 1000), r
    sc = min(m, hi) * 100 + inter * 40 - max(0, m - hi) * 60 - (r['expanded'] / cap) * 3
    return sc, r

def need_bonus(t, st, r, cap):
    """Extra calls: the mechanics and rocks must matter. Returns a bonus (negative if a required mechanic is decorative)."""
    L = to_level(t, st); m = r['min']; bonus = 0
    needs = t.get('need', [])
    if 'grey' in needs:
        rest = [b for b in st['bricks'] if b['colour'] != 'X']
        r2 = T.astar(L, rest, cap=cap)
        bonus += 80 if (r2['min'] > 0 and r2['min'] < m) else -300
    if 'twin' in needs:
        ok = False
        for i in range(len(st['doors'])):
            for j in range(i + 1, len(st['doors'])):
                if st['doors'][i]['colour'] == st['doors'][j]['colour']:
                    for drop in (i, j):
                        L2 = dict(L); L2['doors'] = [d for k, d in enumerate(st['doors']) if k != drop]
                        r2 = T.astar(L2, cap=cap)
                        if r2['min'] < 0 or r2['min'] > m: ok = True
        bonus += 80 if ok else -300
    if st['rocks']:
        mat = 0
        for k in range(len(st['rocks'])):
            L2 = dict(L); L2['rocks'] = [x for q, x in enumerate(st['rocks']) if q != k]
            r2 = T.astar(L2, cap=cap)
            if r2['min'] != m or r2['h0'] != r['h0']: mat += 1
        bonus += 40 * mat / len(st['rocks']) - (150 if mat == 0 else 0)
    return bonus

def climb(args):
    t, seed, budget, cap = args
    rng = random.Random(seed)
    t0 = time.time(); best = None; cur = None; cur_sc = None; evals = 0
    while time.time() - t0 < budget:
        if cur is None:
            st = random_state(t, rng)
            if st is None: continue
            sc, r = score(t, st, cap); evals += 1
            if sc is None: continue
            if sc > -500: sc += need_bonus(t, st, r, cap)
            cur, cur_sc = st, sc
            if best is None or sc > best[0]: best = (sc, st, r)
            continue
        st = mutate(t, cur, rng)
        if st is None: continue
        sc, r = score(t, st, cap); evals += 1
        if sc is None: continue
        if sc > -500 and sc + 120 >= cur_sc: sc += need_bonus(t, st, r, cap)
        if sc >= cur_sc - 1e-9:
            cur, cur_sc = st, sc
            if best is None or sc > best[0]: best = (sc, st, r)
        if rng.random() < 0.003: cur = None
    return (best[0], best[1], {k: v for k, v in best[2].items() if k != 'moves'}, evals) if best else (None, None, None, evals)

def search(t, workers=7, budget=60, cap=1_500_000, seed0=1):
    with Pool(workers) as p:
        res = p.map(climb, [(t, seed0 * 1000 + i, budget, cap) for i in range(workers)])
    res = [r for r in res if r[0] is not None]
    res.sort(key=lambda r: -r[0])
    return res

if __name__ == '__main__':
    t = dict(w=4, h=4, toys=[('R', '2x1'), ('B', '1x1'), ('Y', '1x1')], rocks=2,
             doors=[('R', 2, 'NS'), ('B', 1, None), ('Y', 1, None)], target=(8, 8), max_exits=0)
    t0 = time.time()
    res = search(t, budget=20)
    print('time', round(time.time() - t0, 1))
    for sc, st, r, ev in res[:3]:
        print(round(sc, 1), r['min'], r['unlock'], r['states'], 'evals', ev)
