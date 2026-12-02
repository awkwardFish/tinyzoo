import { describe, expect, it } from 'vitest'
import { PATTERN_GAPS, ROPE_SNAP, hitsCapsule, isTwin, leanFrom, makeCourse, makeTrack, makeTwins, patternAt, patternChoices, riseSpeed, slotAfter, snapTo } from './rules.ts'

const seeded = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)

describe('L3 twins', () => {
  it('three pairs that need colour AND shape: two share a colour, two share a shape, none straight across', () => {
    for (let s = 1; s < 40; s++) {
      const { left, right } = makeTwins(seeded(s))
      expect(left).toHaveLength(3)
      for (const t of left) expect(right.filter((r) => isTwin(r, t))).toHaveLength(1)
      expect(new Set(left.map((t) => t.color)).size).toBe(2)
      expect(new Set(left.map((t) => t.shape)).size).toBe(2)
      expect(left.some((t, i) => isTwin(t, right[i]!))).toBe(false)
    }
  })
  it('the rope end snaps within 48 pt only', () => {
    const pts = [{ x: 0, y: 0 }, null, { x: 100, y: 0 }]
    expect(snapTo(pts, 30, 30)).toBe(0)
    expect(snapTo(pts, ROPE_SNAP + 1, 0)).toBe(-1)
    expect(snapTo(pts, 95, 4)).toBe(2)
  })
})

describe('L4 track', () => {
  it('2 balloons then 3, more swaps each round, the banana is tracked through every swap', () => {
    const rounds = makeTrack(seeded(3))
    expect(rounds.map((r) => r.n)).toEqual([2, 3, 3])
    expect(rounds.map((r) => r.swaps.length)).toEqual([1, 2, 3])
    for (const r of rounds) {
      for (const [a, b] of r.swaps) expect(a).not.toBe(b)
      const end = slotAfter(r, r.banana)
      expect(end).toBeGreaterThanOrEqual(0)
      expect(end).toBeLessThan(r.n)
    }
    expect(slotAfter({ n: 3, banana: 0, swaps: [[0, 1], [1, 2]] }, 0)).toBe(2)
  })
})

describe('L5 pattern', () => {
  it('red-blue-red-blue, 4 gaps, the two choices always hold the right one', () => {
    expect([0, 1, 2, 3, 4].map(patternAt)).toEqual(['red', 'blue', 'red', 'blue', 'red'])
    expect(PATTERN_GAPS).toBe(4)
    for (let g = 4; g < 8; g++) {
      const c = patternChoices(g, seeded(g))
      expect(c).toContain(patternAt(g))
      expect(new Set(c).size).toBe(2)
    }
  })
})

describe('L6 steer', () => {
  it('8 branches from the sides, short first, gaps narrowing, bananas on the safe side', () => {
    const c = makeCourse(844, seeded(5))
    expect(c.branches).toHaveLength(8)
    expect(c.branches.slice(0, 3).every((b) => !b.long)).toBe(true)
    expect(c.branches.slice(3).every((b) => b.long)).toBe(true)
    const gaps = c.branches.slice(1).map((b, i) => b.y - c.branches[i]!.y)
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]!).toBeLessThan(gaps[i - 1]!)
    c.bananas.forEach((n, i) => {
      const next = c.branches[i + 1]!
      expect(n.y).toBeGreaterThan(c.branches[i]!.y)
      expect(n.y).toBeLessThan(next.y)
      expect(next.side === 'left' ? n.x > 0.5 : n.x < 0.5).toBe(true)
    })
    expect(c.length).toBeGreaterThan(c.branches[7]!.y)
  })
  it('the speed rises slowly; the lean has hysteresis and is never both', () => {
    expect(riseSpeed(844, 0, 1000)).toBeLessThan(riseSpeed(844, 1000, 1000))
    expect(leanFrom(-50, null)).toBe('left')
    expect(leanFrom(-20, 'left')).toBe('left')
    expect(leanFrom(-10, 'left')).toBeNull()
    expect(leanFrom(30, null)).toBeNull()
    expect(leanFrom(50, 'left')).toBe('right')
  })
  it('a bump is the wood capsule only', () => {
    const wood = { x0: 0, x1: 200, y0: 100, y1: 136 }
    expect(hitsCapsule(150, 118, 20, wood)).toBe(true)
    expect(hitsCapsule(240, 118, 20, wood)).toBe(false)
    expect(hitsCapsule(150, 60, 20, wood)).toBe(false)
  })
})
