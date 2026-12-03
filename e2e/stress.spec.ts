import { expect, test, type Page } from '@playwright/test'

const SIZES = [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
] as const

async function enterMonkey(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height })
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
    localStorage.setItem(
      'tinyzoo.forceTarget',
      JSON.stringify({ mode: 'color', color: 'red', shape: null, uniform: null, goal: 6, count: false }),
    )
  })
  await page.goto('/')
  await page.locator('.title:not(.preparing)').waitFor()
  const play = page.getByRole('button', { name: 'Play' })
  if (width < 900) {
    await play.tap({ force: true })
    await page.locator('.hub-screen:not(.preparing)').waitFor()
    await page.locator('[data-animal="monkey"]').tap({ force: true })
  } else {
    await play.click({ force: true })
    await page.locator('.hub-screen:not(.preparing)').waitFor()
    await page.locator('[data-animal="monkey"]').click({ force: true })
  }
  // The monkey opens the level map; start the unlocked level.
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator('.level-node.current').click({ force: true })
  await expect(page.locator('.hold .rig canvas')).toBeVisible()
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-ready', 'yes', { timeout: 15_000 })
}

test('wrong tap redirects and the monkey never unmounts', async ({ page }) => {
  test.setTimeout(90_000)
  await enterMonkey(page, 390, 844)
  const miss = page.locator('.balloon[data-match="no"]:not(.boss)').first()
  await expect(miss).toBeVisible({ timeout: 8_000 })
  const id = await miss.getAttribute('data-id')
  await miss.click({ force: true })
  await expect(page.locator(`.balloon[data-id="${id}"]`)).toHaveClass(/wobble/)
  await expect(page.locator(`.balloon[data-id="${id}"]`)).toBeVisible()
  await expect(page.locator('.hold')).toHaveClass(/hmm|redirect/)
  await expect(page.locator('.hold .rig canvas')).toBeVisible()
  const opacity = await page.locator('.hold .rig canvas').evaluate((node) => getComputedStyle(node).opacity)
  expect(Number(opacity)).toBeGreaterThan(0.9)

  const hit = page.locator('.balloon[data-match="yes"]:not(.boss)').first()
  await hit.click({ force: true })
  await expect(page.locator('.hold')).toHaveClass(/happy|cheer|giggle|dance|bonk/, { timeout: 1_000 })
  await expect(page.locator('.meter')).toHaveAttribute('data-filled', '1', { timeout: 4_000 })
  await expect(page.locator('.slot.filled')).toHaveCount(1)
  await expect(page.locator('.hold .rig canvas')).toHaveCount(1)
})

test('rapid taps, a rotate, and a second touch keep the monkey on screen', async ({ page }) => {
  test.setTimeout(120_000)
  await enterMonkey(page, 390, 844)
  const end = Date.now() + 60_000
  while (Date.now() < end) {
    await page.evaluate(() => {
      const nodes = [...document.querySelectorAll<HTMLElement>('.balloon:not(.boss)')]
      const pick = nodes[Math.floor(Math.random() * nodes.length)]
      pick?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'touch' }))
      const other = nodes[Math.floor(Math.random() * nodes.length)]
      other?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2, pointerType: 'touch' }))
    })
    await page.waitForTimeout(80)
  }
  await expect(page.locator('.hold .rig canvas')).toHaveCount(1)
  const finished = (await page.locator('.celebrate').count()) > 0
  if (finished) await expect(page.locator('.cele-buddy')).toBeVisible()
  else await expect(page.locator('.hold .rig canvas')).toBeVisible()
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForTimeout(400)
  await expect(page.locator('.hold .rig canvas')).toHaveCount(1)
  if ((await page.locator('.celebrate').count()) === 0) {
    await expect(page.locator('.balloon').first()).toBeVisible()
  }
  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height })
    await page.waitForTimeout(200)
    await expect(page.locator('.hold .rig canvas')).toHaveCount(1)
    if ((await page.locator('.celebrate').count()) > 0) continue
    const gone = await page.locator('.hold .rig canvas').evaluate((node) => {
      const box = node.getBoundingClientRect()
      return getComputedStyle(node).visibility === 'hidden' || getComputedStyle(node).opacity === '0' || box.width < 8 || box.height < 8
    })
    expect(gone).toBe(false)
  }
})
