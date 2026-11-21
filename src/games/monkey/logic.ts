export const LEVEL_COUNT = 6
export const MAX_STRIKES = 3
export const BOSS_TAPS = 5

export const COLORS = ['red', 'blue', 'yellow', 'green', 'orange', 'purple'] as const
export type BalloonColor = (typeof COLORS)[number]

export const SHAPES = ['circle', 'star', 'heart'] as const
export type BalloonShape = (typeof SHAPES)[number]

export type Treat = 'none' | 'confetti' | 'bird' | 'banana' | 'gold'

export interface Target {
  mode: 'any' | 'color' | 'shape' | 'both'
  color: BalloonColor | null
  shape: BalloonShape | null
  goal: number
  /** Level 6 speaks a number: "Pop 3 blue balloons!" */
  count: boolean
}

export interface LevelSpec {
  level: number
  strikes: boolean
  drift: boolean
  boss: boolean
  speed: number
  spawn: number
  cap: number
}

/** Tuned so a 3-year-old can finish 1–2 and a 5-year-old works at 5–6. */
export const LEVELS: readonly LevelSpec[] = [
  { level: 1, strikes: false, drift: false, boss: false, speed: 0.18, spawn: 0.9, cap: 4 },
  { level: 2, strikes: false, drift: false, boss: false, speed: 0.2, spawn: 0.82, cap: 4 },
  { level: 3, strikes: true, drift: false, boss: false, speed: 0.24, spawn: 0.78, cap: 4 },
  { level: 4, strikes: true, drift: false, boss: false, speed: 0.26, spawn: 0.72, cap: 4 },
  { level: 5, strikes: true, drift: true, boss: false, speed: 0.38, spawn: 0.52, cap: 5 },
  { level: 6, strikes: true, drift: false, boss: true, speed: 0.28, spawn: 0.78, cap: 4 },
]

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
}

export type PopResult =
  | { type: 'none' }
  | { type: 'correct'; treat: Treat; combo: number; done: boolean }
  | { type: 'gold'; combo: number; done: boolean }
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
  if (target.mode === 'shape' && target.shape) return `Oops, find the ${shapeWord(target.shape)}!`
  if (target.mode === 'both' && target.color && target.shape) {
    return `Oops, find the ${target.color} ${shapeWord(target.shape)}!`
  }
  if (target.color) return `Oops, find the ${target.color} one!`
  return 'Oops, try another one!'
}

export function matches(balloon: Balloon, target: Target): boolean {
  if (balloon.treat === 'gold' || balloon.boss) return true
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
  if (level <= 1) return { mode: 'any', color: null, shape: null, goal: 5, count: false }
  if (level === 2) return { mode: 'color', color, shape: null, goal: 6, count: false }
  if (level === 3) return { mode: 'shape', color: null, shape, goal: 6, count: false }
  if (level === 4) return { mode: 'both', color, shape, goal: 6, count: false }
  if (level === 5) {
    if (rng() < 0.5) return { mode: 'color', color, shape: null, goal: 8, count: false }
    return { mode: 'shape', color: null, shape, goal: 8, count: false }
  }
  return { mode: 'color', color, shape: 'circle', goal: 3, count: true }
}

export function createRound(level: number, rng: () => number): RoundState {
  const safe = Math.min(LEVEL_COUNT, Math.max(1, level))
  return {
    level: safe,
    target: makeTarget(safe, rng),
    balloons: [],
    popped: 0,
    strikes: 0,
    combo: 0,
    nextId: 1,
    spawnIn: 0.2,
    won: false,
    retry: false,
    boss: false,
    time: 0,
  }
}

function makeBalloon(state: RoundState, id: number, rng: () => number, spec: LevelSpec): Balloon {
  const target = state.target
  const wantMatch = rng() < (state.level <= 2 ? 0.55 : 0.42)
  let color: BalloonColor = pick(COLORS, rng)
  let shape: BalloonShape = state.level <= 2 || state.level === 6 ? 'circle' : pick(SHAPES, rng)
  if (wantMatch && target.mode !== 'any') {
    if (target.color) color = target.color
    if (target.shape) shape = target.shape
    if (target.mode === 'color') shape = state.level === 6 ? 'circle' : pick(SHAPES, rng)
    if (target.mode === 'shape' && target.shape) shape = target.shape
  } else if (target.mode === 'color' && color === target.color && rng() < 0.7) {
    color = pick(COLORS.filter((item) => item !== target.color), rng)
  } else if (target.mode === 'shape' && shape === target.shape && rng() < 0.7) {
    shape = pick(SHAPES.filter((item) => item !== target.shape), rng)
  } else if (target.mode === 'both' && target.color && target.shape && color === target.color && shape === target.shape) {
    if (rng() < 0.5) color = pick(COLORS.filter((item) => item !== target.color), rng)
    else shape = pick(SHAPES.filter((item) => item !== target.shape), rng)
  }
  const treatRoll = rng()
  let treat: Treat = 'none'
  if (treatRoll < 0.08) treat = 'gold'
  else if (treatRoll < 0.26) treat = pick(TREATS, rng)
  const drift = spec.drift ? (rng() - 0.5) * 0.28 : 0
  return {
    id,
    color,
    shape,
    treat,
    boss: false,
    taps: 0,
    x: 0.14 + rng() * 0.72,
    y: 1.12,
    vx: drift,
    speed: spec.speed + rng() * 0.08,
    sway: 0.02 + rng() * 0.02,
    phase: rng() * Math.PI * 2,
    scale: 0.84 + rng() * 0.32,
    alive: true,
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
  }
}

function move(balloon: Balloon, dt: number): Balloon {
  if (balloon.boss) {
    const phase = balloon.phase + dt
    return {
      ...balloon,
      phase,
      x: 0.5 + Math.sin(phase * 0.8) * 0.14,
      y: 0.46 + Math.sin(phase * 1.3) * 0.03,
    }
  }
  let x = balloon.x + balloon.vx * dt
  if (x < 0.1 || x > 0.9) x = Math.min(0.9, Math.max(0.1, x))
  return {
    ...balloon,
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
    balloons = [...balloons, makeBalloon(state, nextId, rng, spec)]
    nextId += 1
    spawnIn = spec.spawn + rng() * 0.3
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
    return {
      state: {
        ...state,
        balloons: state.balloons.filter((item) => item.id !== id),
        strikes,
        combo: 0,
        retry,
      },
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
  if (balloon.treat === 'gold') return { state: next, result: { type: 'gold', combo, done } }
  return { state: next, result: { type: 'correct', treat: balloon.treat, combo, done } }
}

/** Lowest matching balloon, or the giant one when it is up. */
export function hintId(state: RoundState): number | null {
  if (state.won || state.retry) return null
  const boss = state.balloons.find((balloon) => balloon.boss && balloon.alive)
  if (boss) return boss.id
  let best: Balloon | null = null
  for (const balloon of state.balloons) {
    if (!balloon.alive || !matches(balloon, state.target)) continue
    if (!best || balloon.y > best.y) best = balloon
  }
  return best?.id ?? null
}
