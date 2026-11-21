import { expect, test } from '@playwright/test'

const SIZES = [
  { name: '390', width: 390, height: 844, touch: true },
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
      const balloon = page.locator('.balloon svg').first()
      await balloon.waitFor({ state: 'visible', timeout: 12_000 })
      await page.waitForFunction(() => {
        return [...document.querySelectorAll('.balloon')].some((node) => {
          const box = node.getBoundingClientRect()
          const mid = box.top + box.height / 2
          return mid > window.innerHeight * 0.28 && mid < window.innerHeight * 0.72
        })
      }, undefined, { timeout: 12_000 })
      const stage = await page.locator('.play-monkey .stage').boundingBox()
      const visual = await balloon.boundingBox()
      if (!stage || !visual) throw new Error('missing box')
      const short = Math.min(stage.width, stage.height)
      const painted = visual.width * 0.9
      expect(painted).toBeGreaterThanOrEqual(108)
      expect(painted).toBeLessThanOrEqual(210)
      expect(painted).toBeGreaterThanOrEqual(Math.min(200, short * 0.2) - 6)
      const hit = await page.locator('.balloon').first().boundingBox()
      if (!hit) throw new Error('missing hit box')
      expect(hit.width).toBeGreaterThanOrEqual(visual.width * 1.15)
      await page.screenshot({ path: `/opt/cursor/artifacts/level2-${size.name}.png` })
    })
  })
}
