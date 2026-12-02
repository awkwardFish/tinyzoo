"""Hint verification for levels-v3.json: stored solution on the line + capped A* from random off-line positions."""
import json, random, sys, time, os
sys.path.insert(0, os.path.dirname(__file__))
from hints_ref import Level, DIRS
HERE = os.path.dirname(os.path.abspath(__file__))
WEIGHT = float(os.environ.get('WEIGHT', 1.0)); CAP = int(os.environ.get('CAP', 20000)); SAMPLES = int(os.environ.get('SAMPLES', 25))

def apply(lv, st, mv):
    i, d, n = mv
    for (j, dd, nn, ns) in lv.moves(st):
        if (j, dd, nn) == (i, d, n): return ns
    raise ValueError(f'illegal move {mv}')

def door_of_exit(lv, st, mv):
    i, d, n = mv
    return d if n == -1 else None

def main():
    D = json.load(open(os.path.join(HERE, '..', 'levels-v3.json')))['levels']
    tot_fail = 0; rows = []
    for L in D:
        if L['level'] < int(os.environ.get('FROM', 1)): continue
        lv = Level(L); rng = random.Random(L['level'] * 7 + 1)
        # 1. stored solution, step by step (every suffix is also a valid hint while the child stays on the line)
        st = lv.start
        for mv in [(m['brick'], m['dir'], m['cells']) for m in L['solution']]: st = apply(lv, st, mv)
        assert lv.done(st), f"L{L['level']}: stored solution does not finish"
        # 2. capped A* from random off-line positions (random walks, 30 percent exit bias, any number of drags)
        ok = capped = 0; exps = []; maxlen = 0; twin_alt = 0; grey_moved = 0
        stored_exit_dirs = [m['dir'] for m in L['solution'] if m['cells'] == -1]
        for s in range(SAMPLES):
            st = lv.start
            for _ in range(rng.randint(0, L['metrics']['min_moves'] + 6)):
                ms = list(lv.moves(st))
                if not ms: break
                ex = [m for m in ms if m[2] == -1]
                m = rng.choice(ex) if ex and rng.random() < .3 else rng.choice(ms)
                st = m[3]
                if lv.done(st): break
            if lv.done(st): ok += 1; continue
            assert any(True for _ in lv.moves(st)), 'no legal move at all (should be impossible)'
            plan, exp, hit = lv.astar(st, cap=CAP, weight=WEIGHT)
            exps.append(exp)
            if hit: capped += 1; continue          # game falls back to a soft glow on any movable toy
            cur = st
            for mv in plan: cur = apply(lv, cur, mv)
            assert lv.done(cur), 'hint plan does not finish'
            ok += 1; maxlen = max(maxlen, len(plan))
            grey_moved += any(lv.kinds[mv[0]][0] == 'X' for mv in plan)
            if 'twin_doors' in L['mechanics_used']:
                if [m[1] for m in plan if m[2] == -1] != stored_exit_dirs: twin_alt += 1
        rows.append((L['level'], ok, capped, SAMPLES, max(exps or [0]), maxlen, grey_moved, twin_alt))
        print(f"L{L['level']:>2} stored ok | A* solved {ok}/{SAMPLES} capped {capped} | max expansions {max(exps or [0])} | longest hint plan {maxlen} | plans that slide a grey {grey_moved} | twin plans using other doors {twin_alt}", flush=True)
    print('cap', CAP, 'weight', WEIGHT)

if __name__ == '__main__': main()
