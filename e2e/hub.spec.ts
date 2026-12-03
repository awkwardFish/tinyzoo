import { expect, test } from '@playwright/test'
import { ARTIFACTS } from './artifacts.ts'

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
    await page.locator('.title:not(.preparing)').waitFor()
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
        const img = node.querySelector('.rig')!.getBoundingClientRect()
        const body = new DOMRect(img.left + img.width * 0.12, img.top + img.height * 0.12, img.width * 0.76, img.height * 0.76)
        return {
          id: node.dataset.animal ?? '',
          dx: Math.abs(img.left + img.width / 2 - (box.left + box.width / 2)),
          dy: Math.abs(img.top + img.height / 2 - (box.top + box.height / 2)),
          w: box.width,
          h: box.height,
          feet: box.bottom - img.bottom,
          overlap: decor.some((item) => hit(body, item)),
        }
      })
      return { animals, columns: getComputedStyle(document.querySelector('.pens')!).gridTemplateColumns.split(' ').length }
    })

    expect(layout.animals).toHaveLength(8)
    const mode = await page.locator('.hub-screen').getAttribute('data-layout')
    expect(mode).toBe(size.width > size.height ? 'wide' : 'tall')
    const header = await page.evaluate(() => {
      const viewW = window.innerWidth
      return [...document.querySelectorAll<HTMLElement>('.hub-screen *')].some((node) => {
        const box = node.getBoundingClientRect()
        if (box.width < viewW * 0.9 || box.height < 24 || box.height > 180 || box.top > 160) return false
        const style = getComputedStyle(node)
        if (style.backgroundImage && style.backgroundImage !== 'none') return false
        const color = style.backgroundColor
        const parts = color.match(/[\d.]+/g)?.map(Number) ?? []
        const alpha = parts.length === 4 ? parts[3] : 1
        return alpha > 0.85
      })
    })
    expect(header).toBe(false)
    if (mode === 'wide') {
      const pens = await page.evaluate(() => {
        const photo = document.querySelector<HTMLImageElement>('.hub-photo.wide')!
        const box = photo.getBoundingClientRect()
        const scale = Math.max(box.width / photo.naturalWidth, box.height / photo.naturalHeight)
        const dw = photo.naturalWidth * scale
        const dh = photo.naturalHeight * scale
        const ox = box.left + (box.width - dw) / 2
        const oy = box.top + (box.height - dh) / 2
        return [...document.querySelectorAll<HTMLElement>('.enclosure')].map((node) => {
          const img = node.querySelector('.rig')!.getBoundingClientRect()
          const footX = img.left + img.width / 2
          const footY = img.top + img.height * 0.9
          const cx = ox + Number(node.dataset.cx) * dw
          const cy = oy + Number(node.dataset.cy) * dh
          const rx = Number(node.dataset.rx) * dw
          const ry = Number(node.dataset.ry) * dh
          const nx = (footX - cx) / rx
          const ny = (footY - cy) / ry
          return { id: node.dataset.animal ?? '', inside: nx * nx + ny * ny <= 1.08 }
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
      await page.screenshot({ path: `${ARTIFACTS}/hub-${size.name}.png`, animations: 'disabled' })
    }
  })
}
