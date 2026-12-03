import { expect, test } from '@playwright/test'
import { v3Node, v4Save } from './monkey-v4.ts'

test.use({
  video: 'on',
  viewport: { width: 844, height: 390 },
  isMobile: false,
  hasTouch: true,
  deviceScaleFactor: 1,
})

test('landscape wrong tap, then a match', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript((save) => {
    localStorage.setItem('tinyzoo.save.v2', JSON.stringify(save))
  }, v4Save())
  await page.goto('/')
  await page.locator('.title:not(.preparing)').waitFor()
  await page.getByRole('button', { name: 'Play' }).click({ force: true })
  await page.locator('.hub-screen:not(.preparing)').waitFor()
  await page.locator('[data-animal="monkey"]').click({ force: true })
  // The monkey opens the level map; start the unlocked level.
  // v4: v3 L9 left the list; v3 L4 (map level 2) has the same wrong-tap-then-match flow.
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator(v3Node(4)).click({ force: true })
  await expect(page.locator('.sky-cloud')).toHaveCount(0)
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '4')
  const miss = page.locator('.balloon[data-match="no"]').first()
  await expect(miss).toBeVisible({ timeout: 8_000 })
  await miss.click({ force: true })
  await expect(page.locator('.hold')).toHaveClass(/oops|redirect/)
  await expect(page.locator('.meter')).toHaveAttribute('data-filled', '0')
  const started = Date.now()
  while ((await page.locator('.slot.filled').count()) === 0 && Date.now() - started < 12_000) {
    const good = page.locator('.balloon[data-match="yes"]:visible').first()
    if ((await good.count()) === 0) {
      await page.waitForTimeout(150)
      continue
    }
    await good.click({ force: true })
    await page.waitForTimeout(800)
  }
  await expect(page.locator('.slot.filled')).toHaveCount(1)
})
