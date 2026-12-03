import { expect, test, type Locator, type Page } from '@playwright/test'
import { ARTIFACTS } from './artifacts.ts'

function viewportHeight(page: Page): number {
  return page.viewportSize()?.height ?? 844
}

async function onScreen(page: Page, selector: string): Promise<Locator | null> {
  const started = Date.now()
  while (Date.now() - started < 12_000) {
    if ((await page.locator('.celebrate').count()) > 0) return null
    const all = page.locator(selector)
    const count = await all.count()
    for (let i = 0; i < count; i++) {
      const item = all.nth(i)
      const box = await item.boundingBox()
      if (!box) continue
      const cy = box.y + box.height / 2
      // Above the strip over the log: in portrait it is decoration only (the host badge sits there) and takes no taps.
      if (cy > 120 && cy < viewportHeight(page) - 110) return item
    }
    await page.waitForTimeout(120)
  }
  throw new Error(`nothing on screen for ${selector}`)
}

async function tapAt(page: Page, locator: Locator, kind: 'touch' | 'mouse') {
  const box = await locator.boundingBox()
  if (!box) throw new Error('no box')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  if (kind === 'mouse') await page.mouse.click(x, y)
  else await page.touchscreen.tap(x, y)
}

test.use({
  video: 'on',
})

test('shows idle, a miss, a pop, and Next', async ({ page }) => {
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
  // v4: v3 L3 left the list; the first level (v3 L1) is the demo, then Next opens v3 L4 (map level 2).
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator('.level-node.current').click({ force: true })
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '1')
  await expect(page.locator('.hold')).toBeVisible()
  await page.waitForTimeout(1_200)
  await page.screenshot({ path: `${ARTIFACTS}/idle-level.png` })

  let missed = false
  for (let attempt = 0; attempt < 5 && !missed; attempt++) {
    const miss = await onScreen(page, '.balloon[data-match="no"]')
    if (!miss) throw new Error('no decoy')
    const id = await miss.getAttribute('data-id')
    await tapAt(page, miss, 'mouse')
    const same = page.locator(`.balloon[data-id="${id}"]`)
    try {
      await expect(same).toHaveClass(/wobble/, { timeout: 400 })
      missed = true
    } catch {
      missed = false
    }
  }
  if (!missed) throw new Error('mouse click did not land on a decoy')
  await page.waitForTimeout(180)
  await page.screenshot({ path: `${ARTIFACTS}/wrong-tap.png` })
  await expect(page.locator('.meter')).toHaveAttribute('data-filled', '0')
  await page.waitForTimeout(200)

  const popping = Date.now()
  while ((await page.locator('.slot.filled').count()) === 0 && Date.now() - popping < 12_000) {
    const match = page.locator('.balloon[data-match="yes"]:visible').first()
    if ((await match.count()) === 0) {
      await page.waitForTimeout(120)
      continue
    }
    await match.click({ force: true })
    await page.waitForTimeout(500)
  }
  await expect(page.locator('.slot.filled')).toHaveCount(1)
  await expect(page.locator('.meter')).toHaveAttribute('data-filled', '1')
  await page.screenshot({ path: `${ARTIFACTS}/correct-pop.png` })

  for (let n = 0; n < 12; n++) {
    if ((await page.locator('.celebrate').count()) > 0) break
    const nextMatch = await onScreen(page, '.balloon[data-match="yes"]:not(.boss)')
    if (!nextMatch) break
    await tapAt(page, nextMatch, 'touch')
    await page.waitForTimeout(220)
  }
  await expect(page.locator('.celebrate')).toBeVisible()
  const next = page.getByRole('button', { name: 'Next' })
  await next.tap({ force: true })
  await expect(page.locator('.level-map')).toBeVisible({ timeout: 5_000 })
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator('.level-node[data-v3="4"]').tap({ force: true })
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '4', { timeout: 5_000 })
  await expect(page.locator('.hold')).toBeVisible()
  await page.screenshot({ path: `${ARTIFACTS}/next-level.png` })
  await page.waitForTimeout(800)
})
