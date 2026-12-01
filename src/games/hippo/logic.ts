/**
 * Hippo "Toy Slide" rules (games/hippo-blockout/DESIGN.md §3, the FREE slide rule; a port of solver.py).
 * Board W x H, x right, y down. A toy follows the finger along one axis, stops at toys, rocks and the
 * rim, and leaves only when its whole leading face lines up with doors of its own colour.
 */
import raw from '../../../games/hippo-blockout/levels.json' with { type: 'json' }

export type Colour = 'R' | 'B' | 'Y' | 'G'
export type Shape = '1x1' | '2x1' | '1x2'
export type Side = 'N' | 'E' | 'S' | 'W'

export interface Toy {
  colour: Colour
  shape: Shape
  x: number
  y: number
}
export interface Door {
  side: Side
  start: number
  length: number
  colour: Colour
}
/** One straight drag: toy index, direction, cells moved (-1 = it left through its door). */
export interface Move {
  toy: number
  dir: Side
  cells: number
}
export interface Level {
  level: number
  name: string
  w: number
  h: number
  rocks: Array<[number, number]>
  toys: Toy[]
  doors: Door[]
  solution: Move[]
  minMoves: number
}
/** Where each toy is now (top-left cell), or null once it has left. */
export type Pos = Array<[number, number] | null>

export const DIRS: Record<Side, [number, number]> = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }
const SHAPES: Record<Shape, Array<[number, number]>> = {
  '1x1': [[0, 0]],
  '2x1': [
    [0, 0],
    [1, 0],
  ],
  '1x2': [
    [0, 0],
    [0, 1],
  ],
}
/** Colour alone identifies toys and doors (DESIGN.md §9, no symbols). */
export const COLOUR_NAME: Record<Colour, string> = { R: 'red', B: 'blue', Y: 'yellow', G: 'green' }

interface RawLevel {
  level: number
  name: string
  board: { w: number; h: number }
  rocks: Array<[number, number]>
  bricks: Toy[]
  doors: Door[]
  solution: Array<{ brick: number; dir: Side; cells: number }>
  metrics: { min_moves: number }
}

export const LEVELS: Level[] = (raw as unknown as { levels: RawLevel[] }).levels.map((item) => ({
  level: item.level,
  name: item.name,
  w: item.board.w,
  h: item.board.h,
  rocks: item.rocks.map(([x, y]) => [x, y] as [number, number]),
  toys: item.bricks.map((toy) => ({ ...toy })),
  doors: item.doors.map((door) => ({ ...door })),
  solution: item.solution.map((step) => ({ toy: step.brick, dir: step.dir, cells: step.cells })),
  minMoves: item.metrics.min_moves,
}))
export const TRAY_COUNT = LEVELS.length

export function size(shape: Shape): [number, number] {
  return shape === '2x1' ? [2, 1] : shape === '1x2' ? [1, 2] : [1, 1]
}

export function startPos(level: Level): Pos {
  return level.toys.map((toy) => [toy.x, toy.y])
}

export function cellsAt(shape: Shape, x: number, y: number): Array<[number, number]> {
  return SHAPES[shape].map(([dx, dy]) => [x + dx, y + dy])
}

function occupied(level: Level, pos: Pos, skip: number): Set<string> {
  const occ = new Set(level.rocks.map(([x, y]) => `${x},${y}`))
  pos.forEach((p, i) => {
    if (!p || i === skip) return
    for (const [x, y] of cellsAt(level.toys[i]!.shape, p[0], p[1])) occ.add(`${x},${y}`)
  })
  return occ
}

export function doorAt(level: Level, side: Side, index: number): number {
  return level.doors.findIndex((door) => door.side === side && index >= door.start && index < door.start + door.length)
}

/** What stops a toy at the end of its free run in one direction. */
export type Stop =
  | { kind: 'exit' }
  /** The leading face touches a door that is not (all) its own: bonk. */
  | { kind: 'door'; doors: number[] }
  | { kind: 'rim' }
  | { kind: 'block' }

export interface Run {
  /** Free cells it can move this way. */
  cells: number
  stop: Stop
}

/** How far toy i can slide in direction d from where it is, and what is at the end. */
export function run(level: Level, pos: Pos, i: number, d: Side): Run {
  const p = pos[i]
  const toy = level.toys[i]!
  if (!p) return { cells: 0, stop: { kind: 'block' } }
  const occ = occupied(level, pos, i)
  const [dx, dy] = DIRS[d]
  let cur: [number, number] = [p[0], p[1]]
  let cells = 0
  for (;;) {
    const next: [number, number] = [cur[0] + dx, cur[1] + dy]
    const cs = cellsAt(toy.shape, next[0], next[1])
    if (cs.every(([x, y]) => x >= 0 && y >= 0 && x < level.w && y < level.h && !occ.has(`${x},${y}`))) {
      cells++
      cur = next
      continue
    }
    break
  }
  const here = cellsAt(toy.shape, cur[0], cur[1])
  const own = new Set(here.map(([x, y]) => `${x},${y}`))
  const face = here.filter(([x, y]) => !own.has(`${x + dx},${y + dy}`))
  const atRim = face.every(([x, y]) => {
    const nx = x + dx
    const ny = y + dy
    return nx < 0 || ny < 0 || nx >= level.w || ny >= level.h
  })
  if (!atRim) return { cells, stop: { kind: 'block' } }
  const doors = new Set<number>()
  let fits = true
  for (const [x, y] of face) {
    const index = d === 'E' || d === 'W' ? y : x
    const door = doorAt(level, d, index)
    if (door >= 0) doors.add(door)
    if (door < 0 || level.doors[door]!.colour !== toy.colour) fits = false
  }
  if (fits) return { cells, stop: { kind: 'exit' } }
  if (doors.size) return { cells, stop: { kind: 'door', doors: [...doors] } }
  return { cells, stop: { kind: 'rim' } }
}

export function apply(level: Level, pos: Pos, move: Move): Pos {
  const next = pos.slice()
  const p = pos[move.toy]
  if (!p) return next
  if (move.cells < 0) {
    next[move.toy] = null
    return next
  }
  const [dx, dy] = DIRS[move.dir]
  next[move.toy] = [p[0] + dx * move.cells, p[1] + dy * move.cells]
  void level
  return next
}

export function legal(level: Level, pos: Pos, move: Move): boolean {
  if (!pos[move.toy]) return false
  const r = run(level, pos, move.toy, move.dir)
  if (move.cells < 0) return r.stop.kind === 'exit'
  return move.cells >= 1 && move.cells <= r.cells
}

export function moves(level: Level, pos: Pos): Move[] {
  const out: Move[] = []
  pos.forEach((p, toy) => {
    if (!p) return
    for (const dir of ['N', 'E', 'S', 'W'] as Side[]) {
      const r = run(level, pos, toy, dir)
      for (let cells = 1; cells <= r.cells; cells++) out.push({ toy, dir, cells })
      if (r.stop.kind === 'exit') out.push({ toy, dir, cells: -1 })
    }
  })
  return out
}

export const cleared = (pos: Pos) => pos.every((p) => p === null)

/**
 * The solver (solver.py) treats same-coloured, same-shaped toys as one kind and keeps their positions
 * sorted, so a level's json solution numbers toys in that canonical order. Re-sort the same way to replay it.
 */
export function canon(level: Level, pos: Pos): Pos {
  const out = pos.slice()
  const groups = new Map<string, number[]>()
  level.toys.forEach((toy, i) => {
    const list = groups.get(toy.colour + toy.shape) ?? []
    list.push(i)
    groups.set(toy.colour + toy.shape, list)
  })
  for (const idx of groups.values()) {
    if (idx.length < 2) continue
    const vals = idx.map((i) => pos[i] ?? null).sort((a, b) => (!a ? 1 : !b ? -1 : a[0] - b[0] || a[1] - b[1]))
    idx.forEach((i, k) => (out[i] = vals[k] ?? null))
  }
  return out
}

/** Boards this size or smaller get the full search on the phone (DESIGN.md §5: up to 4x4). */
export const FULL_SEARCH_CELLS = 16

/**
 * Breadth-first search from the current position over bitmask states (only for boards of at most
 * FULL_SEARCH_CELLS cells: ~22k states, a few ms; the masks are 32-bit). Returns a shortest line of drags; among equally short first steps it
 * prefers one that sends a toy out (the most obvious thing to show a child).
 */
export function solve(level: Level, pos: Pos, limit = 80000): Move[] | null {
  if (cleared(pos)) return []
  if (level.w * level.h > FULL_SEARCH_CELLS) return null
  const { w, h } = level
  const n = level.toys.length
  const GONE = 255
  const cellBit = (x: number, y: number) => 1 << (y * w + x)
  const rockMask = level.rocks.reduce((m, [x, y]) => m | cellBit(x, y), 0)
  // Footprint mask of each toy at each top-left (or -1 when it does not fit).
  const foot = level.toys.map((toy) => {
    const [sw, sh] = size(toy.shape)
    const table: number[] = []
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) table.push(x + sw <= w && y + sh <= h ? cellsAt(toy.shape, x, y).reduce((m, [cx, cy]) => m | cellBit(cx, cy), 0) : -1)
    return table
  })
  // Whether toy i at top-left cell c may leave in direction d (whole face on its own doors).
  const sides: Side[] = ['N', 'E', 'S', 'W']
  const exitOk = level.toys.map((_, i) =>
    Array.from({ length: w * h }, (_, c) =>
      sides.map((d) => {
        const probe: Pos = level.toys.map(() => null)
        probe[i] = [c % w, Math.floor(c / w)]
        if (foot[i]![c]! < 0) return false
        const r = run({ ...level, rocks: [] }, probe, i, d)
        return r.cells === 0 && r.stop.kind === 'exit'
      }),
    ),
  )
  const kinds = level.toys.map((toy) => toy.colour + toy.shape)
  const groups: number[][] = []
  kinds.forEach((kind, i) => {
    const g = groups.find((list) => kinds[list[0]!] === kind)
    if (g) g.push(i)
    else groups.push([i])
  })
  const encode = (s: Uint8Array) => {
    const c = Array.from(s)
    for (const g of groups) if (g.length > 1) g.map((i) => c[i]!).sort((a, b) => a - b).forEach((v, k) => (c[g[k]!] = v))
    return String.fromCharCode(...c)
  }
  const first = new Uint8Array(n)
  pos.forEach((p, i) => (first[i] = p ? p[1] * w + p[0] : GONE))
  const startKey = encode(first)
  const prev = new Map<string, { from: string; move: Move } | null>([[startKey, null]])
  let frontier: Array<[string, Uint8Array]> = [[startKey, first]]
  while (frontier.length) {
    const next: Array<[string, Uint8Array]> = []
    for (const [k, s] of frontier) {
      let occAll = rockMask
      for (let i = 0; i < n; i++) if (s[i] !== GONE) occAll |= foot[i]![s[i]!]!
      const found: Array<[Move, Uint8Array]> = []
      for (let i = 0; i < n; i++) {
        const c0 = s[i]!
        if (c0 === GONE) continue
        const occ = occAll & ~foot[i]![c0]!
        sides.forEach((d, di) => {
          const [dx, dy] = DIRS[d]
          let x = c0 % w
          let y = Math.floor(c0 / w)
          let cells = 0
          for (;;) {
            const nx = x + dx
            const ny = y + dy
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) break
            const f = foot[i]![ny * w + nx]!
            if (f < 0 || f & occ) break
            x = nx
            y = ny
            cells++
            const t = s.slice()
            t[i] = y * w + x
            found.push([{ toy: i, dir: d, cells }, t])
          }
          if (exitOk[i]![y * w + x]![di]) {
            const t = s.slice()
            t[i] = GONE
            found.unshift([{ toy: i, dir: d, cells: -1 }, t])
          }
        })
      }
      for (const [move, t] of found) {
        const tk = encode(t)
        if (prev.has(tk)) continue
        prev.set(tk, { from: k, move })
        if (t.every((v) => v === GONE)) {
          const line: Move[] = []
          let at: string | undefined = tk
          while (at !== undefined) {
            const step = prev.get(at)
            if (!step) break
            line.unshift(step.move)
            at = step.from
          }
          return line
        }
        next.push([tk, t])
      }
      if (prev.size > limit) return null
    }
    frontier = next
  }
  return null
}

/** A position as a string with same-kind toys sorted (so equal boards compare equal). */
export function keyOf(level: Level, pos: Pos): string {
  return canon(level, pos)
    .map((p) => (p ? `${p[0]},${p[1]}` : '-'))
    .join(' ')
}

/**
 * For each toy alone on the board (rocks only), the fewest drags from each top-left cell to leaving
 * (1 = it can leave in one drag). A port of solver.py `_isolated_exit_table`; the A* heuristic.
 */
function exitTables(level: Level): Array<Map<number, number>> {
  const { w, h } = level
  const rocks = new Set(level.rocks.map(([x, y]) => y * w + x))
  return level.toys.map((toy, i) => {
    const [sw, sh] = size(toy.shape)
    const fits = (x: number, y: number) => x >= 0 && y >= 0 && x + sw <= w && y + sh <= h && cellsAt(toy.shape, x, y).every(([cx, cy]) => !rocks.has(cy * w + cx))
    const cells: number[] = []
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (fits(x, y)) cells.push(y * w + x)
    const alone = (c: number): Pos => level.toys.map((_, j) => (j === i ? [c % w, Math.floor(c / w)] : null))
    const out = new Map<number, number>()
    const queue: number[] = []
    const next = new Map<number, number[]>()
    for (const c of cells) {
      const reach: number[] = []
      for (const d of ['N', 'E', 'S', 'W'] as Side[]) {
        const r = run(level, alone(c), i, d)
        if (r.stop.kind === 'exit' && !out.has(c)) {
          out.set(c, 1)
          queue.push(c)
        }
        const [dx, dy] = DIRS[d]
        for (let k = 1; k <= r.cells; k++) reach.push(c + (dy * w + dx) * k)
      }
      next.set(c, reach)
    }
    // Backwards: a cell is one more drag than any cell it can slide to.
    const back = new Map<number, number[]>()
    for (const [c, list] of next) for (const t of list) back.set(t, [...(back.get(t) ?? []), c])
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q]!
      for (const r of back.get(c) ?? []) {
        if (out.has(r)) continue
        out.set(r, out.get(c)! + 1)
        queue.push(r)
      }
    }
    return out
  })
}

/**
 * Capped A* to an empty tray (solver.py `solve_to_goal`), for boards too big for the full search.
 * Stops after `cap` expanded positions and returns null, so a phone never stalls on a 6x7 board.
 */
export function searchToGoal(level: Level, pos: Pos, cap = 2500): Move[] | null {
  if (cleared(pos)) return []
  const tables = exitTables(level)
  const { w } = level
  const heuristic = (p: Pos) => p.reduce((sum, at, i) => sum + (at ? (tables[i]!.get(at[1] * w + at[0]) ?? 6) : 0), 0)
  interface Node {
    pos: Pos
    g: number
    f: number
    key: string
    from: Node | null
    move: Move | null
  }
  const heap: Node[] = []
  const push = (node: Node) => {
    heap.push(node)
    let i = heap.length - 1
    while (i > 0) {
      const up = (i - 1) >> 1
      if (heap[up]!.f <= node.f) break
      heap[i] = heap[up]!
      i = up
    }
    heap[i] = node
  }
  const pop = (): Node => {
    const top = heap[0]!
    const last = heap.pop()!
    if (heap.length) {
      let i = 0
      for (;;) {
        const a = 2 * i + 1
        const b = a + 1
        let m = i
        const at = (k: number) => (k === i ? last : heap[k]!)
        if (a < heap.length && heap[a]!.f < at(m).f) m = a
        if (b < heap.length && heap[b]!.f < at(m).f) m = b
        if (m === i) break
        heap[i] = heap[m]!
        i = m
      }
      heap[i] = last
    }
    return top
  }
  const best = new Map<string, number>()
  const startKey = keyOf(level, pos)
  best.set(startKey, 0)
  push({ pos, g: 0, f: heuristic(pos), key: startKey, from: null, move: null })
  let expanded = 0
  while (heap.length) {
    const node = pop()
    if (node.g !== best.get(node.key)) continue
    if (cleared(node.pos)) {
      const line: Move[] = []
      for (let at: Node | null = node; at && at.move; at = at.from) line.unshift(at.move)
      return line
    }
    if (++expanded > cap) return null
    for (const move of moves(level, node.pos)) {
      const next = apply(level, node.pos, move)
      const key = keyOf(level, next)
      const g = node.g + 1
      if (g >= (best.get(key) ?? Infinity)) continue
      best.set(key, g)
      push({ pos: next, g, f: g + heuristic(next), key, from: node, move })
    }
  }
  return null
}

/** Turn a move from the solver's canonical numbering into the toy that is really there. */
function realMove(level: Level, pos: Pos, move: Move): Move | null {
  const at = canon(level, pos)[move.toy]
  const kind = level.toys[move.toy]
  if (!at || !kind) return null
  const toy = pos.findIndex((p, i) => p && p[0] === at[0] && p[1] === at[1] && level.toys[i]!.colour === kind.colour && level.toys[i]!.shape === kind.shape)
  return toy < 0 ? null : { ...move, toy }
}

export interface Hint {
  move: Move
  /** Where it came from: the stored line, a search, or (cap hit) just a toy that can move. */
  source: 'line' | 'search' | 'any'
}

/**
 * Hints for one tray (DESIGN.md §5). While the child is on a known line (the level's stored solution,
 * or the last line a search found) the hint is its next step, with no search at all. Off the line:
 * a full search on small boards, a capped A* on big ones; if that cap is hit, any toy that can move
 * (one that can leave first).
 */
export class Hinter {
  private readonly level: Level
  private readonly cap: number
  /** Position key -> the step to take there, numbered like the solver (canonical). */
  private readonly line = new Map<string, Move>()

  constructor(level: Level, cap = 2500) {
    this.level = level
    this.cap = cap
    this.learn(startPos(level), level.solution, true)
  }

  /** Remember each position along a line. `canonical`: the line numbers toys like the solver does. */
  private learn(from: Pos, line: Move[], canonical: boolean) {
    let at = from
    for (const step of line) {
      const real = canonical ? realMove(this.level, at, step) : step
      if (!real || !legal(this.level, at, real)) return
      this.line.set(keyOf(this.level, at), canonical ? step : this.toCanonical(at, real))
      at = apply(this.level, at, real)
    }
  }

  private toCanonical(pos: Pos, move: Move): Move {
    const p = pos[move.toy]!
    const kind = this.level.toys[move.toy]!
    const toy = canon(this.level, pos).findIndex(
      (c, i) => c !== null && c[0] === p[0] && c[1] === p[1] && this.level.toys[i]!.colour === kind.colour && this.level.toys[i]!.shape === kind.shape,
    )
    return { ...move, toy }
  }

  next(pos: Pos): Hint | null {
    if (cleared(pos)) return null
    const known = this.line.get(keyOf(this.level, pos))
    const onLine = known && realMove(this.level, pos, known)
    if (onLine && legal(this.level, pos, onLine)) return { move: onLine, source: 'line' }
    const small = this.level.w * this.level.h <= FULL_SEARCH_CELLS
    const found = small ? solve(this.level, pos) : searchToGoal(this.level, pos, this.cap)
    if (found && found.length) {
      this.learn(pos, found, false)
      return { move: found[0]!, source: 'search' }
    }
    const all = moves(this.level, pos)
    const any = all.find((m) => m.cells < 0) ?? all[0]
    return any ? { move: any, source: 'any' } : null
  }
}

/** The next useful drag from here, from a fresh search (tests; the game keeps a Hinter per tray). */
export function hint(level: Level, pos: Pos): Move | null {
  return new Hinter(level).next(pos)?.move ?? null
}
