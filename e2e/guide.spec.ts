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
      const nodes = [...document.querySelectorAll<HTMLElement>('.balloon[data-match="yes"]:not(.boss)')]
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

test('level 2 guide, pop, miss, basket and break', async ({ page }) => {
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
        monkey: { unlocked: 2, stars: [3, 0, 0, 0, 0, 0] },
      }),
    )
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Play' }).tap({ force: true })
  await page.locator('[data-animal="monkey"]').tap({ force: true })
  await expect(page.locator('.level-intro')).toBeVisible()
  await page.waitForTimeout(700)
  await page.locator('.level-intro').waitFor({ state: 'hidden', timeout: 8_000 })
  const missStarted = Date.now()
  let missed = false
  while (!missed && Date.now() - missStarted < 8_000) {
    const miss = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll<HTMLElement>('.balloon[data-match="no"]')]
      for (const node of nodes) {
        const rect = node.getBoundingClientRect()
        const y = rect.top + rect.height / 2
        if (y < window.innerHeight * 0.28 || y > window.innerHeight * 0.7) continue
        const hit = document.elementFromPoint(rect.left + rect.width / 2, y)
        if (!hit?.closest('.balloon')) continue
        return { id: node.dataset.id ?? '', x: rect.left + rect.width / 2, y }
      }
      return null
    })
    if (!miss) {
      await page.waitForTimeout(150)
      continue
    }
    await page.touchscreen.tap(miss.x, miss.y)
    try {
      await expect(page.locator(`.balloon[data-id="${miss.id}"]`)).toHaveClass(/wobble/, { timeout: 500 })
      missed = true
    } catch {
      missed = false
    }
    await page.waitForTimeout(350)
  }
  expect(missed).toBe(true)
  for (let i = 0; i < 16; i++) {
    if ((await page.locator('.celebrate').count()) > 0) break
    await tapMatch(page)
    await page.waitForTimeout(500)
  }
  await expect(page.locator('.celebrate')).toBeVisible({ timeout: 8_000 })
  await expect(page.locator('.theme-line')).toContainText(/Colors/)
  await page.screenshot({ path: '/opt/cursor/artifacts/level-break.png' })
  await page.waitForTimeout(400)
})
