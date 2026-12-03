import { expect, test, type Page } from '@playwright/test'
import { v4Save } from './monkey-v4.ts'

/**
 * Monkey Balloons v4, Phase 1: the four new levels (map 3–6) play to the end at 390x844 and 844x390,
 * with one wrong move each (it never fails), and the next level opens. The v3 levels (map 1, 2, 7)
 * are covered by levels.spec.ts and v3-play.spec.ts.
 */
async function open(page: Page, n: number, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.addInitScript((save) => localStorage.setItem('tinyzoo.save.v2', JSON.stringify(save)), v4Save(n))
  await page.goto('/')
  await page.locator('.title:not(.preparing)').waitFor()
  await page.getByRole('button', { name: 'Play' }).click({ force: true })
  await page.locator('.hub-screen:not(.preparing)').waitFor()
  await page.locator('[data-animal="monkey"]').click({ force: true })
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator(`.level-node[data-level="${n}"]`).click({ force: true })
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-module', /./)
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-ready', 'yes', { timeout: 30000 })
}

async function centreOf(page: Page, sel: string) {
  return page.evaluate((sel) => {
    const el = document.querySelector<HTMLElement>(sel)
    if (!el) return null
    const r = el.getBoundingClientRect()
    const round = el.dataset.shape === 'circle'
    return { x: r.left + r.width / 2, y: r.top + r.height * (round ? 64 / 156 : 36 / 118) }
  }, sel)
}
async function rope(page: Page, a: { x: number; y: number }, b: { x: number; y: number }) {
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  for (let k = 1; k <= 14; k++) await page.mouse.move(a.x + ((b.x - a.x) * k) / 14, a.y + ((b.y - a.y) * k) / 14)
  await page.mouse.up()
}
async function playTwins(page: Page) {
  const balls = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.mk4-layer > .mk4-balloon')].map((el) => ({ side: el.dataset.side, row: el.dataset.row, key: `${el.dataset.color}-${el.dataset.shape}` })),
    )
  let wrongDone = false
  for (let guard = 0; guard < 8; guard++) {
    const list = await balls()
    const left = list.find((b) => b.side === '0')
    if (!left) break
    const twin = list.find((b) => b.side === '1' && b.key === left.key)!
    const other = list.find((b) => b.side === '1' && b.key !== left.key)
    const a = (await centreOf(page, `.mk4-balloon[data-side="0"][data-row="${left.row}"]`))!
    if (!wrongDone && other) {
      const o = (await centreOf(page, `.mk4-balloon[data-side="1"][data-row="${other.row}"]`))!
      await rope(page, a, o)
          wrongDone = true
      await page.waitForTimeout(800)
    }
    const b = (await centreOf(page, `.mk4-balloon[data-side="1"][data-row="${twin.row}"]`))!
    await rope(page, a, b)
    await page.waitForTimeout(2000)
  }
}
async function playTrack(page: Page) {
  for (let round = 1; round <= 3; round++) {
    await expect(page.locator('.monkey-game')).toHaveAttribute('data-round', String(round), { timeout: 15000 })
    await expect(page.locator('.monkey-game')).toHaveAttribute('data-phase', 'choose', { timeout: 20000 })
    await page.waitForTimeout(400)
    if (round === 1) {
      await page.locator('.mk4-cup[data-banana="no"]').first().dispatchEvent('pointerdown')
          await page.waitForTimeout(1200)
    }
    await page.locator('.mk4-cup[data-banana="yes"]').dispatchEvent('pointerdown')
    await page.waitForTimeout(800)
  }
}
async function playPattern(page: Page) {
  const game = page.locator('.monkey-game')
  for (let gap = 1; gap <= 4; gap++) {
    await expect(game).toHaveAttribute('data-gap', String(gap), { timeout: 15000 })
    await page.waitForTimeout(500)
    const want = await game.getAttribute('data-want')
    if (gap === 2) {
      await page.locator(`.mk4-choice:not([data-color="${want}"])`).dispatchEvent('pointerdown')
          await page.waitForTimeout(1000)
    }
    await page.locator(`.mk4-choice[data-color="${want}"]`).dispatchEvent('pointerdown')
    await page.waitForTimeout(1200)
  }
}
async function playSteer(page: Page) {
  // Slide a finger left and right (relative drag anywhere), then let him fly to the cloud.
  const { width: w, height: h } = page.viewportSize()!
  const monkeyX = () => page.evaluate(() => document.querySelector<HTMLElement>('.mk4-monkey')!.getBoundingClientRect().left)
  for (let k = 0; k < 4; k++) {
    const before = await monkeyX()
    const dx = (k % 2 ? 1 : -1) * w * 0.25
    await page.mouse.move(w / 2, h * 0.85)
    await page.mouse.down()
    for (let s = 1; s <= 10; s++) {
      await page.mouse.move(w / 2 + (dx * s) / 10, h * 0.85)
      await page.waitForTimeout(30)
    }
    await page.mouse.up()
    await page.waitForTimeout(700)
    const after = await monkeyX()
    expect(Math.sign(after - before), 'he follows the finger sideways').toBe(Math.sign(dx))
    await page.waitForTimeout(2500)
  }
}


const LEVELS: Array<[number, string, (page: Page) => Promise<void>]> = [
  [3, 'twins', playTwins],
  [4, 'track', playTrack],
  [5, 'pattern', playPattern],
  [6, 'steer', playSteer],
]
for (const [width, height] of [
  [390, 844],
  [844, 390],
] as const) {
  for (const [n, id, play] of LEVELS) {
    test(`v4 level ${n} ${id} plays to the end at ${width}x${height} and opens the next level`, async ({ page }) => {
      test.setTimeout(150_000)
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(String(e)))
      await open(page, n, width, height)
      await play(page)
      await expect(page.locator('.celebrate')).toBeVisible({ timeout: 90_000 })
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tinyzoo.save.v2') ?? '{}').monkeyLevels)
      expect(saved.open).toHaveLength(n + 1)
      expect(saved.stars[id]).toBeGreaterThan(0)
      expect(errors).toEqual([])
    })
  }
}
