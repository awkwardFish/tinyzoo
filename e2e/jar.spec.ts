import { expect, test, type Page } from '@playwright/test'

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
  const play = page.getByRole('button', { name: 'Play' })
  if (width < 900) await play.tap({ force: true })
  else await play.click({ force: true })
  const monkey = page.locator('[data-animal="monkey"]')
  if (width < 900) await monkey.tap({ force: true })
  else await monkey.click({ force: true })
  await expect(page.locator('.hold')).toBeVisible()
}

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
      await page.waitForTimeout(120)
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
  throw new Error('no catch')
}

async function candyFit(page: Page) {
  return page.evaluate(() => {
    const glass = document.querySelector('.jar-glass')!.getBoundingClientRect()
    const lid = document.querySelector('.jar')!.getBoundingClientRect()
    const candies = [...document.querySelectorAll<HTMLElement>('.jar-glass .candy')].map((node) => node.getBoundingClientRect())
    const inside = candies.every(
      (box) =>
        box.width > 4 &&
        box.left >= glass.left - 1 &&
        box.right <= glass.right + 1 &&
        box.top >= glass.top - 1 &&
        box.bottom <= glass.bottom + 1 &&
        box.top >= lid.top,
    )
    const top = candies.reduce((min, box) => Math.min(min, box.top), glass.bottom)
    const fill = candies.length ? (glass.bottom - top) / glass.height : 0
    return { inside, fill, count: candies.length, glassH: glass.height }
  })
}

test('caught candies stay inside the glass', async ({ page }) => {
  test.setTimeout(120_000)
  for (const size of SIZES) {
    await boot(page, 9, size.width, size.height)
    await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '9')
    const goal = Number((await page.locator('.meter').getAttribute('data-goal')) ?? '4')
    expect(goal).toBe(4)
    const marks = [
      { filled: 1, name: '25' },
      { filled: 2, name: '50' },
      { filled: 4, name: 'full' },
    ]
    for (const mark of marks) {
      while (Number((await page.locator('.meter').getAttribute('data-filled')) ?? '0') < mark.filled) {
        await popOne(page)
      }
      await page.locator('.jar').screenshot({
        path: `/opt/cursor/artifacts/jar-${mark.name}-${size.name}.png`,
        animations: 'disabled',
      })
      const fit = await candyFit(page)
      expect(fit.inside, `${size.name} ${mark.name}`).toBe(true)
      expect(fit.count).toBe(mark.filled)
      if (mark.name === 'full') {
        expect(fit.fill).toBeGreaterThan(0.62)
        expect(fit.fill).toBeLessThan(0.92)
      }
    }
  }

  await boot(page, 1, 390, 844)
  while (Number((await page.locator('.meter').getAttribute('data-filled')) ?? '0') < 5) {
    if ((await page.locator('.celebrate').count()) > 0) break
    await popOne(page)
  }
  await page.waitForTimeout(450)
  const full = await candyFit(page)
  expect(full.count).toBe(5)
  expect(full.inside).toBe(true)
  expect(full.fill).toBeGreaterThan(0.62)
  expect(full.fill).toBeLessThan(0.92)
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
