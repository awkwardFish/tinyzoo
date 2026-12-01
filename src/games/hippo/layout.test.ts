import { describe, expect, it } from 'vitest'
import { layoutFor, pondSpot } from './layout.ts'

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
    ]) {
      it(`${board.w}x${board.h} at ${w}x${h}: big cells, on screen, clear of Hippo and the back button`, () => {
        const l = layoutFor(w, h, board, scene(w, h), safe)
        expect(l.cell).toBeGreaterThanOrEqual(h < 400 || w < 380 ? 60 : 64)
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
        expect(pondSpot(l, 0, 4).y).toBeLessThan(h)
      })
    }
  }
})
