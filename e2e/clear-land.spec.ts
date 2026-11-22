import { expect, test } from '@playwright/test'

test.use({
  video: 'on',
  viewport: { width: 844, height: 390 },
  isMobile: false,
  hasTouch: true,
  deviceScaleFactor: 1,
})

test('landscape cloud, a wrong tap, and a match', async ({ page }) => {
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
  await expect(page.locator('.sky-cloud')).toBeVisible()
  await page.waitForTimeout(900)
  const miss = page.locator('.balloon[data-match="no"]').first()
  await expect(miss).toBeVisible({ timeout: 8_000 })
  const bad = await miss.boundingBox()
  if (bad) await page.mouse.click(bad.x + bad.width / 2, bad.y + bad.height / 2)
  await page.waitForTimeout(700)
  const good = page.locator('.balloon[data-match="yes"]').first()
  const box = await good.boundingBox()
  if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForTimeout(1200)
})
