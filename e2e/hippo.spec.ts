import { expect, test, type Page } from '@playwright/test'

const DIR: Record<string, [number, number]> = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }

async function boot(page: Page, tray: number, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.addInitScript((open) => {
    localStorage.setItem(
      'tinyzoo.save.v2',
      JSON.stringify({ v: 2, stickers: {}, sfx: 0, music: 0, voice: false, monkey: { unlocked: 1, stars: [] }, hippo: open }),
    )
  }, tray)
  await page.goto('/')
  await page.getByRole('button', { name: 'Play' }).click({ force: true })
  await page.locator('[data-animal="hippo"]').click({ force: true })
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-state', 'play', { timeout: 15_000 })
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-tray', String(tray))
}

/** One straight finger drag of toy i by `cells` (or out through its door when cells < 0). */
async function drag(page: Page, toy: string, dir: string, cells: number) {
  const game = page.locator('.hippo-game')
  const cell = await game.evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--hp-cell')))
  const box = (await page.locator(`.hp-toy[data-i="${toy}"]`).boundingBox())!
  const [dx, dy] = DIR[dir]!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  const dist = (cells < 0 ? 4.2 : cells) * cell
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let k = 1; k <= 16; k++) await page.mouse.move(x + (dx * dist * k) / 16, y + (dy * dist * k) / 16)
  await page.mouse.up()
}

async function solveTray(page: Page) {
  const game = page.locator('.hippo-game')
  for (let guard = 0; guard < 20; guard++) {
    if ((await game.getAttribute('data-state')) === 'clear') return
    const hint = await game.getAttribute('data-hint')
    if (!hint) {
      await page.waitForTimeout(150)
      continue
    }
    const [toy, dir, cells] = hint.split(',')
    await drag(page, toy!, dir!, Number(cells))
    await page.waitForTimeout(Number(cells) < 0 ? 1200 : 300)
  }
}

for (const [width, height] of [
  [390, 844],
  [844, 390],
] as const) {
  test(`hippo: the tray sits clear of Hippo and the back button at ${width}x${height}`, async ({ page }) => {
    await boot(page, 12, width, height)
    const tray = (await page.locator('.hp-tray').boundingBox())!
    const rig = (await page.locator('.hp-rig').boundingBox())!
    const cell = await page.locator('.hippo-game').evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--hp-cell')))
    expect(cell).toBeGreaterThanOrEqual(64)
    expect(tray.x).toBeGreaterThanOrEqual(0)
    expect(tray.x + tray.width).toBeLessThanOrEqual(width)
    expect(tray.y + tray.height).toBeLessThanOrEqual(height)
    if (height > width) expect(rig.y).toBeGreaterThan(tray.y + tray.height + 8)
    else expect(rig.x).toBeGreaterThan(tray.x + tray.width)
  })
}

test('hippo: a drag that stops short stays where the child lets go, and can be dragged back', async ({ page }) => {
  await boot(page, 4, 390, 844)
  // Level 4: one yellow toy at the top-left corner, its door at the bottom middle.
  const toy = page.locator('.hp-toy[data-i="0"]')
  const before = (await toy.boundingBox())!
  await drag(page, '0', 'E', 1)
  await page.waitForTimeout(300)
  const after = (await toy.boundingBox())!
  const cell = after.x - before.x
  expect(cell).toBeGreaterThan(60)
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-moves', '1')
  await drag(page, '0', 'W', 1)
  await page.waitForTimeout(300)
  expect(Math.abs((await toy.boundingBox())!.x - before.x)).toBeLessThan(2)
})

test('hippo: a wrong door bonks, Hippo says "oh", and the right door glows', async ({ page }) => {
  await boot(page, 6, 390, 844)
  // Level 6: the yellow star toy sits under the blue drop door (north).
  await drag(page, '0', 'N', 1)
  await expect(page.locator('.hp-door.glow')).toHaveCount(1)
  await expect(page.locator('.hp-door.glow')).toHaveAttribute('data-colour', 'Y')
  await expect(page.locator('.hp-rig')).toHaveAttribute('data-last', 'tap')
  await expect(page.locator('.hp-toy')).toHaveCount(2)
})

test('hippo: toys splash into the pond, Hippo cheers, and the next tray slides in', async ({ page }) => {
  await boot(page, 2, 390, 844)
  await solveTray(page)
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-state', 'clear')
  await expect(page.locator('.hp-floater')).toHaveCount(2)
  await expect(page.locator('.hp-rig')).toHaveAttribute('data-last', 'greet')
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-tray', '3', { timeout: 6000 })
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-state', 'play', { timeout: 4000 })
})

test('hippo: idle shows a ring on the next useful toy, then the ghost hand', async ({ page }) => {
  await boot(page, 1, 390, 844)
  await expect(page.locator('.hp-toy.hint')).toHaveCount(1, { timeout: 7000 })
  await expect(page.locator('.hp-ghost')).toHaveCount(1, { timeout: 9000 })
})

test('hippo: the last tray ends with the celebration and a sticker', async ({ page }) => {
  await boot(page, 12, 844, 390)
  await solveTray(page)
  await expect(page.locator('.celebrate')).toBeVisible({ timeout: 8000 })
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tinyzoo.save.v2') ?? '{}'))
  expect(saved.stickers.hippo).toBe(1)
  expect(saved.hippo).toBe(1)
})
