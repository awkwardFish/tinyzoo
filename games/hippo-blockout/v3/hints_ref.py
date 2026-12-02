"""Pure-Python reference for the Toy Slide v3 hint system (port target for the TypeScript game).
Rules (FREE slide): a drag moves a toy any number of cells along one axis, every stop is legal; a toy exits in one drag when
sliding toward the rim reaches it AND every leading-face cell has a door of the toy's colour. Grey (X) toys have no door and
never exit. Goal: every non-grey toy is out (greys then poof).
Hint = recorded `solution` while the player is still on that line, else capped A* from the current position.
Heuristic = sum over remaining coloured toys of the drags each would need alone on the board (rocks only), precomputed per
(shape, colour) by a backwards BFS over positions. Admissible, consistent."""
import heapq, itertools
DIM = {'1x1': (1, 1), '2x1': (2, 1), '1x2': (1, 2), '3x1': (3, 1), '1x3': (1, 3)}
DIRS = {'N': (0, -1), 'E': (1, 0), 'S': (0, 1), 'W': (-1, 0)}

class Level:
    def __init__(self, L):
        self.W, self.H = L['board']['w'], L['board']['h']
        self.rocks = {tuple(r) for r in L['rocks']}
        self.doors = {(d['side'], d['start'] + i): d['colour'] for d in L['doors'] for i in range(d['length'])}
        self.kinds = [(b['colour'], b['shape']) for b in L['bricks']]
        self.start = tuple((b['x'], b['y']) for b in L['bricks'])
        self.iso = {k: self._iso_table(*k) for k in set(self.kinds) if k[0] != 'X'}

    def cells(self, kind, p):
        w, h = DIM[kind[1]]
        return [(p[0] + dx, p[1] + dy) for dy in range(h) for dx in range(w)]

    def inside(self, kind, p):
        w, h = DIM[kind[1]]
        return 0 <= p[0] and 0 <= p[1] and p[0] + w <= self.W and p[1] + h <= self.H

    def can_exit(self, kind, p, d):
        w, h = DIM[kind[1]]
        if d == 'N': face = [('N', x) for x in range(p[0], p[0] + w)]; flush = p[1] == 0
        elif d == 'S': face = [('S', x) for x in range(p[0], p[0] + w)]; flush = p[1] + h == self.H
        elif d == 'W': face = [('W', y) for y in range(p[1], p[1] + h)]; flush = p[0] == 0
        else: face = [('E', y) for y in range(p[1], p[1] + h)]; flush = p[0] + w == self.W
        return flush and all(self.doors.get(f) == kind[0] for f in face)

    def _iso_table(self, colour, shape):
        kind = (colour, shape); dist = {}; q = []
        pos = [(x, y) for y in range(self.H) for x in range(self.W) if self.inside(kind, (x, y)) and not (set(self.cells(kind, (x, y))) & self.rocks)]
        def slides(p, d):
            dx, dy = DIRS[d]; out = []; c = p
            while True:
                n = (c[0] + dx, c[1] + dy)
                if not self.inside(kind, n) or set(self.cells(kind, n)) & self.rocks: return out, self.can_exit(kind, c, d)
                out.append(n); c = n
        nxt = {p: {d: slides(p, d) for d in DIRS} for p in pos}
        for p in pos:
            if any(nxt[p][d][1] for d in DIRS): dist[p] = 1; q.append(p)
        i = 0
        while i < len(q):
            p = q[i]; i += 1
            for d in DIRS:               # reverse of a slide is a slide along the opposite direction; graph is symmetric
                for n in nxt[p][d][0]:
                    if n not in dist: dist[n] = dist[p] + 1; q.append(n)
        return dist

    def h(self, st):
        return sum(self.iso[k].get(p, 99) for k, p in zip(self.kinds, st) if p is not None and k[0] != 'X')

    def done(self, st):
        return all(p is None for k, p in zip(self.kinds, st) if k[0] != 'X')

    def moves(self, st):
        """yield (brick, dir, cells or -1, new_state)"""
        occ = set(self.rocks)
        for k, p in zip(self.kinds, st):
            if p is not None: occ |= set(self.cells(k, p))
        for i, (k, p) in enumerate(zip(self.kinds, st)):
            if p is None: continue
            mine = set(self.cells(k, p)); rest = occ - mine
            for d, (dx, dy) in DIRS.items():
                c = p; n = 0
                while True:
                    nx = (c[0] + dx, c[1] + dy)
                    if not self.inside(k, nx) or (set(self.cells(k, nx)) & rest):
                        if k[0] != 'X' and not self.inside(k, nx) and self.can_exit(k, c, d):
                            yield i, d, -1, st[:i] + (None,) + st[i + 1:]
                        break
                    c = nx; n += 1
                    yield i, d, n, st[:i] + (c,) + st[i + 1:]

    def canon(self, st):
        """identical (colour, shape) toys are interchangeable"""
        groups = {}
        for i, k in enumerate(self.kinds): groups.setdefault(k, []).append(i)
        out = list(st)
        for idx in groups.values():
            vals = sorted((st[i] for i in idx), key=lambda v: (v is None, v or (0, 0)))
            for i, v in zip(idx, vals): out[i] = v
        return tuple(out)

    def astar(self, st, cap=50_000, weight=1.0):
        """Returns (plan, expanded, hit_cap). weight>1 = weighted A* (finds a non-optimal plan with far fewer expansions; fine for hints). plan = [(brick, dir, cells)] on the *given* (non-canonical) state."""
        st = tuple(st)
        start = self.canon(st)
        if self.done(start): return [], 0, False
        tie = itertools.count(); openq = [(weight * self.h(start), 0, next(tie), start)]
        g = {start: 0}; parent = {}; exp = 0
        while openq:
            f, gg, _, s = heapq.heappop(openq)
            if gg > g.get(s, 1e9): continue
            if self.done(s):
                seq = []; cur = s
                while cur in parent: cur, mv = parent[cur]; seq.append(mv)
                return self._lift(st, seq[::-1]), exp, False
            exp += 1
            if exp > cap: return None, exp, True
            for i, d, n, ns in self.moves(s):
                ns = self.canon(ns); ng = gg + 1
                if ng < g.get(ns, 1e9):
                    g[ns] = ng; parent[ns] = (s, (s[i], d, n)); heapq.heappush(openq, (ng + weight * self.h(ns), ng, next(tie), ns))
        return None, exp, False

    def _lift(self, st, seq):
        """seq has (pos, dir, cells); map to concrete brick indices by tracking identity from the real state."""
        pos = list(st); out = []
        for p0, d, n in seq:
            i = next(i for i, p in enumerate(pos) if p == p0)    # canonical sorting guarantees an identical-kind match by position
            out.append((i, d, n))
            if n == -1: pos[i] = None
            else: pos[i] = (p0[0] + DIRS[d][0] * n, p0[1] + DIRS[d][1] * n)
        return out
