import { expect, test, type Locator, type Page } from '@playwright/test'

test.use({ video: 'on' })

async function onScreen(page: Page, selector: string): Promise<Locator | null> {
  const all = page.locator(selector)
  const count = await all.count()
  for (let i = 0; i < count; i++) {
    const item = all.nth(i)
    const box = await item.boundingBox()
    if (!box) continue
    const cy = box.y + box.height / 2
    if (cy > 120 && cy < 780) return item
  }
  return null
}

async function tapMatch(page: Page) {
  const started = Date.now()
  while (Date.now() - started < 12_000) {
    const match = await onScreen(page, '.balloon[data-match="yes"]:not(.boss)')
    if (match) {
      const box = await match.boundingBox()
      if (box) {
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
        return
      }
    }
    await page.waitForTimeout(120)
  }
  throw new Error('no balloon to pop')
}

test('level 1 and 2 intros, then a miss', async ({ page }) => {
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
        monkey: { unlocked: 1, stars: [0, 0, 0, 0, 0, 0] },
      }),
    )
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Play' }).tap({ force: true })
  await page.locator('[data-animal="monkey"]').tap({ force: true })
  const intro = page.locator('.level-intro')
  await expect(intro).toBeVisible()
  await expect(page.locator('.intro-badge')).toHaveAttribute('data-rule', 'any')
  const fills = await page.locator('.intro-badge circle').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('fill')))
  expect(new Set(fills).size).toBeGreaterThanOrEqual(3)
  await page.waitForTimeout(900)
  await page.screenshot({ path: '/opt/cursor/artifacts/level1-intro.png' })
  await intro.waitFor({ state: 'hidden', timeout: 8_000 })

  for (let i = 0; i < 5; i++) {
    if ((await page.locator('.celebrate').count()) > 0) break
    await tapMatch(page)
    await page.waitForTimeout(280)
  }
  await expect(page.locator('.celebrate')).toBeVisible({ timeout: 12_000 })
  const next = page.getByRole('button', { name: 'Next' })
  const box = await next.boundingBox()
  if (!box) throw new Error('no Next')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '2', { timeout: 6_000 })
  await expect(intro).toBeVisible()
  await expect(page.locator('.intro-badge')).toHaveAttribute('data-rule', 'color')
  await expect(page.locator('.demo-good')).toBeVisible()
  await expect(page.locator('.demo-bad')).toBeVisible()
  await page.waitForTimeout(900)
  await page.screenshot({ path: '/opt/cursor/artifacts/level2-intro.png' })
  await intro.waitFor({ state: 'hidden', timeout: 8_000 })

  const started = Date.now()
  let hit = false
  while (!hit && Date.now() - started < 12_000) {
    const miss = await onScreen(page, '.balloon[data-match="no"]')
    if (!miss) {
      await page.waitForTimeout(150)
      continue
    }
    const id = await miss.getAttribute('data-id')
    const spot = await miss.boundingBox()
    if (!spot) continue
    await page.mouse.click(spot.x + spot.width / 2, spot.y + spot.height / 2)
    try {
      await expect(page.locator(`.balloon[data-id="${id}"]`)).toHaveClass(/wobble/, { timeout: 500 })
      hit = true
    } catch {
      hit = false
    }
  }
  if (!hit) throw new Error('miss did not register')
  await page.waitForTimeout(200)
  await page.screenshot({ path: '/opt/cursor/artifacts/level2-miss.png' })
  await expect(page.locator('.meter')).toHaveAttribute('data-filled', '0')
  await page.waitForTimeout(600)
})
