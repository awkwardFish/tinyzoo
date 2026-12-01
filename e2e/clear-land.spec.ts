import { expect, test } from '@playwright/test'

test.use({
  video: 'on',
  viewport: { width: 844, height: 390 },
  isMobile: false,
  hasTouch: true,
  deviceScaleFactor: 1,
})

test('landscape wrong tap, then a match', async ({ page }) => {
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
        monkey: { unlocked: 9, stars: Array.from({ length: 12 }, () => 0) },
      }),
    )
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Play' }).click({ force: true })
  await page.locator('[data-animal="monkey"]').click({ force: true })
  // The monkey opens the level map; start the unlocked level.
  await page.locator('.level-node.current').click({ force: true })
  await expect(page.locator('.sky-cloud')).toHaveCount(0)
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '9')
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
