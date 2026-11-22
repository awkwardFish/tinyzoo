import { describe, expect, it } from 'vitest'
import {
  BOSS_TAPS,
  LEVELS,
  createRound,
  seedFlight,
  hintId,
  matches,
  oopsLine,
  popBalloon,
  promptLine,
  shouldHint,
  starsFor,
  tick,
  type Balloon,
  type RoundState,
  type Target,
} from './logic.ts'
import { freshMonkey, recordWin } from './progress.ts'

function balloon(partial: Partial<Balloon> & Pick<Balloon, 'id'>): Balloon {
  return {
    color: 'red',
    shape: 'circle',
    treat: 'none',
    boss: false,
    taps: 0,
    x: 0.5,
    y: 0.6,
    vx: 0,
    speed: 0.2,
    sway: 0,
    phase: 0,
    scale: 1,
    alive: true,
    hold: 0,
    lane: 0,
    home: 0.5,
    anchor: false,
    ...partial,
  }
}

function withBalloon(state: RoundState, item: Balloon): RoundState {
  return { ...state, balloons: [item] }
}

function mixedRng(seed: number): () => number {
  let value = seed + 17
  return () => {
    value = (value * 16807) % 2147483647
    return value / 2147483647
  }
}

describe('monkey levels', () => {
  it('speaks a target a child can follow without reading', () => {
    const color: Target = { mode: 'color', color: 'red', shape: null, uniform: null, goal: 6, count: false }
    const count: Target = { mode: 'color', color: 'blue', shape: null, uniform: null, goal: 3, count: true }
    const shape: Target = { mode: 'shape', color: null, shape: 'heart', uniform: 'blue', goal: 6, count: false }
    const both: Target = { mode: 'both', color: 'red', shape: 'heart', uniform: null, goal: 6, count: false }
    expect(promptLine({ mode: 'any', color: null, shape: null, uniform: null, goal: 5, count: false })).toBe('Pop the balloons!')
    expect(promptLine(color)).toBe('Pop the red balloons!')
    expect(promptLine(count)).toBe('Pop 3 blue balloons!')
    expect(promptLine(shape)).toBe('Pop the hearts!')
    expect(promptLine(both)).toBe('Pop the red hearts!')
    expect(oopsLine(color)).toBe('Try the red ones!')
    expect(oopsLine(shape)).toBe('Try the hearts!')
    expect(oopsLine(both)).toBe('Try the red hearts!')
  })

  it('lets any balloon count on level 1 and never strikes', () => {
    let state = createRound(1, () => 0)
    expect(state.target.mode).toBe('any')
    expect(state.target.goal).toBe(5)
    for (let i = 1; i <= 5; i++) {
      const next = popBalloon(withBalloon(state, balloon({ id: i, color: i % 2 ? 'blue' : 'green' })), i)
      expect(next.result.type).toBe('correct')
      state = next.state
    }
    expect(state.won).toBe(true)
    expect(state.strikes).toBe(0)
    expect(starsFor(state)).toBe(3)
  })

  it('counts every wrong tap on the same balloon and restarts on the third', () => {
    let state = withBalloon(createRound(2, () => 0), balloon({ id: 1, color: 'blue' }))
    expect(state.target.color).toBe('red')
    for (let tap = 1; tap <= 3; tap++) {
      const wrong = popBalloon(state, 1)
      expect(wrong.result).toMatchObject({ type: 'wrong', gentle: false, strikes: tap, retry: tap === 3 })
      expect(wrong.state.popped).toBe(0)
      expect(wrong.state.balloons.some((item) => item.id === 1)).toBe(true)
      state = wrong.state
    }
    expect(state.retry).toBe(true)
    expect(starsFor(createRound(1, () => 0))).toBe(3)
  })

  it('spends a strike on a wrong shape and replays after three', () => {
    let state = createRound(3, () => 0)
    expect(state.target.mode).toBe('shape')
    expect(state.target.shape).toBe('heart')
    for (let i = 1; i <= 3; i++) {
      const next = popBalloon(withBalloon(state, balloon({ id: i, shape: 'star' })), i)
      expect(next.result.type).toBe('wrong')
      state = next.state
    }
    expect(state.strikes).toBe(3)
    expect(state.retry).toBe(true)
    expect(state.won).toBe(false)
    expect(state.popped).toBe(0)
    expect(popBalloon(state, 9).result.type).toBe('none')
  })

  it('resets a combo on a miss and keeps it on correct pops', () => {
    const started = { ...createRound(3, () => 0), combo: 4 }
    const missed = popBalloon(withBalloon(started, balloon({ id: 1, shape: 'star' })), 1)
    expect(missed.state.combo).toBe(0)
    const hit = popBalloon(withBalloon(createRound(3, () => 0), balloon({ id: 2, shape: 'heart' })), 2)
    expect(hit.result).toMatchObject({ type: 'correct', combo: 1 })
  })

  it('does not let a wrong tap, a miss, or a golden decoy add progress', () => {
    const wrong = popBalloon(withBalloon(createRound(2, () => 0), balloon({ id: 1, color: 'blue' })), 1)
    expect(wrong.result.type).toBe('wrong')
    expect(wrong.state.popped).toBe(0)
    expect(wrong.state.won).toBe(false)
    expect(wrong.state.balloons.map((item) => item.id)).toEqual([1])
    const gold = popBalloon(withBalloon(createRound(2, () => 0), balloon({ id: 3, color: 'purple', treat: 'gold' })), 3)
    expect(gold.result.type).toBe('wrong')
    expect(gold.state.popped).toBe(0)
    expect(gold.state.balloons).toHaveLength(1)
    const good = popBalloon(withBalloon(createRound(2, () => 0), balloon({ id: 4, color: 'red', treat: 'gold' })), 4)
    expect(good.result).toMatchObject({ type: 'correct', treat: 'gold' })
    expect(good.state.popped).toBe(1)
  })

  it('cannot be finished by wrong taps or by waiting', () => {
    let state = createRound(4, () => 0.2)
    for (let step = 0; step < 40; step++) state = tick(state, 0.5, () => 0.8)
    expect(state.popped).toBe(0)
    expect(state.won).toBe(false)
    for (let tap = 0; tap < 12; tap++) {
      const miss = state.balloons.find((item) => !matches(item, state.target))
      if (!miss) break
      const next = popBalloon(state, miss.id)
      expect(next.state.popped).toBe(0)
      expect(next.state.won).toBe(false)
      expect(next.state.balloons.some((item) => item.id === miss.id)).toBe(true)
      state = next.state
    }
    expect(state.popped).toBe(0)
    expect(state.won).toBe(false)
  })

  it('resets strikes when the level is replayed and keeps the same target', () => {
    let state = createRound(4, () => 0.1)
    const target = state.target
    for (let i = 1; i <= 3; i++) {
      state = popBalloon(withBalloon(state, balloon({ id: i, color: 'blue', shape: 'circle' })), i).state
    }
    expect(state.strikes).toBe(3)
    expect(state.retry).toBe(true)
    const again = createRound(state.level, () => 0.95, target)
    expect(again.target).toEqual(target)
    expect(again.strikes).toBe(0)
    expect(again.popped).toBe(0)
    expect(again.retry).toBe(false)
    expect(again.won).toBe(false)
    const fresh = createRound(4, () => 0.95)
    expect(fresh.target).not.toEqual(target)
  })

  it('pauses a missed balloon so the shake stays in view', () => {
    const started = withBalloon(createRound(3, () => 0), balloon({ id: 1, shape: 'star', y: 0.5 }))
    const wrong = popBalloon(started, 1)
    expect(wrong.state.balloons[0]?.hold).toBeGreaterThan(0.6)
    const y = wrong.state.balloons[0]?.y ?? 0
    const held = tick(wrong.state, 0.2, () => 0.5)
    expect(held.balloons[0]?.y).toBeCloseTo(y)
    const released = tick(held, 0.6, () => 0.5)
    expect(released.balloons[0]?.y ?? 0).toBeLessThan(y)
  })

  it('cannot finish or save progress by waiting a full minute', () => {
    for (const level of [1, 2, 3, 4, 5, 6]) {
      let state = createRound(level, mixedRng(level))
      const before = freshMonkey()
      for (let elapsed = 0; elapsed < 60; elapsed += 0.05) {
        state = tick(state, 0.05, mixedRng(level + elapsed))
        const miss = state.balloons.find((item) => !item.boss && !matches(item, state.target))
        if (miss && elapsed > 5 && Math.floor(elapsed * 10) % 17 === 0) {
          const tapped = popBalloon(state, miss.id)
          expect(tapped.result.type).toBe('wrong')
          expect(tapped.state.popped).toBe(0)
          expect(tapped.state.won).toBe(false)
          state = tapped.state.retry ? createRound(level, mixedRng(level), state.target) : tapped.state
        }
      }
      expect(state.popped).toBe(0)
      expect(state.won).toBe(false)
      expect(state.boss).toBe(false)
      expect(before).toEqual(freshMonkey())
    }
  })

  it('hints only a matching balloon that is on screen', () => {
    const state = {
      ...createRound(2, () => 0),
      balloons: [
        balloon({ id: 1, color: 'red', y: 0.2 }),
        balloon({ id: 2, color: 'blue', y: 0.8 }),
        balloon({ id: 4, color: 'red', y: -0.1 }),
        balloon({ id: 3, color: 'red', y: 0.7 }),
      ],
    }
    expect(hintId(state)).toBe(3)
    expect(matches(state.balloons.find((item) => item.id === hintId(state))!, state.target)).toBe(true)
    const decoysOnly = { ...state, balloons: [balloon({ id: 2, color: 'blue', y: 0.8 })] }
    expect(hintId(decoysOnly)).toBeNull()
    expect(shouldHint(1, 0)).toBe(false)
    expect(shouldHint(2, 1000)).toBe(false)
    expect(shouldHint(3, 3999)).toBe(false)
    expect(shouldHint(3, 4000)).toBe(true)
  })

  it('records one unlock when the same win is saved twice', () => {
    const once = recordWin(freshMonkey(), 1, 1)
    const twice = recordWin(once, 1, 3)
    expect(twice.unlocked).toBe(2)
    expect(twice.stars).toEqual([3, 0, 0, 0, 0, 0])
    expect(1 / (LEVELS[0]?.speed ?? 1)).toBeGreaterThanOrEqual(7)
    expect(1 / (LEVELS[0]?.speed ?? 1)).toBeLessThanOrEqual(8)
    expect(1 / (LEVELS[1]?.speed ?? 1)).toBeGreaterThanOrEqual(7)
    expect(1 / (LEVELS[1]?.speed ?? 1)).toBeLessThanOrEqual(8)
    expect(1 / (LEVELS[2]?.speed ?? 1)).toBeCloseTo(6, 1)
    expect(1 / (LEVELS[3]?.speed ?? 1)).toBeCloseTo(5, 1)
    expect(1 / (LEVELS[4]?.speed ?? 1)).toBeGreaterThanOrEqual(4)
    expect(1 / (LEVELS[4]?.speed ?? 1)).toBeLessThanOrEqual(4.5)
    expect(1 / (LEVELS[5]?.speed ?? 1)).toBeGreaterThanOrEqual(4)
    expect(1 / (LEVELS[5]?.speed ?? 1)).toBeLessThanOrEqual(4.5)
    expect(LEVELS[0]?.cap).toBe(3)
    expect(LEVELS[1]?.cap).toBe(3)
    expect(LEVELS[2]?.cap).toBe(4)
  })

  it('starts with one balloon and spaces the rest out', () => {
    let state = createRound(2, () => 0.3)
    state = tick(state, 0.05, () => 0.3)
    expect(state.balloons).toHaveLength(1)
    expect(matches(state.balloons[0]!, state.target)).toBe(true)
    state = tick(state, 0.4, () => 0.3)
    expect(state.balloons).toHaveLength(1)
    const kinds: boolean[] = [true]
    for (let step = 0; step < 12; step++) {
      const before = new Set(state.balloons.map((item) => item.id))
      state = tick(state, 0.5, () => 0.9)
      for (const item of state.balloons) {
        if (!before.has(item.id)) kinds.push(matches(item, state.target))
      }
      expect(state.balloons.length).toBeLessThanOrEqual(3)
    }
    expect(kinds.length).toBeGreaterThan(2)
    for (let i = 1; i < kinds.length; i++) expect(kinds[i - 1] || kinds[i]).toBe(true)
    const ys = state.balloons.map((item) => item.y)
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(0.15)
  })

  it('keeps balloons in separate lanes until the lane has risen clear', () => {
    let state = createRound(2, () => 0.4)
    for (let step = 0; step < 6; step++) state = tick(state, 0.05, () => 0.4)
    const low = state.balloons.filter((item) => item.y > 0.84)
    expect(low.length).toBeGreaterThan(0)
    expect(new Set(low.map((item) => item.lane)).size).toBe(low.length)
    for (const item of state.balloons) {
      expect(Math.abs(item.x - item.home)).toBeLessThan(0.03)
    }
  })

  it('a shape round uses heart, star, moon and triangle', () => {
    let state = createRound(3, () => 0)
    expect(state.target.shape).toBe('heart')
    const shapes = new Set<string>()
    for (let step = 0; step < 24; step++) {
      state = tick(state, 0.8, () => 0.2)
      for (const item of state.balloons) shapes.add(item.shape)
    }
    expect(shapes.has('heart')).toBe(true)
    expect(shapes.has('star')).toBe(true)
    expect(shapes.has('moon')).toBe(true)
    expect(shapes.has('triangle')).toBe(true)
  })

  it('spawns at least 40% decoys and keeps a real target available', () => {
    for (const level of [2, 3, 4, 5, 6]) {
      const rng = mixedRng(level * 3)
      let state = createRound(level, mixedRng(level))
      const seen: Balloon[] = []
      for (let step = 0; step < 36; step++) {
        const ids = new Set(state.balloons.map((item) => item.id))
        state = tick(state, 0.85, rng)
        for (const item of state.balloons) {
          if (!ids.has(item.id) && !item.boss) seen.push(item)
        }
      }
      const decoys = seen.filter((item) => !matches(item, state.target))
      expect(seen.length).toBeGreaterThan(5)
      expect(decoys.length / seen.length).toBeGreaterThanOrEqual(0.4)
      expect(seen.some((item) => matches(item, state.target))).toBe(true)
      const bare = tick({ ...state, balloons: decoys.slice(0, 1), spawnIn: 0 }, 0.05, rng)
      const fresh = bare.balloons.find((item) => !decoys.slice(0, 1).some((old) => old.id === item.id))
      expect(fresh && matches(fresh, state.target)).toBe(true)
      if (state.target.mode === 'both') {
        for (const decoy of decoys) {
          const sameColor = decoy.color === state.target.color
          const sameShape = decoy.shape === state.target.shape
          expect(sameColor !== sameShape).toBe(true)
        }
      }
      if (state.target.mode === 'color') expect(seen.every((item) => item.shape === 'circle')).toBe(true)
      if (state.target.mode === 'shape') {
        expect(new Set(seen.map((item) => item.color)).size).toBe(1)
      }
    }
  })

  it('opens the giant balloon after the count and finishes it in five taps', () => {
    let state = withBalloon(
      { ...createRound(6, () => 0), popped: 2 },
      balloon({ id: 4, color: 'red' }),
    )
    expect(state.target.count).toBe(true)
    expect(state.target.goal).toBe(3)
    const ready = popBalloon(state, 4)
    expect(ready.result.type).toBe('correct')
    expect(ready.state.boss).toBe(true)
    expect(ready.state.won).toBe(false)
    state = tick(ready.state, 0.1, () => 0.4)
    expect(state.balloons).toHaveLength(1)
    expect(state.balloons[0]?.boss).toBe(true)
    for (let tap = 1; tap <= BOSS_TAPS; tap++) {
      const id = state.balloons[0]?.id ?? 0
      const hit = popBalloon(state, id)
      expect(hit.result).toMatchObject({ type: 'boss', taps: tap, done: tap === BOSS_TAPS })
      state = hit.state
    }
    expect(state.won).toBe(true)
    expect(starsFor({ ...state, strikes: 1 })).toBe(2)
    expect(starsFor({ ...state, strikes: 2 })).toBe(1)
  })

  it('opens a round with three balloons already in the air', () => {
    const seeded = seedFlight(createRound(1, () => 0))
    expect(seeded.balloons).toHaveLength(3)
    const ys = seeded.balloons.map((item) => item.y).sort((a, b) => a - b)
    expect(ys[0]).toBeLessThan(0.4)
    expect(ys[2]).toBeGreaterThan(0.6)
  })

  it('lets a target float away without a strike', () => {
    const state = withBalloon(createRound(2, () => 0), balloon({ id: 7, color: 'red', y: -0.2, speed: 1 }))
    const next = tick(state, 0.2, () => 0.2)
    expect(next.strikes).toBe(0)
    expect(next.farewells).toBe(1)
    expect(next.balloons.some((item) => item.id === 7)).toBe(false)
    expect(next.popped).toBe(0)
  })

  it('hints the matching balloon nearest the bottom', () => {
    const state = {
      ...createRound(2, () => 0),
      balloons: [
        balloon({ id: 1, color: 'red', y: 0.2 }),
        balloon({ id: 2, color: 'blue', y: 0.9 }),
        balloon({ id: 3, color: 'red', y: 0.7 }),
      ],
    }
    expect(hintId(state)).toBe(3)
    expect(hintId(createRound(1, () => 0))).toBeNull()
  })

  it('unlocks the next level, keeps the best stars, and never goes backwards', () => {
    let progress = freshMonkey()
    progress = recordWin(progress, 1, 2)
    expect(progress.unlocked).toBe(2)
    expect(progress.stars[0]).toBe(2)
    progress = recordWin(progress, 1, 3)
    progress = recordWin(progress, 1, 1)
    expect(progress.stars[0]).toBe(3)
    const stuck = recordWin(progress, 4, 3)
    expect(stuck.unlocked).toBe(2)
    expect(stuck.stars[3]).toBe(0)
    const done = recordWin({ unlocked: 6, stars: [3, 3, 3, 3, 3, 0] }, 6, 1)
    expect(done.unlocked).toBe(6)
    expect(done.stars[5]).toBe(1)
  })
})
