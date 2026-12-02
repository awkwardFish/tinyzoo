"""ctypes wrapper + level model for Toy Slide v3 (FREE rule)."""
import ctypes, os, json
from pathlib import Path
_lib = ctypes.CDLL(str(Path(__file__).with_name('libtsolve.so')))
IP = ctypes.POINTER(ctypes.c_int)
_lib.tsolve.restype = ctypes.c_int
SHAPE_ID = {'1x1': 0, '2x1': 1, '1x2': 2, '3x1': 3, '1x3': 4}
SHAPE_DIM = {'1x1': (1, 1), '2x1': (2, 1), '1x2': (1, 2), '3x1': (3, 1), '1x3': (1, 3)}
COL_ID = {'R': 0, 'B': 1, 'Y': 2, 'G': 3, 'X': 4}
SIDE_ID = {'N': 0, 'E': 1, 'S': 2, 'W': 3}
DIR_NAME = 'NESW'

def _arr(v):
    return (ctypes.c_int * max(1, len(v)))(*v)

def pack(L, bricks=None):
    bricks = L['bricks'] if bricks is None else bricks
    a = dict(W=L['board']['w'], H=L['board']['h'], nb=len(bricks),
             shape=_arr([SHAPE_ID[b['shape']] for b in bricks]),
             col=_arr([COL_ID[b['colour']] for b in bricks]),
             ix=_arr([b['x'] for b in bricks]), iy=_arr([b['y'] for b in bricks]),
             nr=len(L['rocks']), rx=_arr([r[0] for r in L['rocks']]), ry=_arr([r[1] for r in L['rocks']]),
             nd=len(L['doors']), ds=_arr([SIDE_ID[d['side']] for d in L['doors']]),
             dst=_arr([d['start'] for d in L['doors']]), dl=_arr([d['length'] for d in L['doors']]),
             dc=_arr([COL_ID[d['colour']] for d in L['doors']]))
    return a

def solve(L, bricks=None, cap=4_000_000, unlock_only=False):
    a = pack(L, bricks)
    res = (ctypes.c_int * 16)(); sol = (ctypes.c_int * 1100)()
    r = _lib.tsolve(a['W'], a['H'], a['nb'], a['shape'], a['col'], a['ix'], a['iy'], a['nr'], a['rx'], a['ry'],
                    a['nd'], a['ds'], a['dst'], a['dl'], a['dc'], ctypes.c_long(cap), int(unlock_only), res, sol)
    out = dict(min=res[0], states=res[1], start_moves=res[2], exits_at_start=res[3], expanded=res[4], succ=res[5],
               unlock=list(res[6:6 + a['nb']]), optimal=res[14])
    moves = []
    if res[0] > 0 and not unlock_only:
        i = 0
        while sol[4 * i] != -1 and i < 250:
            moves.append((sol[4 * i], sol[4 * i + 1], DIR_NAME[sol[4 * i + 2]], sol[4 * i + 3])); i += 1
    out['moves'] = moves
    return out

def dead_samples(L, samples=30, steps=25, seed=1, cap=2_000_000):
    a = pack(L)
    return _lib.tdead(a['W'], a['H'], a['nb'], a['shape'], a['col'], a['ix'], a['iy'], a['nr'], a['rx'], a['ry'],
                      a['nd'], a['ds'], a['dst'], a['dl'], a['dc'], samples, steps, seed, ctypes.c_long(cap))

def replay(L, moves):
    """Turn (fromx, fromy, dir, k) into [{'brick': idx, 'dir', 'cells'}] with brick identity tracked (k=0 -> -1 exit)."""
    pos = [[b['x'], b['y']] if True else None for b in L['bricks']]
    gone = [False] * len(pos)
    out = []
    for fx, fy, d, k in moves:
        idx = next(i for i, p in enumerate(pos) if not gone[i] and p == [fx, fy]
                   and True)
        # identical bricks on the same cell impossible; shape ambiguity none (positions unique per top-left)
        dx, dy = {'N': (0, -1), 'E': (1, 0), 'S': (0, 1), 'W': (-1, 0)}[d]
        if k == 0:
            gone[idx] = True; out.append({'brick': idx, 'dir': d, 'cells': -1})
        else:
            pos[idx] = [fx + dx * k, fy + dy * k]; out.append({'brick': idx, 'dir': d, 'cells': k})
    return out

def chain_depth(L, base_unlock):
    """Edge B->A if removing B lowers A's unlock depth (A has to wait for B to be moved). Longest path = chain."""
    bricks = L['bricks']; n = len(bricks)
    kind = [(b['colour'], b['shape']) for b in bricks]
    edges = {i: set() for i in range(n)}
    for b in range(n):
        rest = [bricks[i] for i in range(n) if i != b]
        r = solve(L, rest, cap=1_500_000, unlock_only=True)
        idxmap = [i for i in range(n) if i != b]
        for j, i in enumerate(idxmap):
            if kind[i] == kind[b] or bricks[i]['colour'] == 'X': continue
            ub, u0 = r['unlock'][j], base_unlock[i]
            if u0 > 0 and (ub < 0 or ub < u0): edges[b].add(i)
    best = [0]
    def dfs(u, seen):
        best[0] = max(best[0], len(seen))
        for v in edges[u]:
            if v not in seen: dfs(v, seen | {v})
    for u in range(n): dfs(u, {u})
    return best[0], {k: sorted(v) for k, v in edges.items() if v}

_lib.tastar.restype = ctypes.c_int
def astar(L, bricks=None, cap=6_000_000):
    a = pack(L, bricks)
    res = (ctypes.c_int * 16)(); sol = (ctypes.c_int * 1100)()
    _lib.tastar(a['W'], a['H'], a['nb'], a['shape'], a['col'], a['ix'], a['iy'], a['nr'], a['rx'], a['ry'],
                a['nd'], a['ds'], a['dst'], a['dl'], a['dc'], ctypes.c_long(cap), res, sol)
    out = dict(min=res[0], states=res[1], start_moves=res[2], exits_at_start=res[3], expanded=res[4], succ=res[5], h0=res[13])
    moves = []
    if res[0] > 0:
        i = 0
        while sol[4 * i] != -1 and i < 250:
            moves.append((sol[4 * i], sol[4 * i + 1], DIR_NAME[sol[4 * i + 2]], sol[4 * i + 3])); i += 1
    out['moves'] = moves
    return out
