/**
 * Hippo "Toy Slide" rules (games/hippo-blockout/DESIGN.md §3 and §13, the FREE slide rule; v3 levels).
 * Board W x H, x right, y down. A toy follows the finger along one axis, stops at toys, rocks and the
 * rim, and leaves only when its whole leading face lines up with doors of its own colour (twin doors:
 * any door of that colour). Grey toys (X) have no door and never leave; the tray is clear when every
 * coloured toy is out.
 */
import raw from '../../../games/hippo-blockout/levels-v3.json' with { type: 'json' }

export type Colour = 'R' | 'B' | 'Y' | 'G' | 'X'
export type Shape = '1x1' | '2x1' | '1x2' | '3x1' | '1x3'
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
const SIZE: Record<Shape, [number, number]> = { '1x1': [1, 1], '2x1': [2, 1], '1x2': [1, 2], '3x1': [3, 1], '1x3': [1, 3] }
/** Colour alone identifies toys and doors (DESIGN.md §9, no symbols). X is the grey pebble toy. */
export const COLOUR_NAME: Record<Colour, string> = { R: 'red', B: 'blue', Y: 'yellow', G: 'green', X: 'grey' }
/** Grey toys have no door: they never leave, and they vanish with a poof when the tray is clear. */
export const isGrey = (toy: { colour: Colour }) => toy.colour === 'X'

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
  return SIZE[shape]
}

export function startPos(level: Level): Pos {
  return level.toys.map((toy) => [toy.x, toy.y])
}

export function cellsAt(shape: Shape, x: number, y: number): Array<[number, number]> {
  const [w, h] = SIZE[shape]
  const out: Array<[number, number]> = []
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) out.push([x + dx, y + dy])
  return out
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
    if (door < 0 || level.doors[door]!.colour !== toy.colour || isGrey(toy)) fits = false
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

/** The tray is clear when every coloured toy is out (grey toys stay until the poof). */
export const cleared = (level: Level, pos: Pos) => pos.every((p, i) => p === null || isGrey(level.toys[i]!))

/** Same-coloured, same-shaped toys are interchangeable: sort their positions so equal boards compare equal. */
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

/** A position as a string with same-kind toys sorted (so equal boards compare equal). */
export function keyOf(level: Level, pos: Pos): string {
  return canon(level, pos)
    .map((p) => (p ? `${p[0]},${p[1]}` : '-'))
    .join(' ')
}

/** Hint search (DESIGN.md §13.6): weighted A*, f = g + HINT_WEIGHT·h, at most HINT_CAP expanded positions. */
export const HINT_CAP = 20000
export const HINT_WEIGHT = 2

const SIDES: Side[] = ['N', 'E', 'S', 'W']
const GONE = 255

/**
 * The tables one tray needs for the hint search (a port of games/hippo-blockout/v3/hints_ref.py):
 * each toy's cells at every top-left, whether it can leave from there each way, and the heuristic,
 * the drags it would need alone on the board (rocks only) to leave.
 */
class Board {
  readonly w: number
  readonly n: number
  readonly rocks: Uint8Array
  /** foot[i][c]: cell indices toy i covers with its top-left at c, or null when it does not fit on the board. */
  readonly foot: Array<Array<number[] | null>>
  /** exit[i][c * 4 + d]: toy i at c, flush with the rim, can leave towards SIDES[d]. */
  readonly exit: Uint8Array[]
  /** alone[i][c]: drags toy i needs alone on the board from c (0 for grey toys, 99 where it cannot get out). */
  readonly alone: Uint8Array[]
  readonly grey: boolean[]
  /** Toys of one colour and shape (interchangeable), only groups of two or more. */
  readonly groups: number[][]

  constructor(level: Level) {
    const { w, h } = level
    const cells = w * h
    this.w = w
    this.n = level.toys.length
    this.rocks = new Uint8Array(cells)
    for (const [x, y] of level.rocks) this.rocks[y * w + x] = 1
    this.grey = level.toys.map(isGrey)
    this.foot = level.toys.map((toy) => {
      const [sw, sh] = size(toy.shape)
      return Array.from({ length: cells }, (_, c) => {
        const x = c % w
        const y = Math.floor(c / w)
        return x + sw <= w && y + sh <= h ? cellsAt(toy.shape, x, y).map(([cx, cy]) => cy * w + cx) : null
      })
    })
    const bare: Level = { ...level, rocks: [] }
    this.exit = level.toys.map((_, i) => {
      const table = new Uint8Array(cells * 4)
      for (let c = 0; c < cells; c++) {
        if (!this.foot[i]![c] || this.grey[i]) continue
        const probe: Pos = level.toys.map((_, j) => (j === i ? [c % w, Math.floor(c / w)] : null))
        SIDES.forEach((d, k) => {
          const r = run(bare, probe, i, d)
          if (r.cells === 0 && r.stop.kind === 'exit') table[c * 4 + k] = 1
        })
      }
      return table
    })
    const byKind = new Map<string, Uint8Array>()
    this.alone = level.toys.map((toy, i) => {
      const kind = toy.colour + toy.shape
      const known = byKind.get(kind)
      if (known) return known
      const table = new Uint8Array(cells).fill(this.grey[i] ? 0 : 99)
      if (!this.grey[i]) this.fillAlone(i, table)
      byKind.set(kind, table)
      return table
    })
    const kinds = level.toys.map((toy) => toy.colour + toy.shape)
    this.groups = [...new Set(kinds)].map((k) => kinds.flatMap((kk, i) => (kk === k ? [i] : []))).filter((g) => g.length > 1)
  }

  private fits(i: number, c: number, occ: Uint8Array): boolean {
    const f = this.foot[i]![c]
    if (!f) return false
    for (const k of f) if (occ[k]) return false
    return true
  }

  /** Backwards BFS from every cell toy i can leave from (slides are reversible, so the graph is symmetric). */
  private fillAlone(i: number, table: Uint8Array) {
    const cells = this.rocks.length
    const queue: number[] = []
    for (let c = 0; c < cells; c++) {
      if (!this.fits(i, c, this.rocks)) continue
      let out = false
      for (let d = 0; d < 4; d++) if (this.exit[i]![c * 4 + d]) out = true
      if (out) {
        table[c] = 1
        queue.push(c)
      }
    }
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q]!
      for (const d of SIDES) {
        const [dx, dy] = DIRS[d]
        let x = c % this.w
        let y = Math.floor(c / this.w)
        for (;;) {
          x += dx
          y += dy
          const t = y * this.w + x
          if (x < 0 || y < 0 || x >= this.w || t >= cells || !this.fits(i, t, this.rocks)) break
          if (table[t] === 99) {
            table[t] = table[c]! + 1
            queue.push(t)
          }
        }
      }
    }
  }

  h(s: Uint8Array): number {
    let sum = 0
    for (let i = 0; i < this.n; i++) if (s[i] !== GONE) sum += this.alone[i]![s[i]!]!
    return sum
  }

  done(s: Uint8Array): boolean {
    for (let i = 0; i < this.n; i++) if (s[i] !== GONE && !this.grey[i]) return false
    return true
  }

  key(s: Uint8Array): string {
    const c = Array.from(s)
    for (const g of this.groups)
      g.map((i) => c[i]!)
        .sort((a, b) => a - b)
        .forEach((v, k) => (c[g[k]!] = v))
    return String.fromCharCode(...c)
  }

  /** Every legal drag from s: [move, next state]. */
  expand(s: Uint8Array, out: (move: Move, next: Uint8Array) => void) {
    const occ = this.rocks.slice()
    for (let i = 0; i < this.n; i++) if (s[i] !== GONE) for (const k of this.foot[i]![s[i]!]!) occ[k] = 1
    for (let i = 0; i < this.n; i++) {
      const c0 = s[i]!
      if (c0 === GONE) continue
      const mine = this.foot[i]![c0]!
      for (const k of mine) occ[k] = 0
      SIDES.forEach((dir, d) => {
        const [dx, dy] = DIRS[dir]
        let x = c0 % this.w
        let y = Math.floor(c0 / this.w)
        let cells = 0
        for (;;) {
          const nx = x + dx
          const ny = y + dy
          if (nx < 0 || ny < 0 || nx >= this.w || ny * this.w + nx >= occ.length || !this.fits(i, ny * this.w + nx, occ)) break
          x = nx
          y = ny
          cells++
          const t = s.slice()
          t[i] = y * this.w + x
          out({ toy: i, dir, cells }, t)
        }
        if (this.exit[i]![(y * this.w + x) * 4 + d]) {
          const t = s.slice()
          t[i] = GONE
          out({ toy: i, dir, cells: -1 }, t)
        }
      })
      for (const k of mine) occ[k] = 1
    }
  }

  encode(pos: Pos): Uint8Array {
    return Uint8Array.from(pos, (p) => (p ? p[1] * this.w + p[0] : GONE))
  }
}

export interface Search {
  /** The drags to a clear tray (real toy numbers), or null when the cap was hit first. */
  line: Move[] | null
  expanded: number
}

/**
 * Weighted A* from the current position to a clear tray (hints_ref.py `astar`, weight 2). The line is not
 * always the shortest, but only its first drag is shown. Stops after `cap` expanded positions.
 */
export function searchToGoal(level: Level, pos: Pos, cap = HINT_CAP, weight = HINT_WEIGHT, board = new Board(level)): Search {
  const start = board.encode(pos)
  if (board.done(start)) return { line: [], expanded: 0 }
  const states: Uint8Array[] = [start]
  const gs: number[] = [0]
  const fs: number[] = [weight * board.h(start)]
  const parent: number[] = [-1]
  const via: Array<Move | null> = [null]
  const best = new Map<string, number>([[board.key(start), 0]])
  // Binary heap of node ids by (f, g, id).
  const heap: number[] = [0]
  const less = (a: number, b: number) => fs[a]! < fs[b]! || (fs[a] === fs[b] && (gs[a]! < gs[b]! || (gs[a] === gs[b] && a < b)))
  const push = (id: number) => {
    let i = heap.push(id) - 1
    while (i > 0) {
      const up = (i - 1) >> 1
      if (!less(id, heap[up]!)) break
      heap[i] = heap[up]!
      i = up
    }
    heap[i] = id
  }
  const pop = (): number => {
    const top = heap[0]!
    const last = heap.pop()!
    if (heap.length) {
      let i = 0
      for (;;) {
        const a = 2 * i + 1
        let m = a < heap.length && less(heap[a]!, last) ? a : -1
        if (a + 1 < heap.length && less(heap[a + 1]!, m < 0 ? last : heap[a]!)) m = a + 1
        if (m < 0) break
        heap[i] = heap[m]!
        i = m
      }
      heap[i] = last
    }
    return top
  }
  let expanded = 0
  while (heap.length) {
    const id = pop()
    const s = states[id]!
    const g = gs[id]!
    if (g > (best.get(board.key(s)) ?? Infinity)) continue
    if (board.done(s)) {
      const line: Move[] = []
      for (let at = id; parent[at]! >= 0; at = parent[at]!) line.unshift(via[at]!)
      return { line, expanded }
    }
    if (++expanded > cap) return { line: null, expanded }
    board.expand(s, (move, t) => {
      const key = board.key(t)
      if (g + 1 >= (best.get(key) ?? Infinity)) return
      best.set(key, g + 1)
      const nid = states.push(t) - 1
      gs.push(g + 1)
      fs.push(g + 1 + weight * board.h(t))
      parent.push(id)
      via.push(move)
      push(nid)
    })
  }
  return { line: null, expanded }
}

export interface Hint {
  move: Move
  /** Where it came from: the stored line, a search, or (cap hit) just a toy that can move. */
  source: 'line' | 'search' | 'any'
}

/** One step of a known line, by where the toy is (so two identical toys may swap roles). */
interface Step {
  at: number
  kind: string
  dir: Side
  cells: number
}

/**
 * Hints for one tray (DESIGN.md §13.6). While the child is on a known line (the level's stored solution,
 * or the last line a search found) the hint is its next step, with no search at all. Off the line: weighted
 * A* from the current position (no full-space search on the phone); if its cap is hit, any toy that can move.
 */
export class Hinter {
  private readonly level: Level
  private readonly cap: number
  private readonly board: Board
  private readonly line = new Map<string, Step>()

  constructor(level: Level, cap = HINT_CAP) {
    this.level = level
    this.cap = cap
    this.board = new Board(level)
    this.learn(startPos(level), level.solution)
  }

  private kind(i: number) {
    const toy = this.level.toys[i]!
    return toy.colour + toy.shape
  }

  /** Remember each position along a line of real toy numbers. */
  private learn(from: Pos, line: Move[]) {
    let at = from
    for (const step of line) {
      const p = at[step.toy]
      if (!p || !legal(this.level, at, step)) return
      this.line.set(keyOf(this.level, at), { at: p[1] * this.level.w + p[0], kind: this.kind(step.toy), dir: step.dir, cells: step.cells })
      at = apply(this.level, at, step)
    }
  }

  next(pos: Pos): Hint | null {
    if (cleared(this.level, pos)) return null
    const known = this.line.get(keyOf(this.level, pos))
    if (known) {
      const toy = pos.findIndex((p, i) => p && p[1] * this.level.w + p[0] === known.at && this.kind(i) === known.kind)
      const move = { toy, dir: known.dir, cells: known.cells }
      if (toy >= 0 && legal(this.level, pos, move)) return { move, source: 'line' }
    }
    const found = searchToGoal(this.level, pos, this.cap, HINT_WEIGHT, this.board).line
    if (found && found.length) {
      this.learn(pos, found)
      return { move: found[0]!, source: 'search' }
    }
    // Cap hit: a soft glow on any coloured toy that can still move (there is always at least one toy that can).
    const all = moves(this.level, pos)
    const any = all.find((m) => m.cells < 0) ?? all.find((m) => !isGrey(this.level.toys[m.toy]!)) ?? all[0]
    return any ? { move: any, source: 'any' } : null
  }
}

/** The next useful drag from here, from a fresh search (tests; the game keeps a Hinter per tray). */
export function hint(level: Level, pos: Pos): Move | null {
  return new Hinter(level).next(pos)?.move ?? null
}
