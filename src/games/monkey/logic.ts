export const POP_TARGET = 10

export type BalloonKind = 'plain' | 'star' | 'banana'

export interface Balloon {
  id: number
  kind: BalloonKind
  /** 0–1 across the play field. */
  x: number
  /** 0 is the top of the field, values above 1 start below the screen. */
  y: number
  speed: number
  sway: number
  phase: number
  hue: number
  /** Multiplier on the drawn balloon size. */
  scale: number
  alive: boolean
}

export interface PopState {
  balloons: Balloon[]
  popped: number
  target: number
  nextId: number
  spawnIn: number
  won: boolean
  time: number
}

const HUES = [350, 205, 48, 128, 268, 18, 168]

export function createPop(target = POP_TARGET): PopState {
  return {
    balloons: [],
    popped: 0,
    target,
    nextId: 1,
    spawnIn: 0.25,
    won: false,
    time: 0,
  }
}

export function tick(state: PopState, dt: number, rng: () => number): PopState {
  const balloons = state.balloons
    .map((balloon) => ({
      ...balloon,
      y: balloon.y - balloon.speed * dt,
      phase: balloon.phase + dt,
    }))
    .filter((balloon) => balloon.alive && balloon.y > -0.3)

  if (state.won) return { ...state, balloons, time: state.time + dt }

  let spawnIn = state.spawnIn - dt
  let nextId = state.nextId
  if (spawnIn <= 0 && balloons.length < 6 && state.popped < state.target) {
    const roll = rng()
    const kind: BalloonKind = roll < 0.12 ? 'star' : roll < 0.24 ? 'banana' : 'plain'
    let x = 0.12 + rng() * 0.76
    if (balloons.some((balloon) => Math.abs(balloon.x - x) < 0.14 && balloon.y > 0.6)) {
      x = 0.12 + rng() * 0.76
    }
    const hueIndex = Math.floor(rng() * HUES.length) % HUES.length
    balloons.push({
      id: nextId++,
      kind,
      x,
      y: 1.15,
      speed: 0.2 + rng() * 0.12,
      sway: 0.02 + rng() * 0.02,
      phase: rng() * Math.PI * 2,
      hue: HUES[hueIndex] ?? 48,
      scale: 0.82 + rng() * 0.38,
      alive: true,
    })
    spawnIn = 0.68 + rng() * 0.4
  }

  return { ...state, balloons, spawnIn, nextId, time: state.time + dt }
}

export function popAt(
  state: PopState,
  id: number,
): { state: PopState; kind: BalloonKind | null; done: boolean } {
  if (state.won) return { state, kind: null, done: false }
  const target = state.balloons.find((balloon) => balloon.id === id && balloon.alive)
  if (!target) return { state, kind: null, done: false }
  const popped = state.popped + 1
  const won = popped >= state.target
  return {
    state: {
      ...state,
      balloons: state.balloons.filter((balloon) => balloon.id !== id),
      popped,
      won,
    },
    kind: target.kind,
    done: won,
  }
}

/** The balloon closest to the bottom of the screen — the easiest one to tap. */
export function lowestId(state: PopState): number | null {
  let best: Balloon | null = null
  for (const balloon of state.balloons) {
    if (!balloon.alive) continue
    if (!best || balloon.y > best.y) best = balloon
  }
  return best?.id ?? null
}
