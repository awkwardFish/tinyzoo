import { expect, test } from '@playwright/test'

test('the any-color target is a whole balloon, not a clipped card', async ({ page }) => {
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
        monkey: { unlocked: 1, stars: [0, 0, 0, 0, 0, 0] },
      }),
    )
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Play' }).tap({ force: true })
  await page.locator('[data-animal="monkey"]').tap({ force: true })
  const hold = page.locator('.hold')
  await expect(hold).toBeVisible()
  await expect(hold).toHaveAttribute('data-rule', 'color')
  await expect(hold).toHaveAttribute('data-color', 'red')
  const ink = await page.evaluate(() => {
    const card = document.querySelector('.hold .example') as HTMLElement
    const svg = card.querySelector('svg') as SVGSVGElement
    const box = svg.getBBox()
    const cardBox = card.getBoundingClientRect()
    return {
      tall: box.height / Number(svg.viewBox.baseVal.height || 1),
      cardH: cardBox.height,
      svgH: svg.getBoundingClientRect().height,
    }
  })
  expect(ink.tall).toBeGreaterThan(0.7)
  expect(ink.svgH).toBeGreaterThan(ink.cardH * 0.8)
  await page.locator('.hold .example').screenshot({
    path: '/opt/cursor/artifacts/card-level1-390.png',
    animations: 'disabled',
  })
})
