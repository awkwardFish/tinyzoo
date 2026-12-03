import { expect, test, type Page } from '@playwright/test'
import { ARTIFACTS } from './artifacts.ts'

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
        if (y < window.innerHeight * 0.2 || y > window.innerHeight * 0.8) continue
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
    await page.locator('.balloon[data-match="yes"]:not(.boss)').first().click({ force: true, timeout: 1_000 }).catch(() => {})
    return
  }
  if ((await page.locator('.celebrate').count()) > 0) return
  throw new Error('no target')
}

async function finish(page: Page) {
  for (let i = 0; i < 16; i++) {
    if ((await page.locator('.celebrate').count()) > 0) break
    await tapMatch(page)
    await page.waitForTimeout(280)
  }
  await expect(page.locator('.celebrate')).toBeVisible({ timeout: 8_000 })
  await expect(page.locator('.next-preview .preview-balloon')).toHaveCount(3)
  const buttons = await page.evaluate(() => {
    const next = document.querySelector('.celebrate .next')!.getBoundingClientRect()
    const replay = document.querySelector('.celebrate .replay')!.getBoundingClientRect()
    const home = document.querySelector('.celebrate .home')!.getBoundingClientRect()
    const nextColor = getComputedStyle(document.querySelector('.celebrate .next')!).backgroundImage
    return {
      nextBigger: next.width > replay.width && next.width > home.width,
      centered: next.left > replay.left && next.right < home.right,
      green: nextColor.includes('rgb'),
    }
  })
  expect(buttons.nextBigger).toBe(true)
  expect(buttons.centered).toBe(true)
  await expect(page.locator('.theme-line')).toHaveCount(0)
  await expect(page.locator('.hand.on')).toHaveCount(0)
  await page.waitForTimeout(1200)
}

test('level 1 into the level 2 picture', async ({ page }) => {
  test.setTimeout(120_000)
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
  await page.getByRole('button', { name: 'Play' }).tap({ force: true })
  await page.locator('.hub-screen:not(.preparing)').waitFor()
  await page.locator('[data-animal="monkey"]').tap({ force: true })
  // The monkey opens the level map; start the unlocked level.
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator('.level-node.current').click({ force: true })
  await expect(page.locator('.hold')).toBeVisible()
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${ARTIFACTS}/play-390.png`, animations: 'disabled' })
  await finish(page)
  await page.screenshot({ path: `${ARTIFACTS}/break-390.png`, animations: 'disabled' })
  await page.getByRole('button', { name: 'Next' }).click({ force: true })
  await expect(page.locator('.level-map')).toBeVisible({ timeout: 5_000 })
  // v4: map level 2 runs v3 L4 (Pop the shape) unchanged.
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator('.level-node[data-v3="4"]').click({ force: true })
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '4', { timeout: 5_000 })
  await expect(page.locator('.hold')).toHaveAttribute('data-rule', 'shape')
  await page.waitForTimeout(600)
})
