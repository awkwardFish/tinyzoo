import { describe, expect, it } from 'vitest'
import { HIPPO_TRAYS } from '../../progress/save.ts'
import { FULL_SEARCH_CELLS, Hinter, LEVELS, TRAY_COUNT, apply, canon, cleared, legal, moves, run, searchToGoal, solve, startPos, type Level, type Pos } from './logic.ts'

describe('hippo levels', () => {
  it('has the 15 verified trays in order, 3x3 to 6x7, never 7 wide', () => {
    expect(TRAY_COUNT).toBe(15)
    expect(HIPPO_TRAYS).toBe(TRAY_COUNT)
    LEVELS.forEach((level, i) => {
      expect(level.level).toBe(i + 1)
      expect(level.w).toBeGreaterThanOrEqual(3)
      expect(level.w).toBeLessThanOrEqual(6)
      expect(level.h).toBeLessThanOrEqual(7)
    })
    expect(LEVELS.map((l) => `${l.w}x${l.h}`)).toEqual(['3x3', '3x3', '3x3', '3x4', '4x4', '4x4', '4x4', '5x5', '5x5', '5x6', '5x6', '6x6', '6x6', '6x7', '6x7'])
  })

  for (const level of LEVELS) {
    it(`level ${level.level} "${level.name}": the json line replays in ${level.minMoves} drags`, () => {
      let pos = canon(level, startPos(level))
      expect(level.solution.length).toBe(level.minMoves)
      for (const move of level.solution) {
        expect(legal(level, pos, move)).toBe(true)
        pos = canon(level, apply(level, pos, move))
      }
      expect(cleared(pos)).toBe(true)
      if (level.w * level.h <= FULL_SEARCH_CELLS) expect(solve(level, startPos(level))?.length).toBe(level.minMoves)
    })

    it(`level ${level.level}: following the hints from the start clears it in ${level.minMoves} drags, all from the stored line`, () => {
      const hinter = new Hinter(level)
      let pos = startPos(level)
      let drags = 0
      while (!cleared(pos)) {
        const h = hinter.next(pos)!
        expect(h.source).toBe('line')
        expect(legal(level, pos, h.move)).toBe(true)
        pos = apply(level, pos, h.move)
        drags++
        expect(drags).toBeLessThanOrEqual(level.minMoves)
      }
      expect(drags).toBe(level.minMoves)
    })
  }

  it('never gets stuck: after random wandering, the hints still clear every tray, quickly', () => {
    let seed = 7
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
    let slowest = 0
    for (const level of LEVELS) {
      for (let trial = 0; trial < 3; trial++) {
        let pos: Pos = startPos(level)
        for (let step = 0; step < 6 + trial * 6; step++) {
          const options = moves(level, pos).filter((move) => move.cells > 0)
          if (!options.length) break
          pos = apply(level, pos, options[Math.floor(rnd() * options.length)]!)
        }
        const hinter = new Hinter(level)
        for (let drags = 0; !cleared(pos); drags++) {
          const t0 = performance.now()
          const h = hinter.next(pos)
          slowest = Math.max(slowest, performance.now() - t0)
          expect(h).not.toBeNull()
          expect(legal(level, pos, h!.move)).toBe(true)
          pos = apply(level, pos, h!.move)
          expect(drags).toBeLessThan(80)
        }
      }
    }
    // A phone is a few times slower than this machine; a hint must never stall it.
    expect(slowest).toBeLessThan(400)
  })

  it('the capped search gives up (null) instead of running long', () => {
    const level = LEVELS[14]!
    expect(searchToGoal(level, startPos(level), 5)).toBeNull()
    const line = searchToGoal(level, startPos(level), 50000)
    expect(line).not.toBeNull()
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
