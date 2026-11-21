import { expect, test } from '@playwright/test'

test.use({
  video: 'on',
  viewport: { width: 1440, height: 900 },
  isMobile: false,
  hasTouch: false,
  deviceScaleFactor: 1,
})

test('balloons arrive one at a time', async ({ page }) => {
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
  await page.getByRole('button', { name: 'Play' }).click({ force: true })
  await page.locator('[data-animal="monkey"]').click({ force: true })
  await page.locator('.level-intro').waitFor({ state: 'hidden', timeout: 8_000 })
  const counts: number[] = []
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(1000)
    counts.push(await page.locator('.balloon').count())
  }
  expect(counts[0]).toBeLessThanOrEqual(2)
  expect(Math.max(...counts)).toBeLessThanOrEqual(3)
  expect(counts[counts.length - 1]! - counts[0]!).toBeGreaterThan(0)
  await page.screenshot({ path: '/opt/cursor/artifacts/level2-pace.png' })
})
