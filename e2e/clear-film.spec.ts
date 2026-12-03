import { expect, test, type Page } from '@playwright/test'
import { ARTIFACTS } from './artifacts.ts'

test.use({
  video: 'on',
  viewport: { width: 390, height: 844 },
  isMobile: false,
  hasTouch: true,
  deviceScaleFactor: 1,
})

async function tapKind(page: Page, match: 'yes' | 'no') {
  const started = Date.now()
  while (Date.now() - started < 8_000) {
    const point = await page.evaluate((want) => {
      for (const node of document.querySelectorAll<HTMLElement>('.balloon')) {
        if (node.dataset.match !== want || node.classList.contains('boss')) continue
        const box = node.getBoundingClientRect()
        const x = box.left + box.width / 2
        const y = box.top + box.height / 2
        if (y < 80 || y > window.innerHeight - 70) continue
        const hit = document.elementFromPoint(x, y)?.closest('.balloon')
        if (hit === node) return { x, y }
      }
      return null
    }, match)
    if (point) {
      await page.mouse.click(point.x, point.y)
      return true
    }
    await page.waitForTimeout(120)
  }
  return false
}

async function clearLevel(page: Page, wrong: boolean) {
  if (wrong) expect(await tapKind(page, 'no')).toBe(true)
  const started = Date.now()
  while (Date.now() - started < 40_000) {
    if ((await page.locator('.celebrate').count()) > 0) return
    const boss = page.locator('.balloon.boss')
    if ((await boss.count()) > 0) {
      const box = await boss.first().boundingBox()
      if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      await page.waitForTimeout(280)
      continue
    }
    await tapKind(page, 'yes')
    await page.waitForTimeout(220)
  }
  await expect(page.locator('.celebrate')).toBeVisible()
}

test('clear jungle, beach, night, snow, and the finale', async ({ page }) => {
  test.setTimeout(240_000)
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

  const stops = [
    { level: 1, wrong: false, jar: true },
    { level: 4, wrong: true, jar: false },
    // v4: v3 L7, L9 and L10 left the list.
    { level: 12, wrong: false, jar: false },
  ]
  for (const stop of stops) {
    if ((await page.locator('.level-map').count()) === 0) {
      await page.locator('button[aria-label="Levels"]').click({ force: true })
      await expect(page.locator('.level-map')).toBeVisible()
    }
    await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
    await page.locator(`.level-node[data-v3="${stop.level}"]`).click({ force: true })
    await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', String(stop.level))
    await page.waitForTimeout(400)
    if (stop.jar) {
      for (let attempt = 0; attempt < 12; attempt++) {
        const filled = Number((await page.locator('.meter').getAttribute('data-filled')) ?? '0')
        if (filled >= 4) break
        expect(await tapKind(page, 'yes')).toBe(true)
        await page.waitForTimeout(280)
      }
      await expect(page.locator('.slot.filled')).toHaveCount(4)
      await page.locator('.slot-meter').screenshot({ path: `${ARTIFACTS}/slots-full-390.png`, animations: 'disabled' })
      await page.screenshot({ path: `${ARTIFACTS}/play-jar-full-390.png`, animations: 'disabled' })
    }
    await clearLevel(page, stop.wrong)
    await expect(page.locator('.celebrate')).toBeVisible()
    if (stop.level === 12) {
      await page.waitForTimeout(1600)
      return
    }
    await page.locator('.celebrate .next').click({ force: true })
    await expect(page.locator('.level-map')).toBeVisible({ timeout: 8_000 })
  }
})
