import { expect, test, type Locator, type Page } from '@playwright/test'
import { ARTIFACTS } from './artifacts.ts'

test.use({ video: 'on' })

async function onScreen(page: Page, selector: string): Promise<Locator | null> {
  const all = page.locator(selector)
  const count = await all.count()
  for (let i = 0; i < count; i++) {
    const item = all.nth(i)
    const box = await item.boundingBox()
    if (!box) continue
    const cy = box.y + box.height / 2
    const limit = (page.viewportSize()?.height ?? 844) - 40
    if (cy > 90 && cy < limit) return item
  }
  return null
}

async function tapMatch(page: Page) {
  const started = Date.now()
  while (Date.now() - started < 12_000) {
    if ((await page.locator('.celebrate').count()) > 0) return
    const match = page.locator('.balloon[data-match="yes"]:visible').first()
    if ((await match.count()) > 0) {
      await match.click({ force: true })
      return
    }
    await page.waitForTimeout(120)
  }
  if ((await page.locator('.celebrate').count()) > 0) return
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
  await page.locator('.title:not(.preparing)').waitFor()
  await page.getByRole('button', { name: 'Play' }).tap({ force: true })
  await page.locator('.hub-screen:not(.preparing)').waitFor()
  await page.locator('[data-animal="monkey"]').tap({ force: true })
  // The monkey opens the level map; start the unlocked level.
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator('.level-node.current').click({ force: true })
  const hold = page.locator('.hold')
  await expect(hold).toBeVisible()
  await expect(hold).toHaveAttribute('data-rule', 'color')
  await expect(hold).toHaveAttribute('data-color', 'red')
  // The red balloon is drawn into the Rive monkey's hand; the round starts once he holds it.
  await expect(hold).toHaveAttribute('data-held-art', /^circle:#ff4b5c:/, { timeout: 10_000 })
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-ready', 'yes', { timeout: 15_000 })
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${ARTIFACTS}/level1-intro.png`, animations: 'disabled' })

  const finish = Date.now()
  while ((await page.locator('.celebrate').count()) === 0 && Date.now() - finish < 40_000) {
    await tapMatch(page)
    await page.waitForTimeout(400)
  }
  await expect(page.locator('.celebrate')).toBeVisible()
  const next = page.getByRole('button', { name: 'Next' })
  const box = await next.boundingBox()
  if (!box) throw new Error('no Next')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page.locator('.level-map')).toBeVisible({ timeout: 6_000 })
  // v4: map level 2 runs v3 L4 (Pop the shape) unchanged.
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator('.level-node[data-v3="4"]').click({ force: true })
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '4', { timeout: 6_000 })
  await expect(hold).toHaveAttribute('data-rule', 'shape')
  await expect(hold).toHaveAttribute('data-shape', 'star')
  await expect(hold).toHaveAttribute('data-held-art', /^star:#3aa0ff:/, { timeout: 10_000 })
  await expect(page.locator('.hold .rig')).toHaveAttribute('data-hold', 'yes')
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${ARTIFACTS}/level2-intro.png`, animations: 'disabled' })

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
  await page.screenshot({ path: `${ARTIFACTS}/level2-miss.png` })
  await expect(page.locator('.meter')).toHaveAttribute('data-filled', '0')
  await page.waitForTimeout(600)
})
