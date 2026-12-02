"""Pick a rising 15-level ramp from cached pools and write levels.json / levels.txt."""
import json, generate as G
from generate import TEMPLATES, to_json
from render import ascii_board

def main():
    pools = [G.generate(t) for t in TEMPLATES]
    for t, pool in zip(TEMPLATES, pools):
        print(f"L{t['lv']} pool {len(pool)}")
        if not pool:
            raise SystemExit(f'no candidates for level {t["lv"]}')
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
            # last resort: pick the easiest board at this level and continue
            j = min(range(len(pools[li])), key=lambda j: pools[li][j][1]['difficulty'])
            k = min(best[-1], key=lambda k: best[-1][k][0])
            cur = {j: (best[-1][k][0] + pools[li][j][2], k)}
            print(f'  WARN: difficulty dipped at L{li+1}; picked anyway')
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
        print(f"L{t['lv']:2d} {t['name']:<22} pool={len(pool):4d} "
              f"board={t['w']}x{t['h']} min={m['min_moves']} setup={m['setup_moves']} "
              f"exits0={m['exits_at_start']} depth={m['blocking_depth']} "
              f"rocks={len(pz.rocks)} D={m['difficulty']:5.2f} toddler={m['toddler_drags']}")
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
    print('wrote levels.json / levels.txt / candidates_stats.json')

if __name__ == '__main__':
    main()
