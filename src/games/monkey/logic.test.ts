import { describe, expect, it } from 'vitest'
import {
  BOSS_TAPS,
  createRound,
  hintId,
  oopsLine,
  popBalloon,
  promptLine,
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
    ...partial,
  }
}

function withBalloon(state: RoundState, item: Balloon): RoundState {
  return { ...state, balloons: [item] }
}

describe('monkey levels', () => {
  it('speaks a target a child can follow without reading', () => {
    const color: Target = { mode: 'color', color: 'red', shape: null, goal: 6, count: false }
    const count: Target = { mode: 'color', color: 'blue', shape: 'circle', goal: 3, count: true }
    const shape: Target = { mode: 'shape', color: null, shape: 'heart', goal: 6, count: false }
    const both: Target = { mode: 'both', color: 'red', shape: 'heart', goal: 6, count: false }
    expect(promptLine({ mode: 'any', color: null, shape: null, goal: 5, count: false })).toBe('Pop the balloons!')
    expect(promptLine(color)).toBe('Pop the red balloons!')
    expect(promptLine(count)).toBe('Pop 3 blue balloons!')
    expect(promptLine(shape)).toBe('Pop the hearts!')
    expect(promptLine(both)).toBe('Pop the red hearts!')
    expect(oopsLine(color)).toBe('Oops, find the red one!')
    expect(oopsLine(shape)).toBe('Oops, find the heart!')
    expect(oopsLine(both)).toBe('Oops, find the red heart!')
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

  it('treats a wrong color as a gentle no before strikes begin', () => {
    const state = withBalloon(createRound(2, () => 0), balloon({ id: 1, color: 'blue' }))
    expect(state.target.color).toBe('red')
    const wrong = popBalloon(state, 1)
    expect(wrong.result).toMatchObject({ type: 'wrong', gentle: true, strikes: 0, retry: false })
    expect(wrong.state.popped).toBe(0)
    expect(wrong.state.won).toBe(false)
    expect(starsFor({ ...wrong.state, strikes: 2 })).toBe(3)
  })

  it('spends a strike on a wrong shape and replays after three', () => {
    let state = createRound(3, () => 0)
    expect(state.target.mode).toBe('shape')
    expect(state.target.shape).toBe('circle')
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
    const missed = popBalloon(withBalloon(started, balloon({ id: 1, shape: 'heart' })), 1)
    expect(missed.state.combo).toBe(0)
    const hit = popBalloon(withBalloon(createRound(3, () => 0), balloon({ id: 2, shape: 'circle' })), 2)
    expect(hit.result).toMatchObject({ type: 'correct', combo: 1 })
  })

  it('counts a golden balloon even when the color is wrong', () => {
    const state = withBalloon(createRound(2, () => 0), balloon({ id: 3, color: 'purple', treat: 'gold' }))
    const next = popBalloon(state, 3)
    expect(next.result).toMatchObject({ type: 'gold', combo: 1, done: false })
    expect(next.state.popped).toBe(1)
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
