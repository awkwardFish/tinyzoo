import { expect, test, type Page } from '@playwright/test'
import { V3_KEPT, v3Node, v4Save } from './monkey-v4.ts'
import { ARTIFACTS } from './artifacts.ts'

const SIZES = [
  { name: '390', width: 390, height: 844 },
  { name: '360', width: 360, height: 740 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1920', width: 1920, height: 1080 },
] as const

async function boot(page: Page, level: number, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.addInitScript((save) => {
    localStorage.setItem('tinyzoo.save.v2', JSON.stringify(save))
  }, v4Save())
  await page.goto('/')
  await page.locator('.title:not(.preparing)').waitFor()
  const play = page.getByRole('button', { name: 'Play' })
  if (width < 900) await play.tap({ force: true })
  else await play.click({ force: true })
  const monkey = page.locator('[data-animal="monkey"]')
  await page.locator('.hub-screen:not(.preparing)').waitFor()
  if (width < 900) await monkey.tap({ force: true })
  else await monkey.click({ force: true })
  // The monkey opens the level map; start the node that runs v3 level `level` (v4 map).
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator(v3Node(level)).click({ force: true })
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', String(level))
  // The first level of a visit opens with the monkey's hello wave before the balloons rise.
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-ready', 'yes', { timeout: 15_000 })
}

async function tapKind(page: Page, match: 'yes' | 'no') {
  const started = Date.now()
  while (Date.now() - started < 8_000) {
    const point = await page.evaluate((want) => {
      for (const node of document.querySelectorAll<HTMLElement>('.balloon')) {
        if (node.dataset.match !== want) continue
        const rect = node.getBoundingClientRect()
        const x = rect.left + rect.width / 2
        const y = rect.top + rect.height / 2
        if (y < 110 || y > window.innerHeight - 40) continue
        const hit = document.elementFromPoint(x, y)
        if (hit?.closest('.balloon') === node) return { x, y }
      }
      return null
    }, match)
    if (point) {
      await page.mouse.click(point.x, point.y)
      return true
    }
    await page.waitForTimeout(120)
  }
  return false
}

async function finishLevel(page: Page) {
  const started = Date.now()
  while (Date.now() - started < 50_000) {
    if ((await page.locator('.celebrate').count()) > 0) return
    await tapKind(page, 'yes')
    await page.waitForTimeout(180)
  }
  throw new Error('level did not finish')
}

test('every level finishes, slots stay big, and the finale sits on a trunk', async ({ page }) => {
  // 48 boots, each with the monkey's hello wave, plus twelve full levels.
  test.setTimeout(900_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })

  for (const size of SIZES) {
    for (const level of V3_KEPT) {
      await boot(page, level, size.width, size.height)
      await expect(page.locator('.jar')).toHaveCount(0)
      const goal = Number(await page.locator('.meter').getAttribute('data-goal'))
      const finale = level === 12
      await expect(page.locator('.slot')).toHaveCount(finale ? 0 : goal)
      if (finale) await expect(page.locator('.finale-target')).toBeVisible()
      const slot = await page.evaluate(() => {
        const widths = [...document.querySelectorAll<HTMLElement>('.slot')].map((node) => parseFloat(getComputedStyle(node).width))
        const back = document.querySelector('.home-back')!.getBoundingClientRect()
        const pause = document.querySelector('.open-map')!.getBoundingClientRect()
        const hit = (a: DOMRect, b: DOMRect) =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
        const overlap = [...document.querySelectorAll('.slot')].some((node) => {
          const box = node.getBoundingClientRect()
          return hit(box, back) || hit(box, pause)
        })
        return { min: Math.min(...widths), overlap }
      })
      expect(slot.min, `${size.name} L${level}`).toBeGreaterThanOrEqual(40)
      expect(slot.overlap, `${size.name} L${level}`).toBe(false)
      if (size.name === '390') {
        expect(await tapKind(page, 'no')).toBe(true)
        await page.waitForTimeout(300)
        await expect(page.locator('.meter')).toHaveAttribute('data-filled', '0')
        await finishLevel(page)
        await expect(page.locator('.celebrate')).toBeVisible()
      }
    }
  }

  expect(errors).toEqual([])
})

test('the held balloon stays in his fist through pops and misses', async ({ page }) => {
  test.setTimeout(60_000)
  await boot(page, 1, 390, 844)
  const rig = page.locator('.hold .rig')
  await expect(rig).toHaveAttribute('data-hold', 'yes')
  await expect(page.locator('.hold')).toHaveAttribute('data-held-art', /^circle:#ff4b5c:/)
  // monkey.riv v3 plays hold_happy / hold_sad / hold_tap and keeps the balloon in his fist.
  expect(await tapKind(page, 'yes')).toBe(true)
  await expect(rig).toHaveAttribute('data-last', 'happy')
  await page.waitForTimeout(300)
  expect(await tapKind(page, 'no')).toBe(true)
  await expect(rig).toHaveAttribute('data-last', 'sad')
  await page.waitForTimeout(300)
  await page.locator('.hold').click({ force: true })
  await expect(rig).toHaveAttribute('data-last', 'tap')
  await expect(rig).toHaveAttribute('data-hold', 'yes')
  await expect(page.locator('.hold .rig')).toHaveCount(1)
  await page.screenshot({ path: `${ARTIFACTS}/still-v3-hold.png` })
})

for (const [W, H] of [
  [390, 844],
  [844, 390],
] as const) {
test(`finale climbs step by step to a branch near the top at ${W}x${H}`, async ({ page }) => {
  test.setTimeout(150_000)
  await boot(page, 12, W, H)
  await page.waitForTimeout(400)
  const tree = () =>
    page.evaluate(() => {
      const branch = document.querySelector('.finale-tree .climb-branch')?.getBoundingClientRect()
      const trunk = document.querySelector('.finale-tree .climb-trunk')?.getBoundingClientRect()
      const rider = document.querySelector('.hold')?.getBoundingClientRect()
      if (!branch || !trunk || !rider) return null
      const hit = (a: DOMRect, b: DOMRect) =>
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4
      return {
        attached: hit(trunk, branch),
        rider: { left: rider.left, right: rider.right, top: rider.top, bottom: rider.bottom },
        branch: { left: branch.left, right: branch.right, top: branch.top, bottom: branch.bottom },
        phase: (document.querySelector('.hold') as HTMLElement).dataset.phase ?? '',
        held: (document.querySelector('.hold') as HTMLElement).dataset.heldArt ?? '',
        rig: { ...(document.querySelector('.hold .rig') as HTMLElement).dataset },
        target: document.querySelector('.finale-target')?.getBoundingClientRect().width ?? 0,
      }
    })
  const start = await tree()
  expect(start?.attached).toBe(true)
  // He starts on the log, low in the frame.
  expect(start!.rider.bottom / H).toBeGreaterThan(0.7)
  // The branch waits in the upper half from the start, and does not move while he climbs.
  expect(start!.branch.top / H).toBeLessThan(0.5)
  // He starts empty-handed: the first balloon goes into his hand.
  expect(start?.rig.hold).not.toBe('yes')
  expect(start?.target).toBeGreaterThanOrEqual(88)
  if (W > H) await page.screenshot({ path: `${ARTIFACTS}/still-v3-finale-start-land.png` })
  await page.screenshot({ path: `${ARTIFACTS}/still-v3-finale-start.png` })

  // Each balloon lifts him one step (no threshold: the first one already lifts him), the same step each
  // time after the first. Heights are measured against the branch, so a camera lift does not count.
  const heights: number[] = []
  for (let i = 0; i < 3; i++) {
    expect(await tapKind(page, 'yes')).toBe(true)
    await page.waitForTimeout(1900)
    const now = (await tree())!
    heights.push(now.branch.top - now.rider.top)
    expect(now.held).toMatch(new RegExp(`:${i + 1}:bunch$`))
  }
  const seated = start!.branch.top - start!.rider.top
  expect(heights[0]!).toBeGreaterThan(seated + H * 0.02)
  expect(heights[1]!).toBeGreaterThan(heights[0]! + H * 0.04)
  expect(heights[2]!).toBeGreaterThan(heights[1]! + H * 0.04)
  expect(Math.abs(heights[1]! - heights[0]! - (heights[2]! - heights[1]!))).toBeLessThan(H * 0.02)
  await page.screenshot({ path: `${ARTIFACTS}/still-v3-finale-rise-${W}x${H}.png` })
  // The rig's own hang pose (monkey.riv v3): holding, flying, and the step reaction fired.
  const rising = (await tree())!
  expect(rising.rig.hold).toBe('yes')
  expect(rising.rig.flying).toBe('yes')
  expect(rising.rig.last).toBe('rise')
  const during = await tree()
  expect(during?.attached).toBe(true)

  await finishLevel(page)
  await expect(page.locator('.celebrate')).toBeVisible()
  const end = await tree()
  expect(end?.phase).toBe('landed')
  expect(end?.rig.flying).toBe('no')
  expect(end?.attached).toBe(true)
  // Seated on the branch: over it, and his bottom at the wood.
  expect(end!.rider.right).toBeGreaterThan(end!.branch.left + 10)
  expect(end!.rider.left).toBeLessThan(end!.branch.right - 10)
  expect(end!.rider.bottom).toBeGreaterThan(end!.branch.top)
  expect(end!.rider.bottom).toBeLessThan(end!.branch.bottom)
  expect(end!.branch.top / H).toBeLessThan(0.5)
})
}

test('hub and elephant still open', async ({ page }) => {
  test.setTimeout(60_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.locator('.title:not(.preparing)').waitFor()
  await page.getByRole('button', { name: 'Play' }).tap({ force: true })
  await expect(page.locator('.hub-screen')).toBeVisible()
  await page.screenshot({ path: `${ARTIFACTS}/still-v3-map-wait.png` })
  await page.locator('.hub-screen:not(.preparing)').waitFor()
  await page.locator('[data-animal="monkey"]').tap({ force: true })
  await expect(page.locator('.level-node')).toHaveCount(7)
  await expect(page.locator('.level-node.locked')).toHaveCount(6)
  await page.screenshot({ path: `${ARTIFACTS}/still-v3-map.png` })
  await page.locator('.home-back').tap({ force: true })
  await page.locator('.hub-screen:not(.preparing)').waitFor()
  await page.locator('[data-animal="elephant"]').tap({ force: true })
  await expect(page.locator('.elephant-game')).toBeVisible()
  await expect(page.locator('.card').first()).toBeVisible()
  expect(errors).toEqual([])
})
