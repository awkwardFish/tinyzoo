import { describe, expect, it } from 'vitest'
import {
  LEVELS,
  LEVEL_COUNT,
  createRound,
  seedFlight,
  hintId,
  matches,
  popBalloon,
  promptLine,
  sceneFor,
  shouldHint,
  specFor,
  starsFor,
  tick,
  type Balloon,
  type RoundState,
} from './logic.ts'
import { freshMonkey, recordWin } from './progress.ts'
import { bunchAngles, slotLayout } from './slots.ts'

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

describe('balloon v3 levels', () => {
  it('is twelve levels across beach, jungle, night, snow, and one climb', () => {
    expect(LEVEL_COUNT).toBe(12)
    expect([1, 2, 3].map(sceneFor)).toEqual(['beach', 'beach', 'beach'])
    expect([4, 5, 6].map(sceneFor)).toEqual(['jungle', 'jungle', 'jungle'])
    expect([7, 8, 9].map(sceneFor)).toEqual(['night', 'night', 'night'])
    expect([10, 11].map(sceneFor)).toEqual(['snow', 'snow'])
    expect(sceneFor(12)).toBe('jungle')
    expect(LEVELS.map((level) => level.cap)).toEqual([2, 2, 2, 2, 2, 3, 2, 2, 3, 2, 3, 2])
    expect(LEVELS.map((level) => level.strikes)).toEqual(Array.from({ length: 12 }, () => false))
    expect(LEVELS.every((level) => level.boss === false)).toBe(true)
    expect(specFor(5).leaf).toBeUndefined()
    expect(specFor(6).leaf).toBeUndefined()
    expect(specFor(7).glow).toBe(true)
    expect(specFor(12).climb).toBe(true)
    expect(1 / (LEVELS[0]?.speed ?? 1)).toBe(14)
    expect(1 / (LEVELS[11]?.speed ?? 1)).toBe(14)
  })

  it('teaches a red balloon on level 1 and finishes in six pops', () => {
    let state = createRound(1, () => 0)
    expect(state.target).toMatchObject({ mode: 'color', color: 'red', goal: 6 })
    expect(promptLine(state.target)).toBe('Pop the red balloons!')
    const wrong = popBalloon(withBalloon(state, balloon({ id: 1, color: 'yellow' })), 1)
    expect(wrong.result).toMatchObject({ type: 'wrong', retry: false, strikes: 0 })
    expect(wrong.state.balloons).toHaveLength(1)
    expect(wrong.state.popped).toBe(0)
    state = createRound(1, () => 0)
    for (let i = 1; i <= 6; i++) {
      const next = popBalloon(withBalloon(state, balloon({ id: i, color: 'red' })), i)
      expect(next.result.type).toBe('correct')
      state = next.state
    }
    expect(state.won).toBe(true)
    expect(state.boss).toBe(false)
    expect(starsFor(state)).toBe(3)
  })

  it('uses a near colour on the beach and a shape in the jungle', () => {
    const beach = createRound(3, () => 0.9)
    expect(beach.target).toMatchObject({ mode: 'color', color: 'red', near: 'pink', goal: 8 })
    expect(matches(balloon({ id: 1, color: 'pink' }), beach.target)).toBe(false)
    expect(matches(balloon({ id: 2, color: 'red' }), beach.target)).toBe(true)
    const jungle = createRound(4, () => 0.2)
    expect(jungle.target).toMatchObject({ mode: 'shape', shape: 'star', goal: 8 })
    expect(matches(balloon({ id: 3, shape: 'star', color: 'blue' }), jungle.target)).toBe(true)
    expect(matches(balloon({ id: 4, shape: 'heart', color: 'blue' }), jungle.target)).toBe(false)
  })

  it('swaps the snow target after five correct pops and keeps the filled count', () => {
    let state = createRound(10, () => 0)
    expect(state.target.color).toBe('red')
    for (let i = 1; i <= 5; i++) {
      const next = popBalloon(withBalloon(state, balloon({ id: i, color: 'red' })), i)
      expect(next.result.type).toBe('correct')
      state = next.state
    }
    expect(state.popped).toBe(5)
    expect(state.target.swapped).toBe(true)
    expect(state.target.color).toBe('blue')
    const oldColor = popBalloon(withBalloon(state, balloon({ id: 9, color: 'red' })), 9)
    expect(oldColor.result.type).toBe('wrong')
    expect(oldColor.state.popped).toBe(5)
    const nextColor = popBalloon(withBalloon(state, balloon({ id: 8, color: 'blue' })), 8)
    expect(nextColor.result.type).toBe('correct')
    const shapes = createRound(11, () => 0)
    expect(shapes.target.shape).toBe('star')
    let swapped = shapes
    for (let i = 1; i <= 5; i++) {
      swapped = popBalloon(withBalloon(swapped, balloon({ id: i, shape: 'star', color: 'blue' })), i).state
    }
    expect(swapped.target.shape).toBe('heart')
    expect(swapped.popped).toBe(5)
  })

  it('finishes the climb in eight matching pops and never opens a boss balloon', () => {
    let state = createRound(12, () => 0)
    expect(state.target).toMatchObject({ mode: 'color', color: 'red', goal: 8 })
    expect(specFor(12).boss).toBe(false)
    for (let i = 1; i <= 8; i++) {
      const next = popBalloon(withBalloon(state, balloon({ id: i, color: 'red' })), i)
      expect(next.result.type).toBe('correct')
      state = next.state
      expect(state.boss).toBe(false)
    }
    expect(state.won).toBe(true)
    expect(state.balloons.every((item) => !item.boss)).toBe(true)
  })

  it('keeps each balloon on its own lane and never shoves it sideways', () => {
    let state = seedFlight(createRound(1, () => 0))
    const homes = new Map(state.balloons.map((item) => [item.id, item.home]))
    for (let step = 0; step < 40; step++) state = tick(state, 0.05, () => 0.4)
    for (const item of state.balloons) {
      if (!homes.has(item.id)) continue
      expect(item.x).toBe(homes.get(item.id))
      expect(item.lane).toBeGreaterThanOrEqual(0)
    }
    const lanes = state.balloons.map((item) => item.lane)
    expect(new Set(lanes).size).toBe(lanes.length)
  })

  it('starts with a match and a decoy, and a wrong tap does not finish the level', () => {
    const seeded = seedFlight(createRound(2, () => 0))
    expect(seeded.balloons).toHaveLength(2)
    expect(seeded.balloons.some((item) => matches(item, seeded.target))).toBe(true)
    expect(seeded.balloons.some((item) => !matches(item, seeded.target))).toBe(true)
    let state = seeded
    for (let step = 0; step < 30; step++) {
      const miss = state.balloons.find((item) => !matches(item, state.target))
      if (miss) state = popBalloon(state, miss.id).state
      state = tick(state, 0.4, () => 0.8)
    }
    expect(state.popped).toBe(0)
    expect(state.won).toBe(false)
    expect(state.retry).toBe(false)
  })

  it('hints only a matching balloon and lets a match float away without a strike', () => {
    const state = {
      ...createRound(2, () => 0),
      balloons: [
        balloon({ id: 1, color: 'blue', y: 0.2 }),
        balloon({ id: 2, color: 'yellow', y: 0.8 }),
        balloon({ id: 3, color: 'blue', y: 0.7 }),
      ],
    }
    expect(hintId(state)).toBe(3)
    expect(shouldHint(1, 3999)).toBe(false)
    expect(shouldHint(1, 4000)).toBe(true)
    const leaving = withBalloon(createRound(1, () => 0), balloon({ id: 7, color: 'red', y: -0.3 }))
    const next = tick(leaving, 0.2, () => 0.2)
    expect(next.strikes).toBe(0)
    expect(next.farewells).toBe(1)
    expect(next.popped).toBe(0)
  })

  it('keeps the best stars and unlocks the next level', () => {
    const once = recordWin(freshMonkey(), 1, 1)
    const twice = recordWin(once, 1, 3)
    expect(twice.unlocked).toBe(2)
    expect(twice.stars[0]).toBe(3)
    expect(recordWin(freshMonkey(), 3, 3).unlocked).toBe(1)
  })
})

describe('slot row and bunch', () => {
  it('keeps phone slots at least 40px, using two rows when one row would be smaller', () => {
    const six = slotLayout(6, 390, 844, false)
    const ten = slotLayout(10, 390, 844, false)
    const finale = slotLayout(8, 390, 844, true)
    const narrow = slotLayout(10, 360, 740, false)
    expect(six.slot).toBeGreaterThanOrEqual(40)
    expect(ten.slot).toBeGreaterThanOrEqual(40)
    expect(ten.rows).toBe(2)
    expect(finale.slot).toBeGreaterThanOrEqual(40)
    expect(finale.targetW).toBeGreaterThanOrEqual(88)
    expect(narrow.slot).toBeGreaterThanOrEqual(40)
    const desk = slotLayout(6, 1440, 900, false)
    expect(desk.slot).toBeLessThanOrEqual(58)
    expect(desk.rows).toBe(1)
  })

  it('fans bunch strings inside the cone', () => {
    for (const count of [1, 2, 4, 8]) {
      const angles = bunchAngles(count)
      expect(angles).toHaveLength(count)
      for (const angle of angles) expect(Math.abs(angle)).toBeLessThanOrEqual(20)
    }
    expect(bunchAngles(1)).toEqual([0])
  })
})
