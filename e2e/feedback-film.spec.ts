import { expect, test, type Page } from '@playwright/test'

test.use({ video: 'on', isMobile: false, deviceScaleFactor: 1 })

async function play(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.addInitScript(() => {
    localStorage.setItem(
      'tinyzoo.save.v2',
      JSON.stringify({
        v: 2,
        stickers: {},
        sfx: 0,
        music: 0,
        voice: false,
        monkey: { unlocked: 2, stars: [0, 0, 0, 0, 0, 0] },
      }),
    )
    localStorage.setItem(
      'tinyzoo.forceTarget',
      JSON.stringify({ mode: 'color', color: 'red', shape: null, uniform: null, goal: 4, count: false }),
    )
  })
  await page.goto('/')
  await page.locator('.title:not(.preparing)').waitFor()
  const start = page.getByRole('button', { name: 'Play' })
  if (width < 900) {
    await start.tap({ force: true })
    await page.locator('.hub-screen:not(.preparing)').waitFor()
    await page.locator('[data-animal="monkey"]').tap({ force: true })
  } else {
    await start.click({ force: true })
    await page.locator('.hub-screen:not(.preparing)').waitFor()
    await page.locator('[data-animal="monkey"]').click({ force: true })
  }
  // The monkey opens the level map; start the unlocked level.
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator('.level-node.current').click({ force: true })
  await expect(page.locator('.hold')).toBeVisible()
  await page.waitForTimeout(600)
  const miss = page.locator('.balloon[data-match="no"]:not(.boss)').first()
  await expect(miss).toBeVisible({ timeout: 8_000 })
  await miss.click({ force: true })
  await page.waitForTimeout(900)
  for (let i = 0; i < 4; i++) {
    const hit = page.locator('.balloon[data-match="yes"]:not(.boss)').first()
    if ((await hit.count()) === 0) break
    await hit.click({ force: true }).catch(() => {})
    await page.waitForTimeout(450)
  }
  await page.waitForTimeout(800)
}

test('portrait wrong tap then a streak', async ({ page }) => {
  test.setTimeout(60_000)
  await play(page, 390, 844)
})

test('portrait hub idle', async ({ page }) => {
  test.setTimeout(30_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.locator('.title:not(.preparing)').waitFor()
  await page.getByRole('button', { name: 'Play' }).click({ force: true })
  await expect(page.locator('.hub-screen')).toBeVisible()
  await page.waitForTimeout(4000)
})

