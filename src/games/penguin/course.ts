/**
 * Penguin ski course model (GENERATOR_SPEC.md §12.2):
 *   - `S` slope pieces are the chained ground (a kind and a length);
 *   - `O` obstacles, `C` walls, `R` the ramp, `G` the water gap and `F` the finish gate are separate placed
 *     objects, each with a stable id and a position. They are not painted into a slope piece. Moving or
 *     changing one object never changes the slope or the other objects, and ids never renumber.
 *   - `H` shelves and `W` winds are in the model for later levels; Level 1 places none.
 *
 * Level 1 is the only level. There is no generator for levels 2–8.
 */
import { KNOBS, type Knobs } from './knobs.ts'

export type SlopeKind = 'gentle' | 'steeper' | 'flat' | 'uphill'

export interface SlopePiece {
  /** Stable id: S1, S2, … */
  id: string
  kind: SlopeKind
  /** Horizontal length in pt. */
  length: number
}

/**
 * Where a placed object sits: on one slope piece, `at` pt from that piece's start (or at its end). A
 * finish gate sits on the water gap instead: `at` pt past its far edge, on the far ice.
 */
interface Placed {
  /** Stable id: O1, R1, G1, … Never renumbered. */
  id: string
  on: string
  at: number | 'end'
}

export type ObstacleKind = 'bump' | 'long bump' | 'snowman' | 'slush'

export type CourseObject =
  /** An obstacle. `at` is its center. */
  | (Placed & { type: 'obstacle'; kind: ObstacleKind })
  /** A wall (small ice cliff) across the path: hop it, or stop against it until the next hop. `at` is its front face. */
  | (Placed & { type: 'wall' })
  /** The ramp. `at` is where its lip is. */
  | (Placed & { type: 'ramp' })
  /** The water gap. `at` is where its near edge is. */
  | (Placed & { type: 'gap'; length: number })
  /** The finish gate on the far ice. `on` is the gap; `at` is the distance past its far edge. */
  | (Placed & { type: 'gate' })
  /** Model only (later levels): a shelf at the one extra height. */
  | (Placed & { type: 'shelf'; length: number })
  /** Model only (later levels): a wind swirl. */
  | (Placed & { type: 'wind' })

export interface LevelDef {
  level: number
  slopes: SlopePiece[]
  objects: CourseObject[]
}

/**
 * Level 1: S1 gentle → O1 O2 O3 bumps → S2 steeper → O4 O5 O6 bumps → O7 long bump → S3 uphill →
 * S4 steeper → C1 wall → R1 ramp → G1 sea → far ice → F1 finish gate. Every length and position is a knob.
 */
export function level1(k: Knobs = KNOBS): LevelDef {
  return {
    level: 1,
    slopes: [
      { id: 'S1', kind: 'gentle', length: k.s1Length },
      { id: 'S2', kind: 'steeper', length: k.s2Length },
      { id: 'S3', kind: 'uphill', length: k.s3Length },
      { id: 'S4', kind: 'steeper', length: k.s4Length },
    ],
    objects: [
      { id: 'O1', type: 'obstacle', kind: 'bump', on: 'S1', at: k.o1At },
      { id: 'O2', type: 'obstacle', kind: 'bump', on: 'S1', at: k.o2At },
      { id: 'O3', type: 'obstacle', kind: 'bump', on: 'S1', at: k.o3At },
      { id: 'O4', type: 'obstacle', kind: 'bump', on: 'S2', at: k.o4At },
      { id: 'O5', type: 'obstacle', kind: 'bump', on: 'S2', at: k.o5At },
      { id: 'O6', type: 'obstacle', kind: 'bump', on: 'S2', at: k.o6At },
      { id: 'O7', type: 'obstacle', kind: 'long bump', on: 'S2', at: k.o7At },
      { id: 'C1', type: 'wall', on: 'S4', at: k.c1At },
      { id: 'R1', type: 'ramp', on: 'S4', at: 'end' },
      { id: 'G1', type: 'gap', on: 'S4', at: 'end', length: k.gapLength },
      { id: 'F1', type: 'gate', on: 'G1', at: k.f1At },
    ],
  }
}

export interface BuiltSlope {
  id: string
  kind: SlopeKind
  start: number
  end: number
}
export interface Bump {
  id: string
  kind: 'bump' | 'long bump'
  /** Center. */
  x: number
  width: number
  height: number
}

/** A bump's height above the slope at x: rounded ends (each half a bump wide), flat in between. */
export function bumpTop(b: Bump, x: number, k: Knobs = KNOBS): number {
  const shoulder = k.bumpWidth / 2
  const flat = b.width / 2 - shoulder
  const d = Math.abs(x - b.x) - flat
  if (d <= 0) return b.height
  if (d >= shoulder) return 0
  return b.height * Math.cos((Math.PI / 2) * (d / shoulder)) ** 2
}
export interface Wall {
  id: string
  /** Front face (the side he runs into) and back face. */
  x: number
  back: number
  /** Height of its flat top (absolute, like ground heights). */
  top: number
}
export interface Ramp {
  id: string
  start: number
  lip: number
  height: number
}
export interface Gap {
  id: string
  start: number
  end: number
}
export interface Gate {
  id: string
  /** Crossing this x (on the snow or in the air) is the finish. */
  x: number
}
/** One dev label: a stable id and what kind of thing it is, in course order. */
export interface LabelItem {
  id: string
  text: string
  x: number
}

export interface Course {
  level: number
  slopes: BuiltSlope[]
  bumps: Bump[]
  walls: Wall[]
  ramp: Ramp
  gap: Gap
  gate: Gate
  /** Height of the far ice (the cliff tops on both sides of the gap). */
  iceTop: number
  waterY: number
  /** End of the far ice. */
  end: number
  /** Things in course order, for the dev labels and the order strip. */
  labels: LabelItem[]
  /** The slope surface without the ramp (the base the objects sit on). */
  base(x: number): number
  /** The surface he skis on, including the ramp and wall tops. Null over the water. */
  ground(x: number): number | null
  /** How steep the slope is here: height lost per pt (positive = downhill). The ramp counts as level. */
  grade(x: number): number
  /** The surface angle at x for drawing (radians, positive = nose up). */
  angle(x: number): number
}

const STEP = 2
/** The slope continues this far behind the start, so the screen left of him is never empty. */
const BEHIND = 2400

function label(o: CourseObject): string {
  if (o.type === 'obstacle') return `${o.id} ${o.kind}`
  if (o.type === 'wall') return `${o.id} wall`
  if (o.type === 'gate') return `${o.id} gate`
  return o.id
}

/** Lay the slope chain, then place each object on it by its own anchor. */
export function buildCourse(def: LevelDef, k: Knobs = KNOBS): Course {
  const slopes: BuiltSlope[] = []
  let cursor = 0
  for (const piece of def.slopes) {
    slopes.push({ id: piece.id, kind: piece.kind, start: cursor, end: cursor + piece.length })
    cursor += piece.length
  }
  const chainEnd = cursor

  let gap: Gap | null = null
  const xOf = (o: CourseObject) => {
    if (o.type === 'gate') {
      if (!gap || gap.id !== o.on) throw new Error(`L${def.level} ${o.id}: place it after gap ${o.on}`)
      return gap.end + (o.at === 'end' ? 0 : o.at)
    }
    const s = slopes.find((p) => p.id === o.on)
    if (!s) throw new Error(`L${def.level} ${o.id}: no slope piece ${o.on}`)
    return o.at === 'end' ? s.end : Math.min(s.end, s.start + Math.max(0, o.at))
  }

  const bumps: Bump[] = []
  const wallAt: Array<{ id: string; x: number }> = []
  let ramp: Ramp | null = null
  let gate: Gate | null = null
  const placedAt = new Map<string, number>()
  for (const o of def.objects) {
    placedAt.set(o.id, xOf(o))
    if (o.type === 'obstacle') {
      if (o.kind !== 'bump' && o.kind !== 'long bump') throw new Error(`L${def.level} ${o.id}: ${o.kind} is not built yet`)
      const width = o.kind === 'long bump' ? k.longBumpWidth : k.bumpWidth
      bumps.push({ id: o.id, kind: o.kind, x: xOf(o), width, height: k.bumpHeight })
    } else if (o.type === 'wall') {
      wallAt.push({ id: o.id, x: xOf(o) })
    } else if (o.type === 'ramp') {
      const lip = xOf(o)
      ramp = { id: o.id, start: lip - k.rampLength, lip, height: k.rampHeight }
    } else if (o.type === 'gap') {
      const start = xOf(o)
      gap = { id: o.id, start, end: start + o.length }
    } else if (o.type === 'gate') {
      gate = { id: o.id, x: xOf(o) }
    } else throw new Error(`L${def.level} ${o.id}: ${o.type} is not built yet`)
  }
  if (!ramp || !gap || !gate) throw new Error(`L${def.level} needs a ramp, a gap and a finish gate`)
  bumps.sort((a, b) => a.x - b.x)

  // Grade along the chain, easing between pieces; flat beyond the chain (the far ice).
  const kindGrade = (x: number) => {
    if (x < 0) return k.grade[slopes[0]!.kind]
    const s = slopes.find((p) => x < p.end)
    return s ? k.grade[s.kind] : 0
  }
  const half = k.slopeBlend / 2
  // Joints between slope pieces ease across the blend window. The chain end does not: the ramp and the
  // gap sit there, and the far ice is flat at the cliff-top height.
  const joints = slopes.slice(0, -1).map((s) => s.end)
  const rawGrade = (x: number) => {
    if (x >= chainEnd) return 0
    const j = joints.find((joint) => Math.abs(joint - x) < half)
    if (j === undefined) return kindGrade(x)
    const a = kindGrade(j - half)
    const b = kindGrade(j + half)
    return a + ((b - a) * (x - (j - half))) / k.slopeBlend
  }

  // Height table from integrating the grade. Height 0 at the start; downhill goes negative.
  const from = -BEHIND
  const to = chainEnd + k.gapLength + k.farIceLength + 2000
  const n = Math.ceil((to - from) / STEP) + 1
  const heights = new Float64Array(n)
  const zero = Math.round(-from / STEP)
  for (let i = zero + 1; i < n; i++) heights[i] = heights[i - 1]! - rawGrade(from + (i - 0.5) * STEP) * STEP
  for (let i = zero - 1; i >= 0; i--) heights[i] = heights[i + 1]! + rawGrade(from + (i + 0.5) * STEP) * STEP

  const base = (x: number) => {
    const f = (Math.min(to, Math.max(from, x)) - from) / STEP
    const i = Math.min(n - 2, Math.floor(f))
    const t = f - i
    return heights[i]! * (1 - t) + heights[i + 1]! * t
  }
  const r = ramp
  const g: Gap = gap
  const rampLift = (x: number) => {
    if (x <= r.start || x > r.lip) return 0
    const t = (x - r.start) / (r.lip - r.start)
    return r.height * t * t
  }
  const walls: Wall[] = wallAt
    .map((w) => ({ id: w.id, x: w.x, back: w.x + k.wallWidth, top: base(w.x) + k.wallHeight }))
    .sort((a, b) => a.x - b.x)
  const wallTop = (x: number) => {
    for (const w of walls) if (x >= w.x && x <= w.back) return w.top
    return -Infinity
  }
  const ground = (x: number) => (x > g.start && x < g.end ? null : Math.max(base(x) + rampLift(x), wallTop(x)))
  const grade = (x: number) => (x > r.start && x <= r.lip ? 0 : rawGrade(x))
  const angle = (x: number) => {
    const a = ground(x - 1)
    const b = ground(x + 1)
    if (a === null || b === null) return 0
    return Math.atan2(b - a, 2)
  }

  const iceTop = base(g.start)
  const labels: LabelItem[] = [
    ...slopes.map((s) => ({ id: s.id, text: s.id, x: s.start })),
    ...def.objects.map((o) => ({ id: o.id, text: label(o), x: o.type === 'ramp' ? r.start : placedAt.get(o.id)! })),
  ].sort((a, b) => a.x - b.x || a.id.localeCompare(b.id))

  return {
    level: def.level,
    slopes,
    bumps,
    walls,
    ramp: r,
    gap: g,
    gate,
    iceTop,
    waterY: iceTop - k.waterDrop,
    end: Math.max(g.end + k.farIceLength, gate.x + 400),
    labels,
    base,
    ground,
    grade,
    angle,
  }
}

/** The order strip, e.g. "S1 O1 O2 O3 S2 … R1 G1 F1". */
export function orderStrip(course: Course): string {
  return course.labels.map((l) => l.id).join(' ')
}
