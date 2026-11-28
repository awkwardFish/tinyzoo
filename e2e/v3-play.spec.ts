import { expect, test, type Page } from '@playwright/test'

const SIZES = [
  { name: '390', width: 390, height: 844 },
  { name: '360', width: 360, height: 740 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1920', width: 1920, height: 1080 },
] as const

async function boot(page: Page, level: number, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.addInitScript((open) => {
    localStorage.setItem(
      'tinyzoo.save.v2',
      JSON.stringify({
        v: 2,
        stickers: {},
        sfx: 0,
        music: 0,
        voice: false,
        monkey: { unlocked: open, stars: Array.from({ length: 12 }, () => 0) },
      }),
    )
  }, level)
  await page.goto('/')
  const play = page.getByRole('button', { name: 'Play' })
  if (width < 900) await play.tap({ force: true })
  else await play.click({ force: true })
  const monkey = page.locator('[data-animal="monkey"]')
  if (width < 900) await monkey.tap({ force: true })
  else await monkey.click({ force: true })
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', String(level))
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
  test.setTimeout(420_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })

  for (const size of SIZES) {
    for (let level = 1; level <= 12; level++) {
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

test('the held balloon stays on the fist through every pose', async ({ page }) => {
  test.setTimeout(60_000)
  await boot(page, 1, 390, 844)
  const poses = ['happy', 'cheer', 'giggle', 'dance', 'bonk', 'oops']
  for (const name of poses) {
    await page.evaluate((pose) => {
      const hold = document.querySelector('.hold')
      if (!hold) return
      hold.className = `hold target-badge ${pose}`
    }, name)
    await page.waitForTimeout(120)
    const anchor = await page.evaluate(() => {
      const pose = document.querySelector('.mascot-pose')
      const held = document.querySelector('.held')
      const leash = document.querySelector('.leash')
      if (!pose || !held || !leash) return null
      const hb = held.getBoundingClientRect()
      const lb = leash.getBoundingClientRect()
      return {
        parent: held.parentElement === pose && leash.parentElement === pose,
        above: hb.bottom <= lb.top + 14,
        aligned: Math.abs((hb.left + hb.right) / 2 - (lb.left + lb.right) / 2) < 36,
      }
    })
    expect(anchor, name).toEqual({ parent: true, above: true, aligned: true })
    if (name === 'happy' || name === 'giggle' || name === 'oops') {
      await page.screenshot({ path: `/opt/cursor/artifacts/still-v3-hold-${name}.png` })
    }
  }
})

test('finale bunch, trunk, and seat', async ({ page }) => {
  test.setTimeout(90_000)
  await boot(page, 12, 390, 844)
  await page.waitForTimeout(400)
  const start = await page.evaluate(() => {
    const branch = document.querySelector('.low-perch .branch')?.getBoundingClientRect()
    const trunk = document.querySelector('.climb-trunk')?.getBoundingClientRect()
    const rider = document.querySelector('.hold')?.getBoundingClientRect()
    const angles = [...document.querySelectorAll('.bunch-string')].map((node) => Number(node.getAttribute('data-angle')))
    if (!branch || !trunk || !rider) return null
    const hit = (a: DOMRect, b: DOMRect) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4
    return {
      attached: hit(trunk, branch),
      onBranch: rider.left < branch.right - 20 && rider.right > branch.left + 40 && rider.top < branch.top && rider.bottom > branch.top,
      bunch: document.querySelector('.bunch')?.getAttribute('data-count'),
      angles,
      target: document.querySelector('.finale-target')?.getBoundingClientRect().width ?? 0,
    }
  })
  expect(start?.attached).toBe(true)
  expect(start?.onBranch).toBe(true)
  expect(Number(start?.bunch)).toBeGreaterThanOrEqual(2)
  expect(start?.angles.every((angle) => Math.abs(angle) <= 25)).toBe(true)
  expect(start?.target).toBeGreaterThanOrEqual(88)
  await page.screenshot({ path: '/opt/cursor/artifacts/still-v3-finale-start.png' })

  expect(await tapKind(page, 'yes')).toBe(true)
  await page.waitForTimeout(500)
  expect(await tapKind(page, 'yes')).toBe(true)
  await page.waitForTimeout(700)
  await page.screenshot({ path: '/opt/cursor/artifacts/still-v3-finale-rise.png' })
  const rising = await page.evaluate(() => ({
    flying: document.querySelector('.hold')?.classList.contains('flying'),
    bunch: Number(document.querySelector('.bunch')?.getAttribute('data-count') ?? 0),
    angles: [...document.querySelectorAll('.bunch-string')].map((node) => Number(node.getAttribute('data-angle'))),
  }))
  expect(rising.flying).toBe(true)
  expect(rising.bunch).toBeGreaterThanOrEqual(4)
  expect(rising.angles.every((angle) => Math.abs(angle) <= 25)).toBe(true)

  await finishLevel(page)
  await expect(page.locator('.celebrate')).toBeVisible()
})

test('hub and elephant still open', async ({ page }) => {
  test.setTimeout(60_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Play' }).tap({ force: true })
  await expect(page.locator('.hub-screen')).toBeVisible()
  await page.screenshot({ path: '/opt/cursor/artifacts/still-v3-map-wait.png' })
  await page.locator('[data-animal="monkey"]').tap({ force: true })
  await page.locator('button[aria-label="Levels"]').tap({ force: true })
  await expect(page.locator('.level-node')).toHaveCount(12)
  await expect(page.locator('.level-node.locked')).toHaveCount(11)
  await page.screenshot({ path: '/opt/cursor/artifacts/still-v3-map.png' })
  await page.locator('.home-back').tap({ force: true })
  await page.locator('[data-animal="elephant"]').tap({ force: true })
  await expect(page.locator('.elephant-game')).toBeVisible()
  await expect(page.locator('.card').first()).toBeVisible()
  expect(errors).toEqual([])
})
