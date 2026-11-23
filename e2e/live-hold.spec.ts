import { expect, test, type Page } from '@playwright/test'

/** Boxes measured on live prod 6cd0e76 at the same viewports. */
const LIVE = {
  '390x844': {
    buddy: { w: 103, h: 110.5, x: 15.1, y: 667.4 },
    hold: { w: 133.5, h: 212.4, x: 15.2, y: 573.7 },
    held: { w: 71.8, h: 71.8 },
  },
  '1440x900': {
    buddy: { w: 237.7, h: 255, x: 14.3, y: 567.5 },
    hold: { w: 254.9, h: 437, x: 14.5, y: 402.5 },
    held: { w: 125.4, h: 125.4 },
  },
} as const

function close(actual: number, expected: number) {
  const span = Math.max(40, Math.abs(expected))
  expect(Math.abs(actual - expected) / span).toBeLessThanOrEqual(0.05)
}

async function boot(page: Page, width: number, height: number) {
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
        monkey: { unlocked: 1, stars: Array.from({ length: 12 }, () => 0) },
      }),
    )
  })
  await page.goto('/')
  const play = page.getByRole('button', { name: 'Play' })
  if (width < 900) await play.tap({ force: true })
  else await play.click({ force: true })
  const monkey = page.locator('[data-animal="monkey"]')
  if (width < 900) await monkey.tap({ force: true })
  else await monkey.click({ force: true })
  await page.waitForSelector('.hold .buddy')
  await page.waitForTimeout(300)
}

test('sitting monkey and held balloon match the live build', async ({ page }) => {
  test.setTimeout(60_000)
  for (const [key, live] of Object.entries(LIVE)) {
    const [width, height] = key.split('x').map(Number) as [number, number]
    await boot(page, width, height)
    const box = await page.evaluate(() => {
      const rect = (selector: string) => {
        const node = document.querySelector(selector)
        if (!node) return null
        const box = node.getBoundingClientRect()
        return { w: box.width, h: box.height, x: box.x, y: box.y }
      }
      return {
        buddy: rect('.hold .buddy'),
        hold: rect('.hold'),
        held: rect('.held'),
      }
    })
    expect(box.buddy && box.hold && box.held, key).toBeTruthy()
    close(box.buddy!.w, live.buddy.w)
    close(box.buddy!.h, live.buddy.h)
    close(box.buddy!.x, live.buddy.x)
    close(box.buddy!.y, live.buddy.y)
    close(box.hold!.w, live.hold.w)
    close(box.hold!.h, live.hold.h)
    close(box.hold!.x, live.hold.x)
    close(box.hold!.y, live.hold.y)
    close(box.held!.w, live.held.w)
    close(box.held!.h, live.held.h)
  }
})

test('sky balloons fade out before the HUD band', async ({ page }) => {
  test.setTimeout(40_000)
  await boot(page, 390, 844)
  const offenders: string[] = []
  const started = Date.now()
  while (Date.now() - started < 8_000) {
    const hit = await page.evaluate(() => {
      const band = document.querySelector('.slot-row')?.getBoundingClientRect()
      const back = document.querySelector('.home-back')?.getBoundingClientRect()
      const pause = document.querySelector('.open-map')?.getBoundingClientRect()
      const zones = [band, back, pause].filter((box): box is DOMRect => Boolean(box && box.width > 4))
      const overlaps = (a: DOMRect, b: DOMRect) =>
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
      for (const node of document.querySelectorAll<HTMLElement>('.balloon')) {
        const box = node.getBoundingClientRect()
        if (box.width < 4 || box.height < 4) continue
        const opacity = Number(getComputedStyle(node).opacity)
        const hidden = node.parentElement?.style.visibility === 'hidden' || opacity < 0.05
        for (const zone of zones) {
          if (overlaps(box, zone) && !hidden) return `balloon overlaps HUD at ${Math.round(box.top)}`
        }
      }
      return ''
    })
    if (hit) offenders.push(hit)
    await page.waitForTimeout(200)
  }
  expect(offenders).toEqual([])
})

test('finale sky balloons stay out of the monkey and the bunch', async ({ page }) => {
  test.setTimeout(40_000)
  await page.setViewportSize({ width: 390, height: 844 })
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
  await page.getByRole('button', { name: 'Play' }).tap({ force: true })
  await page.locator('[data-animal="monkey"]').tap({ force: true })
  await page.waitForSelector('.monkey-game.climb .bunch', { state: 'attached' })
  await page.waitForTimeout(400)
  const clear = await page.evaluate(() => {
    const overlaps = (a: DOMRect, b: DOMRect) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
    const zones = [
      document.querySelector('.hold .buddy'),
      ...document.querySelectorAll('.bunch-balloon'),
    ].filter((node): node is Element => Boolean(node))
    const hits: string[] = []
    for (const balloon of document.querySelectorAll('.balloon')) {
      const box = balloon.getBoundingClientRect()
      for (const zone of zones) {
        if (overlaps(box, zone.getBoundingClientRect())) hits.push('overlap')
      }
    }
    return hits
  })
  expect(clear).toEqual([])
})
