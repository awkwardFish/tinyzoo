import { describe, expect, it } from 'vitest'
import riseJson from '../../../art/v1/rive/monkey/rise-heights.json'
import {
  BRANCH,
  LOG_TOP,
  RISE_DEFAULT,
  boxTopAt,
  branchGeometry,
  cameraLift,
  climbPlan,
  finaleRigW,
  flyFigure,
  heldReach,
  logTopArt,
  parseRise,
} from './stage.ts'

describe('log seat', () => {
  it('interpolates the measured log top and clamps at the ends', () => {
    expect(logTopArt(0)).toBe(LOG_TOP[0])
    expect(logTopArt(32)).toBeCloseTo((LOG_TOP[0]! + LOG_TOP[1]!) / 2)
    expect(logTopArt(99999)).toBe(LOG_TOP[LOG_TOP.length - 1])
    expect(logTopArt(-50)).toBe(LOG_TOP[0])
  })
})

describe('rise heights from the art', () => {
  it('reads rise-heights.json and reproduces its per-balloon seats', () => {
    const plan = parseRise(riseJson)
    expect(plan.n).toBe(5)
    expect(plan.branch).toBe(2.5)
    expect(plan.stepS).toBeCloseTo(0.85)
    expect(plan.lastS).toBeCloseTo(1.4)
    // With the art's own branch height the formula gives the README table.
    const seats = climbPlan({ boxH: 100, logTop: 1000, topClear: 9999, plan }).seats
    const table = riseJson.seat_height_by_count as Record<string, number>
    seats.forEach((seat, i) => expect(seat).toBeCloseTo(table[String(i + 1)]!, 2))
  })
  it('falls back to the README numbers for junk', () => {
    expect(parseRise(undefined)).toEqual(RISE_DEFAULT)
    expect(parseRise({ N: 'x', branch_top_above_log: -3 })).toEqual(RISE_DEFAULT)
    expect(parseRise({ N: 7 }).n).toBe(7)
  })
})

describe('finale climb', () => {
  const normal = (w: number, h: number) => (w > h ? Math.min(220, Math.max(84, h * 0.24)) : Math.min(220, Math.max(96, Math.min(w, h) * 0.28)))
  const aspect = 985 / 876
  const plan = RISE_DEFAULT
  const ends: Record<string, number> = {}
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [1440, 900],
  ] as const) {
    it(`starts low and climbs one equal step per balloon to a high branch at ${width}x${height}`, () => {
      const boxW = finaleRigW(height, normal(width, height), aspect, plan)
      const boxH = boxW * aspect
      expect(boxW).toBeLessThanOrEqual(normal(width, height))
      const logTop = height * 0.92
      const topClear = height * 0.03
      const climb = climbPlan({ boxH, logTop, topClear, plan })
      expect(climb.seats).toHaveLength(5)
      expect(climb.branch).toBeGreaterThanOrEqual(plan.branch)
      // First balloon: feet just off the log. Then equal steps, the last one hovering just over the branch.
      expect(climb.seats[0]).toBeCloseTo(plan.hangFeet + plan.firstFeet)
      const gaps = climb.seats.slice(1).map((seat, i) => seat - climb.seats[i]!)
      for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0]!, 6)
      expect(climb.hover).toBeCloseTo(climb.branch + plan.hangFeet + plan.hoverGap)
      expect(climb.seats[4]).toBeCloseTo(climb.hover)
      // On the last step the bunch reaches the top margin (lifting the camera if needed), never above it.
      const fig = flyFigure(plan)
      const top = boxTopAt(climb.hover, logTop, boxH)
      const lift = cameraLift(top, boxH, topClear, true, plan)
      expect(top + lift - fig.bunchAbove * boxH).toBeGreaterThanOrEqual(topClear - 0.01)
      expect(top + lift - fig.bunchAbove * boxH).toBeLessThan(topClear + boxH * 0.5)
      // Where the branch ends up on screen: in the upper half.
      const branchY = logTop - climb.branch * boxH + lift
      expect(branchY / height).toBeLessThan(0.5)
      ends[`${width}x${height}`] = branchY / height

      const hangRight = 16 + fig.right * boxW
      const g = branchGeometry({ width, height, boxW, hangRight, landY: logTop - climb.branch * boxH })
      expect(g.tipX).toBeGreaterThan(hangRight)
      const root = g.branch.left + g.branch.width * (1 - BRANCH.cutEnd)
      expect(root).toBeGreaterThan(g.trunk.left + g.trunk.width * (62 / 340))
      expect(root).toBeLessThan(g.trunk.left + g.trunk.width * (241 / 340))
      expect(g.trunk.top).toBeLessThan(0)
      expect(g.trunk.top + g.trunk.height).toBeGreaterThan(height)
    })
  }
  it('lands at a similar height in portrait and landscape', () => {
    expect(Math.abs(ends['390x844']! - ends['844x390']!)).toBeLessThan(0.1)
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
