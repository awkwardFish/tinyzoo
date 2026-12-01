import { describe, expect, it } from 'vitest'
import { LEVELS, TRAY_COUNT, apply, canon, cleared, hint, legal, moves, run, solve, startPos, type Level } from './logic.ts'

describe('hippo levels', () => {
  it('has the 12 verified trays in order, 3x3 to 4x4', () => {
    expect(TRAY_COUNT).toBe(12)
    LEVELS.forEach((level, i) => {
      expect(level.level).toBe(i + 1)
      expect(level.w).toBeGreaterThanOrEqual(3)
      expect(level.w).toBeLessThanOrEqual(4)
      expect(level.h).toBeLessThanOrEqual(4)
    })
  })

  for (const level of LEVELS) {
    it(`level ${level.level} "${level.name}": the json line replays and BFS finds ${level.minMoves} drags`, () => {
      let pos = canon(level, startPos(level))
      for (const move of level.solution) {
        expect(legal(level, pos, move)).toBe(true)
        pos = canon(level, apply(level, pos, move))
      }
      expect(cleared(pos)).toBe(true)
      expect(solve(level, startPos(level))?.length).toBe(level.minMoves)
    })
  }

  it('never gets stuck: from random wandering, every level is still solvable', () => {
    let seed = 7
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
    for (const level of LEVELS) {
      let pos = startPos(level)
      for (let step = 0; step < 25 && !cleared(pos); step++) {
        const options = moves(level, pos).filter((move) => move.cells > 0)
        if (!options.length) break
        pos = apply(level, pos, options[Math.floor(rnd() * options.length)]!)
        expect(hint(level, pos)).not.toBeNull()
      }
    }
  })
})

describe('doors', () => {
  const board = (extra: Partial<Level>): Level => ({
    level: 0,
    name: 't',
    w: 3,
    h: 3,
    rocks: [],
    toys: [],
    doors: [],
    solution: [],
    minMoves: 0,
    ...extra,
  })

  it('a wrong-colour door is shut and reported as a bonk', () => {
    const level = board({ toys: [{ colour: 'R', shape: '1x1', x: 1, y: 1 }], doors: [{ side: 'S', start: 1, length: 1, colour: 'B' }] })
    const r = run(level, startPos(level), 0, 'S')
    expect(r.cells).toBe(1)
    expect(r.stop).toEqual({ kind: 'door', doors: [0] })
  })

  it('a long toy goes lengthwise through a 1-cell door but needs a tall door sideways', () => {
    const tall = board({
      toys: [{ colour: 'B', shape: '1x2', x: 1, y: 0 }],
      doors: [
        { side: 'S', start: 1, length: 1, colour: 'B' },
        { side: 'E', start: 0, length: 1, colour: 'B' },
      ],
    })
    expect(run(tall, startPos(tall), 0, 'S').stop.kind).toBe('exit')
    expect(run(tall, startPos(tall), 0, 'E').stop.kind).toBe('door')
    const wide = { ...tall, doors: [{ side: 'E' as const, start: 0, length: 2, colour: 'B' as const }] }
    expect(run(wide, startPos(wide), 0, 'E').stop.kind).toBe('exit')
  })

  it('stops at toys and rocks without a bonk', () => {
    const level = board({ rocks: [[1, 2]], toys: [{ colour: 'Y', shape: '1x1', x: 1, y: 0 }], doors: [{ side: 'S', start: 1, length: 1, colour: 'Y' }] })
    expect(run(level, startPos(level), 0, 'S')).toEqual({ cells: 1, stop: { kind: 'block' } })
  })
})
