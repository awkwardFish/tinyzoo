import { expect, test, type Page } from '@playwright/test'
import { v3Node, v4Save } from './monkey-v4.ts'

async function boot(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await page.addInitScript(() => {
    localStorage.setItem(
      'tinyzoo.save.v2',
      JSON.stringify({
        v: 2,
        stickers: {},
        sfx: 0,
        music: 0,
        voice: false,
        monkey: { unlocked: 1, stars: Array.from({ length: 12 }, () => 0) },
      }),
    )
  })
  await page.goto('/')
  await page.locator('.title:not(.preparing)').waitFor()
  const play = page.getByRole('button', { name: 'Play' })
  if (width < 900) await play.tap({ force: true })
  else await play.click({ force: true })
  const monkey = page.locator('[data-animal="monkey"]')
  await page.locator('.hub-screen:not(.preparing)').waitFor()
  if (width < 900) await monkey.tap({ force: true })
  else await monkey.click({ force: true })
  // The monkey opens the level map; start the unlocked level.
  await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
  await page.locator('.level-node.current').click({ force: true })
  await page.waitForSelector('.hold .rig')
  await page.waitForTimeout(300)
}

/**
 * The Rive monkey (art/v1) replaced the sprite poses, so the old pixel boxes from 6cd0e76 no longer apply.
 * What must hold on every size: the rig draws, he sits low on the log in the same composition, he holds
 * the target balloon, and that balloon stays on screen and clear of the HUD.
 */
test('Rive monkey sits on the log and holds the target balloon', async ({ page }) => {
  test.setTimeout(90_000)
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [1440, 900],
  ] as const) {
    await boot(page, width, height)
    await page.waitForSelector('.hold .rig[data-ready="yes"][data-hold="yes"]', { timeout: 15_000 })
    await page.waitForTimeout(900)
    const seen = await page.evaluate(() => {
      const rig = document.querySelector<HTMLElement>('.hold .rig')!
      const box = rig.getBoundingClientRect()
      const canvas = rig.querySelector('canvas')!
      const ctx = canvas.getContext('2d')
      let ink = 0
      if (ctx) {
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
        for (let i = 3; i < data.length; i += 4 * 37) if (data[i]! > 40) ink++
      }
      // Held balloon reach from the rig geometry (src/games/monkey/stage.ts heldReach): right 1.48 box widths, top -0.68 box heights.
      const held = new DOMRect(box.left + box.width * 0.9, box.top - box.height * 0.68, box.width * 0.6, box.height * 0.75)
      const hud = [...document.querySelectorAll('.slot-row, .home-back, .open-map')].map((node) => node.getBoundingClientRect())
      const overlaps = (a: DOMRect, b: DOMRect) =>
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
      return {
        ink,
        box: { left: box.left, top: box.top, right: box.right, bottom: box.bottom, w: box.width },
        held: { left: held.left, top: held.top, right: held.right },
        hudHit: hud.some((zone) => zone.width > 4 && overlaps(held, zone)),
        flying: document.querySelector('.hold')!.classList.contains('flying'),
      }
    })
    const key = `${width}x${height}`
    expect(seen.ink, key).toBeGreaterThan(200)
    expect(seen.flying, key).toBe(false)
    expect(seen.box.left, key).toBeGreaterThanOrEqual(0)
    expect(seen.box.bottom, key).toBeLessThanOrEqual(height)
    // On the log: low in the frame in both orientations.
    expect(seen.box.bottom / height, key).toBeGreaterThan(0.7)
    expect(seen.box.w, key).toBeGreaterThan(80)
    expect(seen.held.top, key).toBeGreaterThan(0)
    expect(seen.held.right, key).toBeLessThan(width)
    expect(seen.hudHit, key).toBe(false)
  }
})

test('sky balloons fade out before the HUD band', async ({ page }) => {
  test.setTimeout(40_000)
  await boot(page, 390, 844)
  const offenders: string[] = []
  const started = Date.now()
  while (Date.now() - started < 8_000) {
    const hit = await page.evaluate(() => {
      const band = document.querySelector('.slot-row')?.getBoundingClientRect()
      const back = document.querySelector('.home-back')?.getBoundingClientRect()
      const pause = document.querySelector('.open-map')?.getBoundingClientRect()
      const zones = [band, back, pause].filter((box): box is DOMRect => Boolean(box && box.width > 4))
      const overlaps = (a: DOMRect, b: DOMRect) =>
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
      for (const node of document.querySelectorAll<HTMLElement>('.balloon')) {
        const box = node.getBoundingClientRect()
        if (box.width < 4 || box.height < 4) continue
        const opacity = Number(getComputedStyle(node).opacity)
        const hidden = node.parentElement?.style.visibility === 'hidden' || opacity < 0.05
        for (const zone of zones) {
          if (overlaps(box, zone) && !hidden) return `balloon overlaps HUD at ${Math.round(box.top)}`
        }
      }
      return ''
    })
    if (hit) offenders.push(hit)
    await page.waitForTimeout(200)
  }
  expect(offenders).toEqual([])
})

test('finale sky balloons stay out of the monkey', async ({ page }) => {
  test.setTimeout(40_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    localStorage.setItem(
      'tinyzoo.save.v2',
      JSON.stringify({
        v: 2,
        stickers: {},
        sfx: 0,
        music: 0,
        voice: false,
        monkey: { unlocked: 12, stars: Array.from({ length: 12 }, () => 0) },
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
  await page.waitForSelector('.monkey-game.climb[data-ready="yes"]', { state: 'attached', timeout: 15_000 })
  await page.waitForTimeout(400)
  const clear = await page.evaluate(() => {
    const overlaps = (a: DOMRect, b: DOMRect) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
    const zones = [document.querySelector('.hold .rig')].filter((node): node is Element => Boolean(node))
    const hits: string[] = []
    for (const balloon of document.querySelectorAll('.balloon')) {
      const box = balloon.getBoundingClientRect()
      for (const zone of zones) {
        if (overlaps(box, zone.getBoundingClientRect())) hits.push('overlap')
      }
    }
    return hits
  })
  expect(clear).toEqual([])
})

// v4: the three-lane v3 levels (6, 9, 11) left the list; the pop levels that stay (v3 L1, L4) are checked.
test('every balloon lane is on screen and clear of the held balloon on the pop levels', async ({ page }) => {
  test.setTimeout(150_000)
  for (const [width, height] of [
    [390, 844],
    [360, 740],
  ] as const) {
    for (const level of [1, 4]) {
      await page.setViewportSize({ width, height })
      await page.addInitScript((save) => {
        localStorage.setItem('tinyzoo.save.v2', JSON.stringify(save))
      }, v4Save())
      await page.goto('/')
      await page.locator('.title:not(.preparing)').waitFor()
      await page.getByRole('button', { name: 'Play' }).tap({ force: true })
      await page.locator('.hub-screen:not(.preparing)').waitFor()
      await page.locator('[data-animal="monkey"]').tap({ force: true })
      // The monkey opens the level map; start the node that runs v3 level `level`.
      await page.locator('.screen:not(.preparing) .level-node').first().waitFor()
      await page.locator(v3Node(level)).click({ force: true })
      await expect(page.locator('.monkey-game')).toHaveAttribute('data-level', String(level))
      await expect(page.locator('.monkey-game')).toHaveAttribute('data-ready', 'yes', { timeout: 15_000 })
      const outside: string[] = []
      for (let i = 0; i < 16; i++) {
        const bad = await page.evaluate(() => {
          const rig = document.querySelector('.hold .rig')?.getBoundingClientRect()
          // The balloon in his hand (monkey.riv v3, upright over the fist: body 0.70–1.27 box widths, from 0.95 box
          // heights above the box top down to the knot at 0.2; heldReach() in stage.ts).
          const held = rig ? new DOMRect(rig.left + rig.width * 0.7, rig.top - rig.height * 0.95, rig.width * 0.57, rig.height * 0.75) : null
          const hit = (a: DOMRect, b: DOMRect) =>
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
          return [...document.querySelectorAll<HTMLElement>('.balloon')]
            .filter((node) => node.parentElement?.style.visibility !== 'hidden')
            .map((node) => node.getBoundingClientRect())
            .filter((box) => box.width > 4 && box.bottom > 0 && box.top < window.innerHeight)
            .filter((box) => box.left < -1 || box.right > window.innerWidth + 1 || (held && hit(box, held)))
            .map((box) => `${Math.round(box.left)}..${Math.round(box.right)} @${Math.round(box.top)}`)
        })
        outside.push(...bad.map((item) => `L${level} ${width}: ${item}`))
        await page.waitForTimeout(400)
      }
      expect(outside).toEqual([])
    }
  }
})
