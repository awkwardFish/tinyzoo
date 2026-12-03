import { expect, test, type Page } from '@playwright/test'
import { ARTIFACTS } from './artifacts.ts'

const SIZES = [
  { name: '390', width: 390, height: 844 },
  { name: '844x390', width: 844, height: 390 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1920', width: 1920, height: 1080 },
] as const

async function enter(page: Page, width: number, height: number) {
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
        monkey: { unlocked: 1, stars: [0, 0, 0, 0, 0, 0] },
      }),
    )
  })
  await page.goto('/')
  await page.locator('.title:not(.preparing)').waitFor()
  const play = page.getByRole('button', { name: 'Play' })
  const monkey = page.locator('[data-animal="monkey"]')
  if (width < 900) {
    await play.tap({ force: true })
    await page.locator('.hub-screen:not(.preparing)').waitFor()
    await monkey.tap({ force: true })
    // The monkey opens the level map; start the unlocked level.
    await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
    await page.locator('.level-node.current').click({ force: true })
  } else {
    await play.click({ force: true })
    await page.locator('.hub-screen:not(.preparing)').waitFor()
    await monkey.click({ force: true })
    // The monkey opens the level map; start the unlocked level.
    await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
    await page.locator('.level-node.current').click({ force: true })
  }
  await expect(page.locator('.hold')).toBeVisible()
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-ready', 'yes', { timeout: 15_000 })
}

for (const size of SIZES) {
  test(`balloons travel the screen at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(45_000)
    await enter(page, size.width, size.height)
    await expect(page.locator('.slot-meter')).toBeVisible()
    await expect(page.locator('.hand.on')).toHaveCount(0)
    await page.waitForTimeout(300)
    const opened = await page.evaluate(() => {
      const field = document.querySelector('.field')!.getBoundingClientRect()
      const visible = [...document.querySelectorAll<HTMLElement>('.balloon')].filter((node) => {
        const rect = node.getBoundingClientRect()
        const cy = rect.top + rect.height / 2
        return rect.width > 30 && cy > field.top + 4 && cy < field.bottom - 4
      }).length
      const slot = document.querySelector('.slot')
      const width = slot ? parseFloat(getComputedStyle(slot).width) : 0
      return { visible, slot: width }
    })
    expect(opened.visible).toBeGreaterThanOrEqual(2)
    expect(opened.slot).toBeGreaterThanOrEqual(40)
    const short = Math.min(size.width, size.height)
    const landscape = size.width > size.height
    let sawBelow = false
    let sawAbove = false
    let overlapped = false
    let crowded = false
    const started = Date.now()
    while (Date.now() - started < 18_000 && !(sawBelow && sawAbove)) {
      const sample = await page.evaluate(() => {
        const buddy = document.querySelector('.hold .rig')?.getBoundingClientRect()
        const meter = document.querySelector('.slot-meter')?.getBoundingClientRect()
        const blocks = [buddy, meter].filter((box): box is DOMRect => Boolean(box && box.width > 8))
        const hit = (a: DOMRect, b: DOMRect) =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
        let below = false
        let above = false
        let overlap = false
        let crowded = false
        let body = 0
        const live: DOMRect[] = []
        for (const node of document.querySelectorAll<HTMLElement>('.balloon:not(.boss)')) {
          const y = Number(node.dataset.y ?? '0')
          const box = node.getBoundingClientRect()
          if (y > 1.02) below = true
          if (y < -0.02) above = true
          const style = getComputedStyle(node)
          const shown = style.visibility !== 'hidden' && Number(style.opacity) > 0.4
          const onScreen = shown && box.bottom > 8 && box.top < window.innerHeight - 8 && box.right > 8 && box.left < window.innerWidth - 8
          if (onScreen) {
            body = Math.max(body, box.width)
            if (blocks.some((block) => hit(box, block))) overlap = true
            if (live.some((other) => hit(box, other))) crowded = true
            live.push(box)
          }
        }
        return { below, above, overlap, crowded, body }
      })
      sawBelow = sawBelow || sample.below
      sawAbove = sawAbove || sample.above
      overlapped = overlapped || sample.overlap
      crowded = crowded || sample.crowded
      if (sample.body > 0) {
        const fraction = sample.body / short
        if (landscape) expect(fraction).toBeLessThan(0.2)
        else expect(fraction).toBeGreaterThan(0.14)
        expect(fraction).toBeLessThan(0.3)
      }
      await page.waitForTimeout(200)
    }
    expect(sawBelow).toBe(true)
    expect(sawAbove).toBe(true)
    expect(overlapped).toBe(false)
    expect(crowded).toBe(false)
    expect(await page.locator('.hand.on').count()).toBe(0)

    if (size.name === '390' || size.name === '1920' || size.name === '844x390') {
      await page.screenshot({ path: `${ARTIFACTS}/play-${size.name}.png`, animations: 'disabled' })
    }
    const popping = Date.now()
    while ((await page.locator('.slot.filled').count()) === 0 && Date.now() - popping < 12_000) {
      const yes = page.locator('.balloon[data-match="yes"]:visible').first()
      if ((await yes.count()) === 0) {
        await page.waitForTimeout(120)
        continue
      }
      await yes.click({ force: true })
      await page.waitForTimeout(500)
    }
    await expect(page.locator('.slot.filled')).toHaveCount(1)
  })
}
