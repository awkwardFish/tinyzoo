import { expect, test, type Page } from '@playwright/test'

type Rise = { rise: number; target: number; vel: number; steps: number; step: number; held: number; phase: string }

async function audit(page: Page): Promise<Rise> {
  return page.evaluate(() => (window as unknown as { __riseAudit: () => Rise }).__riseAudit())
}

async function popRed(page: Page) {
  const button = page.locator('.sky-balloon:has([data-match="yes"])').first()
  await button.waitFor({ state: 'attached' })
  await button.dispatchEvent('pointerdown')
}

async function popWrong(page: Page) {
  const button = page.locator('.sky-balloon:has([data-match="no"])').first()
  await button.waitFor({ state: 'attached' })
  await button.dispatchEvent('pointerdown')
}

test('a correct pop rises by one equal step and never dips', async ({ page }) => {
  test.setTimeout(20_000)
  await page.goto('/#proto/balloon-v2')
  await page.waitForFunction(() => (window as unknown as { __riseAudit?: () => Rise }).__riseAudit)
  const step = (await audit(page)).step
  await popRed(page)
  const samples = await page.evaluate(async () => {
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
    const read = () => (window as unknown as { __riseAudit: () => Rise }).__riseAudit().rise
    const found: number[] = []
    for (let i = 0; i < 45; i++) {
      found.push(read())
      await sleep(16)
    }
    return found
  })
  const dips = samples.filter((value, index) => index > 0 && value < samples[index - 1]! - 0.5)
  expect(dips).toEqual([])
  const end = await audit(page)
  expect(end.steps).toBe(1)
  expect(end.target).toBeCloseTo(step, 0)
  expect(end.rise).toBeGreaterThan(step * 0.82)
  expect(end.rise).toBeLessThanOrEqual(step + 0.6)
})

test('quick taps accumulate into one smooth climb', async ({ page }) => {
  test.setTimeout(20_000)
  await page.goto('/#proto/balloon-v2')
  await page.waitForFunction(() => (window as unknown as { __riseAudit?: () => Rise }).__riseAudit)
  await page.waitForTimeout(250)
  await popRed(page)
  await page.waitForTimeout(70)
  await popRed(page)
  const samples = await page.evaluate(async () => {
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
    const read = () => (window as unknown as { __riseAudit: () => Rise }).__riseAudit()
    const found: number[] = []
    for (let i = 0; i < 50; i++) {
      found.push(read().rise)
      await sleep(16)
    }
    return found
  })
  const dips = samples.filter((value, index) => index > 0 && value < samples[index - 1]! - 0.5)
  expect(dips).toEqual([])
  const end = await audit(page)
  const early = samples[8] ?? 0
  const mid = samples[24] ?? 0
  expect(mid).toBeGreaterThan(early + end.step * 0.2)
  expect(end.steps).toBe(2)
  expect(end.target).toBeCloseTo(end.step * 2, 0)
  expect(end.rise).toBeGreaterThan(end.step * 1.7)
})

test('a wrong tap removes one bunch balloon and sinks one step', async ({ page }) => {
  test.setTimeout(25_000)
  await page.goto('/#proto/balloon-v2')
  await page.waitForFunction(() => (window as unknown as { __riseAudit?: () => Rise }).__riseAudit)
  await popRed(page)
  await page.waitForFunction(() => {
    const read = (window as unknown as { __riseAudit: () => Rise }).__riseAudit()
    return read.steps === 1 && read.held >= 1 && read.rise > read.step * 0.8
  })
  const dropped = await page.evaluate(() => {
    const read = () => (window as unknown as { __riseAudit: () => Rise }).__riseAudit()
    const before = read()
    document.querySelector('.sky-balloon:has([data-match="no"])')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    return { before, after: read() }
  })
  expect(dropped.after.held).toBe(dropped.before.held - 1)
  expect(dropped.after.steps).toBe(dropped.before.steps - 1)
  expect(dropped.after.target).toBeCloseTo(dropped.before.target - dropped.before.step, 0)
  const sinking = await page.evaluate(async () => {
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
    const read = () => (window as unknown as { __riseAudit: () => Rise }).__riseAudit()
    const found: number[] = []
    for (let i = 0; i < 45; i++) {
      found.push(read().rise)
      await sleep(20)
    }
    return { found, end: read() }
  })
  expect(sinking.end.steps).toBe(0)
  expect(Math.min(...sinking.found)).toBeGreaterThanOrEqual(-0.5)
  expect(sinking.end.rise).toBeLessThan(dropped.before.rise - dropped.before.step * 0.45)
  expect(sinking.end.rise).toBeGreaterThanOrEqual(0)
  await page.waitForFunction(() => document.querySelector('[data-hit="monkey"]')?.getAttribute('data-pose') === 'shrug')

  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(450)
    if ((await audit(page)).held === 0) break
    await popWrong(page)
  }
  await page.waitForTimeout(900)
  const grounded = await audit(page)
  expect(grounded.held).toBe(0)
  expect(grounded.steps).toBe(0)
  await popWrong(page)
  await page.waitForTimeout(150)
  const still = await audit(page)
  expect(still.held).toBe(0)
  expect(still.steps).toBe(0)
  expect(still.rise).toBeLessThan(1)
  await expect(page.locator('[data-hit="monkey"]')).toHaveAttribute('data-pose', 'oops')
})

test('a surprise never overlaps another surprise, a balloon, or the monkey, and it leaves', async ({ page }) => {
  test.setTimeout(20_000)
  await page.goto('/#proto/balloon-v2')
  await page.waitForFunction(() => (window as unknown as { __riseAudit?: () => Rise }).__riseAudit)
  await popRed(page)
  await page.waitForTimeout(180)
  await popRed(page)
  const hits = await page.evaluate(async () => {
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
    const area = (a: DOMRect, b: DOMRect) => {
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left)
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
      return w > 0 && h > 0 ? w * h : 0
    }
    const found: string[] = []
    for (let sample = 0; sample < 26; sample++) {
      const surprises = Array.from(document.querySelectorAll<HTMLElement>('.gag'))
      if (surprises.length > 1) found.push(`${sample}:count:${surprises.length}`)
      const blockers = Array.from(document.querySelectorAll<HTMLElement>('[data-hit="balloon"], [data-hit="bunch"], [data-hit="monkey"]'))
      for (const surprise of surprises) {
        const rect = surprise.querySelector('img')?.getBoundingClientRect() ?? surprise.getBoundingClientRect()
        for (const node of blockers) {
          const overlap = area(rect, node.getBoundingClientRect())
          if (overlap > 4) found.push(`${sample}:${node.dataset.hit}:${Math.round(overlap)}`)
        }
      }
      if (found.length > 6) break
      await sleep(100)
    }
    return { found, left: document.querySelectorAll('.gag').length }
  })
  expect(hits.found).toEqual([])
  expect(hits.left).toBe(0)
})

test('reaching the branch shows the break card and unlocks level 2', async ({ page }) => {
  test.setTimeout(40_000)
  await page.goto('/#proto/balloon-v2')
  await page.waitForFunction(() => (window as unknown as { __riseAudit?: () => Rise }).__riseAudit)
  for (let i = 0; i < 8; i++) await popRed(page)
  await page.waitForSelector('[data-proto-card]', { timeout: 12_000 })
  await page.locator('[data-proto-next]').click()
  await page.waitForSelector('[data-proto-map]')
  await expect(page.locator('[data-level="1"]')).toHaveAttribute('data-done', 'yes')
  await expect(page.locator('[data-level="2"]')).toHaveAttribute('data-unlocked', 'yes')
  await expect(page.locator('[data-level="3"]')).toHaveAttribute('data-unlocked', 'no')
})
