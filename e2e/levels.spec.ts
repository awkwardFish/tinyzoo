import { expect, test, type Page } from '@playwright/test'

const SIZES = [
  { name: '390', width: 390, height: 844 },
  { name: '844x390', width: 844, height: 390 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1920', width: 1920, height: 1080 },
] as const

const RULES: Record<number, { rule: string; scene: string }> = {
  1: { rule: 'any', scene: 'jungle' },
  2: { rule: 'color', scene: 'jungle' },
  3: { rule: 'shape', scene: 'jungle' },
  4: { rule: 'both', scene: 'beach' },
  5: { rule: 'size', scene: 'beach' },
  6: { rule: 'gift', scene: 'beach' },
  7: { rule: 'count', scene: 'night' },
  8: { rule: 'gold', scene: 'night' },
  9: { rule: 'color', scene: 'night' },
  10: { rule: 'size', scene: 'snow' },
  11: { rule: 'both', scene: 'snow' },
  12: { rule: 'finale', scene: 'candy' },
}

async function boot(page: Page, level: number, width = 390, height = 844) {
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
  await expect(page.locator('.hold')).toBeVisible()
}

async function tapMatch(page: Page, match: 'yes' | 'no') {
  const started = Date.now()
  while (Date.now() - started < 8_000) {
    const point = await page.evaluate((want) => {
      const nodes = [...document.querySelectorAll<HTMLElement>('.balloon')]
      for (const node of nodes) {
        if (node.dataset.match !== want || node.classList.contains('boss')) continue
        const rect = node.getBoundingClientRect()
        const x = rect.left + rect.width / 2
        const y = rect.top + rect.height / 2
        if (y < 70 || y > window.innerHeight - 40) continue
        const hit = document.elementFromPoint(x, y)
        if (hit?.closest('.balloon') === node) return { x, y }
      }
      return null
    }, match)
    if (point) {
      await page.mouse.click(point.x, point.y)
      return true
    }
    await page.waitForTimeout(150)
  }
  return false
}

test('each level enforces its rule and the sky stays clear', async ({ page }) => {
  test.setTimeout(180_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })

  for (let level = 1; level <= 12; level++) {
    await boot(page, level)
    const hold = page.locator('.hold')
    await expect(hold).toHaveAttribute('data-rule', RULES[level]!.rule)
    await expect(page.locator('.monkey-game')).toHaveAttribute('data-scene', RULES[level]!.scene)
    await expect(page.locator('.play-screen')).toHaveAttribute('data-scene', RULES[level]!.scene)
    if (level === 7) await expect(hold).toHaveAttribute('data-pips', '3')
    if (level === 6 || level === 12) await expect(hold).toHaveAttribute('data-gift', 'yes')
    if (level === 8 || level === 12) await expect(hold).toHaveAttribute('data-gold', 'yes')
    if (level === 5 || level === 10) await expect(hold).toHaveAttribute('data-size', /small|big/)
    if (level === 10) await expect(hold).toHaveAttribute('data-size', 'small')
    if (level === 9) await expect(page.locator('.sky-cloud')).toBeVisible()

    const spoken = await page.evaluate(() => {
      const rule = document.querySelector('.hold')?.getAttribute('data-rule') ?? ''
      return rule.length > 0
    })
    expect(spoken).toBe(true)

    if (RULES[level]!.rule !== 'any' && RULES[level]!.rule !== 'count') {
      expect(await tapMatch(page, 'no')).toBe(true)
      await expect(page.locator('.meter')).toHaveAttribute('data-filled', '0')
    }
    const before = Number((await page.locator('.meter').getAttribute('data-filled')) ?? '0')
    expect(await tapMatch(page, 'yes')).toBe(true)
    await expect(page.locator('.meter')).not.toHaveAttribute('data-filled', String(before))
  }

  for (const size of SIZES) {
    await boot(page, 1, size.width, size.height)
    await page.waitForTimeout(400)
    const tight = await page.evaluate(() => {
      const boxes = ['.jar', '.hold', '.home-back', '.open-map'].map((sel) => ({
        sel,
        box: document.querySelector(sel)?.getBoundingClientRect() ?? null,
      }))
      const hit = (a: DOMRect, b: DOMRect) =>
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
      const problems: string[] = []
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const left = boxes[i]
          const right = boxes[j]
          if (left?.box && right?.box && hit(left.box, right.box)) problems.push(`${left.sel} x ${right.sel}`)
        }
      }
      for (const node of document.querySelectorAll<HTMLElement>('.balloon:not(.boss)')) {
        const box = node.getBoundingClientRect()
        if (box.bottom < 8 || box.top > window.innerHeight - 8) continue
        for (const item of boxes) {
          if (item.box && hit(box, item.box)) problems.push(`balloon x ${item.sel}`)
        }
      }
      const jar = document.querySelector('.jar')!.getBoundingClientRect()
      const short = Math.min(window.innerWidth, window.innerHeight)
      const nodes = [...document.querySelectorAll<HTMLElement>('.level-node')]
      return {
        problems,
        jar: jar.width / short,
        shape: jar.width / jar.height,
      }
    })
    expect(tight.problems, size.name).toEqual([])
    expect(tight.jar).toBeGreaterThan(0.33)
    expect(tight.jar).toBeLessThan(0.4)
    expect(tight.shape).toBeGreaterThan(0.95)
    expect(tight.shape).toBeLessThan(1.2)

    await page.locator('button[aria-label="Levels"]').tap({ force: true }).catch(async () => {
      await page.locator('button[aria-label="Levels"]').click({ force: true })
    })
    await expect(page.locator('.level-node')).toHaveCount(12)
    const taps = await page.locator('.level-node').evaluateAll((nodes) =>
      nodes.map((node) => {
        const box = node.getBoundingClientRect()
        return { w: box.width, h: box.height, scene: (node as HTMLElement).dataset.scene ?? '', text: node.textContent ?? '' }
      }),
    )
    expect(taps).toHaveLength(12)
    for (const tile of taps) {
      expect(tile.w).toBeGreaterThanOrEqual(64)
      expect(tile.h).toBeGreaterThanOrEqual(64)
      expect(tile.scene.length).toBeGreaterThan(0)
      expect(tile.text.trim().length).toBeGreaterThan(0)
    }
  }

  expect(errors).toEqual([])
})

test('the back button stays off every level tile', async ({ page }) => {
  test.setTimeout(90_000)
  for (const size of SIZES) {
    await boot(page, 1, size.width, size.height)
    const levels = page.locator('button[aria-label="Levels"]')
    if (size.width < 900) await levels.tap({ force: true })
    else await levels.click({ force: true })
    await expect(page.locator('.level-node')).toHaveCount(12)
    const fit = await page.evaluate(() => {
      const back = document.querySelector('.home-back')!.getBoundingClientRect()
      const overlap = (a: DOMRect, b: DOMRect) =>
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
      const covered: string[] = []
      for (const node of document.querySelectorAll<HTMLElement>('.level-node')) {
        if (overlap(back, node.getBoundingClientRect())) covered.push(node.dataset.level ?? '?')
      }
      const icon = document.querySelector('.node-icon')!.getBoundingClientRect()
      const num = document.querySelector('.node-num')!.getBoundingClientRect()
      const locks = document.querySelectorAll('.level-node.locked .lock').length
      return { covered, icon: icon.width * icon.height, num: num.width * num.height, locks, tile: document.querySelector('.level-node')!.getBoundingClientRect().height }
    })
    expect(fit.covered, size.name).toEqual([])
    expect(fit.icon).toBeGreaterThan(fit.num)
    expect(fit.locks).toBe(11)
    expect(fit.tile).toBeGreaterThanOrEqual(64)
  }
})

test('an old six-level save still opens and the map unlocks forward', async ({ page }) => {
  test.setTimeout(90_000)
  await page.addInitScript(() => {
    localStorage.setItem(
      'tinyzoo.save.v2',
      JSON.stringify({
        v: 2,
        stickers: {},
        sfx: 0,
        music: 0,
        voice: false,
        monkey: { unlocked: 4, stars: [3, 2, 1, 0, 0, 0] },
      }),
    )
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Play' }).tap({ force: true })
  await page.locator('[data-animal="monkey"]').tap({ force: true })
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '4')
  const migrated = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('tinyzoo.save.v2') ?? '{}') as { monkey?: { unlocked?: number; stars?: number[] } }
    return raw.monkey
  })
  expect(migrated?.unlocked).toBe(4)
  expect(migrated?.stars).toHaveLength(12)
  expect(migrated?.stars?.slice(0, 3)).toEqual([3, 2, 1])

  await page.locator('button[aria-label="Levels"]').tap({ force: true })
  await expect(page.locator('.level-node:not(.locked)')).toHaveCount(4)
  await expect(page.locator('.level-node.locked')).toHaveCount(8)
  await page.locator('.level-node[data-level="1"]').tap({ force: true })
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '1')
})

test('all twelve levels can be finished', async ({ page }) => {
  test.setTimeout(240_000)
  await boot(page, 1)
  for (let level = 1; level <= 12; level++) {
    await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', String(level))
    const beforeStickers = await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('tinyzoo.save.v2') ?? '{}') as { stickers?: { monkey?: number } }
      return raw.stickers?.monkey ?? 0
    })
    const started = Date.now()
    while (Date.now() - started < 25_000) {
      if ((await page.locator('.celebrate').count()) > 0) break
      const boss = page.locator('.balloon.boss')
      if ((await boss.count()) > 0) {
        const box = await boss.first().boundingBox()
        if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      } else {
        await tapMatch(page, 'yes')
      }
      await page.waitForTimeout(180)
    }
    await expect(page.locator('.celebrate')).toBeVisible()
    if (level === 12) {
      const stickers = await page.evaluate(() => {
        const raw = JSON.parse(localStorage.getItem('tinyzoo.save.v2') ?? '{}') as { stickers?: { monkey?: number } }
        return raw.stickers?.monkey ?? 0
      })
      expect(stickers).toBe(beforeStickers)
    }
    if (level < 12) {
      await page.locator('.celebrate .next').click({ force: true })
      await expect(page.locator('.level-map')).toBeVisible({ timeout: 8_000 })
      await page.locator(`.level-node[data-level="${level + 1}"]`).click({ force: true })
      await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', String(level + 1), { timeout: 8_000 })
    }
  }
})
