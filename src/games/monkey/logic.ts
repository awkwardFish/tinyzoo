import { RISE_STEPS } from './rise.ts'

export const LEVEL_COUNT = 12
export const MAX_STRIKES = 3
export const BOSS_TAPS = 5

export const COLORS = ['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'pink'] as const
export type BalloonColor = (typeof COLORS)[number]

/** Shape targets. Round balloons stay on color levels, where shape is not the rule. */
export const SHAPES = ['heart', 'star', 'moon', 'triangle'] as const
export type BalloonShape = (typeof SHAPES)[number] | 'circle'

export type Treat = 'none' | 'confetti' | 'bird' | 'banana' | 'gold'
export type SceneId = 'jungle' | 'beach' | 'night' | 'snow' | 'candy'
export type BalloonSize = 'small' | 'normal' | 'big'
export type GoldRule = 'off' | 'bonus' | 'required'

export interface Target {
  /** The rule the held balloon is teaching. */
  mode: 'any' | 'color' | 'shape' | 'both' | 'size' | 'gift' | 'count' | 'gold' | 'finale'
  /** The color that matters. Null when color is not part of the rule. */
  color: BalloonColor | null
  /** The shape that matters. Null when shape is not part of the rule. */
  shape: BalloonShape | null
  /** Every balloon uses this color when the rule ignores color. */
  uniform: BalloonColor | null
  goal: number
  /** Speak a number, as in "Pop 3 balloons!" */
  count: boolean
  /** Big or little, when size is the rule. */
  size?: BalloonSize | null
  /** A gift box has to be on the balloon. */
  gift?: boolean
  /** Gold sparkles as a bonus, or the match has to be gold. */
  goldRule?: GoldRule
  scene?: SceneId
  /** Extra spoken sentence, still with no words on screen. */
  whisper?: string
  /** A near miss colour, used as the decoy on the beach look-alike level. */
  near?: BalloonColor | null
  /** Applied once the snow level reaches its swap pop. */
  pendingColor?: BalloonColor | null
  pendingShape?: BalloonShape | null
  swapped?: boolean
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
  /** A cloud slides through. It is not a target. */
  obstacle?: boolean
  /** Taps to finish the finale balloon. The goodbye level is one pop. */
  bossTaps?: number
  /** Balloons on this level pass behind a leaf. */
  leaf?: boolean
  /** Balloons glow. */
  glow?: boolean
  /** The flying climb. */
  climb?: boolean
  /** Correct pops before the held balloon changes. */
  swapAt?: number
}

/**
 * Speed is screen-heights per second at the bottom of the field, so a balloon takes the same time to
 * cross any viewport. Balloons ease to TOP_SLOW of that speed near the top (see riseFactor), so each
 * stays tappable longer before it fades under the HUD. `cap` is the number of lanes; one more balloon
 * than that may be in the field (CROWD).
 */
export const LEVELS: readonly LevelSpec[] = [
  { level: 1, strikes: false, drift: false, boss: false, speed: 1 / 12, spawn: 1.9, cap: 2 },
  { level: 2, strikes: false, drift: false, boss: false, speed: 1 / 11, spawn: 1.7, cap: 2 },
  { level: 3, strikes: false, drift: false, boss: false, speed: 1 / 10, spawn: 1.6, cap: 2 },
  { level: 4, strikes: false, drift: false, boss: false, speed: 1 / 11, spawn: 1.7, cap: 2 },
  { level: 5, strikes: false, drift: false, boss: false, speed: 1 / 10, spawn: 1.5, cap: 2 },
  { level: 6, strikes: false, drift: false, boss: false, speed: 1 / 9.5, spawn: 1.4, cap: 3 },
  { level: 7, strikes: false, drift: false, boss: false, speed: 1 / 11, spawn: 1.7, cap: 2, glow: true },
  { level: 8, strikes: false, drift: false, boss: false, speed: 1 / 10, spawn: 1.5, cap: 2, glow: true },
  { level: 9, strikes: false, drift: false, boss: false, speed: 1 / 9.5, spawn: 1.4, cap: 3, glow: true },
  { level: 10, strikes: false, drift: false, boss: false, speed: 1 / 10, spawn: 1.5, cap: 2, swapAt: 5 },
  { level: 11, strikes: false, drift: false, boss: false, speed: 1 / 9.5, spawn: 1.4, cap: 3, swapAt: 5 },
  { level: 12, strikes: false, drift: false, boss: false, speed: 1 / 12, spawn: 1.8, cap: 2, climb: true },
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
  /** Big, little, or ordinary. Missing means ordinary. */
  sizeTag?: BalloonSize
  /** A wrapped box under the knot. */
  gift?: boolean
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
/** Balloons in the field at once, beyond one per lane. */
export const CROWD = 1
/** Where a new balloon starts: just under the bottom edge, so it is on screen almost at once. */
export const SPAWN_Y = 1.08
/** Rise speed near the top, as a share of the level speed, and where the slowing starts. */
export const TOP_SLOW = 0.55
export const TOP_BAND = 0.42
/** Closest a balloon may come to the one above it in the same lane (screen heights). No overlaps. */
export const LANE_GAP = 0.24

/** Speed factor at height y: full speed low down, easing to TOP_SLOW at the top. */
export function riseFactor(y: number): number {
  if (y >= TOP_BAND) return 1
  const u = Math.max(0, y) / TOP_BAND
  return TOP_SLOW + (1 - TOP_SLOW) * u
}

/**
 * Use only `lanes` lanes (a narrow phone fits fewer at full balloon size). Balloons in lanes that no
 * longer exist move to the lanes that do, stacked at least LANE_GAP apart, never side by side.
 */
export function fitLanes(state: RoundState, lanes: number): RoundState {
  const n = Math.max(1, Math.round(lanes))
  if (state.laneCount === n && state.balloons.every((balloon) => balloon.boss || balloon.lane < n)) return state
  const balloons = keepLaneGaps(state.balloons.map((balloon) => (balloon.boss || balloon.lane < n ? balloon : { ...balloon, lane: balloon.lane % n })))
  return { ...state, laneCount: n, balloons }
}

/** In each lane, keep every balloon at least LANE_GAP below the one above it (the top ones slow down). */
export function keepLaneGaps(balloons: readonly Balloon[]): Balloon[] {
  const byLane = new Map<number, Balloon[]>()
  for (const balloon of balloons) {
    if (balloon.boss || !balloon.alive) continue
    const list = byLane.get(balloon.lane) ?? []
    list.push(balloon)
    byLane.set(balloon.lane, list)
  }
  const fixed = new Map<number, number>()
  for (const list of byLane.values()) {
    list.sort((a, b) => a.y - b.y)
    let above = -Infinity
    for (const balloon of list) {
      const y = Math.max(balloon.y, above + LANE_GAP)
      if (y !== balloon.y) fixed.set(balloon.id, y)
      above = y
    }
  }
  if (fixed.size === 0) return balloons as Balloon[]
  return balloons.map((balloon) => (fixed.has(balloon.id) ? { ...balloon, y: fixed.get(balloon.id)! } : balloon))
}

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
  const edge = n <= 3 ? 0.16 : 0.1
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

export function sceneFor(level: number): SceneId {
  if (level <= 3) return 'beach'
  if (level <= 6) return 'jungle'
  if (level <= 9) return 'night'
  if (level <= 11) return 'snow'
  return 'jungle'
}

export function themeLine(target: Target): string {
  if (target.mode === 'shape') return 'Shapes!'
  if (target.mode === 'both') return 'Colors and shapes!'
  if (target.mode === 'size') return target.size === 'big' ? 'Big ones!' : 'Little ones!'
  if (target.mode === 'gift' || target.mode === 'finale') return 'Gifts!'
  if (target.mode === 'count') return 'Counting!'
  if (target.mode === 'gold') return 'Gold!'
  if (target.mode === 'color') return 'Colors!'
  return 'Balloons!'
}

export function promptLine(target: Target): string {
  let line = 'Pop the balloons!'
  if (target.mode === 'count') line = `Pop ${target.goal} balloons!`
  else if (target.mode === 'size') line = target.size === 'big' ? 'Pop the big ones!' : 'Pop the little ones!'
  else if (target.mode === 'gift') line = 'Pop the ones with a gift!'
  else if (target.mode === 'finale') line = 'Pop the big gold gift!'
  else if (target.mode === 'gold' && target.color) line = `Pop the ${target.color} ones! Gold sparkles!`
  else if (target.mode === 'shape' && target.shape) line = `Pop the ${shapeWord(target.shape, true)}!`
  else if (target.mode === 'both' && target.color && target.shape) {
    line = `Pop the ${target.color} ${shapeWord(target.shape, true)}!`
  } else if (target.color && target.count) line = `Pop ${target.goal} ${target.color} balloons!`
  else if (target.color) line = `Pop the ${target.color} balloons!`
  return target.whisper ? `${line} ${target.whisper}` : line
}

export function oopsLine(target: Target): string {
  if (target.mode === 'size') return target.size === 'big' ? 'Try a big one!' : 'Try a little one!'
  if (target.mode === 'gift' || target.mode === 'finale') return 'Try the one with a gift!'
  if (target.mode === 'count') return 'Keep going!'
  if (target.mode === 'shape' && target.shape) return `Try the ${shapeWord(target.shape, true)}!`
  if (target.mode === 'both' && target.color && target.shape) {
    return `Try the ${target.color} ${shapeWord(target.shape, true)}!`
  }
  if (target.color) return `Try the ${target.color} ones!`
  return 'Try another one!'
}

/** True only when the balloon satisfies the level rule. Gold never bypasses it. */
export function matches(balloon: Balloon, target: Target): boolean {
  if (balloon.boss) return target.mode === 'finale'
  if (target.gift && !balloon.gift) return false
  if (target.goldRule === 'required' && balloon.treat !== 'gold') return false
  if (target.size && (balloon.sizeTag ?? 'normal') !== target.size) return false
  if (target.mode === 'any' || target.mode === 'count' || target.mode === 'size' || target.mode === 'gift') return true
  if (target.mode === 'shape') return balloon.shape === target.shape
  if (target.mode === 'both') return balloon.color === target.color && balloon.shape === target.shape
  return balloon.color === target.color
}

function pick<T>(items: readonly T[], rng: () => number): T {
  const index = Math.min(items.length - 1, Math.floor(rng() * items.length))
  return items[index]!
}

export function makeTarget(level: number, _rng: () => number): Target {
  const scene = sceneFor(level)
  const blank = {
    color: null,
    shape: null,
    uniform: null,
    count: false,
    size: null,
    gift: false,
    goldRule: 'off' as GoldRule,
    scene,
    near: null,
    pendingColor: null,
    pendingShape: null,
    swapped: false,
  }
  if (level <= 1) return { ...blank, mode: 'color', color: 'red', goal: 6 }
  if (level === 2) return { ...blank, mode: 'color', color: 'blue', goal: 8 }
  if (level === 3) return { ...blank, mode: 'color', color: 'red', near: 'pink', goal: 8 }
  if (level === 4) return { ...blank, mode: 'shape', shape: 'star', uniform: SHAPE_INK, goal: 8 }
  if (level === 5) return { ...blank, mode: 'shape', shape: 'heart', uniform: SHAPE_INK, goal: 9 }
  if (level === 6) return { ...blank, mode: 'shape', shape: 'moon', uniform: SHAPE_INK, goal: 9 }
  if (level === 7) return { ...blank, mode: 'color', color: 'yellow', goal: 8 }
  if (level === 8) return { ...blank, mode: 'color', color: 'green', goal: 9 }
  if (level === 9) return { ...blank, mode: 'color', color: 'blue', goal: 10 }
  if (level === 10) return { ...blank, mode: 'color', color: 'red', pendingColor: 'blue', goal: 10 }
  if (level === 11) return { ...blank, mode: 'shape', shape: 'star', uniform: SHAPE_INK, pendingShape: 'heart', goal: 10 }
  // The finale: one balloon per climb step (art/v1/rive/monkey/rise-heights.json, else five).
  return { ...blank, mode: 'color', color: 'red', goal: RISE_STEPS.length }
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
    laneCount: specFor(safe).cap,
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
  if (target.mode === 'any' || target.mode === 'count') return { color: pick(COLORS, rng), shape: 'circle' }
  if (target.mode === 'size') return { color: target.uniform ?? target.color ?? 'red', shape: 'circle' }
  if (target.mode === 'gift') return { color: pick(COLORS, rng), shape: 'circle' }
  if (wantMatch) {
    if (target.mode === 'color' || target.mode === 'gold') return { color: target.color ?? 'red', shape: 'circle' }
    if (target.mode === 'shape') return { color: target.uniform ?? SHAPE_INK, shape: target.shape ?? 'circle' }
    if (target.mode === 'finale') return { color: target.color ?? 'yellow', shape: 'circle' }
    return { color: target.color ?? 'red', shape: target.shape ?? 'heart' }
  }
  if (target.near && salt % 2 === 0) return { color: target.near, shape: 'circle' }
  if (target.mode === 'color' || target.mode === 'gold' || target.mode === 'finale') {
    const colors = COLORS.filter((item) => item !== target.color && item !== target.near)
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

function dress(
  target: Target,
  wantMatch: boolean,
  _rng: () => number,
): { sizeTag: BalloonSize; gift: boolean; treat: Treat; scale: number } {
  if (target.mode === 'size') {
    const sizeTag: BalloonSize = wantMatch ? (target.size ?? 'small') : target.size === 'big' ? 'small' : 'big'
    return { sizeTag, gift: false, treat: 'none', scale: sizeTag === 'big' ? 1.48 : 0.64 }
  }
  if (target.mode === 'gift') return { sizeTag: 'normal', gift: wantMatch, treat: 'none', scale: 1 }
  if (target.mode === 'finale') {
    if (!wantMatch) return { sizeTag: 'normal', gift: false, treat: 'none', scale: 1 }
    return { sizeTag: 'big', gift: true, treat: 'gold', scale: 1.55 }
  }
  return { sizeTag: 'normal', gift: false, treat: 'none', scale: 1 }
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
  if (level <= 2 || level === 7 || level === 12) return 1.35 + rng() * 0.5
  if (level === 3 || level === 4 || level === 5) return 1.05 + rng() * 0.2
  return 0.85 + rng() * 0.2
}

function makeBalloon(state: RoundState, id: number, rng: () => number, spec: LevelSpec): Balloon | null {
  const centers = centersFor(state)
  const open = centers.map((_, index) => index).filter((lane) => !laneBlocked(state.balloons, lane))
  if (open.length === 0) return null
  const lane = pick(open, rng)
  const center = centers[lane] ?? 0.5
  const target = state.target
  const hasTarget = state.balloons.some((balloon) => balloon.alive && matches(balloon, target))
  const wantMatch = target.mode === 'any' || target.mode === 'count' || !hasTarget || state.sinceMatch >= 1
  const pair = pairFor(target, wantMatch, rng, id)
  const worn = dress(target, wantMatch, rng)
  const guides = state.balloons.filter((item) => item.guide).length
  const guide = wantMatch && guides < 2
  return {
    id,
    color: pair.color,
    shape: pair.shape,
    treat: worn.treat,
    boss: false,
    taps: 0,
    x: center,
    y: SPAWN_Y,
    vx: 0,
    speed: spec.speed,
    sway: 0.035,
    phase: rng() * Math.PI * 2,
    scale: worn.scale,
    sizeTag: worn.sizeTag,
    gift: worn.gift,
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
    treat: 'gold',
    gift: true,
    sizeTag: 'big',
    boss: true,
    taps: 0,
    x: 0.5,
    y: 0.48,
    vx: 0,
    speed: 0,
    sway: 0.06,
    phase: 0,
    scale: 2.2,
    alive: true,
    hold: 0,
    lane: 1,
    home: 0.5,
    anchor: false,
  }
}

function move(balloon: Balloon, dt: number): Balloon {
  const hold = Math.max(0, (balloon.hold || 0) - dt)
  const home = balloon.home ?? balloon.x
  if (balloon.anchor) {
    return {
      ...balloon,
      hold: 0,
      phase: balloon.phase + dt,
      x: home,
      y: balloon.y - balloon.speed * riseFactor(balloon.y) * dt,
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
  if (hold > 0) return { ...balloon, hold, x: home }
  return {
    ...balloon,
    hold: 0,
    x: home,
    y: balloon.y - balloon.speed * riseFactor(balloon.y) * dt,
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
  const centers = laneCenters(spec.cap)
  const heights = [0.46, 0.72, 0.9]
  const balloons: Balloon[] = []
  let nextId = state.nextId
  const count = Math.min(spec.cap, 3)
  for (let i = 0; i < count; i++) {
    const wantMatch = i === 0
    const pair = pairFor(state.target, wantMatch, () => 0.3 + i * 0.22, nextId)
    const worn = dress(state.target, wantMatch, () => 0.2 + i * 0.1)
    const lane = i
    const home = centers[lane] ?? 0.5
    balloons.push({
      id: nextId,
      color: pair.color,
      shape: pair.shape,
      treat: worn.treat,
      gift: worn.gift,
      sizeTag: worn.sizeTag,
      boss: false,
      taps: 0,
      x: home,
      y: heights[i] ?? 0.5,
      vx: 0,
      speed: spec.speed,
      sway: 0.035,
      phase: i * 1.8,
      scale: worn.scale,
      alive: true,
      hold: 0,
      lane,
      home,
      anchor: false,
      guide: i === 2 && wantMatch,
    })
    nextId += 1
  }
  return { ...state, balloons, nextId, sinceMatch: 0, spawnIn: 1.6, laneCount: spec.cap }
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
  if (state.won || state.retry || state.boss || state.target.mode === 'any' || state.target.mode === 'count') return state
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
  let balloons = keepLaneGaps(
    playing.balloons
      .map((balloon) => move(balloon, dt))
      .filter((balloon) => {
        if (!balloon.alive) return false
        if (balloon.boss || balloon.y > EXIT_Y) return true
        if (matches(balloon, playing.target)) farewells += 1
        return false
      }),
  )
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
  if (spawnIn <= 0 && occupying < spec.cap + CROWD && playing.popped < playing.target.goal) {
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
    const need = specFor(state.level).bossTaps ?? BOSS_TAPS
    const done = taps >= need
    const balloons = done
      ? state.balloons.filter((item) => item.id !== id)
      : state.balloons.map((item) => (item.id === id ? { ...item, taps, scale: 2.2 + taps * 0.16 } : item))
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
  let target = state.target
  const swapAt = specFor(state.level).swapAt
  if (swapAt && popped === swapAt && (target.pendingColor || target.pendingShape)) {
    target = {
      ...target,
      color: target.pendingColor ?? target.color,
      shape: target.pendingShape ?? target.shape,
      pendingColor: null,
      pendingShape: null,
      swapped: true,
    }
  }
  const next = { ...state, balloons, popped, combo, won: done, boss, target }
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
