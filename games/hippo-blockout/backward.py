"""Build boards backwards from the empty tray so they are solvable by construction.

Each toy is spawned at its own door, then immediately wandered off the door's
axis (so a second toy of the same colour can use the door, and the start
position is not a one-move exit). Rocks are placed last, only in leftover
cells that were never used as a door slot or a wander-path cell.
"""
import random
from solver import Puzzle, SHAPES, DIRS

def _cells(shape, x, y):
    return [(x + dx, y + dy) for dx, dy in SHAPES[shape]]

def _inside(w, h, cs):
    return all(0 <= a < w and 0 <= b < h for a, b in cs)

def _door_slots(w, h, side, start, length):
    if side == 'N':
        return [(start + i, 0) for i in range(length)]
    if side == 'S':
        return [(start + i, h - 1) for i in range(length)]
    if side == 'W':
        return [(0, start + i) for i in range(length)]
    if side == 'E':
        return [(w - 1, start + i) for i in range(length)]
    return []

def spawn_poses(w, h, shape, side, start, length):
    dx, dy = DIRS[side]
    slots = set(_door_slots(w, h, side, start, length))
    out = []
    for y in range(h):
        for x in range(w):
            cs = _cells(shape, x, y)
            if not _inside(w, h, cs):
                continue
            face = [c for c in cs if (c[0] + dx, c[1] + dy) not in cs]
            if all(c in slots for c in face):
                out.append((x, y))
    return out

def _aligned(shape, x, y, door):
    side, start, length, _ = door
    for (cx, cy) in _cells(shape, x, y):
        if side in 'NS' and start <= cx < start + length:
            return True
        if side in 'EW' and start <= cy < start + length:
            return True
    return False

def G_rand_doors(t, rng):
    import generate as G
    return G.rand_doors(t, rng)

def backward_board(t, rng, extra_moves=None):
    w, h = t['w'], t['h']
    bricks = [b.split(':') for b in t['bricks']]
    doors = G_rand_doors(t, rng)
    if doors is None:
        return None
    door_of = {d[3]: d for d in doors}
    reserved = set()
    for d in doors:
        reserved.update(_door_slots(w, h, d[0], d[1], d[2]))

    order = list(range(len(bricks)))
    rng.shuffle(order)
    occ, pos = set(), {}
    used = set(reserved)  # never put a rock on a door or a wander trace
    cx, cy = (w - 1) / 2, (h - 1) / 2
    for i in order:
        col, sh = bricks[i]
        side, st, L, _ = door_of[col]
        poses = [p for p in spawn_poses(w, h, sh, side, st, L)
                 if all(c not in occ for c in _cells(sh, *p))]
        if not poses:
            return None
        cur = rng.choice(poses)
        used.update(_cells(sh, *cur))
        steps = extra_moves if extra_moves is not None else rng.randint(2, 5)
        for _ in range(steps):
            opts = []
            for d, (dx, dy) in DIRS.items():
                nxt = (cur[0] + dx, cur[1] + dy)
                cs = _cells(sh, *nxt)
                if not (_inside(w, h, cs) and all(c not in occ for c in cs)):
                    continue
                off = 0 if not _aligned(sh, nxt[0], nxt[1], door_of[col]) else 1
                closer = 0 if (abs(nxt[0] - cx) + abs(nxt[1] - cy)) <= (abs(cur[0] - cx) + abs(cur[1] - cy)) else 1
                opts.append((off, closer, nxt))
            if not opts:
                break
            opts.sort()
            cur = opts[0][2] if rng.random() < 0.75 else rng.choice(opts)[2]
            used.update(_cells(sh, *cur))
        pos[i] = cur
        occ.update(_cells(sh, *cur))

    # If a toy is still on its door axis, try one extra off-axis step.
    for i in order:
        col, sh = bricks[i]
        if not _aligned(sh, pos[i][0], pos[i][1], door_of[col]):
            continue
        for c in _cells(sh, *pos[i]):
            occ.discard(c)
        cur = pos[i]
        for d, (dx, dy) in DIRS.items():
            nxt = (cur[0] + dx, cur[1] + dy)
            cs = _cells(sh, *nxt)
            if _inside(w, h, cs) and all(c not in occ for c in cs) and not _aligned(sh, nxt[0], nxt[1], door_of[col]):
                cur = nxt
                used.update(cs)
                break
        pos[i] = cur
        occ.update(_cells(sh, *cur))

    rocks = []
    empty = [(x, y) for y in range(h) for x in range(w)
             if (x, y) not in occ and (x, y) not in used]
    rng.shuffle(empty)
    need = t.get('rocks', 0)
    if len(empty) < need:
        return None
    for c in empty[:need]:
        rocks.append(c)

    blocks = [(col, sh, pos[i][0], pos[i][1]) for i, (col, sh) in enumerate(bricks)]
    return Puzzle(w, h, blocks, doors, rocks)
