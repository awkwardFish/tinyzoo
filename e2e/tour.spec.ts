import { expect, test } from '@playwright/test'

test.use({
  video: 'on',
  viewport: { width: 390, height: 844 },
  isMobile: false,
  hasTouch: true,
  deviceScaleFactor: 1,
})

// v4: the night levels (v3 L7–9) left the list; beach (v3 L1), jungle (v3 L4) and the finale stay.
test('play through beach, jungle, and the finale', async ({ page }) => {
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
        monkey: { unlocked: 12, stars: Array.from({ length: 12 }, () => 0) },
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
  for (const level of [1, 4, 12]) {
    await page.locator('button[aria-label="Levels"]').click({ force: true })
    await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
    await page.locator(`.level-node[data-v3="${level}"]`).click({ force: true })
    await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', String(level))
    await page.waitForTimeout(1600)
    const match = page.locator('.balloon[data-match="yes"]').first()
    if (await match.count()) {
      const box = await match.boundingBox()
      if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    }
    await page.waitForTimeout(900)
  }
})
