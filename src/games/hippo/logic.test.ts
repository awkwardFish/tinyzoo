import { describe, expect, it } from 'vitest'
import { HIPPO_TRAYS } from '../../progress/save.ts'
import { HINT_CAP, Hinter, LEVELS, TRAY_COUNT, apply, cleared, isGrey, legal, moves, run, searchToGoal, startPos, type Level, type Pos } from './logic.ts'

describe('hippo levels', () => {
  it('has the 15 v3 trays in order, 3x3 to 6x7, never 7 wide, with the approved ramp', () => {
    expect(TRAY_COUNT).toBe(15)
    expect(HIPPO_TRAYS).toBe(TRAY_COUNT)
    LEVELS.forEach((level, i) => {
      expect(level.level).toBe(i + 1)
      expect(level.w).toBeGreaterThanOrEqual(3)
      expect(level.w).toBeLessThanOrEqual(6)
      expect(level.h).toBeLessThanOrEqual(7)
    })
    expect(LEVELS.map((l) => `${l.w}x${l.h}`)).toEqual(['3x3', '3x3', '3x3', '3x4', '4x4', '4x4', '4x4', '5x5', '5x5', '5x6', '5x6', '6x6', '6x6', '6x7', '6x7'])
    // DESIGN.md §13.3: min drags 1, 3, 5, 6, 7, 7, 10, 9, 12, 11, 12, 13, 14, 15, 16.
    expect(LEVELS.map((l) => l.minMoves)).toEqual([1, 3, 5, 6, 7, 7, 10, 9, 12, 11, 12, 13, 14, 15, 16])
    // New things: twin doors from L6, grey toys from L8, 3-cell toys from L10.
    const twin = (l: Level) => l.doors.some((d, i) => l.doors.findIndex((e) => e.colour === d.colour) !== i)
    expect(LEVELS.findIndex(twin) + 1).toBe(6)
    expect(LEVELS.findIndex((l) => l.toys.some(isGrey)) + 1).toBe(8)
    expect(LEVELS.findIndex((l) => l.toys.some((t) => t.shape === '3x1' || t.shape === '1x3')) + 1).toBe(10)
  })

  for (const level of LEVELS) {
    it(`level ${level.level} "${level.name}": the json line replays in ${level.minMoves} drags`, () => {
      let pos = startPos(level)
      expect(level.solution.length).toBe(level.minMoves)
      for (const move of level.solution) {
        expect(legal(level, pos, move)).toBe(true)
        expect(cleared(level, pos)).toBe(false)
        pos = apply(level, pos, move)
      }
      expect(cleared(level, pos)).toBe(true)
      // Grey toys are still there (they poof after); no grey toy ever leaves.
      level.toys.forEach((toy, i) => expect(pos[i] !== null).toBe(isGrey(toy)))
    })

    it(`level ${level.level}: following the hints from the start clears it in ${level.minMoves} drags, all from the stored line`, () => {
      const hinter = new Hinter(level)
      let pos = startPos(level)
      let drags = 0
      while (!cleared(level, pos)) {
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
        for (let drags = 0; !cleared(level, pos); drags++) {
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

  it('weighted A* (f = g + 2h) finds a line from the start of every tray within the 20,000 cap', () => {
    for (const level of LEVELS) {
      const { line, expanded } = searchToGoal(level, startPos(level))
      expect(line, `L${level.level}`).not.toBeNull()
      expect(expanded).toBeLessThanOrEqual(HINT_CAP)
      let pos = startPos(level)
      for (const move of line!) {
        expect(legal(level, pos, move)).toBe(true)
        pos = apply(level, pos, move)
      }
      expect(cleared(level, pos)).toBe(true)
    }
  })

  it('plain A* (weight 1) agrees with the stored minimum on the small trays', () => {
    for (const level of LEVELS.slice(0, 8)) expect(searchToGoal(level, startPos(level), 200000, 1).line?.length, `L${level.level}`).toBe(level.minMoves)
  })

  it('the capped search gives up (null) instead of running long, and the hint falls back to a toy that can move', () => {
    const level = LEVELS[14]!
    expect(searchToGoal(level, startPos(level), 5).line).toBeNull()
    let pos = startPos(level)
    pos = apply(level, pos, moves(level, pos).find((m) => m.cells > 0)!)
    const h = new Hinter(level, 0).next(pos)!
    expect(h.source).toBe('any')
    expect(legal(level, pos, h.move)).toBe(true)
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

  it('either twin door lets its colour out', () => {
    const level = board({
      toys: [{ colour: 'R', shape: '1x1', x: 1, y: 1 }],
      doors: [
        { side: 'S', start: 1, length: 1, colour: 'R' },
        { side: 'E', start: 1, length: 1, colour: 'R' },
      ],
    })
    expect(run(level, startPos(level), 0, 'S').stop.kind).toBe('exit')
    expect(run(level, startPos(level), 0, 'E').stop.kind).toBe('exit')
  })

  it('a grey toy never leaves: at a door it bonks, and the tray is clear without it', () => {
    const level = board({
      toys: [
        { colour: 'X', shape: '1x1', x: 1, y: 1 },
        { colour: 'R', shape: '1x1', x: 0, y: 0 },
      ],
      doors: [{ side: 'S', start: 1, length: 1, colour: 'R' }],
    })
    const r = run(level, startPos(level), 0, 'S')
    expect(r.stop).toEqual({ kind: 'door', doors: [0] })
    expect(moves(level, startPos(level)).some((m) => m.toy === 0 && m.cells < 0)).toBe(false)
    expect(cleared(level, [[1, 1], null])).toBe(true)
    expect(cleared(level, startPos(level))).toBe(false)
  })

  it('a 3-cell toy leaves lengthwise through a 1-cell door; sideways only through a 3-cell door', () => {
    const level = board({
      w: 4,
      h: 4,
      toys: [{ colour: 'G', shape: '3x1', x: 0, y: 1 }],
      doors: [
        { side: 'E', start: 1, length: 1, colour: 'G' },
        { side: 'S', start: 1, length: 1, colour: 'G' },
      ],
    })
    expect(run(level, startPos(level), 0, 'E')).toEqual({ cells: 1, stop: { kind: 'exit' } })
    expect(run(level, startPos(level), 0, 'S').stop.kind).toBe('door')
    const wide = { ...level, doors: [{ side: 'S' as const, start: 0, length: 3, colour: 'G' as const }] }
    expect(run(wide, startPos(wide), 0, 'S').stop.kind).toBe('exit')
    const tall = board({ w: 3, h: 4, toys: [{ colour: 'B', shape: '1x3', x: 1, y: 0 }], doors: [{ side: 'S', start: 1, length: 1, colour: 'B' }] })
    expect(run(tall, startPos(tall), 0, 'S')).toEqual({ cells: 1, stop: { kind: 'exit' } })
  })

  it('stops at toys and rocks without a bonk', () => {
    const level = board({ rocks: [[1, 2]], toys: [{ colour: 'Y', shape: '1x1', x: 1, y: 0 }], doors: [{ side: 'S', start: 1, length: 1, colour: 'Y' }] })
    expect(run(level, startPos(level), 0, 'S')).toEqual({ cells: 1, stop: { kind: 'block' } })
  })
})
