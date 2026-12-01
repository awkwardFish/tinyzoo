/**
 * Hippo "Toy Slide" rules (games/hippo-blockout/DESIGN.md §3, the FREE slide rule; a port of solver.py).
 * Board W x H, x right, y down. A toy follows the finger along one axis, stops at toys, rocks and the
 * rim, and leaves only when its whole leading face lines up with doors of its own colour.
 */
import raw from '../../../games/hippo-blockout/levels.json'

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
export const COLOUR_NAME: Record<Colour, string> = { R: 'red', B: 'blue', Y: 'yellow', G: 'green' }
export const SYMBOL_NAME: Record<Colour, string> = { R: 'heart', B: 'drop', Y: 'star', G: 'leaf' }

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

/**
 * Breadth-first search from the current position over bitmask states (boards are at most 4x4,
 * ~22k states, a few ms). Returns a shortest line of drags; among equally short first steps it
 * prefers one that sends a toy out (the most obvious thing to show a child).
 */
export function solve(level: Level, pos: Pos, limit = 80000): Move[] | null {
  if (cleared(pos)) return []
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

/** The next useful drag from here (the hint and the ghost-hand demo). */
export function hint(level: Level, pos: Pos): Move | null {
  return solve(level, pos)?.[0] ?? null
}
