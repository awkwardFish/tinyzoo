import { describe, expect, it } from 'vitest'
import { BRANCH, LOG_TOP, branchGeometry, hangRect, heldReach, logTopArt } from './stage.ts'

describe('log seat', () => {
  it('interpolates the measured log top and clamps at the ends', () => {
    expect(logTopArt(0)).toBe(LOG_TOP[0])
    expect(logTopArt(32)).toBeCloseTo((LOG_TOP[0]! + LOG_TOP[1]!) / 2)
    expect(logTopArt(99999)).toBe(LOG_TOP[LOG_TOP.length - 1])
    expect(logTopArt(-50)).toBe(LOG_TOP[0])
  })
})

describe('finale tree', () => {
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [1440, 900],
  ] as const) {
    it(`keeps the branch on its trunk and beside the monkey at ${width}x${height}`, () => {
      const box = { w: 110, h: 124, left: 16 }
      const hang = hangRect(box.w, box.h)
      const hangRight = box.left + hang.left + hang.w
      const g = branchGeometry({
        width,
        height,
        hangRight,
        boxCentre: box.left + box.w / 2,
        landY: height * 0.8,
        scrollTotal: height * 0.9,
        trunkFoot: height * 0.8,
      })
      // Tip clears the hanging monkey, so the branch can pass beside him.
      expect(g.tipX).toBeGreaterThan(hangRight)
      // The branch's cut end is inside the trunk's wood.
      const root = g.branch.left + g.branch.width * (1 - BRANCH.cutEnd)
      const woodLeft = g.trunk.left + g.trunk.width * (62 / 340)
      const woodRight = g.trunk.left + g.trunk.width * (241 / 340)
      expect(root).toBeGreaterThan(woodLeft)
      expect(root).toBeLessThan(woodRight)
      // Trunk runs from above the screen (after the full scroll) down to the ground.
      expect(g.trunk.top + height * 0.9).toBeLessThan(0)
      expect(g.trunk.top + g.trunk.height).toBeGreaterThanOrEqual(height * 0.8 - 1)
      // The seat lands where asked.
      expect(g.seatTop + height * 0.9).toBeCloseTo(height * 0.8)
    })
  }
})

describe('held balloon reach', () => {
  it('reaches right of and above the body box', () => {
    const reach = heldReach()
    expect(reach.right).toBeGreaterThan(1.2)
    expect(reach.right).toBeLessThan(1.8)
    expect(reach.top).toBeLessThan(-0.3)
  })
})
