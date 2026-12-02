/**
 * Rules of the new Phase 1 levels (games/monkey-balloons/redesign-v4/DESIGN.md), with no DOM, so they are
 * unit-tested. Nothing here can fail a level: a wrong move only wiggles, bounces or peeks.
 */
import type { BalloonColor, BalloonShape } from '../logic.ts'

export type Rng = () => number

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

// ---------- L3 Find the twins (twins-rope) ----------

export interface Twin {
  color: BalloonColor
  shape: BalloonShape
}

/**
 * Three pairs that only match on colour AND shape: two share a colour, two share a shape (so neither
 * feature alone finds the twin). Left column in one order, right column in another, never straight across.
 */
export function makeTwins(rng: Rng): { left: Twin[]; right: Twin[] } {
  const [c1, c2] = shuffle(['red', 'blue', 'yellow'] as BalloonColor[], rng)
  const [s1, s2] = shuffle(['circle', 'heart', 'star'] as BalloonShape[], rng)
  const pairs: Twin[] = [
    { color: c1!, shape: s1! },
    { color: c1!, shape: s2! },
    { color: c2!, shape: s1! },
  ]
  const left = shuffle(pairs, rng)
  let right = shuffle(pairs, rng)
  for (let guard = 0; guard < 20 && right.some((t, i) => isTwin(t, left[i]!)); guard++) right = shuffle(pairs, rng)
  return { left, right }
}

export const isTwin = (a: Twin, b: Twin) => a.color === b.color && a.shape === b.shape

/** The rope end snaps to a balloon whose body centre is within this many px (DESIGN.md: 48 pt). */
export const ROPE_SNAP = 48

/** The balloon (index) nearest to (x, y) within `snap`, or -1. */
export function snapTo(points: ReadonlyArray<{ x: number; y: number } | null>, x: number, y: number, snap = ROPE_SNAP): number {
  let best = -1
  let bestD = snap
  points.forEach((p, i) => {
    if (!p) return
    const d = Math.hypot(p.x - x, p.y - y)
    if (d <= bestD) {
      best = i
      bestD = d
    }
  })
  return best
}

// ---------- L4 Where's the banana? (track-banana) ----------

export interface TrackRound {
  /** Balloons in the row. */
  n: number
  /** Which slot the banana starts in. */
  banana: number
  /** Slot pairs that swap places, in order. */
  swaps: Array<[number, number]>
}

/** 2 balloons then 3 (DESIGN.md: 2–3 rounds, slow swaps): one swap, then two, then three. */
export function makeTrack(rng: Rng): TrackRound[] {
  const plan: Array<[number, number]> = [
    [2, 1],
    [3, 2],
    [3, 3],
  ]
  return plan.map(([n, count]) => {
    const swaps: Array<[number, number]> = []
    for (let k = 0; k < count; k++) {
      const a = Math.floor(rng() * n)
      let b = Math.floor(rng() * (n - 1))
      if (b >= a) b++
      swaps.push(a < b ? [a, b] : [b, a])
    }
    return { n, banana: Math.floor(rng() * n), swaps }
  })
}

/** Where the balloon that started in `slot` is after the first `upto` swaps. */
export function slotAfter(round: TrackRound, slot: number, upto = round.swaps.length): number {
  let at = slot
  for (const [a, b] of round.swaps.slice(0, upto)) {
    if (at === a) at = b
    else if (at === b) at = a
  }
  return at
}

// ---------- L5 What comes next? (pattern) ----------

/** The garland's pattern: AB with two colours (DESIGN.md Phase 1; shapes / ABB are Phase 2). */
export const PATTERN: readonly BalloonColor[] = ['red', 'blue']
/** Gaps to fill. */
export const PATTERN_GAPS = 4

/** The colour of garland balloon i. */
export const patternAt = (i: number) => PATTERN[i % PATTERN.length]!

/** Two still choices: the right one and the other colour, in a random order. */
export function patternChoices(gapIndex: number, rng: Rng): BalloonColor[] {
  const right = patternAt(gapIndex)
  const other = PATTERN.find((c) => c !== right)!
  return rng() < 0.5 ? [right, other] : [other, right]
}

// ---------- L6 Fly up! (steer) ----------

export interface SteerBranch {
  /** World height (css px above the start) of the branch's wood line. */
  y: number
  side: 'left' | 'right'
  long: boolean
}
export interface SteerBanana {
  y: number
  /** Across the screen, 0..1 (on the safe side of the next branch). */
  x: number
}
export interface SteerCourse {
  branches: SteerBranch[]
  bananas: SteerBanana[]
  /** World height of the banana cloud's seat (the end). */
  length: number
}

/**
 * 8 branches from the sides: short ones first (wide gaps), then long ones, a little closer each time
 * (DESIGN.md: gaps narrow and the speed rises slowly). Mostly alternating sides, so he weaves. A banana
 * sits between branches on the side away from the next branch (the safe side).
 */
export function makeCourse(height: number, rng: Rng, count = 8): SteerCourse {
  const branches: SteerBranch[] = []
  const bananas: SteerBanana[] = []
  let y = height * 0.75
  let side: 'left' | 'right' = rng() < 0.5 ? 'left' : 'right'
  for (let i = 0; i < count; i++) {
    branches.push({ y, side, long: i >= 3 })
    const gap = height * (0.66 - (0.2 * i) / Math.max(1, count - 1))
    const nextSide: 'left' | 'right' = i === 4 ? side : side === 'left' ? 'right' : 'left'
    if (i < count - 1) bananas.push({ y: y + gap * 0.5, x: nextSide === 'left' ? 0.68 : 0.32 })
    y += gap
    side = nextSide
  }
  return { branches, bananas, length: y + height * 0.2 }
}

/** Rise speed (css px/s) at world height y: from 0.1 to 0.14 screen heights per second. */
export function riseSpeed(height: number, y: number, length: number): number {
  const u = Math.min(1, Math.max(0, y / Math.max(1, length)))
  return height * (0.1 + 0.04 * u)
}

/** Lean from the sideways speed with hysteresis (on above 45 css/s, off below 15), never both. */
export function leanFrom(vx: number, now: 'left' | 'right' | null): 'left' | 'right' | null {
  if (vx < -45) return 'left'
  if (vx > 45) return 'right'
  if (now === 'left' && vx < -15) return 'left'
  if (now === 'right' && vx > 15) return 'right'
  return null
}

/** Whether a circle (the monkey's body) touches a capsule (a branch's wood, layout.json hit box). */
export function hitsCapsule(cx: number, cy: number, r: number, cap: { x0: number; x1: number; y0: number; y1: number }): boolean {
  const radius = (cap.y1 - cap.y0) / 2
  const mid = (cap.y0 + cap.y1) / 2
  const px = Math.max(cap.x0 + radius, Math.min(cap.x1 - radius, cx))
  return Math.hypot(cx - px, cy - mid) < r + radius
}
