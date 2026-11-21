import { expect, test, type Page } from '@playwright/test'

test.use({
  video: 'on',
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 1,
})

async function tapMatch(page: Page) {
  const started = Date.now()
  while (Date.now() - started < 12_000) {
    if ((await page.locator('.celebrate').count()) > 0) return
    const point = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll<HTMLElement>('.balloon[data-match="yes"]:not(.boss):not([hidden])')]
      let best: { x: number; y: number; distance: number } | null = null
      for (const node of nodes) {
        const rect = node.getBoundingClientRect()
        const y = rect.top + rect.height / 2
        if (y < window.innerHeight * 0.2 || y > window.innerHeight * 0.78) continue
        const distance = Math.abs(y - window.innerHeight / 2)
        const next = { x: rect.left + rect.width / 2, y, distance }
        if (!best || next.distance < best.distance) best = next
      }
      return best
    })
    if (!point) {
      await page.waitForTimeout(150)
      continue
    }
    if ((await page.locator('.celebrate').count()) > 0) return
    await page.touchscreen.tap(point.x, point.y)
    return
  }
  if ((await page.locator('.celebrate').count()) > 0) return
  throw new Error('no target')
}

async function finishAndHold(page: Page, theme: RegExp) {
  for (let i = 0; i < 16; i++) {
    if ((await page.locator('.celebrate').count()) > 0) break
    await tapMatch(page)
    await page.waitForTimeout(350)
  }
  await expect(page.locator('.celebrate')).toBeVisible({ timeout: 8_000 })
  await expect(page.locator('.theme-line')).toContainText(theme)
  const next = page.getByRole('button', { name: 'Next' })
  const box = await next.boundingBox()
  if (!box || box.width < 120) throw new Error('Next is too small')
  await page.waitForTimeout(2600)
  await expect(page.locator('.celebrate')).toBeVisible()
  await page.screenshot({ path: '/opt/cursor/artifacts/level-break.png' })
  await next.click()
}

test('level 1 intro, then level 2 break into level 3', async ({ page }) => {
  test.setTimeout(180_000)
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
  await page.getByRole('button', { name: 'Play' }).tap({ force: true })
  await page.locator('[data-animal="monkey"]').tap({ force: true })
  await expect(page.locator('.level-intro')).toBeVisible()
  await expect(page.locator('.level-intro')).toHaveAttribute('data-phase', 'pop', { timeout: 4_000 })
  await page.screenshot({ path: '/opt/cursor/artifacts/level1-demo.png' })
  await page.locator('.level-intro').waitFor({ state: 'hidden', timeout: 8_000 })
  await finishAndHold(page, /Balloons/)
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '2', { timeout: 5_000 })
  await expect(page.locator('.level-intro')).toHaveAttribute('data-phase', 'miss', { timeout: 6_000 })
  await page.locator('.level-intro').waitFor({ state: 'hidden', timeout: 8_000 })
  await finishAndHold(page, /Colors/)
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '3', { timeout: 5_000 })
  await expect(page.locator('.level-intro')).toBeVisible()
  await page.waitForTimeout(600)
})
