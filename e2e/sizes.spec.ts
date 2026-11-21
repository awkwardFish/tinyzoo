import { expect, test } from '@playwright/test'

const SIZES = [
  { name: '390', width: 390, height: 844, touch: true },
  { name: '844x390', width: 844, height: 390, touch: true },
  { name: '1440', width: 1440, height: 900, touch: false },
  { name: '1920', width: 1920, height: 1080, touch: false },
] as const

for (const size of SIZES) {
  test.describe(`level 2 at ${size.width}x${size.height}`, () => {
    test.use({
      viewport: { width: size.width, height: size.height },
      isMobile: size.touch,
      hasTouch: size.touch,
      deviceScaleFactor: 1,
    })

    test('balloons fill the play column', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem(
          'tinyzoo.save.v2',
          JSON.stringify({
            v: 2,
            stickers: {},
            sfx: 0,
            music: 0,
            voice: false,
            monkey: { unlocked: 2, stars: [3, 0, 0, 0, 0, 0] },
          }),
        )
      })
      await page.goto('/')
      const play = page.getByRole('button', { name: 'Play' })
      const monkey = page.locator('[data-animal="monkey"]')
      if (size.touch) {
        await play.tap({ force: true })
        await monkey.tap({ force: true })
      } else {
        await play.click({ force: true })
        await monkey.click({ force: true })
      }
      await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '2')
      await page.locator('.level-intro').waitFor({ state: 'hidden', timeout: 8_000 }).catch(() => {})
      const balloon = page.locator('.balloon:not([hidden]) svg').first()
      await balloon.waitFor({ state: 'visible', timeout: 12_000 })
      await page.waitForFunction(() => {
        const hand = document.querySelector('.hand.on')
        const hint = document.querySelector('.balloon[data-hint="yes"] svg')
        if (!hand || !hint) return false
        const box = hint.getBoundingClientRect()
        return box.top > 8 && box.bottom < window.innerHeight - 8
      }, undefined, { timeout: 15_000 })
      const layout = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll('.balloon')].map((node) => {
          const svg = node.querySelector('svg')?.getBoundingClientRect()
          return svg
            ? { match: (node as HTMLElement).dataset.match ?? '', top: svg.top, left: svg.left, right: svg.right, bottom: svg.bottom }
            : null
        }).filter((box): box is { match: string; top: number; left: number; right: number; bottom: number } => box !== null && box.bottom > 0 && box.top < window.innerHeight)
        const hand = document.querySelector('.hand.on')?.getBoundingClientRect()
        return { boxes, hand: hand ? { top: hand.top, left: hand.left, right: hand.right, bottom: hand.bottom } : null }
      })
      const insetBox = (box: { top: number; left: number; right: number; bottom: number }) => {
        const insetX = (box.right - box.left) * 0.06
        const insetY = (box.bottom - box.top) * 0.06
        return { top: box.top + insetY, bottom: box.bottom - insetY, left: box.left + insetX, right: box.right - insetX }
      }
      const overlap = (a: { top: number; left: number; right: number; bottom: number }, b: { top: number; left: number; right: number; bottom: number }) =>
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4
      for (let i = 0; i < layout.boxes.length; i++) {
        for (let j = i + 1; j < layout.boxes.length; j++) {
          expect(overlap(insetBox(layout.boxes[i]!), insetBox(layout.boxes[j]!))).toBe(false)
        }
      }
      const targets = layout.boxes.filter((box) => box.match === 'yes')
      const decoys = layout.boxes.filter((box) => box.match === 'no')
      expect(targets.length).toBeGreaterThan(0)
      if (layout.hand) {
        expect(targets.some((box) => overlap(layout.hand!, box))).toBe(true)
        expect(decoys.some((box) => overlap(layout.hand!, box))).toBe(false)
      }
      const clear = await page.evaluate(() => {
        const area = (rect: DOMRect) => rect.width > 8 && rect.height > 8
        const hit = (a: DOMRect, b: DOMRect) =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
        const blocks = ['.buddy', '.target-badge', '.basket']
          .map((selector) => document.querySelector(selector)?.getBoundingClientRect())
          .filter((rect): rect is DOMRect => Boolean(rect && area(rect)))
        const balloons = [...document.querySelectorAll('.balloon:not([hidden])')]
          .map((node) => node.getBoundingClientRect())
          .filter(area)
        return balloons.some((balloon) => blocks.some((block) => hit(balloon, block)))
      })
      expect(clear).toBe(false)
      const badge = await page.locator('.target-badge').boundingBox()
      if (!badge) throw new Error('missing badge')
      expect(badge.width).toBeGreaterThanOrEqual(120)
      expect(badge.height).toBeGreaterThanOrEqual(120)
      const levels = await page.locator('.open-map').boundingBox()
      if (!levels) throw new Error('missing levels button')
      expect(levels.width).toBeGreaterThanOrEqual(88)
      await expect(page.locator('.basket')).toBeVisible()
      const hinted = page.locator('.balloon[data-hint="yes"]')
      const hintId = await hinted.first().getAttribute('data-id')
      await page.waitForTimeout(1200)
      if (hintId && (await page.locator(`.balloon[data-id="${hintId}"]:not([hidden])`).count()) > 0) {
        await expect(page.locator('.balloon[data-hint="yes"]')).toHaveCount(1)
        await expect(page.locator('.balloon[data-hint="yes"]')).toHaveAttribute('data-id', hintId)
      }
      const stage = await page.locator('.field').boundingBox()
      const visual = await balloon.boundingBox()
      if (!stage || !visual) throw new Error('missing box')
      const short = Math.min(stage.width, stage.height)
      const painted = Math.max(...layout.boxes.map((box) => (box.right - box.left) * 0.9))
      expect(painted).toBeGreaterThanOrEqual(Math.min(108, Math.max(78, short * 0.36)))
      expect(painted).toBeLessThanOrEqual(210)
      expect(painted).toBeGreaterThanOrEqual(Math.min(200, short * 0.24) * 0.9 - 8)
      const hit = await page.locator('.balloon:not([hidden])').first().boundingBox()
      if (!hit) throw new Error('missing hit box')
      expect(hit.width).toBeGreaterThanOrEqual(visual.width * 1.15)
      await page.screenshot({ path: `/opt/cursor/artifacts/level2-${size.name}.png` })
    })
  })
}
