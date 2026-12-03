import { expect, test, type Page } from '@playwright/test'
import { ARTIFACTS } from './artifacts.ts'

test.use({
  video: 'on',
  viewport: { width: 844, height: 390 },
  isMobile: false,
  hasTouch: true,
  deviceScaleFactor: 1,
})

async function tapMatch(page: Page) {
  if ((await page.locator('.celebrate').count()) > 0) return
  const balloon = page.locator('.balloon[data-match="yes"]:not(.boss)')
  const started = Date.now()
  while (Date.now() - started < 8_000) {
    const count = await balloon.count()
    for (let i = 0; i < count; i++) {
      const box = await balloon.nth(i).boundingBox()
      if (!box) continue
      const y = box.y + box.height / 2
      if (y < 36 || y > (page.viewportSize()?.height ?? 400) - 36) continue
      // Skip balloons faded under the HUD: they take no taps, so a click there is not an attempt.
      const live = await balloon.nth(i).evaluate((node) => getComputedStyle(node).pointerEvents !== 'none').catch(() => false)
      if (!live) continue
      await balloon.nth(i).click({ force: true, timeout: 1_000 }).catch(() => {})
      return
    }
    await page.waitForTimeout(120)
  }
}

test('landscape level 1 to level 2', async ({ page }) => {
  test.setTimeout(90_000)
  await page.addInitScript(() => {
    localStorage.setItem(
      'tinyzoo.save.v2',
      JSON.stringify({
        v: 2,
        stickers: {},
        sfx: 0,
        music: 0,
        voice: false,
        monkey: { unlocked: 1, stars: [0, 0, 0, 0, 0, 0] },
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
  await page.waitForTimeout(2200)
  await page.screenshot({ path: `${ARTIFACTS}/play-844x390.png`, animations: 'disabled' })
  for (let i = 0; i < 12; i++) {
    if ((await page.locator('.celebrate').count()) > 0) break
    await tapMatch(page)
    await page.waitForTimeout(400)
  }
  await expect(page.locator('.celebrate')).toBeVisible({ timeout: 8_000 })
  await page.screenshot({ path: `${ARTIFACTS}/break-844x390.png`, animations: 'disabled' })
  await page.waitForTimeout(2600)
  await page.getByRole('button', { name: 'Next' }).click({ force: true })
  await expect(page.locator('.level-map')).toBeVisible({ timeout: 5_000 })
  // v4: map level 2 runs v3 L4 (Pop the shape) unchanged.
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator('.level-node[data-v3="4"]').click({ force: true })
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '4', { timeout: 5_000 })
  await page.waitForTimeout(1600)
})
