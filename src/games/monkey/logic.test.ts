import { describe, expect, it } from 'vitest'
import { createPop, lowestId, popAt, tick, type Balloon, type PopState } from './logic.ts'

function sequence(values: number[]): () => number {
  let index = 0
  return () => values[index++] ?? 0.5
}

function balloon(partial: Partial<Balloon> & Pick<Balloon, 'id' | 'y'>): Balloon {
  return {
    kind: 'plain',
    x: 0.5,
    speed: 0.2,
    sway: 0,
    phase: 0,
    hue: 20,
    scale: 1,
    alive: true,
    ...partial,
  }
}

describe('monkey balloons', () => {
  it('spawns a star, a banana, or a plain balloon from the roll', () => {
    const star = tick(createPop(), 1, sequence([0.01, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2]))
    expect(star.balloons[0]?.kind).toBe('star')
    const banana = tick(createPop(), 1, sequence([0.15, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2]))
    expect(banana.balloons[0]?.kind).toBe('banana')
    const plain = tick(createPop(), 1, sequence([0.8, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2]))
    expect(plain.balloons[0]?.kind).toBe('plain')
  })

  it('counts pops and finishes the round with no penalty for misses', () => {
    let state = createPop(2)
    state = tick(state, 1, () => 0.5)
    const first = state.balloons[0]
    expect(first).toBeTruthy()
    const popped = popAt(state, first!.id)
    expect(popped.kind).toBe('plain')
    expect(popped.done).toBe(false)
    expect(popped.state.popped).toBe(1)
    expect(popAt(popped.state, first!.id).kind).toBeNull()

    state = tick(popped.state, 2, () => 0.5)
    const second = state.balloons[0]
    expect(second).toBeTruthy()
    const done = popAt(state, second!.id)
    expect(done.done).toBe(true)
    expect(done.state.won).toBe(true)
    expect(done.state.popped).toBe(2)
    expect(popAt(done.state, 99).kind).toBeNull()
  })

  it('lets balloons float away without changing the pop count', () => {
    const base = createPop(8)
    const state: PopState = {
      ...base,
      balloons: [balloon({ id: 4, y: 0.05, speed: 1 })],
      nextId: 5,
    }
    const next = tick(state, 1, () => 0.9)
    expect(next.balloons.some((item) => item.id === 4)).toBe(false)
    expect(next.popped).toBe(0)
  })

  it('stops spawning after the round is won', () => {
    const state: PopState = { ...createPop(3), won: true, spawnIn: 0 }
    const next = tick(state, 1, () => 0)
    expect(next.balloons).toHaveLength(0)
    expect(next.won).toBe(true)
  })

  it('hints the balloon nearest the bottom', () => {
    const state: PopState = {
      ...createPop(),
      balloons: [balloon({ id: 1, y: 0.2 }), balloon({ id: 2, y: 0.85 }), balloon({ id: 3, y: 0.4, alive: false })],
    }
    expect(lowestId(state)).toBe(2)
    expect(lowestId(createPop())).toBeNull()
  })
})
