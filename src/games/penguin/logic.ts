/**
 * Penguin ski rules (GENERATOR_SPEC.md §3–§6), as plain functions on a state object so they can be tested
 * without a screen:
 *   - always sliding; downhill speeds him up gradually, ice keeps most speed, never backwards, no brake;
 *   - an uphill slows him gradually (in the air too) but never stops him and never sends him back; in the
 *     air over a downhill the hill only ever helps him recover speed;
 *   - one tap = a hop of the same height every time; speed changes distance, not height;
 *   - a double tap on the ground is one jump; a second tap once he is clearly in the air is a trick that
 *     never changes the landing;
 *   - a bump hit: he plows through the bump (it bursts), wobbles and loses speed; a wall hit stops him
 *     against it until the next tap, which is the ordinary hop, and he goes on slowly;
 *   - only the ramp turns speed into a big jump; a tap at the takeoff (the last part of the ramp) adds
 *     extra air; a slow approach still launches forward, comes up short and splashes;
 *   - the water is the only fail: a comic splash, then Level 1 restarts at once;
 *   - crossing the finish gate, on the snow or in the air, is the finish.
 * No guiding help of any kind lives here or in the view.
 */
import { bumpTop, type Course } from './course.ts'
import { KNOBS, type Knobs } from './knobs.ts'

/** `stuck`: stopped against a wall, waiting for a tap. */
export type Mode = 'ski' | 'air' | 'stuck' | 'splash'

export type SkiEvent =
  | { type: 'hop' }
  | { type: 'land'; hard: boolean }
  /** He plowed through a bump at x: it bursts. */
  | { type: 'bump'; id: string; x: number }
  | { type: 'wall'; id: string }
  | { type: 'launch'; lip: boolean }
  | { type: 'trick' }
  | { type: 'splash' }
  /** Landed on the far ice. */
  | { type: 'cleared' }
  /** Crossed the finish gate. */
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
  /** He tapped at the takeoff (the last lipTapLength pt of the ramp): the launch gets the lip bonus. */
  lipTap: boolean
  /** Seconds into the current trick, or -1 when there is none. */
  trick: number
  /** Tricks done on this run (for the view's sparkles; no effect on the ride). */
  tricks: number
  /** Seconds of wobble left after a hit. */
  wobble: number
  /** Seconds he still holds the lower speed after a hit. */
  slow: number
  /** Seconds into the splash. */
  splashT: number
  /** Crossed the finish gate (he keeps moving; taps do nothing). */
  finished: boolean
  /** Bumps and walls already behind him (hit or cleared). */
  passed: string[]
  /** Bumps he plowed through on this run (they stay burst). */
  burst: string[]
  /** The wall he is stopped against, or climbing out over (rising straight up until he clears its top). */
  wall: string | null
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

/** Ramp launch: upward speed from the speed at the lip, plus the lip-tap bonus. */
export function launchLift(speed: number, lipTap: boolean, k: Knobs = KNOBS): number {
  return (k.rampLiftPerSpeed + (lipTap ? k.lipBonusPerSpeed : 0)) * speed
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
    lipTap: false,
    trick: -1,
    tricks: 0,
    wobble: 0,
    slow: 0,
    splashT: 0,
    finished: false,
    passed: [],
    burst: [],
    wall: null,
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
  if (s.finished) return []
  if (s.mode === 'stuck') {
    // Against a wall: the tap is the ordinary hop. He rises until he clears the top, then goes on slowly.
    s.mode = 'air'
    s.vy = hopSpeed(k)
    s.speed = k.wallRestartSpeed
    s.slow = k.wallSlowTime
    s.airTime = 0
    s.fromRamp = false
    return [{ type: 'hop' }]
  }
  if (s.mode === 'ski') {
    // On the ramp a tap never lifts him off early. Only a tap at the takeoff (the last lipTapLength pt,
    // up to the instant he leaves the lip) counts: that launch gets the lip bonus. Earlier taps do nothing.
    if (onRamp(s, c)) {
      if (s.x >= c.ramp.lip - k.lipTapLength) s.lipTap = true
      return []
    }
    s.mode = 'air'
    s.vy = hopSpeed(k)
    s.airTime = 0
    s.fromRamp = false
    return [{ type: 'hop' }]
  }
  if (s.mode === 'air') {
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

/** Bumps: feet below the bump's top in its middle (past the hit inset at each end) is a hit. */
function checkBumps(s: SkiState, c: Course, k: Knobs, out: SkiEvent[]): void {
  for (const b of c.bumps) {
    if (s.passed.includes(b.id)) continue
    const half = b.width / 2
    if (s.x >= b.x + half) {
      s.passed.push(b.id)
      continue
    }
    if (Math.abs(s.x - b.x) > half - k.bumpHitInset) continue
    if (s.y - c.base(s.x) >= bumpTop(b, s.x, k)) continue
    // He plows through it: it bursts, he wobbles and loses speed, and keeps going forward.
    s.passed.push(b.id)
    s.burst.push(b.id)
    s.lastHit = b.id
    s.speed = Math.max(k.minSpeed, s.speed * k.bumpSpeedKeep)
    s.wobble = k.wobbleTime
    s.slow = k.bumpSlowTime
    out.push({ type: 'bump', id: b.id, x: s.x })
  }
}

/** A wall across the path: crossing its face below the top stops him there (never a fail). */
function checkWalls(s: SkiState, c: Course, oldX: number, out: SkiEvent[], k: Knobs): boolean {
  for (const w of c.walls) {
    // His ski tips reach the face when his feet are wallStandOff before it.
    const face = w.x - k.wallStandOff
    if (s.passed.includes(w.id) || oldX >= face || s.x < face) continue
    s.passed.push(w.id)
    if (s.y >= w.top) continue // hopped it: he keeps his speed
    s.x = face
    s.y = c.ground(s.x) ?? s.y
    s.vy = 0
    s.speed = 0
    s.mode = 'stuck'
    s.wall = w.id
    s.trick = -1
    s.slow = 0
    s.wobble = 0.25
    s.lastHit = w.id
    out.push({ type: 'wall', id: w.id })
    return true
  }
  return false
}

/** Crossing the finish gate, on the snow or in the air. */
function checkGate(s: SkiState, c: Course, oldX: number, out: SkiEvent[]): void {
  if (s.finished || oldX >= c.gate.x || s.x < c.gate.x) return
  s.finished = true
  out.push({ type: 'won' })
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

  if (s.mode === 'stuck') return out // waits against the wall for a tap
  if (s.mode === 'splash') {
    s.splashT += dt
    if (s.splashT >= k.splashTime) {
      restart(s, c, k)
      out.push({ type: 'restart' })
    }
    return out
  }

  const oldX = s.x

  if (s.mode === 'ski') {
    if (s.slow <= 0 && !onRamp(s, c)) {
      // On the ramp his speed holds: a slow approach still reaches the lip and launches forward.
      // Just after a hit (s.slow) he holds the lower speed for a moment, so the hit is felt.
      slope(s, c, dt, k)
    }
    s.x = Math.min(c.end, s.x + s.speed * dt)
    if (checkWalls(s, c, oldX, out, k)) return out
    if (oldX < c.ramp.lip && s.x >= c.ramp.lip) {
      // Off the lip: the ramp always launches him forward, big or small by his speed.
      const lip = s.lipTap
      s.x = c.ramp.lip
      s.y = c.ground(c.ramp.lip)!
      s.mode = 'air'
      s.speed *= k.rampCarry
      s.vy = launchLift(s.speed, lip, k)
      s.airTime = 0
      s.fromRamp = true
      s.lipTap = false
      out.push({ type: 'launch', lip })
      return out
    }
    const g = c.ground(s.x)
    if (g === null) {
      s.mode = 'air'
      s.vy = 0
      s.airTime = k.trickDelay
    } else if (g < s.y - 3) {
      // Skied off a ledge (the back of a wall): he drops down to the slope.
      s.mode = 'air'
      s.vy = 0
      s.airTime = 0
    } else s.y = g
    checkBumps(s, c, k, out)
    checkGate(s, c, oldX, out)
    return out
  }

  // In the air. Over a downhill the hill can still bring his forward speed back up after a hit (so a
  // child who hops all the time recovers too) and never slows him; over an uphill he loses speed in the
  // air just as on the snow. Hop height never depends on it. Off the ramp his forward speed is fixed.
  s.airTime += dt
  const climbing = s.wall !== null && s.y < (c.walls.find((w) => w.id === s.wall)?.top ?? -Infinity) + 1
  if (s.wall !== null && !climbing) s.wall = null
  if (!s.fromRamp && s.slow <= 0 && !climbing) {
    const before = s.speed
    slope(s, c, dt, k)
    if (c.grade(s.x) >= 0) s.speed = Math.max(before, s.speed)
  }
  // Climbing out over a wall: straight up until he clears its top, then on.
  if (!climbing) s.x += s.speed * dt
  s.y += s.vy * dt - 0.5 * k.gravity * dt * dt
  s.vy -= k.gravity * dt

  // Hopped just before the ramp and passing its lip in the air: the ordinary ramp launch, no lip bonus.
  if (!s.fromRamp && oldX < c.ramp.lip && s.x >= c.ramp.lip) {
    s.speed *= k.rampCarry
    s.vy = Math.max(s.vy, launchLift(s.speed, false, k))
    s.fromRamp = true
    s.lipTap = false
    s.airTime = 0
    out.push({ type: 'launch', lip: false })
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
  if (!climbing && checkWalls(s, c, oldX, out, k)) return out
  checkGate(s, c, oldX, out)

  const g = c.ground(s.x)
  if (g !== null && s.y <= g && s.vy <= 0) {
    const hard = s.fromRamp
    const farIce = s.fromRamp && s.x >= c.gap.end
    s.y = g
    s.vy = 0
    s.mode = 'ski'
    s.fromRamp = false
    s.trick = -1
    out.push({ type: 'land', hard })
    if (farIce) out.push({ type: 'cleared' })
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
  /** Seconds from the start to the finish gate (or to the splash). */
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
 * Ride the course with a tap policy until he finishes or splashes (no restart). Shared by the tests and
 * by any later level generator, so "the simulator says this clears" uses the same knobs as the game.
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
  let maxBackStep = 0
  let minSpeed = Infinity
  while (s.time < limit) {
    if (policy(s, c)) tap(s, c, k)
    const x = s.x
    const events = step(s, c, dt, k)
    maxBackStep = Math.max(maxBackStep, x - s.x)
    if (s.mode === 'ski') minSpeed = Math.min(minSpeed, s.speed)
    for (const e of events) {
      if (e.type === 'bump' || e.type === 'wall') hits.push(e.id)
      if (e.type === 'launch') lipSpeed = s.speed
      if (e.type === 'land' && e.hard) landX = s.x
      if (e.type === 'splash') return { outcome: 'splash', time: s.time, hits, lipSpeed, landX, maxBackStep, minSpeed }
      if (e.type === 'won') return { outcome: 'won', time: s.time, hits, lipSpeed, landX, maxBackStep, minSpeed }
    }
  }
  return { outcome: 'timeout', time: s.time, hits, lipSpeed, landX, maxBackStep, minSpeed }
}

/**
 * Tap policy: hop each bump and the wall cleanly. A bump or the wall: a tap so he is near the top of the
 * hop over it. A long bump: a tap just before its hit zone, so the whole hop covers it. Never a lip tap.
 */
export function cleanLine(k: Knobs = KNOBS): (s: SkiState, c: Course) => boolean {
  const apex = hopSpeed(k) / k.gravity
  const rise = 0.12
  return (s, c) => {
    if (s.mode === 'stuck') return true
    if (s.mode !== 'ski' || (s.x >= c.ramp.start && s.x < c.ramp.lip)) return false
    const leads = [
      ...c.bumps
        .filter((b) => !s.passed.includes(b.id))
        .map((b) => (b.kind === 'long bump' ? b.x - b.width / 2 + k.bumpHitInset - s.x - s.speed * rise : b.x - s.x - s.speed * apex)),
      ...c.walls.filter((w) => !s.passed.includes(w.id)).map((w) => w.x - s.x - s.speed * apex),
    ]
    const next = Math.min(...leads.filter((d) => d > -s.speed * 0.1))
    return Number.isFinite(next) && next <= 0
  }
}

/** Tap policy: hop only the given bumps and walls cleanly; ski into everything else; tap when stuck. */
export function hopOnly(ids: string[], k: Knobs = KNOBS): (s: SkiState, c: Course) => boolean {
  const clean = cleanLine(k)
  return (s, c) => {
    if (s.mode === 'stuck') return true
    if (s.mode !== 'ski') return false
    const next = [...c.bumps.map((b) => ({ id: b.id, x: b.x - b.width / 2 })), ...c.walls.map((w) => ({ id: w.id, x: w.x }))]
      .filter((o) => !s.passed.includes(o.id))
      .sort((a, b) => a.x - b.x)[0]
    return !!next && ids.includes(next.id) && clean(s, c)
  }
}

/** Tap policy: never hop anything, but tap when stopped against a wall, so the run goes on. */
export function onlyAtWalls(): (s: SkiState) => boolean {
  return (s) => s.mode === 'stuck'
}
