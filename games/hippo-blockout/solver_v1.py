"""tinyZoo hippo "Toy Slide" (easy Block Out / Colour Out) — puzzle model + BFS solver.

Board: W x H grid (x right, y down). Fixed rocks (optional). Blocks = coloured clay toy bricks:
  shapes '1x1', '2x1' (wide, 2 cells across), '1x2' (tall, 2 cells down), 'L' (3 cells, later only).
Doors sit in the board rim, one colour each, one or more cells long, on side N/E/S/W.

MOVE RULES (two are modelled so we can compare them; the game uses FREE):
  free  - the brick follows the finger along one axis and stops wherever the child lets go
          (snaps to cells). One move = one straight drag of one brick by k >= 1 cells. If the brick
          reaches the rim and its whole leading face lines up with doors of its OWN colour, it slides
          through and leaves the board (that is also one move). A wrong-colour door is a wall.
          Every non-exit move can be undone by dragging back, and exits only ever free space, so a
          free-rule puzzle has NO dead ends by construction (the solver verifies this).
  slide - classic ice slide: a drag sends the brick until it hits something; it leaves only if it
          hits a matching door. Moves are not reversible, so dead ends are possible.
"""
from collections import deque
import random

DIRS = {'N': (0, -1), 'E': (1, 0), 'S': (0, 1), 'W': (-1, 0)}
SHAPES = {'1x1': ((0, 0),), '2x1': ((0, 0), (1, 0)), '1x2': ((0, 0), (0, 1)),
          'L': ((0, 0), (0, 1), (1, 1))}
COLOURS = ['R', 'B', 'Y', 'G']  # red heart, blue drop, yellow star, green leaf


class Puzzle:
    def __init__(self, w, h, blocks, doors, rocks=()):
        """blocks: list of (colour, shape, x, y). doors: list of (side, start, length, colour)."""
        self.w, self.h = w, h
        self.blocks = [tuple(b) for b in blocks]
        self.doors = [tuple(d) for d in doors]
        self.rocks = frozenset(map(tuple, rocks))
        self.kinds = [(c, s) for c, s, _, _ in self.blocks]
        self.door_at = {}
        for side, start, length, col in self.doors:
            for i in range(start, start + length):
                self.door_at[(side, i)] = col
        # groups of identical bricks (same colour+shape) are interchangeable -> canonical state
        self.groups = {}
        for i, k in enumerate(self.kinds):
            self.groups.setdefault(k, []).append(i)
        self.start = self.canon(tuple((x, y) for _, _, x, y in self.blocks))

    def canon(self, pos):
        pos = list(pos)
        for idx in self.groups.values():
            if len(idx) > 1:
                vals = sorted((p for p in (pos[i] for i in idx)), key=lambda p: (p is None, p))
                for i, v in zip(idx, vals):
                    pos[i] = v
        return tuple(pos)

    def cells(self, i, p):
        x, y = p
        return [(x + dx, y + dy) for dx, dy in SHAPES[self.kinds[i][1]]]

    def occupied(self, pos, skip=None):
        occ = set(self.rocks)
        for i, p in enumerate(pos):
            if p is not None and i != skip:
                occ.update(self.cells(i, p))
        return occ

    def inside(self, c):
        return 0 <= c[0] < self.w and 0 <= c[1] < self.h

    def face_exits(self, i, cells, d):
        """True if every leading-face cell is on the rim facing d and has a door of the brick's colour."""
        dx, dy = DIRS[d]
        col = self.kinds[i][0]
        cs = set(cells)
        face = [c for c in cells if (c[0] + dx, c[1] + dy) not in cs]
        for (x, y) in face:
            nx, ny = x + dx, y + dy
            if self.inside((nx, ny)):
                return False
            idx = y if d in 'EW' else x
            if self.door_at.get((d, idx)) != col:
                return False
        return True

    def moves(self, pos, rule='free'):
        """Yield (block, dir, dist, newpos); dist == -1 means the brick left through its door."""
        for i, p in enumerate(pos):
            if p is None:
                continue
            occ = self.occupied(pos, skip=i)
            for d, (dx, dy) in DIRS.items():
                k, cur = 0, p
                stops = []
                while True:
                    nxt = (cur[0] + dx, cur[1] + dy)
                    cs = self.cells(i, nxt)
                    if all(self.inside(c) and c not in occ for c in cs):
                        k += 1; cur = nxt; stops.append((k, cur))
                        continue
                    # blocked or at rim: can it leave?
                    if self.face_exits(i, self.cells(i, cur), d):
                        stops.append((-1, None))
                    break
                if rule == 'slide':
                    stops = stops[-1:]
                for dist, q in stops:
                    np_ = list(pos); np_[i] = q
                    yield i, d, dist, self.canon(np_)

    def is_goal(self, pos):
        return all(p is None for p in pos)


def analyse(pz, rule='free', limit=60000):
    """BFS over the whole reachable state space."""
    start = pz.start
    dist = {start: 0}; ways = {start: 1}; order = [start]
    edges = {}
    q = deque([start]); goal = None
    while q:
        s = q.popleft()
        if len(dist) > limit:
            return None
        out = []
        for i, d, k, t in pz.moves(s, rule):
            out.append((i, d, k, t))
            if t not in dist:
                dist[t] = dist[s] + 1; ways[t] = 0; order.append(t); q.append(t)
            if dist[t] == dist[s] + 1:
                ways[t] += ways[s]
        edges[s] = out
        if pz.is_goal(s) and goal is None:
            goal = s
    goal_states = [s for s in dist if pz.is_goal(s)]
    if not goal_states:
        return {'solvable': False, 'states': len(dist)}
    g = goal_states[0]
    # backward reachability -> dead ends + distance to goal
    rev = {}
    for s, out in edges.items():
        for _, _, _, t in out:
            rev.setdefault(t, []).append(s)
    togo = {g: 0}; q = deque([g])
    while q:
        t = q.popleft()
        for s in rev.get(t, []):
            if s not in togo:
                togo[s] = togo[t] + 1; q.append(s)
    dead = [s for s in dist if s not in togo]
    nongoal = [s for s in dist if not pz.is_goal(s)]
    bf = sum(len(edges[s]) for s in nongoal) / max(1, len(nongoal))
    start_moves = edges[start]
    good_first = [m for m in start_moves if m[3] in togo and togo[m[3]] == togo[start] - 1]
    exits_now = len({m[0] for m in start_moves if m[2] == -1})
    # one optimal line (for hints / mockup)
    line, s = [], start
    while not pz.is_goal(s):
        best = min((m for m in edges[s] if m[3] in togo), key=lambda m: (togo[m[3]], m[2] != -1))
        line.append(best[:3]); s = best[3]
    return {
        'solvable': True, 'rule': rule, 'min_moves': dist[g], 'optimal_solutions': ways[g],
        'states': len(dist), 'dead_end_states': len(dead),
        'dead_end_ratio': round(len(dead) / len(dist), 3),
        'branching': round(bf, 2), 'start_moves': len(start_moves),
        'good_first_moves': len(good_first), 'exits_at_start': exits_now,
        'solution': line, '_edges': edges, '_togo': togo,
    }


def toddler_sim(pz, a, runs=200, p_exit=0.8, p_good=0.35, cap=60, seed=1):
    """Rough 'how many drags does a 3-5 year old need' model: if some brick can leave, the child does
    that with p_exit; otherwise with p_good they find a helpful move, else a random legal drag."""
    rng = random.Random(seed); edges, togo = a['_edges'], a['_togo']
    tot = 0
    for _ in range(runs):
        s, n = pz.start, 0
        while not pz.is_goal(s) and n < cap:
            mv = edges[s]
            ex = [m for m in mv if m[2] == -1]
            good = [m for m in mv if m[3] in togo and togo[m[3]] < togo.get(s, 99)]
            r = rng.random()
            if ex and r < p_exit:
                m = rng.choice(ex)
            elif good and rng.random() < p_good:
                m = rng.choice(good)
            else:
                m = rng.choice(mv)
            s = m[3]; n += 1
        tot += n
    return round(tot / runs, 1)


def quick(pz, rule='free', limit=200000, max_depth=99):
    """Early-exit BFS: (min_moves, exits_at_start) or None. Used as a cheap pre-filter."""
    start = pz.start
    first = list(pz.moves(start, rule))
    exits = len({m[0] for m in first if m[2] == -1})
    dist = {start: 0}; q = deque([start])
    while q:
        s = q.popleft()
        if pz.is_goal(s):
            return dist[s], exits
        if dist[s] >= max_depth:
            continue
        for _, _, _, t in pz.moves(s, rule):
            if t not in dist:
                dist[t] = dist[s] + 1; q.append(t)
        if len(dist) > limit:
            return None
    return None


def metrics(pz, accept=None, max_depth=99):
    """accept(m) -> bool: cheap pre-filter on free-rule numbers before the expensive extras."""
    if accept is not None:
        qk = quick(pz, max_depth=max_depth)
        if qk is None:
            return None
        pre = {'min_moves': qk[0], 'setup_moves': qk[0] - len(pz.blocks), 'exits_at_start': qk[1], 'dead_end_states': 0}
        if not accept(pre):
            return None
    a = analyse(pz, 'free', limit=400000)
    if not a or not a['solvable']:
        return None
    b = analyse(pz, 'slide')
    m = {k: v for k, v in a.items() if not k.startswith('_')}
    m['setup_moves'] = m['min_moves'] - len(pz.blocks)
    m['toddler_drags'] = toddler_sim(pz, a)
    m['slide_rule'] = None if not b else (
        {'solvable': False} if not b['solvable'] else
        {k: b[k] for k in ('min_moves', 'dead_end_states', 'dead_end_ratio', 'states')})
    m['colours'] = len({c for c, _, _, _ in pz.blocks})
    m['blocks'] = len(pz.blocks)
    m['long_blocks'] = sum(1 for _, s, _, _ in pz.blocks if s != '1x1')
    m['board'] = f'{pz.w}x{pz.h}'
    m['difficulty'] = difficulty(pz, m)
    return m


def difficulty(pz, m):
    """Single number used to order the ramp. Weights picked so each knob moves it about one 'step'."""
    d = (1.0 * m['min_moves'] + 1.6 * m['setup_moves'] + 0.7 * (m['colours'] - 1)
         + 0.35 * (m['blocks'] - 1) + 0.5 * m['long_blocks'] + 0.25 * (pz.w * pz.h - 9) / 3
         + 0.08 * m['toddler_drags'] + 3.0 * m['dead_end_ratio']
         - 0.4 * min(m['exits_at_start'], 2) + 0.15 * m['branching'])
    return round(d, 2)
