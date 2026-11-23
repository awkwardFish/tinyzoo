import { describe, expect, it } from 'vitest'
import { bunchAngles, slotLayout } from './slots.ts'

describe('slot layout', () => {
  it('clears a 72px button band and stays on screen', () => {
    for (const width of [360, 390, 844, 1440, 1920]) {
      for (const goal of [6, 8, 9, 10]) {
        const plan = slotLayout(goal, width, width > 900 ? 900 : 844, false)
        expect(plan.slot).toBeGreaterThanOrEqual(40)
        expect(plan.top).toBeGreaterThanOrEqual(12 + 72 + 8)
        expect(plan.groupLeft).toBeGreaterThanOrEqual(8)
      }
      const finale = slotLayout(8, width, 844, true)
      expect(finale.targetW).toBeGreaterThanOrEqual(88)
      expect(finale.slot).toBeGreaterThanOrEqual(40)
    }
  })

  it('keeps every bunch string inside twenty degrees of vertical', () => {
    expect(bunchAngles(3).every((angle) => Math.abs(angle) <= 20)).toBe(true)
  })
})
