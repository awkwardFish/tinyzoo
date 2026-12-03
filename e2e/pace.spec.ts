import { expect, test } from '@playwright/test'
import { ARTIFACTS } from './artifacts.ts'

test.use({
  video: 'on',
  viewport: { width: 1440, height: 900 },
  isMobile: false,
  hasTouch: false,
  deviceScaleFactor: 1,
})

test('balloons keep coming, a few at a time', async ({ page }) => {
  test.setTimeout(60_000)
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
  await page.locator('.title:not(.preparing)').waitFor()
  await page.getByRole('button', { name: 'Play' }).click({ force: true })
  await page.locator('.hub-screen:not(.preparing)').waitFor()
  await page.locator('[data-animal="monkey"]').click({ force: true })
  // The monkey opens the level map; start the unlocked level.
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator('.level-node.current').click({ force: true })
  await expect(page.locator('.hold')).toBeVisible()
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-ready', 'yes', { timeout: 15_000 })
  const counts: number[] = []
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(1000)
    // On screen and not faded out under the HUD (a balloon below the bottom edge has not arrived yet).
    counts.push(
      await page.evaluate(
        () =>
          [...document.querySelectorAll<HTMLElement>('.balloon')].filter((node) => {
            const box = node.getBoundingClientRect()
            const shown = node.parentElement?.style.visibility !== 'hidden' && Number(getComputedStyle(node).opacity) > 0.05
            return shown && box.bottom > 0 && box.top < window.innerHeight && box.width > 4
          }).length,
      ),
    )
  }
  // Level 2: two lanes on a phone, one more balloon than lanes (Erez: more balloons at once), never empty.
  expect(counts.every((count) => count >= 1)).toBe(true)
  expect(Math.max(...counts)).toBeLessThanOrEqual(4)
  expect(Math.max(...counts)).toBeGreaterThanOrEqual(3)
  await page.screenshot({ path: `${ARTIFACTS}/level2-pace.png` })
})
