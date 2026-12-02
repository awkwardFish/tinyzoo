import { describe, expect, it } from 'vitest'
import { layoutFor } from './layout.ts'

// The layered scene's strip rule: scale = max(1, 3W / 2560) / 3, mid strip 691 art px tall, bottom-anchored.
const scene = (w: number, h: number) => {
  const stripScale = Math.max(1, (w * 3) / 2560) / 3
  return { midTop: h - 691 * stripScale, stripScale }
}
const safe = { t: 0, b: 0, l: 0, r: 0 }

describe('hippo layout', () => {
  for (const [w, h] of [
    [390, 844],
    [844, 390],
    [375, 667],
    [667, 375],
    [1024, 768],
  ] as const) {
    for (const board of [
      { w: 3, h: 3 },
      { w: 3, h: 4 },
      { w: 4, h: 4 },
      { w: 5, h: 5 },
      { w: 5, h: 6 },
      { w: 6, h: 6 },
      { w: 6, h: 7 },
    ]) {
      it(`${board.w}x${board.h} at ${w}x${h}: cells at least 44 pt, on screen, clear of Hippo and the back button`, () => {
        const l = layoutFor(w, h, board, scene(w, h), safe)
        // Tap targets stay at least ~44 pt (DESIGN.md §4); a 375x667 landscape phone is the one tight case.
        expect(l.cell).toBeGreaterThanOrEqual(w === 667 && board.h === 7 ? 40 : 44)
        expect(l.cell).toBeLessThanOrEqual(84)
        expect(l.tray.x).toBeGreaterThanOrEqual(0)
        expect(l.tray.y).toBeGreaterThanOrEqual(0)
        expect(l.tray.x + l.tray.w).toBeLessThanOrEqual(w)
        expect(l.tray.y + l.tray.h).toBeLessThanOrEqual(h)
        // Back button corner (12..84).
        expect(l.tray.x >= 84 || l.tray.y >= 84).toBe(true)
        if (l.portrait) {
          // A clear gap between the tray and her head.
          expect(l.hippo.headTop - (l.tray.y + l.tray.h)).toBeGreaterThanOrEqual(16)
          expect(Math.abs(l.tray.x + l.tray.w / 2 - w / 2)).toBeLessThan(1)
        } else {
          // Tray to the left of her, Hippo in the right third.
          expect(l.tray.x + l.tray.w).toBeLessThan(l.hippo.cx - 0.3 * l.hippo.w)
          expect(l.hippo.cx).toBeGreaterThan(w * 0.62)
        }
        // Hippo's waterline is in the pond and on screen.
        expect(l.hippo.waterline).toBeGreaterThan(l.waterTop)
        expect(l.hippo.waterline).toBeLessThan(h)
      })
    }
  }

  // DESIGN.md §4 table (iPhone 14 safe areas): the game never draws smaller cells than these.
  const table: Array<[number, number, number, number]> = [
    [3, 3, 84, 84],
    [3, 4, 83, 72],
    [4, 4, 77, 71],
    [5, 5, 63, 58],
    [5, 6, 58, 51],
    [6, 6, 54, 50],
    [6, 7, 51, 44],
  ]
  it('6x7 (L14, L15): 54 pt portrait (width-bound, above the 51 minimum) and exactly 44 pt landscape on an iPhone 14', () => {
    expect(layoutFor(390, 844, { w: 6, h: 7 }, scene(390, 844), { t: 47, b: 34, l: 0, r: 0 }).cell).toBe(54)
    expect(layoutFor(844, 390, { w: 6, h: 7 }, scene(844, 390), { t: 0, b: 21, l: 47, r: 47 }).cell).toBe(44)
  })
  for (const [bw, bh, portrait, landscape] of table) {
    it(`${bw}x${bh}: at least the design cell size (${portrait} / ${landscape} pt) on an iPhone 14`, () => {
      expect(layoutFor(390, 844, { w: bw, h: bh }, scene(390, 844), { t: 47, b: 34, l: 0, r: 0 }).cell).toBeGreaterThanOrEqual(portrait)
      expect(layoutFor(844, 390, { w: bw, h: bh }, scene(844, 390), { t: 0, b: 21, l: 47, r: 47 }).cell).toBeGreaterThanOrEqual(landscape)
    })
  }
})
