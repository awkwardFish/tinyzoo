"""Fill L9–L15 (and any empty late pool) with backward + A* light metrics."""
import time, random, pickle, os, hashlib
from multiprocessing import Pool
from solver import solve_to_goal
import generate as G
from backward import backward_board

def pool_path(t):
    key = hashlib.md5(repr(sorted(t.items())).encode()).hexdigest()[:10]
    return f"pools/L{t['lv']:02d}-{key}.pkl"

def fill_one(t):
    path = pool_path(t)
    if os.path.exists(path):
        pool = pickle.load(open(path, 'rb'))
        if pool:
            return t['lv'], pool
    rng = random.Random(1000 + 17 * t['lv'])
    cap = 12
    pool, t_end, n_try = [], time.time() + 180, 0
    seen = set()
    while time.time() < t_end and len(pool) < cap:
        n_try += 1
        pz = backward_board(t, rng)
        if pz is None:
            continue
        key = (tuple(sorted(pz.blocks)), tuple(sorted(pz.doors)), tuple(sorted(pz.rocks)))
        if key in seen:
            continue
        seen.add(key)
        m = solve_to_goal(pz, limit=120000, max_depth=max(t['min'][1], 24))
        if m is None or not G.ok(t, m):
            continue
        pool.append((pz, m, G.aesthetics(t, pz, m)))
        print(f"  L{t['lv']} got {len(pool)} (try {n_try}) min={m['min_moves']} "
              f"d={m['blocking_depth']} st={m['states']} exits0={m['exits_at_start']}", flush=True)
    os.makedirs('pools', exist_ok=True)
    pickle.dump(pool, open(path, 'wb'))
    print(f"L{t['lv']} done pool={len(pool)} tries={n_try}", flush=True)
    return t['lv'], pool

if __name__ == '__main__':
    # only refill empty late templates (L9–L15); keep L8
    ts = G.TEMPLATES[8:]
    t0 = time.time()
    with Pool(7) as P:
        out = P.map(fill_one, ts)
    for lv, pool in out:
        print('SUMMARY', lv, len(pool), flush=True)
    print('elapsed', int(time.time() - t0), flush=True)
