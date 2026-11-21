import { expect, test, type Page } from '@playwright/test'

const SIZES = [
  { name: '390', width: 390, height: 844, touch: true },
  { name: '844x390', width: 844, height: 390, touch: true },
  { name: '1440', width: 1440, height: 900, touch: false },
  { name: '1920', width: 1920, height: 1080, touch: false },
] as const

const CARDS = [
  { level: 1, rule: 'any' },
  { level: 2, rule: 'color' },
  { level: 3, rule: 'shape' },
  { level: 4, rule: 'both' },
] as const

async function openMonkey(page: Page, touch: boolean, unlocked: number) {
  await page.addInitScript((level) => {
    localStorage.setItem(
      'tinyzoo.save.v2',
      JSON.stringify({
        v: 2,
        stickers: {},
        sfx: 0,
        music: 0,
        voice: false,
        monkey: { unlocked: level, stars: [3, 3, 3, 3, 0, 0] },
      }),
    )
  }, unlocked)
  await page.goto('/')
  const play = page.getByRole('button', { name: 'Play' })
  const monkey = page.locator('[data-animal="monkey"]')
  if (touch) {
    await play.tap({ force: true })
    await monkey.tap({ force: true })
  } else {
    await play.click({ force: true })
    await monkey.click({ force: true })
  }
  await expect(page.locator('.target-badge')).toBeVisible()
}

async function cardInk(page: Page) {
  return page.evaluate(() => {
    const card = document.querySelector('.target-badge') as HTMLElement
    const svg = card.querySelector('svg') as SVGSVGElement
    const box = svg.getBBox()
    const ctm = svg.getScreenCTM()!
    const point = (x: number, y: number) => {
      const spot = svg.createSVGPoint()
      spot.x = x
      spot.y = y
      return spot.matrixTransform(ctm)
    }
    const topLeft = point(box.x, box.y)
    const bottomRight = point(box.x + box.width, box.y + box.height)
    const cardBox = card.getBoundingClientRect()
    const midX = (topLeft.x + bottomRight.x) / 2
    const midY = (topLeft.y + bottomRight.y) / 2
    return {
      dx: Math.abs(midX - (cardBox.left + cardBox.width / 2)),
      dy: Math.abs(midY - (cardBox.top + cardBox.height / 2)),
      gapAbove: topLeft.y - cardBox.top,
      gapBelow: cardBox.bottom - bottomRight.y,
      card: cardBox.width,
      cardH: cardBox.height,
      ink: bottomRight.y - topLeft.y,
      bg: getComputedStyle(card).backgroundColor,
      rule: card.dataset.rule ?? '',
    }
  })
}

for (const size of SIZES) {
  test(`target cards fill their badge at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    for (const card of CARDS) {
      await openMonkey(page, size.touch, card.level)
      const ink = await cardInk(page)
      expect(ink.rule).toBe(card.rule)
      expect(ink.bg).not.toBe('rgba(0, 0, 0, 0)')
      expect(ink.dx).toBeLessThan(ink.card * 0.08)
      expect(ink.dy).toBeLessThan(ink.cardH * 0.1)
      expect(Math.abs(ink.gapAbove - ink.gapBelow)).toBeLessThan(ink.cardH * 0.14)
      expect(ink.ink).toBeGreaterThan(ink.cardH * (card.rule === 'any' ? 0.42 : 0.55))
      if (size.name === '390' || size.name === '1920') {
        await page.locator('.target-badge').screenshot({
          path: `/opt/cursor/artifacts/card-${card.rule}-${size.name}.png`,
          animations: 'disabled',
        })
      }
    }
  })
}
