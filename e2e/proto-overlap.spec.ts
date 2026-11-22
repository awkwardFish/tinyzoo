import { expect, test } from '@playwright/test'

test('balloons never overlap each other, the monkey, the bunch, or the HUD', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('/#proto/balloon-v2')
  await page.waitForSelector('[data-proto="balloon-v2"] [data-hit="balloon"]')
  const hits = await page.evaluate(async () => {
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
    const area = (a: DOMRect, b: DOMRect) => {
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left)
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
      return w > 0 && h > 0 ? w * h : 0
    }
    const found: string[] = []
    for (let sample = 0; sample < 600; sample++) {
      const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-hit]'))
      const boxes = nodes.map((node) => ({
        kind: node.dataset.hit ?? '',
        rect: node.getBoundingClientRect(),
      }))
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]
          const b = boxes[j]
          if (!a || !b) continue
          const kinds = [a.kind, b.kind].sort().join('-')
          const watched =
            kinds.includes('balloon') || kinds === 'bunch-bunch' || kinds === 'bunch-monkey' || kinds === 'hud-monkey'
          if (!watched) continue
          const overlap = area(a.rect, b.rect)
          if (overlap > 4) found.push(`${sample}:${kinds}:${Math.round(overlap)}`)
        }
      }
      if (found.length > 6) break
      await sleep(100)
    }
    return found
  })
  expect(hits).toEqual([])
})

test('bunch strings stay on the current pose paw', async ({ page }) => {
  test.setTimeout(40_000)
  await page.goto('/?reel=1#proto/balloon-v2')
  await page.waitForSelector('[data-paw]')
  await page.waitForSelector('[data-string-end]')
  const misses = await page.evaluate(async () => {
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
    const found: string[] = []
    for (let sample = 0; sample < 140; sample++) {
      const paw = document.querySelector('[data-paw]')?.getBoundingClientRect()
      const ends = Array.from(document.querySelectorAll<HTMLElement>('[data-string-end]'))
      const pose = document.querySelector('[data-proto]')?.getAttribute('data-moment') ?? ''
      if (!paw || ends.length === 0) {
        found.push(`${sample}:missing`)
      } else {
        const px = paw.left + paw.width / 2
        const py = paw.top + paw.height / 2
        for (const end of ends) {
          const rect = end.getBoundingClientRect()
          const dx = rect.left + rect.width / 2 - px
          const dy = rect.top + rect.height / 2 - py
          const distance = Math.hypot(dx, dy)
          if (distance > 6) found.push(`${sample}:${pose}:${distance.toFixed(1)}`)
        }
      }
      if (found.length > 6) break
      await sleep(100)
    }
    return found
  })
  expect(misses).toEqual([])
})

test('the bunch hangs above the paw inside the string cone', async ({ page }) => {
  test.setTimeout(70_000)
  await page.goto('/?reel=1#proto/balloon-v2')
  await page.waitForFunction(() => {
    const audit = (window as unknown as { __bunchAudit?: () => { minGap: number } }).__bunchAudit
    return typeof audit === 'function' && audit().minGap < 900
  })
  const misses = await page.evaluate(async () => {
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
    const audit = (window as unknown as {
      __bunchAudit: () => { badAngle: number; minGap: number; overlaps: number }
    }).__bunchAudit
    const found: string[] = []
    for (let sample = 0; sample < 400; sample++) {
      const report = audit()
      const pose = document.querySelector('[data-proto]')?.getAttribute('data-moment') ?? ''
      if (report.badAngle > 25.5) found.push(`${sample}:${pose}:angle:${report.badAngle.toFixed(1)}`)
      if (report.minGap < 14) found.push(`${sample}:${pose}:gap:${report.minGap.toFixed(1)}`)
      if (report.overlaps > 0) found.push(`${sample}:${pose}:body:${report.overlaps}`)
      if (found.length > 8) break
      await sleep(100)
    }
    return found
  })
  expect(misses).toEqual([])
})
