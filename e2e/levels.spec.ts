import { expect, test, type Page } from '@playwright/test'
import { V3_KEPT, v3Node, v4Save } from './monkey-v4.ts'

const SIZES = [
  { name: '390', width: 390, height: 844 },
  { name: '844x390', width: 844, height: 390 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1920', width: 1920, height: 1080 },
] as const

const RULES: Record<number, { rule: string; scene: string }> = {
  1: { rule: 'color', scene: 'beach' },
  2: { rule: 'color', scene: 'beach' },
  3: { rule: 'color', scene: 'beach' },
  4: { rule: 'shape', scene: 'jungle' },
  5: { rule: 'shape', scene: 'jungle' },
  6: { rule: 'shape', scene: 'jungle' },
  7: { rule: 'color', scene: 'night' },
  8: { rule: 'color', scene: 'night' },
  9: { rule: 'color', scene: 'night' },
  10: { rule: 'color', scene: 'snow' },
  11: { rule: 'shape', scene: 'snow' },
  12: { rule: 'color', scene: 'jungle' },
}

/** Open the map node that runs v3 level `level` (v4: L1, L4, L12 are map levels 1, 2, 7). */
async function boot(page: Page, level: number, width = 390, height = 844, open = 7) {
  await page.setViewportSize({ width, height })
  await page.addInitScript((save) => {
    localStorage.setItem('tinyzoo.save.v2', JSON.stringify(save))
  }, v4Save(open))
  await page.goto('/')
  await page.locator('.title:not(.preparing)').waitFor()
  const play = page.getByRole('button', { name: 'Play' })
  if (width < 900) await play.tap({ force: true })
  else await play.click({ force: true })
  const monkey = page.locator('[data-animal="monkey"]')
  await page.locator('.hub-screen:not(.preparing)').waitFor()
  if (width < 900) await monkey.tap({ force: true })
  else await monkey.click({ force: true })
  // The monkey opens the level map; start the level that runs v3 level `level`.
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator(v3Node(level)).click({ force: true })
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', String(level))
  await expect(page.locator('.hold')).toBeVisible()
  // The first level of a visit opens with the monkey's hello wave before the balloons rise.
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-ready', 'yes', { timeout: 15_000 })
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

  for (const level of V3_KEPT) {
    await boot(page, level)
    const hold = page.locator('.hold')
    await expect(hold).toHaveAttribute('data-rule', RULES[level]!.rule)
    await expect(page.locator('.monkey-game')).toHaveAttribute('data-scene', RULES[level]!.scene)
    await expect(page.locator('.play-screen')).toHaveAttribute('data-scene', RULES[level]!.scene)
    if (level === 12) await expect(page.locator('.finale-target')).toBeVisible()
    await expect(page.locator('.leaf-cover')).toHaveCount(0)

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
      const boxes = ['.slot', '.hold', '.home-back', '.open-map'].map((sel) => ({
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
      const slots = [...document.querySelectorAll<HTMLElement>('.slot')].map((node) => parseFloat(getComputedStyle(node).width))
      return {
        problems,
        slot: Math.min(...slots),
      }
    })
    expect(tight.problems, size.name).toEqual([])
    expect(tight.slot, size.name).toBeGreaterThanOrEqual(40)

    await page.locator('button[aria-label="Levels"]').tap({ force: true }).catch(async () => {
      await page.locator('button[aria-label="Levels"]').click({ force: true })
    })
    await expect(page.locator('.level-node')).toHaveCount(7)
    const taps = await page.locator('.level-node').evaluateAll((nodes) =>
      nodes.map((node) => {
        const box = node.getBoundingClientRect()
        return { w: box.width, h: box.height, scene: (node as HTMLElement).dataset.scene ?? '', text: node.textContent ?? '' }
      }),
    )
    expect(taps).toHaveLength(7)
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
    await boot(page, 1, size.width, size.height, 1)
    const levels = page.locator('button[aria-label="Levels"]')
    if (size.width < 900) await levels.tap({ force: true })
    else await levels.click({ force: true })
    await expect(page.locator('.level-node')).toHaveCount(7)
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
    expect(fit.locks).toBe(6)
    expect(fit.tile).toBeGreaterThanOrEqual(64)
  }
})

test('an old v3 save moves to the v4 map once: reached v3 L4 opens up to level 2, and the v3 fields stay', async ({ page }) => {
  test.setTimeout(90_000)
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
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
  await page.locator('.title:not(.preparing)').waitFor()
  await page.getByRole('button', { name: 'Play' }).tap({ force: true })
  await page.locator('.hub-screen:not(.preparing)').waitFor()
  await page.locator('[data-animal="monkey"]').tap({ force: true })
  await expect(page.locator('.level-node:not(.locked)')).toHaveCount(2)
  await expect(page.locator('.level-node.locked')).toHaveCount(5)
  await expect(page.locator('.level-node.current')).toHaveAttribute('data-id', 'pop-shape')
  await expect(page.locator('.level-node[data-id="pop-colour"]')).toHaveClass(/done/)
  // The current node runs v3 L4 unchanged.
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator('.level-node.current').click({ force: true })
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', '4')
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tinyzoo.save.v2') ?? '{}') as { monkey?: { unlocked?: number; stars?: number[] }; monkeyLevels?: { open: string[]; stars: Record<string, number> } })
  expect(saved.monkey?.unlocked).toBe(4)
  expect(saved.monkey?.stars?.slice(0, 3)).toEqual([3, 2, 1])
  expect(saved.monkeyLevels?.open).toEqual(['pop-colour', 'pop-shape'])
  expect(saved.monkeyLevels?.stars).toEqual({ 'pop-colour': 3 })
  // Reloading does not migrate again.
  await page.reload()
  await page.locator('.title:not(.preparing)').waitFor()
  await page.getByRole('button', { name: 'Play' }).tap({ force: true })
  await page.locator('.hub-screen:not(.preparing)').waitFor()
  await page.locator('[data-animal="monkey"]').tap({ force: true })
  await expect(page.locator('.level-node:not(.locked)')).toHaveCount(2)
})

test('the v3 levels that stay (L1, L4, L12 = map 1, 2, 7) can be finished', async ({ page }) => {
  test.setTimeout(600_000)
  for (const level of V3_KEPT) {
    await boot(page, level)
    const beforeStickers = await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('tinyzoo.save.v2') ?? '{}') as { stickers?: { monkey?: number } }
      return raw.stickers?.monkey ?? 0
    })
    const started = Date.now()
    while (Date.now() - started < 45_000) {
      if ((await page.locator('.celebrate').count()) > 0) break
      await tapMatch(page, 'yes')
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
  }
})

test('the monkey opens the level map, and the map scrolls by touch drag', async ({ page }) => {
  test.setTimeout(90_000)
  await page.addInitScript(() => {
    localStorage.setItem(
      'tinyzoo.save.v2',
      JSON.stringify({ v: 2, stickers: {}, sfx: 0, music: 0, voice: false, monkey: { unlocked: 12, stars: Array.from({ length: 12 }, () => 1) } }),
    )
  })
  for (const [width, height] of [
    [390, 844],
    [844, 390],
  ] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.locator('.title:not(.preparing)').waitFor()
    await page.getByRole('button', { name: 'Play' }).tap({ force: true })
    await page.locator('.hub-screen:not(.preparing)').waitFor()
    await page.locator('[data-animal="monkey"]').tap({ force: true })
    // The map, not straight into a level.
    await expect(page.locator('.level-map')).toBeVisible()
    await expect(page.locator('.monkey-game')).toHaveAttribute('data-mode', 'map')
    await expect(page.locator('.hold')).toHaveCount(0)
    const map = page.locator('.level-map')
    // Let the map finish fading in before the finger lands.
    await page.waitForTimeout(900)
    const room = await map.evaluate((node) => node.scrollHeight - node.clientHeight)
    if (room > 4) {
      // A real touch drag (the app blocks touchmove everywhere else).
      const box = (await map.boundingBox())!
      const cdp = await page.context().newCDPSession(page)
      const x = box.x + box.width / 2
      const from = box.y + box.height * 0.8
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: from }] })
      for (let i = 1; i <= 16; i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: from - i * 30 }] })
        await page.waitForTimeout(16)
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await page.waitForTimeout(600)
      expect(await map.evaluate((node) => node.scrollTop)).toBeGreaterThan(20)
      await map.evaluate((node) => node.scrollTo(0, node.scrollHeight))
    }
    const last = await page.locator('.level-node[data-level="7"]').boundingBox()
    expect(last && last.y + last.height <= height + 1, `${width}x${height}`).toBe(true)
    expect(last && last.height >= 64, `${width}x${height}`).toBe(true)
  }
})
