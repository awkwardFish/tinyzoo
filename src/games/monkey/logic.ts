export const LEVEL_COUNT = 6
export const MAX_STRIKES = 3
export const BOSS_TAPS = 5

export const COLORS = ['red', 'blue', 'yellow', 'green', 'orange', 'purple'] as const
export type BalloonColor = (typeof COLORS)[number]

/** Shape targets. Round balloons stay on color levels, where shape is not the rule. */
export const SHAPES = ['heart', 'star', 'moon', 'triangle'] as const
export type BalloonShape = (typeof SHAPES)[number] | 'circle'

export type Treat = 'none' | 'confetti' | 'bird' | 'banana' | 'gold'

export interface Target {
  /** Exactly one rule, except `both` on level 4. */
  mode: 'any' | 'color' | 'shape' | 'both'
  /** The color that matters. Null when color is not part of the rule. */
  color: BalloonColor | null
  /** The shape that matters. Null when shape is not part of the rule. */
  shape: BalloonShape | null
  /** Every balloon uses this color when the rule ignores color. */
  uniform: BalloonColor | null
  goal: number
  /** Level 6 speaks a number: "Pop 3 blue balloons!" */
  count: boolean
}

/** Shared balloon color on shape-only levels, so color is not a clue. */
export const SHAPE_INK: BalloonColor = 'blue'

export interface LevelSpec {
  level: number
  strikes: boolean
  drift: boolean
  boss: boolean
  speed: number
  spawn: number
  cap: number
}

/**
 * Speed is screen-heights per second, so a balloon takes the same time to
 * cross any viewport. Caps stay at 3–4 so the bigger balloons have room.
 */
export const LEVELS: readonly LevelSpec[] = [
  { level: 1, strikes: false, drift: false, boss: false, speed: 1 / 7.5, spawn: 1.9, cap: 3 },
  { level: 2, strikes: true, drift: false, boss: false, speed: 1 / 7.5, spawn: 1.9, cap: 3 },
  { level: 3, strikes: true, drift: false, boss: false, speed: 1 / 6, spawn: 1.4, cap: 4 },
  { level: 4, strikes: true, drift: false, boss: false, speed: 1 / 5, spawn: 1.1, cap: 4 },
  { level: 5, strikes: true, drift: true, boss: false, speed: 1 / 4.25, spawn: 1.1, cap: 4 },
  { level: 6, strikes: true, drift: false, boss: true, speed: 1 / 4.25, spawn: 1.1, cap: 4 },
]

/** How long a missed balloon stops rising so the shake can be seen. */
export const MISS_HOLD = 0.7

export interface Balloon {
  id: number
  color: BalloonColor
  shape: BalloonShape
  treat: Treat
  boss: boolean
  taps: number
  x: number
  y: number
  vx: number
  speed: number
  sway: number
  phase: number
  scale: number
  alive: boolean
  /** Seconds left to pause the rise after a miss. */
  hold: number
  /** Horizontal slot. A slot stays empty until the last balloon has risen clear. */
  lane: number
  /** Lane center this balloon stays near. */
  home: number
  /** Stays in the middle of the field so a target is always on screen. */
  anchor: boolean
  /** One of the first matches: rises slower and glows until it is popped. */
  guide?: boolean
}

const LANE_CLEAR = 0.36

/** More lanes on a wide field, still three on a phone. */
export function laneCountFor(width: number): number {
  if (width < 520) return 3
  if (width < 800) return 4
  if (width < 1100) return 5
  return 6
}

export function laneCenters(count: number): number[] {
  const n = Math.max(1, Math.min(6, Math.round(count) || 3))
  if (n === 1) return [0.5]
  const edge = n <= 3 ? 0.22 : 0.1
  return Array.from({ length: n }, (_, index) => edge + ((1 - edge * 2) * index) / (n - 1))
}

export interface RoundState {
  level: number
  target: Target
  balloons: Balloon[]
  popped: number
  strikes: number
  combo: number
  nextId: number
  spawnIn: number
  won: boolean
  retry: boolean
  /** Collecting is done and the giant balloon should appear. */
  boss: boolean
  time: number
  /** Spawns since the last target. At 1, the next balloon must match. */
  sinceMatch: number
  /** How many lanes this round is using. */
  laneCount: number
  /** Seconds since a matching balloon was on screen. */
  unseen: number
  /**
   * Targets that floated off the top. Not a strike: a slow tap is never
   * punished. The view waves goodbye, and more matches keep spawning.
   */
  farewells: number
}

export type PopResult =
  | { type: 'none' }
  | { type: 'correct'; treat: Treat; combo: number; done: boolean }
  | { type: 'wrong'; strikes: number; retry: boolean; gentle: boolean }
  | { type: 'boss'; taps: number; done: boolean }

const TREATS: Treat[] = ['confetti', 'bird', 'banana']

export function specFor(level: number): LevelSpec {
  return LEVELS[level - 1] ?? LEVELS[0]!
}

export function shapeWord(shape: BalloonShape, plural = false): string {
  if (shape === 'heart') return plural ? 'hearts' : 'heart'
  if (shape === 'star') return plural ? 'stars' : 'star'
  if (shape === 'moon') return plural ? 'moons' : 'moon'
  if (shape === 'triangle') return plural ? 'triangles' : 'triangle'
  return plural ? 'circles' : 'circle'
}

export function themeLine(target: Target): string {
  if (target.mode === 'shape') return 'Shapes!'
  if (target.mode === 'both') return 'Colors and shapes!'
  if (target.mode === 'color') return 'Colors!'
  return 'Balloons!'
}

export function promptLine(target: Target): string {
  if (target.mode === 'any') return 'Pop the balloons!'
  if (target.mode === 'shape' && target.shape) return `Pop the ${shapeWord(target.shape, true)}!`
  if (target.mode === 'both' && target.color && target.shape) {
    return `Pop the ${target.color} ${shapeWord(target.shape, true)}!`
  }
  if (target.color && target.count) return `Pop ${target.goal} ${target.color} balloons!`
  if (target.color) return `Pop the ${target.color} balloons!`
  return 'Pop the balloons!'
}

export function oopsLine(target: Target): string {
  if (target.mode === 'shape' && target.shape) return `Try the ${shapeWord(target.shape, true)}!`
  if (target.mode === 'both' && target.color && target.shape) {
    return `Try the ${target.color} ${shapeWord(target.shape, true)}!`
  }
  if (target.color) return `Try the ${target.color} ones!`
  return 'Try another one!'
}

/** True only when the balloon satisfies the level rule. Gold and surprises do not bypass it. */
export function matches(balloon: Balloon, target: Target): boolean {
  if (balloon.boss) return false
  if (target.mode === 'any') return true
  if (target.mode === 'color') return balloon.color === target.color
  if (target.mode === 'shape') return balloon.shape === target.shape
  return balloon.color === target.color && balloon.shape === target.shape
}

function pick<T>(items: readonly T[], rng: () => number): T {
  const index = Math.min(items.length - 1, Math.floor(rng() * items.length))
  return items[index]!
}

export function makeTarget(level: number, rng: () => number): Target {
  const color = pick(COLORS, rng)
  const shape = pick(SHAPES, rng)
  if (level <= 1) return { mode: 'any', color: null, shape: null, uniform: null, goal: 5, count: false }
  if (level === 2) return { mode: 'color', color, shape: null, uniform: null, goal: 6, count: false }
  if (level === 3) return { mode: 'shape', color: null, shape, uniform: SHAPE_INK, goal: 6, count: false }
  if (level === 4) return { mode: 'both', color, shape, uniform: null, goal: 6, count: false }
  if (level === 5) {
    if (rng() < 0.5) return { mode: 'color', color, shape: null, uniform: null, goal: 8, count: false }
    return { mode: 'shape', color: null, shape, uniform: SHAPE_INK, goal: 8, count: false }
  }
  return { mode: 'color', color, shape: null, uniform: null, goal: 3, count: true }
}

export function createRound(level: number, rng: () => number, keep?: Target): RoundState {
  const safe = Math.min(LEVEL_COUNT, Math.max(1, level))
  return {
    level: safe,
    target: keep ?? makeTarget(safe, rng),
    balloons: [],
    popped: 0,
    strikes: 0,
    combo: 0,
    nextId: 1,
    spawnIn: 0,
    won: false,
    retry: false,
    boss: false,
    time: 0,
    sinceMatch: 0,
    laneCount: 3,
    unseen: 0,
    farewells: 0,
  }
}

function pairFor(
  target: Target,
  wantMatch: boolean,
  rng: () => number,
  salt = 0,
): { color: BalloonColor; shape: BalloonShape } {
  if (target.mode === 'any') return { color: pick(COLORS, rng), shape: 'circle' }
  if (wantMatch) {
    if (target.mode === 'color') return { color: target.color ?? 'red', shape: 'circle' }
    if (target.mode === 'shape') return { color: target.uniform ?? SHAPE_INK, shape: target.shape ?? 'circle' }
    return { color: target.color ?? 'red', shape: target.shape ?? 'heart' }
  }
  if (target.mode === 'color') {
    const colors = COLORS.filter((item) => item !== target.color)
    return { color: colors[Math.abs(salt) % colors.length] ?? 'blue', shape: 'circle' }
  }
  if (target.mode === 'shape') {
    const shapes = SHAPES.filter((item) => item !== target.shape)
    return { color: target.uniform ?? SHAPE_INK, shape: shapes[Math.abs(salt) % shapes.length] ?? 'star' }
  }
  // Combined level: every decoy shares exactly one attribute, and the other shapes all appear.
  const shapes = SHAPES.filter((item) => item !== target.shape)
  const colors = COLORS.filter((item) => item !== target.color)
  if (salt % 2 === 0) {
    return { color: target.color ?? 'red', shape: shapes[Math.abs(salt) % shapes.length] ?? 'star' }
  }
  return { color: colors[Math.abs(salt) % colors.length] ?? 'blue', shape: target.shape ?? 'heart' }
}

function laneBlocked(balloons: readonly Balloon[], lane: number): boolean {
  return balloons.some(
    (balloon) =>
      balloon.alive && !balloon.boss && balloon.lane === lane && (balloon.anchor || balloon.y > 1.2 - LANE_CLEAR),
  )
}

function centersFor(state: RoundState): number[] {
  return laneCenters(state.laneCount || 3)
}

function spawnGap(level: number, rng: () => number): number {
  if (level <= 2) return 1.6 + rng() * 0.6
  if (level === 3) return 1.3 + rng() * 0.2
  return 1.0 + rng() * 0.2
}

function makeBalloon(state: RoundState, id: number, rng: () => number, spec: LevelSpec): Balloon | null {
  const centers = centersFor(state)
  const open = centers.map((_, index) => index).filter((lane) => !laneBlocked(state.balloons, lane))
  if (open.length === 0) return null
  const lane = pick(open, rng)
  const center = centers[lane] ?? 0.5
  const target = state.target
  const hasTarget = state.balloons.some((balloon) => balloon.alive && matches(balloon, target))
  const wantMatch = target.mode === 'any' || !hasTarget || state.sinceMatch >= 1
  const pair = pairFor(target, wantMatch, rng, id)
  const treatRoll = rng()
  let treat: Treat = 'none'
  if (treatRoll < 0.07) treat = 'gold'
  else if (treatRoll < 0.2) treat = pick(TREATS, rng)
  const guides = state.balloons.filter((item) => item.guide).length
  const guide = wantMatch && guides < 2
  return {
    id,
    color: pair.color,
    shape: pair.shape,
    treat,
    boss: false,
    taps: 0,
    x: center + (rng() - 0.5) * 0.012,
    y: 1.12,
    vx: spec.drift ? (rng() - 0.5) * 0.04 : 0,
    speed: spec.speed * (guide ? 0.68 : 1) * (0.88 + rng() * 0.24),
    sway: 0.035,
    phase: rng() * Math.PI * 2,
    scale: 0.94 + rng() * 0.1,
    alive: true,
    hold: 0,
    lane,
    home: center,
    anchor: false,
    guide,
  }
}

function makeBoss(state: RoundState): Balloon {
  return {
    id: state.nextId,
    color: state.target.color ?? 'yellow',
    shape: 'circle',
    treat: 'none',
    boss: true,
    taps: 0,
    x: 0.5,
    y: 0.48,
    vx: 0,
    speed: 0,
    sway: 0.06,
    phase: 0,
    scale: 2.35,
    alive: true,
    hold: 0,
    lane: 1,
    home: 0.5,
    anchor: false,
  }
}

function move(balloon: Balloon, dt: number): Balloon {
  const hold = Math.max(0, (balloon.hold || 0) - dt)
  if (balloon.anchor) {
    const phase = balloon.phase + dt
    const home = balloon.home ?? 0.5
    return {
      ...balloon,
      hold: 0,
      phase,
      x: home + Math.sin(phase * 0.6) * 0.02,
      y: balloon.y - 0.055 * dt,
    }
  }
  if (balloon.boss) {
    const phase = balloon.phase + dt
    return {
      ...balloon,
      hold,
      phase,
      x: 0.5 + Math.sin(phase * 0.8) * 0.14,
      y: 0.46 + Math.sin(phase * 1.3) * 0.03,
    }
  }
  if (hold > 0) return { ...balloon, hold }
  const center = balloon.home ?? balloon.x
  let x = balloon.x + balloon.vx * dt
  x = Math.min(center + 0.012, Math.max(center - 0.012, x))
  return {
    ...balloon,
    hold: 0,
    x,
    y: balloon.y - balloon.speed * dt,
    phase: balloon.phase + dt,
  }
}

/**
 * Three balloons already spread up the field, as if they lifted off just
 * before the round began. Later balloons still rise in from below.
 */
export function seedFlight(state: RoundState): RoundState {
  if (state.balloons.length > 0 || state.won || state.boss) return state
  const spec = specFor(state.level)
  const centers = laneCenters(3)
  const heights = [0.34, 0.56, 0.78]
  const lanes = [1, 0, 2]
  const balloons: Balloon[] = []
  let nextId = state.nextId
  for (let i = 0; i < 3; i++) {
    const wantMatch = state.target.mode === 'any' || i !== 1
    const pair = pairFor(state.target, wantMatch, () => 0.3 + i * 0.22, nextId)
    const lane = lanes[i] ?? 1
    const home = centers[lane] ?? 0.5
    balloons.push({
      id: nextId,
      color: pair.color,
      shape: pair.shape,
      treat: 'none',
      boss: false,
      taps: 0,
      x: home,
      y: heights[i] ?? 0.5,
      vx: 0,
      speed: spec.speed * (i === 2 ? 0.75 : 0.92),
      sway: 0.035,
      phase: i * 1.8,
      scale: 0.96 + i * 0.03,
      alive: true,
      hold: 0,
      lane,
      home,
      anchor: false,
      guide: i === 2 && wantMatch,
    })
    nextId += 1
  }
  return { ...state, balloons, nextId, sinceMatch: 0, spawnIn: 1.5, laneCount: 3 }
}

/**
 * Keep a match in the lower half, rising up from below the screen.
 * The next one is requested once the current match climbs past mid-field,
 * so a child always has a balloon to tap and nothing is parked in mid-air.
 */
export function ensureAnchor(state: RoundState): RoundState {
  if (state.won || state.retry || state.boss) return state
  const low = state.balloons.some(
    (balloon) =>
      balloon.alive && !balloon.boss && matches(balloon, state.target) && balloon.y > 0.92 && balloon.y < 1.25,
  )
  if (low) return state
  return { ...state, spawnIn: 0, sinceMatch: Math.max(state.sinceMatch, 2) }
}

/** Keep one miss rising from below on rule levels, without parking it in mid-air. */
export function ensureDecoy(state: RoundState): RoundState {
  if (state.won || state.retry || state.boss || state.target.mode === 'any') return state
  const hasDecoy = state.balloons.some(
    (balloon) => balloon.alive && !balloon.boss && !matches(balloon, state.target) && balloon.y > 0.62 && balloon.y < 1.15,
  )
  const hasMatch = state.balloons.some(
    (balloon) => balloon.alive && !balloon.boss && matches(balloon, state.target) && balloon.y > 0.45 && balloon.y < 1.2,
  )
  if (hasDecoy || !hasMatch) return state
  return { ...state, spawnIn: 0, sinceMatch: 0 }
}

/** Below this, the balloon has cleared the top of the screen. */
const EXIT_Y = -0.28

export function tick(state: RoundState, dt: number, rng: () => number, laneCount = state.laneCount || 3): RoundState {
  const playing = { ...state, laneCount }
  let farewells = playing.farewells ?? 0
  let balloons = playing.balloons
    .map((balloon) => move(balloon, dt))
    .filter((balloon) => {
      if (!balloon.alive) return false
      if (balloon.boss || balloon.y > EXIT_Y) return true
      if (matches(balloon, playing.target)) farewells += 1
      return false
    })
  const time = playing.time + dt
  const visible = balloons.some(
    (balloon) => balloon.alive && !balloon.boss && matches(balloon, playing.target) && balloon.y >= 0.18 && balloon.y <= 0.82,
  )
  const covered = balloons.some(
    (balloon) => balloon.alive && !balloon.boss && matches(balloon, playing.target) && balloon.y > 0.12,
  )
  const unseen = visible ? 0 : playing.unseen + dt
  if (playing.won || playing.retry) return { ...playing, balloons, time, unseen, farewells }

  if (playing.boss) {
    if (!balloons.some((balloon) => balloon.boss)) {
      balloons = [makeBoss(playing)]
      return { ...playing, balloons, nextId: playing.nextId + 1, time, unseen, farewells }
    }
    return { ...playing, balloons, time, unseen, farewells }
  }

  const spec = specFor(playing.level)
  let spawnIn = covered ? playing.spawnIn - dt : Math.min(0.3, playing.spawnIn - dt)
  let nextId = playing.nextId
  const sinceMatch = covered ? playing.sinceMatch : Math.max(playing.sinceMatch, 1)
  const occupying = balloons.filter((balloon) => !balloon.boss && balloon.y > 0.3).length
  if (spawnIn <= 0 && occupying < spec.cap && playing.popped < playing.target.goal) {
    const made = makeBalloon({ ...playing, balloons, sinceMatch, unseen }, nextId, rng, spec)
    if (made) {
      balloons = [...balloons, made]
      nextId += 1
      const matched = matches(made, playing.target)
      return {
        ...playing,
        balloons,
        spawnIn: spawnGap(playing.level, rng),
        nextId,
        time,
        sinceMatch: matched ? 0 : sinceMatch + 1,
        unseen: matched ? 0 : unseen,
        farewells,
      }
    }
    spawnIn = 0.25
  }
  return { ...playing, balloons, spawnIn, nextId, time, unseen, sinceMatch, farewells }
}

export function starsFor(state: RoundState): 1 | 2 | 3 {
  if (!specFor(state.level).strikes || state.strikes <= 0) return 3
  if (state.strikes === 1) return 2
  return 1
}

export function popBalloon(state: RoundState, id: number): { state: RoundState; result: PopResult } {
  if (state.won || state.retry) return { state, result: { type: 'none' } }
  const balloon = state.balloons.find((item) => item.id === id && item.alive)
  if (!balloon) return { state, result: { type: 'none' } }

  if (balloon.boss) {
    const taps = balloon.taps + 1
    const done = taps >= BOSS_TAPS
    const balloons = done
      ? state.balloons.filter((item) => item.id !== id)
      : state.balloons.map((item) => (item.id === id ? { ...item, taps, scale: 2.35 + taps * 0.16 } : item))
    return {
      state: { ...state, balloons, won: done, combo: state.combo + 1 },
      result: { type: 'boss', taps, done },
    }
  }

  if (!matches(balloon, state.target)) {
    const gentle = !specFor(state.level).strikes
    const strikes = gentle ? state.strikes : state.strikes + 1
    const retry = !gentle && strikes >= MAX_STRIKES
    const balloons = state.balloons.map((item) => (item.id === id ? { ...item, hold: MISS_HOLD } : item))
    return {
      state: { ...state, balloons, strikes, combo: 0, retry },
      result: { type: 'wrong', strikes, retry, gentle },
    }
  }

  const popped = state.popped + 1
  const combo = state.combo + 1
  const goalMet = popped >= state.target.goal
  const boss = goalMet && specFor(state.level).boss
  const done = goalMet && !boss
  const balloons = boss ? [] : state.balloons.filter((item) => item.id !== id)
  const next = { ...state, balloons, popped, combo, won: done, boss }
  return { state: next, result: { type: 'correct', treat: balloon.treat, combo, done } }
}

/** The hand stays away until the child has been quiet for about four seconds. */
export function shouldHint(_level: number, msSinceCorrect: number): boolean {
  return msSinceCorrect >= 4000
}

/** Lowest on-screen matching balloon, or the giant one when it is up. Never a decoy. */
export function hintId(state: RoundState): number | null {
  if (state.won || state.retry) return null
  const boss = state.balloons.find((balloon) => balloon.boss && balloon.alive && balloon.y > 0.05 && balloon.y < 0.92)
  if (boss) return boss.id
  let best: Balloon | null = null
  for (const balloon of state.balloons) {
    if (!balloon.alive || balloon.y < 0.18 || balloon.y > 0.82) continue
    if (!matches(balloon, state.target)) continue
    if (!best || balloon.y > best.y) best = balloon
  }
  return best?.id ?? null
}
