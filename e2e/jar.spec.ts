import { expect, test, type Page } from '@playwright/test'
import { ARTIFACTS } from './artifacts.ts'

const SIZES = [
  { name: '390', width: 390, height: 844 },
  { name: '844x390', width: 844, height: 390 },
] as const

async function boot(page: Page, level: number, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.addInitScript((open) => {
    localStorage.setItem(
      'tinyzoo.save.v2',
      JSON.stringify({
        v: 2,
        stickers: {},
        sfx: 0,
        music: 0,
        voice: false,
        monkey: { unlocked: open, stars: Array.from({ length: 12 }, () => 0) },
      }),
    )
  }, level)
  await page.goto('/')
  await page.locator('.title:not(.preparing)').waitFor()
  const play = page.getByRole('button', { name: 'Play' })
  if (width < 900) await play.tap({ force: true })
  else await play.click({ force: true })
  const monkey = page.locator('[data-animal="monkey"]')
  await page.locator('.hub-screen:not(.preparing)').waitFor()
  if (width < 900) await monkey.tap({ force: true })
  else await monkey.click({ force: true })
  // The monkey opens the level map; start the unlocked level.
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator('.level-node.current').click({ force: true })
  await expect(page.locator('.hold')).toBeVisible()
}

async function popOne(page: Page) {
  const started = Date.now()
  while (Date.now() - started < 12_000) {
    if ((await page.locator('.celebrate').count()) > 0) return
    const button = page.locator('.balloon[data-match="yes"]:visible').first()
    if ((await button.count()) === 0) {
      await page.waitForTimeout(120)
      continue
    }
    if ((await page.locator('.celebrate').count()) > 0) return
    const before = Number((await page.locator('.meter').getAttribute('data-filled')) ?? '0')
    await button.click({ force: true })
    if ((await page.locator('.celebrate').count()) > 0) return
    const rose = await page
      .waitForFunction((was) => Number(document.querySelector('.meter')?.getAttribute('data-filled') ?? '0') > was, before, { timeout: 4_000 })
      .then(() => true)
      .catch(() => false)
    if (rose) return
  }
  throw new Error('no catch')
}

async function slotFit(page: Page) {
  return page.evaluate(() => {
    const slots = [...document.querySelectorAll<HTMLElement>('.slot.filled')]
    const inside = slots.every((slot) => {
      const box = slot.getBoundingClientRect()
      const svg = slot.querySelector('svg')?.getBoundingClientRect()
      return (
        box.width >= 40 &&
        svg &&
        svg.width > 8 &&
        svg.left >= box.left - 6 &&
        svg.right <= box.right + 6 &&
        svg.top >= box.top - 6 &&
        svg.bottom <= box.bottom + 16
      )
    })
    return { inside, count: slots.length }
  })
}

test('popped balloons stay inside their slots', async ({ page }) => {
  test.setTimeout(120_000)
  for (const size of SIZES) {
    await boot(page, 1, size.width, size.height)
    await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '1')
    const goal = Number((await page.locator('.meter').getAttribute('data-goal')) ?? '0')
    expect(goal).toBe(6)
    for (const filled of [1, 2, 4]) {
      while (Number((await page.locator('.meter').getAttribute('data-filled')) ?? '0') < filled) {
        await popOne(page)
      }
      await page.locator('.slot-meter').screenshot({
        path: `${ARTIFACTS}/slots-${filled}-${size.name}.png`,
        animations: 'disabled',
      })
      const fit = await slotFit(page)
      expect(fit.inside, `${size.name} ${filled}`).toBe(true)
      expect(fit.count).toBe(filled)
    }
  }

  await boot(page, 1, 390, 844)
  while ((await page.locator('.celebrate').count()) === 0) {
    await popOne(page)
  }
  await expect(page.locator('.celebrate')).toBeVisible()

  await page.evaluate(() => {
    const game = document.querySelector('.monkey-game')!
    const seen: string[] = []
    const obs = new MutationObserver(() => {
      seen.push(`${game.dataset.mode ?? ''}:${game.dataset.level ?? ''}`)
    })
    obs.observe(game, { attributes: true, attributeFilter: ['data-mode', 'data-level'] })
    ;(window as unknown as { __levels?: string[] }).__levels = seen
  })
  await page.getByRole('button', { name: 'Next' }).click({ force: true })
  await expect(page.locator('.level-map')).toBeVisible()
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-mode', 'map')
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '1')
  const opened = page.locator('.level-node[data-level="2"]')
  expect((await opened.getAttribute('class'))?.split(/\s+/) ?? []).not.toContain('locked')
  await expect(opened).toHaveClass(/current/)
  await expect(opened).toHaveClass(/just-unlocked/)
  const seen = await page.evaluate(() => (window as unknown as { __levels?: string[] }).__levels ?? [])
  expect(seen.some((entry) => entry.startsWith('play:2'))).toBe(false)
})
