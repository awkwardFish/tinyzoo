import { describe, expect, it } from 'vitest'
import {
  BRANCH,
  LOG_TOP,
  RISE_STEPS_DEFAULT,
  branchGeometry,
  figureSpan,
  finaleFrame,
  finaleRigW,
  hangRect,
  heldReach,
  logTopArt,
  parseRiseHeights,
  riseTop,
} from './stage.ts'

describe('log seat', () => {
  it('interpolates the measured log top and clamps at the ends', () => {
    expect(logTopArt(0)).toBe(LOG_TOP[0])
    expect(logTopArt(32)).toBeCloseTo((LOG_TOP[0]! + LOG_TOP[1]!) / 2)
    expect(logTopArt(99999)).toBe(LOG_TOP[LOG_TOP.length - 1])
    expect(logTopArt(-50)).toBe(LOG_TOP[0])
  })
})

describe('finale climb', () => {
  const normal = (w: number, h: number) => (w > h ? Math.min(220, Math.max(84, h * 0.24)) : Math.min(220, Math.max(96, Math.min(w, h) * 0.28)))
  const shares: Record<string, { start: number; land: number; bunchTop: number }> = {}
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [1440, 900],
  ] as const) {
    it(`starts low and climbs to a branch near the top at ${width}x${height}`, () => {
      const boxW = finaleRigW(height, normal(width, height), 1.13)
      const boxH = boxW * 1.13
      expect(boxW).toBeLessThanOrEqual(normal(width, height))
      const seatTop = height * 0.92 - boxH * 0.93
      const topClear = height * 0.03
      const frame = finaleFrame({ height, boxW, boxH, topClear, logFeet: height * 0.92, steps: RISE_STEPS_DEFAULT })
      const span = figureSpan(boxW, boxH)
      // Five steps, one per balloon, evenly spaced and always going up.
      expect(frame.stepTops).toHaveLength(5)
      const gaps = frame.stepTops.slice(1).map((top, i) => frame.stepTops[i]! - top)
      for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0]!, 5)
      expect(gaps[0]!).toBeGreaterThan(height * 0.05)
      // First step: feet just above the log. Last: bunch at the top margin, feet just over the branch.
      expect(frame.stepTops[0]! + span.bottom).toBeLessThan(height * 0.92)
      expect(frame.stepTops[0]! + span.bottom).toBeGreaterThan(height * 0.92 - boxW * 0.2)
      expect(frame.stepTops[4]! + span.top).toBeCloseTo(topClear, 5)
      expect(frame.stepTops[4]! + span.bottom).toBeLessThan(frame.landY)
      shares[`${width}x${height}`] = { start: (seatTop + boxH) / height, land: frame.landY / height, bunchTop: (frame.stepTops[4]! + span.top) / height }
      // The rise is smooth between steps and stops at the last one.
      expect(riseTop(0, seatTop, frame.stepTops)).toBe(seatTop)
      expect(riseTop(2.5, seatTop, frame.stepTops)).toBeCloseTo((frame.stepTops[1]! + frame.stepTops[2]!) / 2)
      expect(riseTop(9, seatTop, frame.stepTops)).toBe(frame.stepTops[4])

      const hang = hangRect(boxW, boxH)
      const hangRight = 16 + hang.left + hang.w
      const g = branchGeometry({ width, height, boxW, hangRight, landY: frame.landY })
      // The branch waits in the upper half, right of him; trunk runs off both edges with the branch in it.
      expect(g.seatTop / height).toBeLessThan(0.5)
      expect(g.tipX).toBeGreaterThan(hangRight)
      const root = g.branch.left + g.branch.width * (1 - BRANCH.cutEnd)
      expect(root).toBeGreaterThan(g.trunk.left + g.trunk.width * (62 / 340))
      expect(root).toBeLessThan(g.trunk.left + g.trunk.width * (241 / 340))
      expect(g.trunk.top).toBeLessThan(0)
      expect(g.trunk.top + g.trunk.height).toBeGreaterThan(height)
      expect(g.branch.height / boxW).toBeCloseTo(0.42, 1)
      expect(frame.drift / boxW).toBeCloseTo(0.6)
    })
  }
  it('frames portrait and landscape the same way', () => {
    const p = shares['390x844']!
    const l = shares['844x390']!
    expect(Math.abs(p.land - l.land)).toBeLessThan(0.03)
    expect(Math.abs(p.bunchTop - l.bunchTop)).toBeLessThan(0.01)
  })
})

describe('rise heights file', () => {
  it('reads shares, other units, and objects, and refuses junk', () => {
    expect(parseRiseHeights([0, 0.3, 0.6, 1])).toEqual([0, 0.3, 0.6, 1])
    expect(parseRiseHeights({ heights: [40, 10, 20, 30] })).toEqual([0, 1 / 3, 2 / 3, 1])
    expect(parseRiseHeights({ steps: [{ y: 0 }, { y: 0.5 }, { y: 1 }] })).toEqual([0, 0.5, 1])
    expect(parseRiseHeights(undefined)).toBeNull()
    expect(parseRiseHeights({ heights: ['a'] })).toBeNull()
    expect(parseRiseHeights([5, 5])).toBeNull()
  })
})

describe('held balloon reach', () => {
  it('reaches right of and above the body box', () => {
    const reach = heldReach()
    expect(reach.right).toBeGreaterThan(1.2)
    expect(reach.right).toBeLessThan(1.8)
    expect(reach.top).toBeLessThan(-0.3)
  })
})
