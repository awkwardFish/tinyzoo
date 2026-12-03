import { expect, test, type Page } from '@playwright/test'

test.use({
  video: 'on',
  viewport: { width: 390, height: 844 },
  isMobile: false,
  hasTouch: true,
  deviceScaleFactor: 1,
})

async function popOne(page: Page) {
  const started = Date.now()
  while (Date.now() - started < 8_000) {
    const point = await page.evaluate(() => {
      for (const node of document.querySelectorAll<HTMLElement>('.balloon[data-match="yes"]')) {
        const box = node.getBoundingClientRect()
        const x = box.left + box.width / 2
        const y = box.top + box.height / 2
        if (y < 80 || y > window.innerHeight - 70) continue
        if (document.elementFromPoint(x, y)?.closest('.balloon') !== node) continue
        return { x, y }
      }
      return null
    })
    if (!point) {
      await page.waitForTimeout(150)
      continue
    }
    const before = Number((await page.locator('.meter').getAttribute('data-filled')) ?? '0')
    await page.mouse.click(point.x, point.y)
    const rose = await page
      .waitForFunction((was) => Number(document.querySelector('.meter')?.getAttribute('data-filled') ?? '0') > was, before, { timeout: 2_000 })
      .then(() => true)
      .catch(() => false)
    if (rose) return
  }
}

test('level 1 fills the slots, then the map', async ({ page }) => {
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
        monkey: { unlocked: 1, stars: Array.from({ length: 12 }, () => 0) },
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
  await page.waitForTimeout(600)
  while ((await page.locator('.celebrate').count()) === 0) {
    await popOne(page)
    await page.waitForTimeout(280)
  }
  await expect(page.locator('.celebrate')).toBeVisible()
  await page.waitForTimeout(900)
  await page.getByRole('button', { name: 'Next' }).click({ force: true })
  await expect(page.locator('.level-map')).toBeVisible()
  await expect(page.locator('.level-node[data-level="2"]')).toHaveClass(/current|just-unlocked/)
  await page.waitForTimeout(1400)
})
