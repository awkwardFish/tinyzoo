import { expect, test } from '@playwright/test'

const SIZES = [
  { name: '390', width: 390, height: 844 },
  { name: '844x390', width: 844, height: 390 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1920', width: 1920, height: 1080 },
] as const

for (const size of SIZES) {
  test(`zoo hub at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    await page.goto('/')
    const play = page.getByRole('button', { name: 'Play' })
    if (size.width < 900) await play.tap({ force: true })
    else await play.click({ force: true })
    await expect(page.locator('.hub-screen')).toBeVisible()
    await expect(page.locator('.zzz')).toHaveCount(0)
    await expect(page.locator('.hand.on')).toHaveCount(0)
    await page.waitForTimeout(800)
    await expect(page.locator('.hand.on')).toHaveCount(0)

    const layout = await page.evaluate(() => {
      const hit = (a: DOMRect, b: DOMRect) =>
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
      const decor = [...document.querySelectorAll('.sun, .float-cloud, .book')].map((node) => node.getBoundingClientRect())
      const animals = [...document.querySelectorAll<HTMLElement>('.enclosure')].map((node) => {
        const box = node.getBoundingClientRect()
        const img = node.querySelector('img')!.getBoundingClientRect()
        return {
          id: node.dataset.animal ?? '',
          dx: Math.abs(img.left + img.width / 2 - (box.left + box.width / 2)),
          dy: Math.abs(img.top + img.height / 2 - (box.top + box.height / 2)),
          w: box.width,
          h: box.height,
          feet: box.bottom - img.bottom,
          overlap: decor.some((item) => hit(box, item)),
        }
      })
      return { animals, columns: getComputedStyle(document.querySelector('.pens')!).gridTemplateColumns.split(' ').length }
    })

    expect(layout.animals).toHaveLength(8)
    const mode = await page.locator('.hub-screen').getAttribute('data-layout')
    expect(mode).toBe(size.width > size.height ? 'wide' : 'tall')
    if (mode === 'wide') {
      expect(layout.columns).toBe(4)
      const pens = await page.evaluate(() => {
        return [...document.querySelectorAll<HTMLElement>('.enclosure')].map((node) => {
          const img = node.querySelector('img')!.getBoundingClientRect()
          const pen = node.querySelector('.pen')!.getBoundingClientRect()
          const footX = img.left + img.width / 2
          const footY = img.bottom - 6
          const nx = (footX - (pen.left + pen.width / 2)) / (pen.width / 2)
          const ny = (footY - (pen.top + pen.height / 2)) / (pen.height / 2)
          return { id: node.dataset.animal ?? '', inside: nx * nx + ny * ny <= 1.05 }
        })
      })
      for (const pen of pens) expect(pen.inside, pen.id).toBe(true)
    }
    for (const animal of layout.animals) {
      expect(animal.overlap, animal.id).toBe(false)
      expect(animal.dx).toBeLessThan(animal.w * 0.12)
      expect(animal.dy).toBeLessThan(animal.h * 0.18)
      expect(animal.feet).toBeGreaterThan(-4)
      expect(animal.feet).toBeLessThan(animal.h * 0.22)
    }
    if (size.name === '390' || size.name === '844x390' || size.name === '1920') {
      await page.screenshot({ path: `/opt/cursor/artifacts/hub-${size.name}.png`, animations: 'disabled' })
    }
  })
}
