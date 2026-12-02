"""Pick candidates, compute full metrics, verify with an independent Python simulator, write levels-v3.json."""
import json, glob, sys, os, copy
from pathlib import Path
sys.path.insert(0, os.path.dirname(__file__))
import tsolve as T
from run_v3 import TEMPL
HERE = Path(__file__).resolve().parent
OUT = HERE.parent
DIM = T.SHAPE_DIM
V = {'N': (0, -1), 'E': (1, 0), 'S': (0, 1), 'W': (-1, 0)}

NEW = {  # the one new thing each level introduces (mechanics tags)
 1: 'drag to door', 2: 'two colours', 3: 'order', 4: 'rock', 5: 'wide door', 6: 'twin doors', 7: 'two door sizes',
 8: 'grey', 9: 'grey+rocks', 10: 'long toy', 11: 'long traffic', 12: 'yard', 13: 'tight corners', 14: 'deep bank', 15: 'finale'}
INTRO = {
 1: 'drag one toy through its door', 2: 'two colours; a wrong-colour door is shut',
 3: 'order: the toy in the way must leave first', 4: 'a rock never moves; plan around it',
 5: 'a wide door for a wide toy, narrow doors for small ones', 6: 'twin doors: two doors of the same colour; either works, one is easier',
 7: 'twin doors of different widths: the wide toy needs the wide door',
 8: 'grey toys have no door: they are furniture you slide aside (and they vanish when the last toy is out)',
 9: 'grey toys and rocks together', 10: 'a long 3-cell toy: it only passes a door when it lines up',
 11: 'long toys, twin doors and rocks in traffic', 12: 'a 6x6 yard: long toy, grey blockers, rocks',
 13: 'two long toys, grey and twin doors in tight corners', 14: 'a 6x7 bank: everything at once, long toy, twin doors, grey',
 15: 'finale: two long toys, twin red doors, grey; plan the order'}

def sim_check(L, sol):
    """Independent Python rule simulator. Returns (ok, msg)."""
    W, H = L['board']['w'], L['board']['h']
    pos = [[b['x'], b['y']] for b in L['bricks']]; gone = [False] * len(pos)
    rocks = {tuple(r) for r in L['rocks']}
    doors = {(d['side'], d['start'] + i): d['colour'] for d in L['doors'] for i in range(d['length'])}
    def cells(i, p=None):
        p = p or pos[i]; w, h = DIM[L['bricks'][i]['shape']]
        return [(p[0] + dx, p[1] + dy) for dy in range(h) for dx in range(w)]
    def free(c, ignore):
        if not (0 <= c[0] < W and 0 <= c[1] < H) or c in rocks: return False
        for j in range(len(pos)):
            if j != ignore and not gone[j] and c in cells(j): return False
        return True
    for n, m in enumerate(sol):
        i, d, k = m['brick'], m['dir'], m['cells']
        if gone[i]: return False, f'move {n}: brick gone'
        dx, dy = V[d]; w, h = DIM[L['bricks'][i]['shape']]
        if k > 0:
            for s in range(1, k + 1):
                p = [pos[i][0] + dx * s, pos[i][1] + dy * s]
                if not all(free(c, i) for c in cells(i, p)): return False, f'move {n}: blocked'
            pos[i] = [pos[i][0] + dx * k, pos[i][1] + dy * k]
        else:
            p = list(pos[i])
            while True:
                np_ = [p[0] + dx, p[1] + dy]
                cs = cells(i, np_)
                inside = all(0 <= c[0] < W and 0 <= c[1] < H for c in cs)
                if not inside: break
                if not all(free(c, i) for c in cs): return False, f'move {n}: exit path blocked'
                p = np_
            # leading face cells at p
            side = d
            if d == 'N': face = [(('N', x)) for x in range(p[0], p[0] + w)]
            elif d == 'S': face = [(('S', x)) for x in range(p[0], p[0] + w)]
            elif d == 'W': face = [(('W', y)) for y in range(p[1], p[1] + h)]
            else: face = [(('E', y)) for y in range(p[1], p[1] + h)]
            if p[0] != {'W': 0}.get(d, p[0]) or True:
                pass
            # must be flush to the rim
            if d == 'N' and p[1] != 0 or d == 'S' and p[1] + h != H or d == 'W' and p[0] != 0 or d == 'E' and p[0] + w != W:
                return False, f'move {n}: not at rim'
            if not all(doors.get(f) == L['bricks'][i]['colour'] for f in face): return False, f'move {n}: door mismatch'
            gone[i] = True
    left = [i for i, b in enumerate(L['bricks']) if not gone[i] and b['colour'] != 'X']
    return (not left), ('ok' if not left else f'bricks left {left}')

def pick(k):
    best = None; hi = TEMPL[k]['target'][1]
    for f in glob.glob(str(HERE / f'cand_L{k:02d}_*.json')):
        for c in json.load(open(f)):
            key = (c['r']['min'] <= hi, c['score'])
            if best is None or key > best[0]: best = (key, c)
    return best[1] if best else None

def metrics(L, exact_cap=4_000_000):
    a = T.astar(L, cap=6_000_000)
    m = dict(min_moves=a['min'], h0=a['h0'], interaction=a['min'] - a['h0'], start_moves=a['start_moves'],
             exits_at_start=a['exits_at_start'], branching=round(a['succ'] / max(1, a['expanded']), 2))
    ex = T.solve(L, cap=exact_cap)
    if ex['min'] > 0:
        assert ex['min'] == a['min'], ('A*/BFS mismatch', ex['min'], a['min'])
        m['states'] = ex['states']; m['optimal_solutions'] = ex['optimal']; m['verified_by'] = 'exact BFS + A*'
        m['branching'] = round(ex['succ'] / max(1, ex['expanded']), 2)
    else:
        m['states'] = None; m['optimal_solutions'] = None; m['verified_by'] = 'A* (admissible heuristic)'
    u = T.solve(L, cap=exact_cap, unlock_only=True)
    base = u['unlock']
    cb = [x for x, b in zip(base, L['bricks']) if b['colour'] != 'X']
    m['unlock_depth'] = max(cb) if cb else 0
    m['blocked_at_start'] = sum(1 for x, b in zip(base, L['bricks']) if b['colour'] != 'X' and x > 1)
    cd, edges = T.chain_depth(L, base); m['chain_depth'] = cd; m['blocks'] = {str(k): v for k, v in edges.items()}
    dead = T.dead_samples(L, samples=60, steps=30, seed=7, cap=2_000_000)
    m['dead_end_samples_bad'] = dead
    return m, a

def build(k, st, name):
    t = TEMPL[k]
    L = dict(level=k, name=t['name'], introduces=INTRO[k], mechanics_new=[NEW[k]], board=dict(w=t['w'], h=t['h']),
             rocks=st['rocks'], bricks=st['bricks'], doors=st['doors'])
    return L

def tags(L):
    s = []
    if L['rocks']: s.append('rock')
    if any(d['length'] > 1 for d in L['doors']): s.append('wide_door')
    cols = [d['colour'] for d in L['doors']]
    if len(cols) != len(set(cols)): s.append('twin_doors')
    if any(b['colour'] == 'X' for b in L['bricks']): s.append('grey')
    if any(b['shape'] in ('3x1', '1x3') for b in L['bricks']): s.append('long3')
    return s

def main(levels):
    v2 = json.load(open(OUT / 'levels.json'))
    res = []
    for k in levels:
        if k <= 2:
            L = copy.deepcopy(v2['levels'][k - 1]); L['mechanics_new'] = [NEW[k]]; L['introduces'] = INTRO[k]
            L.pop('aesthetics', None); L.pop('candidates_considered', None)
        else:
            c = pick(k)
            if c is None: print('no candidate for', k); continue
            L = build(k, c['state'], None)
        L['mechanics_used'] = tags(L)
        m, a = metrics(L)
        L['solution'] = T.replay(L, a['moves'])
        ok, msg = sim_check(L, L['solution'])
        assert ok and len(L['solution']) == m['min_moves'], (k, msg, len(L['solution']), m['min_moves'])
        L['metrics'] = m
        print(f"L{k} {L['name']}: min {m['min_moves']} h0 {m['h0']} inter {m['interaction']} unlock {m['unlock_depth']} chain {m['chain_depth']} "
              f"br {m['branching']} start {m['start_moves']} exits0 {m['exits_at_start']} opt {m['optimal_solutions']} dead {m['dead_end_samples_bad']} sim {msg}", flush=True)
        res.append(L)
    return res

if __name__ == '__main__':
    lv = [int(x) for x in sys.argv[1].split(',')] if len(sys.argv) > 1 else list(range(1, 16))
    res = main(lv)
    Path(HERE / 'final_partial.json').write_text(json.dumps(res))
