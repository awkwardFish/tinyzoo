import { expect, test, type Page } from '@playwright/test'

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
  const play = page.getByRole('button', { name: 'Play' })
  const monkey = page.locator('[data-animal="monkey"]')
  if (width < 900) {
    await play.tap({ force: true })
    await monkey.tap({ force: true })
  } else {
    await play.click({ force: true })
    await monkey.click({ force: true })
  }
  await expect(page.locator('.hold')).toBeVisible()
}

for (const size of SIZES) {
  test(`balloons travel the screen at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(45_000)
    await enter(page, size.width, size.height)
    await expect(page.locator('.jar.meter')).toBeVisible()
    await expect(page.locator('.hand.on')).toHaveCount(0)
    await page.waitForTimeout(300)
    const opened = await page.evaluate(() => {
      const field = document.querySelector('.field')!.getBoundingClientRect()
      const visible = [...document.querySelectorAll<HTMLElement>('.balloon')].filter((node) => {
        const rect = node.getBoundingClientRect()
        const cy = rect.top + rect.height / 2
        return rect.width > 30 && cy > field.top + 4 && cy < field.bottom - 4
      }).length
      const jar = document.querySelector('.jar')!.getBoundingClientRect()
      const shortSide = Math.min(window.innerWidth, window.innerHeight)
      return { visible, jar: jar.height / shortSide, shape: jar.width / jar.height }
    })
    expect(opened.visible).toBeGreaterThanOrEqual(3)
    expect(opened.jar).toBeLessThanOrEqual(0.4)
    expect(opened.jar).toBeGreaterThan(0.28)
    expect(opened.shape).toBeGreaterThan(0.95)
    expect(opened.shape).toBeLessThan(1.2)
    const short = Math.min(size.width, size.height)
    const landscape = size.width > size.height
    let sawBelow = false
    let sawAbove = false
    let overlapped = false
    let crowded = false
    const started = Date.now()
    while (Date.now() - started < 18_000 && !(sawBelow && sawAbove)) {
      const sample = await page.evaluate(() => {
        const hold = document.querySelector('.hold')?.getBoundingClientRect()
        const halo = document.querySelector('.halo')?.getBoundingClientRect()
        const jar = document.querySelector('.jar')?.getBoundingClientRect()
        const perch = document.querySelector('.perch')?.getBoundingClientRect()
        const blocks = [hold, halo, jar, perch].filter((box): box is DOMRect => Boolean(box && box.width > 8))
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
          const onScreen = box.bottom > 8 && box.top < window.innerHeight - 8 && box.right > 8 && box.left < window.innerWidth - 8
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

    let filled = false
    let shot = size.name === '390' || size.name === '1920' || size.name === '844x390'
    for (let attempt = 0; attempt < 8 && !filled; attempt++) {
      const spot = await page.evaluate(() => {
        for (const node of document.querySelectorAll<HTMLElement>('.balloon[data-match="yes"]:not(.boss)')) {
          const box = node.getBoundingClientRect()
          const y = box.top + box.height / 2
          if (y > 64 && y < window.innerHeight - 64 && box.width > 40) {
            return { x: box.left + box.width / 2, y }
          }
        }
        return null
      })
      if (!spot) {
        await page.waitForTimeout(200)
        continue
      }
      if (shot) {
        await page.screenshot({ path: `/opt/cursor/artifacts/play-${size.name}.png`, animations: 'disabled' })
        shot = false
      }
      if (size.width < 900) await page.touchscreen.tap(spot.x, spot.y)
      else await page.mouse.click(spot.x, spot.y)
      await page.waitForTimeout(250)
      filled = (await page.locator('.meter').getAttribute('data-filled')) === '1'
    }
    expect(filled).toBe(true)
    await expect(page.locator('.jar .candy')).toHaveCount(1)
  })
}
