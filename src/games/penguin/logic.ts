/**
 * Penguin ski rules (GENERATOR_SPEC.md §3–§5, locked), as plain functions on a state object so they
 * can be tested without a screen:
 *   - always sliding; downhill speeds him up, ice keeps most speed, never backwards, no brake;
 *   - one tap = a hop of the same height every time; speed changes distance, not height;
 *   - a double tap on the ground is one jump; a second tap once he is clearly in the air is a trick
 *     that never changes the landing;
 *   - only the ramp turns speed into a big jump; a slow approach still launches forward, comes up short
 *     and splashes; a tap right at the lip adds extra air (level 1 never needs it);
 *   - a bump hit is a wobble and a small speed loss; the water gap is the only fail: a comic splash,
 *     then level 1 restarts at once.
 * No guiding help of any kind lives here or in the view.
 */
import type { Course } from './course.ts'
import { KNOBS, type Knobs } from './knobs.ts'

export type Mode = 'ski' | 'air' | 'splash' | 'finish' | 'won'

export type SkiEvent =
  | { type: 'hop' }
  | { type: 'land'; hard: boolean }
  | { type: 'bump'; id: string }
  | { type: 'launch'; lip: boolean }
  | { type: 'lip' }
  | { type: 'trick' }
  | { type: 'splash' }
  | { type: 'cleared' }
  | { type: 'won' }
  | { type: 'restart' }

export interface SkiState {
  /** Feet position: x along the course, y height. */
  x: number
  y: number
  /** Forward speed (pt/s). Never negative. */
  speed: number
  /** Upward speed in the air. */
  vy: number
  mode: Mode
  /** Seconds since the level (re)started. */
  time: number
  /** Seconds in the air on this jump. */
  airTime: number
  /** This jump came off the ramp. */
  fromRamp: boolean
  /** Lip-tap extra air already given on this jump. */
  lipGiven: boolean
  /** Time of the last tap while on the ramp (for the lip tap), or -1. */
  rampTapAt: number
  /** Seconds into the current trick, or -1 when there is none. */
  trick: number
  /** Tricks done on this run (for the view's sparkles; no effect on the ride). */
  tricks: number
  /** Seconds of wobble left after a bump hit. */
  wobble: number
  /** Seconds he still holds the lower speed after a bump hit. */
  slow: number
  /** Seconds into the splash. */
  splashT: number
  /** Seconds since stopping on the far ice. */
  wonT: number
  /** Bumps already behind him (hit or cleared). */
  passed: string[]
  /** Dev labels: the last thing he hit or splashed from (kept across restarts). */
  lastHit: string | null
  /** Restarts so far (splashes). */
  tries: number
  /** Where a restart begins (the level start, or a dev test start). */
  origin?: { x: number; speed: number }
}

export function hopSpeed(k: Knobs = KNOBS): number {
  return Math.sqrt(2 * k.gravity * k.hopHeight)
}

/** Ramp launch from the speed at the lip, plus the lip-tap bonus. */
export function launchLift(speed: number, lipTap: boolean, k: Knobs = KNOBS): number {
  return k.rampLiftPerSpeed * speed + (lipTap ? k.lipBonusLift : 0)
}

export function startState(course: Course, k: Knobs = KNOBS, from?: { x: number; speed: number }): SkiState {
  const x = from?.x ?? 0
  return {
    x,
    y: course.ground(x) ?? course.base(x),
    speed: from?.speed ?? k.startSpeed,
    vy: 0,
    mode: 'ski',
    time: 0,
    airTime: 0,
    fromRamp: false,
    lipGiven: false,
    rampTapAt: -1,
    trick: -1,
    tricks: 0,
    wobble: 0,
    slow: 0,
    splashT: 0,
    wonT: 0,
    passed: [],
    lastHit: null,
    tries: 0,
    origin: from,
  }
}

/** Downhill pull against ice drag, on his forward speed. */
function slope(s: SkiState, c: Course, dt: number, k: Knobs): void {
  const pull = k.slopePull * c.grade(s.x) - k.iceDrag * s.speed * s.speed
  s.speed = Math.max(k.minSpeed, s.speed + pull * dt)
}

const onRamp = (s: SkiState, c: Course) => s.mode === 'ski' && s.x >= c.ramp.start && s.x < c.ramp.lip

/** One tap anywhere on the playfield. */
export function tap(s: SkiState, c: Course, k: Knobs = KNOBS): SkiEvent[] {
  if (s.mode === 'ski') {
    // On the ramp a tap never lifts him off early: he keeps the ordinary launch, and a tap close to
    // the lip adds extra air there.
    if (onRamp(s, c)) {
      s.rampTapAt = s.time
      return []
    }
    s.mode = 'air'
    s.vy = hopSpeed(k)
    s.airTime = 0
    s.fromRamp = false
    s.lipGiven = false
    return [{ type: 'hop' }]
  }
  if (s.mode === 'air') {
    // Just off the lip: the lip tap.
    if (s.fromRamp && !s.lipGiven && s.airTime <= k.lipWindow) {
      s.lipGiven = true
      s.vy += k.lipBonusLift
      return [{ type: 'lip' }]
    }
    // Too soon after leaving the ground: part of the same jump (a double tap is one jump).
    if (s.airTime < k.trickDelay || s.trick >= 0) return []
    s.trick = 0
    s.tricks++
    return [{ type: 'trick' }]
  }
  return []
}

function restart(s: SkiState, c: Course, k: Knobs): void {
  const keep = { lastHit: s.lastHit, tries: s.tries + 1 }
  Object.assign(s, startState(c, k, s.origin), keep)
}

function checkBumps(s: SkiState, c: Course, k: Knobs, out: SkiEvent[]): void {
  for (const b of c.bumps) {
    if (s.passed.includes(b.id)) continue
    const half = b.width / 2
    if (s.x >= b.x + half) {
      s.passed.push(b.id)
      continue
    }
    const near = Math.abs(s.x - b.x)
    if (near > half - k.bumpHitInset) continue
    const top = b.height * Math.cos((Math.PI / 2) * (near / half)) ** 2
    if (s.y - c.base(s.x) >= top) continue
    s.passed.push(b.id)
    s.lastHit = b.id
    s.speed = Math.max(k.minSpeed, s.speed * k.bumpSpeedKeep)
    s.wobble = k.wobbleTime
    s.slow = k.bumpSlowTime
    out.push({ type: 'bump', id: b.id })
    if (s.mode === 'ski') {
      // Skis over it with a little pop.
      s.mode = 'air'
      s.vy = Math.sqrt(2 * k.gravity * k.bumpPopHeight)
      // A tap right as he pops is part of the same moment (no hop, no trick), as after a hop.
      s.airTime = 0
      s.fromRamp = false
      s.lipGiven = true
    }
  }
}

/** Advance the ride by dt seconds (keep dt small; the view steps at 120 Hz). */
export function step(s: SkiState, c: Course, dt: number, k: Knobs = KNOBS): SkiEvent[] {
  const out: SkiEvent[] = []
  s.time += dt
  s.wobble = Math.max(0, s.wobble - dt)
  if (s.trick >= 0) {
    s.trick += dt
    if (s.trick >= k.trickTime) s.trick = -1
  }

  s.slow = Math.max(0, s.slow - dt)
  if (s.mode === 'won') {
    s.wonT += dt
    return out
  }
  if (s.mode === 'splash') {
    s.splashT += dt
    if (s.splashT >= k.splashTime) {
      restart(s, c, k)
      out.push({ type: 'restart' })
    }
    return out
  }

  const oldX = s.x

  if (s.mode === 'ski' || s.mode === 'finish') {
    if (s.mode === 'finish') {
      s.speed = Math.max(0, s.speed - k.finishBrake * dt)
    } else if (s.slow <= 0 && !onRamp(s, c)) {
      // On the ramp his speed holds: a slow approach still reaches the lip and launches forward.
      // Just after a bump hit (s.slow) he holds the lower speed for a moment, so the hit is felt.
      slope(s, c, dt, k)
    }
    s.x = Math.min(c.end, s.x + s.speed * dt)
    if (s.mode === 'ski' && oldX < c.ramp.lip && s.x >= c.ramp.lip) {
      // Off the lip: the ramp always launches him forward, big or small by his speed.
      const lip = s.rampTapAt >= 0 && s.time - s.rampTapAt <= k.lipWindow
      s.x = c.ramp.lip
      s.y = c.ground(c.ramp.lip)!
      s.mode = 'air'
      s.speed *= k.rampCarry
      s.vy = launchLift(s.speed, lip, k)
      s.airTime = 0
      s.fromRamp = true
      s.lipGiven = lip
      s.rampTapAt = -1
      out.push({ type: 'launch', lip })
      return out
    }
    const g = c.ground(s.x)
    if (g === null) {
      s.mode = 'air'
      s.vy = 0
      s.airTime = k.trickDelay
    } else s.y = g
    if (s.mode === 'finish' && s.speed <= 0) {
      s.mode = 'won'
      out.push({ type: 'won' })
      return out
    }
    if (s.mode === 'ski') checkBumps(s, c, k, out)
    return out
  }

  // In the air. Over the slope the hill still brings his forward speed back up after a hit (so a child
  // who hops all the time recovers too); it never slows him, and the hop's height never depends on it. Off the ramp
  // (over the gap and the far ice) his forward speed is fixed.
  s.airTime += dt
  if (!s.fromRamp && s.slow <= 0) {
    const before = s.speed
    slope(s, c, dt, k)
    s.speed = Math.max(before, s.speed) // only ever helps him recover; never slows him in the air
  }
  s.x += s.speed * dt
  s.y += s.vy * dt - 0.5 * k.gravity * dt * dt
  s.vy -= k.gravity * dt

  // Hopped just before the ramp and passing its lip in the air: still the ordinary ramp launch.
  if (!s.fromRamp && oldX < c.ramp.lip && s.x >= c.ramp.lip) {
    const lip = s.rampTapAt >= 0 && s.time - s.rampTapAt <= k.lipWindow
    s.vy = Math.max(s.vy, launchLift(s.speed * k.rampCarry, lip, k))
    s.speed *= k.rampCarry
    s.fromRamp = true
    s.lipGiven = lip
    s.airTime = 0
    out.push({ type: 'launch', lip })
  }

  // The far cliff: feet below its top as he reaches it means he came up short (a little grace).
  if (oldX <= c.gap.end && s.x > c.gap.end && s.y < c.iceTop) {
    if (s.y >= c.iceTop - k.landingGrace) s.y = c.iceTop
    else {
      s.x = c.gap.end - 0.01
      s.speed = 0
    }
  }

  checkBumps(s, c, k, out)

  const g = c.ground(s.x)
  if (g !== null && s.y <= g && s.vy <= 0) {
    const hard = s.fromRamp
    s.y = g
    s.vy = 0
    s.mode = s.x >= c.gap.end ? 'finish' : 'ski'
    s.fromRamp = false
    s.trick = -1
    out.push({ type: 'land', hard })
    if (s.mode === 'finish') out.push({ type: 'cleared' })
    return out
  }
  if (g === null && s.y <= c.waterY) {
    s.mode = 'splash'
    s.splashT = 0
    s.y = c.waterY
    s.lastHit = c.gap.id
    s.trick = -1
    out.push({ type: 'splash' })
  }
  return out
}

/** Which labelled thing he is on or next to (for the dev order strip). */
export function currentPiece(s: SkiState, c: Course): string {
  let id = c.labels[0]?.id ?? ''
  for (const l of c.labels) if (s.x >= l.x - 40) id = l.id
  return id
}

export interface RunResult {
  outcome: 'won' | 'splash' | 'timeout'
  /** Seconds from the start to landing on the far ice (or to the splash). */
  time: number
  hits: string[]
  /** Speed at the lip. */
  lipSpeed: number
  /** Where he landed after the ramp (x), or NaN. */
  landX: number
  maxBackStep: number
  minSpeed: number
}

/**
 * Ride the course with a tap policy until he wins or splashes (no restart). Shared by the tests and by
 * any later level generator, so "the simulator says this clears" uses the same knobs as the game.
 */
export function simulate(
  c: Course,
  policy: (s: SkiState, c: Course) => boolean,
  k: Knobs = KNOBS,
  from?: { x: number; speed: number },
  dt = 1 / 120,
  limit = 300,
): RunResult {
  const s = startState(c, k, from)
  const hits: string[] = []
  let lipSpeed = NaN
  let landX = NaN
  let cleared = NaN
  let maxBackStep = 0
  let minSpeed = Infinity
  while (s.time < limit) {
    if (policy(s, c)) tap(s, c, k)
    const x = s.x
    const events = step(s, c, dt, k)
    maxBackStep = Math.max(maxBackStep, x - s.x)
    if (s.mode === 'ski') minSpeed = Math.min(minSpeed, s.speed)
    for (const e of events) {
      if (e.type === 'bump') hits.push(e.id)
      if (e.type === 'launch') lipSpeed = s.speed
      if (e.type === 'land' && e.hard) landX = s.x
      if (e.type === 'cleared') cleared = s.time
      if (e.type === 'splash') return { outcome: 'splash', time: s.time, hits, lipSpeed, landX, maxBackStep, minSpeed }
      if (e.type === 'won') return { outcome: 'won', time: cleared, hits, lipSpeed, landX, maxBackStep, minSpeed }
    }
  }
  return { outcome: 'timeout', time: s.time, hits, lipSpeed, landX, maxBackStep, minSpeed }
}

/** Tap policy: hop each bump cleanly (a tap so he is near the top of the hop over it). Never a lip tap. */
export function cleanLine(k: Knobs = KNOBS): (s: SkiState, c: Course) => boolean {
  const apex = hopSpeed(k) / k.gravity
  return (s, c) => {
    if (s.mode !== 'ski') return false
    const next = c.bumps.find((b) => !s.passed.includes(b.id))
    if (!next) return false
    const ahead = next.x - s.x
    return ahead > 0 && ahead <= s.speed * apex
  }
}
