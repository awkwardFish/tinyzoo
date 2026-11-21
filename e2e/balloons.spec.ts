import { expect, test, type Locator, type Page } from '@playwright/test'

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
  await page.getByRole('button', { name: 'Play' }).tap({ force: true })
  await page.locator('[data-animal="monkey"]').tap({ force: true })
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
      return (
        rect.width > 40 &&
        rect.top >= field.top - 2 &&
        rect.bottom <= field.bottom + 2 &&
        rect.left >= field.left - 2 &&
        rect.right <= field.right + 2
      )
    })
  })
}

async function idle(page: Page, level: number) {
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', String(level))
  await page.locator('.level-intro').waitFor({ state: 'visible', timeout: 8_000 })
  await page.locator('.level-intro').waitFor({ state: 'hidden', timeout: 8_000 })
  const before = await monkey(page)
  let sawMatchHint = false
  let sawBadHint = false
  const idleSeconds = Number(process.env.TINYZOO_IDLE ?? 60)
  const started = Date.now()
  let marked = 0
  while (Date.now() - started < idleSeconds * 1000) {
    await page.waitForTimeout(250)
    const elapsed = Date.now() - started
    if (elapsed >= 1_500) {
      expect(await targetVisible(page)).toBe(true)
      if ((await page.locator('.hand.on').count()) > 0) {
        const onTarget = await page.evaluate(() => {
          const hand = document.querySelector('.hand.on')
          if (!hand) return false
          const rect = hand.getBoundingClientRect()
          const hit = document.elementFromPoint(rect.left + 38, rect.top + 14)
          const balloon = hit?.closest('.balloon')
          return Boolean(balloon && (balloon as HTMLElement).dataset.match === 'yes' && !(balloon as HTMLElement).hidden)
        })
        expect(onTarget).toBe(true)
      }
    }
    const second = Math.floor(elapsed / 1000)
    if (second > marked) {
      marked = second
      await expect(page.locator('.celebrate')).toHaveCount(0)
      await expect(page.locator('.meter')).toHaveAttribute('data-filled', '0')
      if (second === 3 && level >= 3) {
        expect(await page.locator('.balloon[data-hint="yes"]').count()).toBe(0)
      }
      const hints = page.locator('.balloon[data-hint="yes"]')
      const count = await hints.count()
      for (let i = 0; i < count; i++) {
        if ((await hints.nth(i).getAttribute('data-match')) === 'yes') sawMatchHint = true
        else sawBadHint = true
      }
    }
  }
  expect(sawBadHint).toBe(false)
  if (level >= 2) expect(sawMatchHint).toBe(true)
  expect(await monkey(page)).toEqual(before)
  expect(await page.locator('.monkey-game').getAttribute('data-level')).toBe(String(level))
  expect(await bodyText(page)).not.toContain('Hooray')
}

async function sameBalloonRestart(page: Page) {
  const badge = page.locator('.target-badge')
  const rule = await badge.getAttribute('data-rule')
  const color = await badge.getAttribute('data-color')
  const shape = await badge.getAttribute('data-shape')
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
  await expect(page.locator('.level-intro')).toBeVisible({ timeout: 4_000 })
  await expect(badge).toHaveAttribute('data-rule', rule ?? '')
  await expect(badge).toHaveAttribute('data-color', color ?? '')
  await expect(badge).toHaveAttribute('data-shape', shape ?? '')
  await expect(page.locator('.life.on')).toHaveCount(3)
  await expect(page.locator('.meter')).toHaveAttribute('data-filled', '0')
}

async function wrongTap(page: Page, kind: 'touch' | 'mouse', expectLife: boolean) {
  const hearts = await page.locator('.life.on').count()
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
    if (kind === 'mouse') await page.mouse.click(point.x, point.y)
    else await page.touchscreen.tap(point.x, point.y)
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
  if (expectLife) await expect(page.locator('.life.on')).toHaveCount(hearts - 1)
  else expect(await page.locator('.life.on').count()).toBe(hearts)
  await page.waitForTimeout(400)
}

async function finishLevel(page: Page) {
  await page.locator('.level-intro').waitFor({ state: 'visible', timeout: 8_000 })
  await page.locator('.level-intro').waitFor({ state: 'hidden', timeout: 8_000 })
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
  await expect(page.locator('.theme-line')).toHaveText(/.+/)
  const next = page.getByRole('button', { name: 'Next' })
  await expect(next).toBeVisible()
  const box = await next.boundingBox()
  if (!box || box.width < 120 || box.height < 120) throw new Error('Next is too small')
  await page.waitForTimeout(2200)
  await expect(card).toBeVisible()
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', String(from))
  await expect(page.locator('.theme-line')).toBeVisible()
  const fresh = await next.boundingBox()
  if (!fresh) throw new Error('Next has no box')
  const x = fresh.x + fresh.width / 2
  const y = fresh.y + fresh.height / 2
  await page.mouse.click(x, y)
  if (rapid) {
    for (let i = 0; i < 6; i++) {
      await page.mouse.click(x, y)
      await page.touchscreen.tap(x, y)
    }
  }
  if (from >= 6) {
    await expect(page.locator('.level-map')).toBeVisible({ timeout: 5_000 })
    return
  }
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', String(from + 1), { timeout: 5_000 })
  await page.waitForTimeout(1_200)
  await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', String(from + 1))
  await expect(page.locator('.celebrate')).toHaveCount(0)
  const saved = await monkey(page)
  expect(saved?.unlocked).toBe(from + 1)
  expect(saved?.stars.slice(from).every((score) => score === 0)).toBe(true)
  expect((saved?.stars[from - 1] ?? 0) > 0).toBe(true)
}

test('levels sit still, miss for real, and unlock one at a time', async ({ page }) => {
  await enterMonkey(page)

  for (let level = 1; level <= 6; level++) {
    await idle(page, level)

    if (level === 3) {
      const shapes = new Set<string>()
      let withBalloons = 0
      let withMatch = 0
      const until = Date.now() + 9_000
      while (Date.now() < until) {
        const sample = await page.evaluate(() => {
          const visible = [...document.querySelectorAll<HTMLElement>('.balloon:not([hidden])')].filter((node) => {
            const rect = node.getBoundingClientRect()
            return rect.width > 20 && rect.bottom > 0 && rect.top < window.innerHeight
          })
          return {
            shapes: visible.map((node) => node.dataset.shape ?? ''),
            match: visible.some((node) => node.dataset.match === 'yes'),
            count: visible.length,
          }
        })
        if (sample.count > 0) {
          withBalloons += 1
          if (sample.match) withMatch += 1
          for (const shape of sample.shapes) if (shape) shapes.add(shape)
        }
        await page.waitForTimeout(400)
      }
      expect(withBalloons).toBeGreaterThan(4)
      expect(withMatch / withBalloons).toBeGreaterThanOrEqual(0.7)
      for (const shape of ['heart', 'star', 'moon', 'triangle']) expect(shapes.has(shape)).toBe(true)
    }

    if (level === 1) {
      expect(await page.locator('.balloon[data-match="no"]').count()).toBe(0)
    } else if (level === 2) {
      await sameBalloonRestart(page)
    } else {
      const kind = level % 2 === 0 ? 'mouse' : 'touch'
      await wrongTap(page, kind, true)
      if (level >= 3) {
        const badge = page.locator('.monkey-top .target-badge')
        const rule = await badge.getAttribute('data-rule')
        const color = await badge.getAttribute('data-color')
        const shape = await badge.getAttribute('data-shape')
        await wrongTap(page, 'touch', true)
        await wrongTap(page, 'mouse', true)
        await expect(page.locator('.level-intro')).toBeVisible({ timeout: 4_000 })
        await expect(badge).toHaveAttribute('data-rule', rule ?? '')
        await expect(badge).toHaveAttribute('data-color', color ?? '')
        await expect(badge).toHaveAttribute('data-shape', shape ?? '')
        await expect(page.locator('.life.on')).toHaveCount(3)
        await expect(page.locator('.meter')).toHaveAttribute('data-filled', '0')
      }
    }

    if (level === 3) {
      await page.screenshot({ path: '/opt/cursor/artifacts/replay-same-target.png' })
    }

    await finishLevel(page)
    expect(await bodyText(page)).not.toContain('Hooray')
    if (level === 1) await page.screenshot({ path: '/opt/cursor/artifacts/level-clear.png' })
    await pressNext(page, level, level === 1)
  }

  await expect(page.locator('.level-node:not(.locked)')).toHaveCount(6)
  await expect(page.locator('.level-node.done')).toHaveCount(6)
  await expect(page.locator('.level-node.locked')).toHaveCount(0)
  const saved = await monkey(page)
  expect(saved?.unlocked).toBe(6)
  expect(saved?.stars.every((score) => score > 0)).toBe(true)
  await page.screenshot({ path: '/opt/cursor/artifacts/level-map-cleared.png' })
})
