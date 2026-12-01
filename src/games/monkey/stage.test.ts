import { describe, expect, it } from 'vitest'
import { BRANCH, LOG_TOP, branchGeometry, finaleFrame, hangRect, heldReach, logTopArt } from './stage.ts'

describe('log seat', () => {
  it('interpolates the measured log top and clamps at the ends', () => {
    expect(logTopArt(0)).toBe(LOG_TOP[0])
    expect(logTopArt(32)).toBeCloseTo((LOG_TOP[0]! + LOG_TOP[1]!) / 2)
    expect(logTopArt(99999)).toBe(LOG_TOP[LOG_TOP.length - 1])
    expect(logTopArt(-50)).toBe(LOG_TOP[0])
  })
})

describe('finale tree', () => {
  for (const [width, height, boxW, boxH] of [
    [390, 844, 109, 122],
    [844, 390, 94, 105],
    [1440, 900, 220, 247],
  ] as const) {
    it(`frames the finale the same way at ${width}x${height}`, () => {
      const left = 16
      const hang = hangRect(boxW, boxH)
      const hangRight = left + hang.left + hang.w
      const frame = finaleFrame({ height, boxW, boxH, hudAbove: 68, hudOverBranch: 68 })
      const g = branchGeometry({ width, height, boxW, hangRight, landY: frame.landY, scrollTotal: frame.scrollTotal })
      // Hanging, his feet are just above where the branch arrives; his bunch is on screen.
      expect(frame.hangY + hang.top + hang.h).toBeLessThan(frame.landY)
      expect(frame.hangY + hang.fistY).toBeGreaterThan(68)
      expect(frame.landY).toBeLessThanOrEqual(height - 10)
      // The branch is in view from the start, and its tip clears the hanging monkey.
      expect(g.seatTop).toBeGreaterThan(0)
      expect(g.tipX).toBeGreaterThan(hangRight)
      // The branch's cut end is inside the trunk's wood; the trunk runs off both screen edges.
      const root = g.branch.left + g.branch.width * (1 - BRANCH.cutEnd)
      expect(root).toBeGreaterThan(g.trunk.left + g.trunk.width * (62 / 340))
      expect(root).toBeLessThan(g.trunk.left + g.trunk.width * (241 / 340))
      expect(g.trunk.top + frame.scrollTotal).toBeLessThan(0)
      expect(g.trunk.top + g.trunk.height).toBeGreaterThan(height)
      // Branch thickness follows the monkey, not the screen.
      expect(g.branch.height / boxW).toBeCloseTo(0.42, 1)
      // End drift is the same share of his width in every orientation.
      expect(frame.drift / boxW).toBeCloseTo(0.6)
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
