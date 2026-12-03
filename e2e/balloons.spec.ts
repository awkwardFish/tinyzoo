import { expect, test, type Locator, type Page } from '@playwright/test'
import { ARTIFACTS } from './artifacts.ts'

test.describe.configure({ mode: 'serial', timeout: 900_000 })

interface MonkeySave {
  unlocked: number
  stars: number[]
}

async function monkey(page: Page): Promise<MonkeySave | null> {
  return page.evaluate(() => {
    const raw = localStorage.getItem('tinyzoo.save.v2')
    if (!raw) return null
    const data = JSON.parse(raw) as { monkey?: MonkeySave }
    return data.monkey ?? null
  })
}

async function bodyText(page: Page): Promise<string> {
  return page.evaluate(() => document.body.textContent ?? '')
}

async function enterMonkey(page: Page) {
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
  await page.locator('.title:not(.preparing)').waitFor()
  await page.getByRole('button', { name: 'Play' }).tap({ force: true })
  await page.locator('.hub-screen:not(.preparing)').waitFor()
  await page.locator('[data-animal="monkey"]').tap({ force: true })
  // The monkey opens the level map; start the unlocked level.
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator('.level-node.current').click({ force: true })
  await expect(page.locator('.monkey-game[data-mode="play"]')).toBeVisible()
}

async function onScreen(page: Page, selector: string): Promise<Locator | null> {
  if ((await page.locator('.celebrate').count()) > 0) return null
  const view = page.viewportSize() ?? { width: 800, height: 800 }
  const all = page.locator(selector)
  const count = await all.count()
  let best: Locator | null = null
  let bestDistance = Number.POSITIVE_INFINITY
  for (let i = 0; i < count; i++) {
    const item = all.nth(i)
    const box = await item.boundingBox()
    if (!box || box.width < 20) continue
    const cy = box.y + box.height / 2
    const left = box.x
    const right = box.x + box.width
    const onScreen = cy > view.height * 0.18 && cy < view.height * 0.82 && right > 8 && left < view.width - 8
    if (!onScreen) continue
    const distance = Math.abs(cy - view.height / 2)
    if (distance < bestDistance) {
      best = item
      bestDistance = distance
    }
  }
  return best
}

async function tapAt(page: Page, locator: Locator, kind: 'touch' | 'mouse'): Promise<boolean> {
  const box = await locator.boundingBox()
  if (!box || box.width < 20) return false
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  if (kind === 'mouse') await page.mouse.click(x, y)
  else await page.touchscreen.tap(x, y)
  return true
}

async function targetVisible(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const field = document.querySelector('.field')?.getBoundingClientRect()
    if (!field || field.height < 40) return false
    return [...document.querySelectorAll<HTMLElement>('.balloon:not([hidden])')].some((node) => {
      if (node.dataset.match !== 'yes') return false
      const rect = node.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      return rect.width > 40 && cy >= field.top + 8 && cy <= field.bottom - 8 && cx >= field.left + 8 && cx <= field.right - 8
    })
  })
}

async function idle(page: Page, level: number) {
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', String(level))
  await expect(page.locator('.hold')).toBeVisible()
  const before = await monkey(page)
  let sawMatchHint = false
  let sawBadHint = false
  const shapes = new Set<string>()
  const idleSeconds = Number(process.env.TINYZOO_IDLE ?? 60)
  const started = Date.now()
  let marked = 0
  let missing = 0
  let seenTarget = false
  while (Date.now() - started < idleSeconds * 1000) {
    await page.waitForTimeout(250)
    const elapsed = Date.now() - started
    if (await targetVisible(page)) {
      seenTarget = true
      missing = 0
    } else if (seenTarget) {
      missing += 1
      expect(missing).toBeLessThan(8)
    }
    if (elapsed >= 4_000) expect(await page.locator('.hand.on').count()).toBe(0)
    const second = Math.floor(elapsed / 1000)
    if (second > marked) {
      marked = second
      await expect(page.locator('.celebrate')).toHaveCount(0)
      await expect(page.locator('.meter')).toHaveAttribute('data-filled', '0')
      if (second === 1 && level >= 3) {
        expect(await page.locator('.balloon[data-hint="yes"]').count()).toBe(0)
      }
      if (level === 3) {
        const found = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('.balloon:not([hidden])')].map((node) => node.dataset.shape ?? ''),
        )
        for (const shape of found) if (shape) shapes.add(shape)
      }
      const hints = page.locator('.balloon[data-hint="yes"]')
      const count = await hints.count()
      for (let i = 0; i < count; i++) {
        if ((await hints.nth(i).getAttribute('data-match')) === 'yes') sawMatchHint = true
        else sawBadHint = true
      }
    }
  }
  expect(seenTarget).toBe(true)
  expect(sawBadHint).toBe(false)
  if (level >= 2) expect(sawMatchHint).toBe(true)
  expect(await monkey(page)).toEqual(before)
  expect(await page.locator('.monkey-game').getAttribute('data-level')).toBe(String(level))
  expect(await bodyText(page)).not.toContain('Hooray')
  if (level === 3) {
    for (const shape of ['heart', 'star', 'moon', 'triangle']) expect(shapes.has(shape)).toBe(true)
  }
}

async function sameBalloonRestart(page: Page) {
  const badge = page.locator('.hold')
  const rule = await badge.getAttribute('data-rule')
  const color = await badge.getAttribute('data-color')
  const shape = await badge.getAttribute('data-shape')
  const round = await page.locator('.monkey-game').getAttribute('data-round')
  const started = Date.now()
  let id: string | null = null
  while (!id && Date.now() - started < 8_000) {
    id = await page.evaluate(() => {
      const node = [...document.querySelectorAll<HTMLElement>('.balloon:not([hidden])')].find((item) => {
        if (item.dataset.match !== 'no') return false
        const rect = item.getBoundingClientRect()
        return rect.width > 40 && rect.top > 40 && rect.bottom < window.innerHeight - 40
      })
      return node?.dataset.id ?? null
    })
    if (!id) await page.waitForTimeout(150)
  }
  if (!id) throw new Error('no decoy to tap three times')
  for (let tap = 0; tap < 3; tap++) {
    const balloon = page.locator(`.balloon[data-id="${id}"]`)
    const box = await balloon.boundingBox()
    if (!box) throw new Error('decoy left before the third tap')
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await expect(balloon).toHaveClass(/wobble/, { timeout: 600 })
    await page.waitForTimeout(350)
  }
  await expect(page.locator('.monkey-game')).not.toHaveAttribute('data-round', round ?? '', { timeout: 4_000 })
  await expect(badge).toHaveAttribute('data-rule', rule ?? '')
  await expect(badge).toHaveAttribute('data-color', color ?? '')
  await expect(badge).toHaveAttribute('data-shape', shape ?? '')
  await expect(page.locator('.meter')).toHaveAttribute('data-filled', '0')
}

async function wrongTap(page: Page, kind: 'touch' | 'mouse') {
  const started = Date.now()
  let id: string | null = null
  while (!id && Date.now() - started < 12_000) {
    const point = await page.evaluate(() => {
      const items = [...document.querySelectorAll<HTMLElement>('.balloon')].map((node) => {
        const rect = node.getBoundingClientRect()
        return {
          id: node.dataset.id ?? '',
          match: node.dataset.match ?? '',
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          w: rect.width,
        }
      })
      const misses = items.filter((item) => item.match === 'no' && item.y > window.innerHeight * 0.18 && item.y < window.innerHeight * 0.78)
      return (
        misses.find((item) => {
          if (items.some((other) => other.id !== item.id && Math.hypot(other.x - item.x, other.y - item.y) < other.w * 0.42)) return false
          const hit = document.elementFromPoint(item.x, item.y)
          return Boolean(hit?.closest('.balloon'))
        }) ?? null
      )
    })
    if (!point) {
      await page.waitForTimeout(120)
      continue
    }
    const balloon = page.locator(`.balloon[data-id="${point.id}"]`)
    if (kind === 'mouse') await balloon.click({ force: true })
    else await balloon.tap({ force: true })
    const same = page.locator(`.balloon[data-id="${point.id}"]`)
    try {
      await expect(same).toHaveClass(/wobble/, { timeout: 500 })
      id = point.id
    } catch {
      id = null
    }
  }
  if (!id) throw new Error('no clear decoy to tap')
  await expect(page.locator('.meter')).toHaveAttribute('data-filled', '0')
  await expect(page.locator('.hand.on')).toHaveCount(0)
  await page.waitForTimeout(400)
}

async function finishLevel(page: Page) {
  const intro = page.locator('.level-intro')
  if ((await intro.count()) > 0) await intro.waitFor({ state: 'hidden', timeout: 8_000 })
  let checkedFx = false
  for (let n = 0; n < 24; n++) {
    if ((await page.locator('.celebrate').count()) > 0) return
    const boss = page.locator('.balloon.boss')
    if ((await boss.count()) > 0) {
      await tapAt(page, boss.first(), n % 2 === 0 ? 'mouse' : 'touch')
      await page.waitForTimeout(200)
      continue
    }
    let match: Locator | null = null
    const started = Date.now()
    while (!match && Date.now() - started < 12_000) {
      if ((await page.locator('.celebrate').count()) > 0) return
      match = await onScreen(page, '.balloon[data-match="yes"]:not(.boss)')
      if (!match) await page.waitForTimeout(150)
    }
    if (!match) {
      if ((await page.locator('.celebrate').count()) > 0) return
      const info = await page.evaluate(() =>
        [...document.querySelectorAll('.balloon')].map((node) => {
          const rect = node.getBoundingClientRect()
          const el = node as HTMLElement
          return `${el.dataset.match}@${Math.round(rect.top + rect.height / 2)}`
        }),
      )
      throw new Error(`no target on screen ${info.join(',')}`)
    }
    if ((await page.locator('.celebrate').count()) > 0) return
    if (!(await tapAt(page, match, n % 2 === 0 ? 'mouse' : 'touch'))) continue
    await page.waitForTimeout(500)
    if (!checkedFx && (await page.locator('.celebrate').count()) === 0) {
      checkedFx = true
      await page.waitForTimeout(800)
      await expect(page.locator('.plus-one, .fly-banana, .toss-banana, .banana-fall, .pop-check')).toHaveCount(0)
    }
    if ((await page.locator('.celebrate').count()) > 0) return
  }
  await expect(page.locator('.celebrate')).toBeVisible({ timeout: 8_000 })
}

async function pressNext(page: Page, from: number, rapid: boolean) {
  const card = page.locator('.celebrate')
  await expect(card).toBeVisible()
  if (from < 6) await expect(page.locator('.next-preview .preview-balloon')).toHaveCount(3)
  await expect(page.locator('.theme-line')).toHaveCount(0)
  await expect(page.locator('.hand.on')).toHaveCount(0)
  const next = page.getByRole('button', { name: 'Next' })
  await expect(next).toBeVisible()
  const box = await next.boundingBox()
  const home = await page.locator('.celebrate .home').boundingBox()
  const replay = await page.locator('.celebrate .replay').boundingBox()
  if (!box || !home || !replay || box.width <= home.width || box.width <= replay.width) {
    throw new Error('Next is not the biggest button')
  }
  await page.waitForTimeout(2200)
  await expect(card).toBeVisible()
  const fitted = await page.evaluate(() => {
    const margin = 2
    const viewW = window.innerWidth
    const viewH = window.innerHeight
    return [...document.querySelectorAll('.celebrate .pop-star, .celebrate .cele-buddy, .celebrate .preview-balloon, .celebrate .replay, .celebrate .next, .celebrate .home')].map((node) => {
      const box = node.getBoundingClientRect()
      const name = node.getAttribute('aria-label') || node.className
      return {
        name,
        inside:
          box.width > 8 &&
          box.height > 8 &&
          box.top >= margin &&
          box.left >= margin &&
          box.bottom <= viewH - margin &&
          box.right <= viewW - margin,
      }
    })
  })
  for (const piece of fitted) expect(piece.inside, piece.name).toBe(true)
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', String(from))
  await next.click()
  if (rapid) {
    for (let i = 0; i < 6; i++) {
      if ((await next.count()) === 0) break
      await next.click({ timeout: 300 }).catch(() => {})
    }
  }
  await expect(page.locator('.level-map')).toBeVisible({ timeout: 5_000 })
  await expect(page.locator('.celebrate')).toHaveCount(0)
  const saved = await monkey(page)
  const unlocked = Math.min(12, from + 1)
  expect(saved?.unlocked).toBe(unlocked)
  expect(saved?.stars.slice(from).every((score) => score === 0)).toBe(true)
  expect((saved?.stars[from - 1] ?? 0) > 0).toBe(true)
  if (from >= 12) return
  const tile = page.locator(`.level-node[data-level="${from + 1}"]`)
  await expect(tile).toHaveClass(/current/)
  expect((await tile.getAttribute('class'))?.split(/\s+/) ?? []).not.toContain('locked')
  await tile.click({ force: true })
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', String(from + 1))
  await expect(page.locator('.celebrate')).toHaveCount(0)
}

test('levels sit still, miss for real, and unlock one at a time', async ({ page }) => {
  await enterMonkey(page)

  for (let level = 1; level <= 6; level++) {
    await idle(page, level)

    if (level === 1) {
      expect(await page.locator('.balloon[data-match="no"]').count()).toBe(0)
    } else if (level === 2) {
      await sameBalloonRestart(page)
    } else {
      const kind = level % 2 === 0 ? 'mouse' : 'touch'
      await wrongTap(page, kind)
      if (level >= 3) {
        const badge = page.locator('.hold')
        const rule = await badge.getAttribute('data-rule')
        const color = await badge.getAttribute('data-color')
        const shape = await badge.getAttribute('data-shape')
        const round = await page.locator('.monkey-game').getAttribute('data-round')
        await wrongTap(page, 'touch')
        await wrongTap(page, 'mouse')
        await expect(page.locator('.monkey-game')).not.toHaveAttribute('data-round', round ?? '', { timeout: 4_000 })
        await expect(badge).toHaveAttribute('data-rule', rule ?? '')
        await expect(badge).toHaveAttribute('data-color', color ?? '')
        await expect(badge).toHaveAttribute('data-shape', shape ?? '')
        await expect(page.locator('.meter')).toHaveAttribute('data-filled', '0')
      }
    }

    if (level === 3) {
      await page.screenshot({ path: `${ARTIFACTS}/replay-same-target.png` })
    }

    await finishLevel(page)
    expect(await bodyText(page)).not.toContain('Hooray')
    if (level === 1) await page.screenshot({ path: `${ARTIFACTS}/level-clear.png` })
    await pressNext(page, level, level === 1)
  }

  await page.locator('button[aria-label="Levels"]').click({ force: true })
  await expect(page.locator('.level-node')).toHaveCount(12)
  await expect(page.locator('.level-node:not(.locked)')).toHaveCount(7)
  await expect(page.locator('.level-node.done')).toHaveCount(6)
  await expect(page.locator('.level-node.locked')).toHaveCount(5)
  const saved = await monkey(page)
  expect(saved?.unlocked).toBe(7)
  expect(saved?.stars.slice(0, 6).every((score) => score > 0)).toBe(true)
  expect(saved?.stars.slice(6).every((score) => score === 0)).toBe(true)
  await page.screenshot({ path: `${ARTIFACTS}/level-map-cleared.png` })
})
