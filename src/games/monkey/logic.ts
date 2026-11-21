export const LEVEL_COUNT = 6
export const MAX_STRIKES = 3
export const BOSS_TAPS = 5

export const COLORS = ['red', 'blue', 'yellow', 'green', 'orange', 'purple'] as const
export type BalloonColor = (typeof COLORS)[number]

export const SHAPES = ['circle', 'star', 'heart'] as const
export type BalloonShape = (typeof SHAPES)[number]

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
  { level: 2, strikes: false, drift: false, boss: false, speed: 1 / 7.5, spawn: 1.9, cap: 3 },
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
}

/** Three columns, far enough apart that a full-size balloon never touches its neighbor. */
export const LANES = [0.18, 0.5, 0.82] as const
const LANE_CLEAR = 0.36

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
  return plural ? 'circles' : 'circle'
}

function capital(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1)
}

export function promptLine(target: Target): string {
  if (target.mode === 'any') return 'Pop all the balloons!'
  if (target.mode === 'shape' && target.shape) return `Pop the ${shapeWord(target.shape, true)}!`
  if (target.mode === 'both' && target.color && target.shape) {
    return `${capital(target.color)} ${shapeWord(target.shape, true)}!`
  }
  if (target.color && target.count) return `Pop ${target.goal} ${target.color} balloons!`
  if (target.color) return `Only ${capital(target.color)}!`
  return 'Pop all the balloons!'
}

export function oopsLine(target: Target): string {
  if (target.mode === 'shape' && target.shape) return `Oops, find the ${shapeWord(target.shape)}!`
  if (target.mode === 'both' && target.color && target.shape) {
    return `Oops, find the ${target.color} ${shapeWord(target.shape)}!`
  }
  if (target.color) return `Oops, find the ${target.color} one!`
  return 'Oops, try another one!'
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
  }
}

function pairFor(target: Target, wantMatch: boolean, rng: () => number): { color: BalloonColor; shape: BalloonShape } {
  if (target.mode === 'any') return { color: pick(COLORS, rng), shape: 'circle' }
  if (wantMatch) {
    if (target.mode === 'color') return { color: target.color ?? 'red', shape: 'circle' }
    if (target.mode === 'shape') return { color: target.uniform ?? SHAPE_INK, shape: target.shape ?? 'circle' }
    return { color: target.color ?? 'red', shape: target.shape ?? 'heart' }
  }
  if (target.mode === 'color') {
    return { color: pick(COLORS.filter((item) => item !== target.color), rng), shape: 'circle' }
  }
  if (target.mode === 'shape') {
    return {
      color: target.uniform ?? SHAPE_INK,
      shape: pick(SHAPES.filter((item) => item !== target.shape), rng),
    }
  }
  // Combined level: every decoy shares exactly one attribute.
  if (rng() < 0.5) {
    return { color: target.color ?? 'red', shape: pick(SHAPES.filter((item) => item !== target.shape), rng) }
  }
  return { color: pick(COLORS.filter((item) => item !== target.color), rng), shape: target.shape ?? 'heart' }
}

function laneBlocked(balloons: readonly Balloon[], lane: number): boolean {
  return balloons.some((balloon) => balloon.alive && !balloon.boss && balloon.lane === lane && balloon.y > 1.2 - LANE_CLEAR)
}

function spawnGap(level: number, rng: () => number): number {
  if (level <= 2) return 1.6 + rng() * 0.6
  if (level === 3) return 1.3 + rng() * 0.2
  return 1.0 + rng() * 0.2
}

function makeBalloon(state: RoundState, id: number, rng: () => number, spec: LevelSpec): Balloon | null {
  const open = LANES.map((_, index) => index).filter((lane) => !laneBlocked(state.balloons, lane))
  if (open.length === 0) return null
  const lane = pick(open, rng)
  const center = LANES[lane] ?? 0.5
  const target = state.target
  const hasTarget = state.balloons.some((balloon) => balloon.alive && matches(balloon, target))
  const wantMatch = target.mode === 'any' || !hasTarget || state.sinceMatch >= 1
  const pair = pairFor(target, wantMatch, rng)
  const treatRoll = rng()
  let treat: Treat = 'none'
  if (treatRoll < 0.07) treat = 'gold'
  else if (treatRoll < 0.2) treat = pick(TREATS, rng)
  return {
    id,
    color: pair.color,
    shape: pair.shape,
    treat,
    boss: false,
    taps: 0,
    x: center + (rng() - 0.5) * 0.012,
    y: 1.22,
    vx: spec.drift ? (rng() - 0.5) * 0.04 : 0,
    speed: spec.speed * (0.97 + rng() * 0.06),
    sway: 0.004,
    phase: rng() * Math.PI * 2,
    scale: 0.92 + rng() * 0.16,
    alive: true,
    hold: 0,
    lane,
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
  }
}

function move(balloon: Balloon, dt: number): Balloon {
  const hold = Math.max(0, (balloon.hold || 0) - dt)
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
  const center = LANES[balloon.lane] ?? balloon.x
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

export function tick(state: RoundState, dt: number, rng: () => number): RoundState {
  let balloons = state.balloons
    .map((balloon) => move(balloon, dt))
    .filter((balloon) => balloon.alive && (balloon.boss || balloon.y > -0.35))
  const time = state.time + dt
  if (state.won || state.retry) return { ...state, balloons, time }

  if (state.boss) {
    if (!balloons.some((balloon) => balloon.boss)) {
      balloons = [makeBoss(state)]
      return { ...state, balloons, nextId: state.nextId + 1, time }
    }
    return { ...state, balloons, time }
  }

  const spec = specFor(state.level)
  let spawnIn = state.spawnIn - dt
  let nextId = state.nextId
  if (spawnIn <= 0 && balloons.length < spec.cap && state.popped < state.target.goal) {
    const made = makeBalloon({ ...state, balloons }, nextId, rng, spec)
    if (made) {
      balloons = [...balloons, made]
      nextId += 1
      const matched = matches(made, state.target)
      return {
        ...state,
        balloons,
        spawnIn: spawnGap(state.level, rng),
        nextId,
        time,
        sinceMatch: matched ? 0 : state.sinceMatch + 1,
      }
    }
    spawnIn = 0.25
  }
  return { ...state, balloons, spawnIn, nextId, time }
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

/** Learning levels always hint. Later levels hint only after a quiet stretch with no correct pop. */
export function shouldHint(level: number, msSinceCorrect: number): boolean {
  if (level <= 2) return true
  return msSinceCorrect >= 5000
}

/** Lowest on-screen matching balloon, or the giant one when it is up. Never a decoy. */
export function hintId(state: RoundState): number | null {
  if (state.won || state.retry) return null
  const boss = state.balloons.find((balloon) => balloon.boss && balloon.alive && balloon.y > 0.05 && balloon.y < 0.92)
  if (boss) return boss.id
  let best: Balloon | null = null
  for (const balloon of state.balloons) {
    if (!balloon.alive || balloon.y < 0.2 || balloon.y > 0.8) continue
    if (!matches(balloon, state.target)) continue
    if (!best || balloon.y > best.y) best = balloon
  }
  return best?.id ?? null
}
