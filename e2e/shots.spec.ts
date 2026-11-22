import { expect, test, type Page } from '@playwright/test'

const SIZES = [
  { name: '390', width: 390, height: 844 },
  { name: '844x390', width: 844, height: 390 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1920', width: 1920, height: 1080 },
] as const

async function openZoo(page: Page, width: number, height: number) {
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
        monkey: { unlocked: 12, stars: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 0] },
      }),
    )
  })
  await page.goto('/')
  const play = page.getByRole('button', { name: 'Play' })
  if (width < 900) await play.tap({ force: true })
  else await play.click({ force: true })
}

async function tap(page: Page, selector: string, width: number) {
  const node = page.locator(selector)
  if (width < 900) await node.tap({ force: true })
  else await node.click({ force: true })
}

test('capture elephant, play, map, and hub', async ({ page }) => {
  test.setTimeout(180_000)
  for (const size of SIZES) {
    await openZoo(page, size.width, size.height)
    await tap(page, '[data-animal="elephant"]', size.width)
    await expect(page.locator('.card.up').first()).toBeVisible({ timeout: 8_000 })
    const pawsOnArt = await page.evaluate(() => {
      return [...document.querySelectorAll('.card.up, .card.matched')].some((card) => {
        const back = card.querySelector('.face.back')
        const front = card.querySelector('.face.front')
        if (!back || !front) return true
        const hidden = getComputedStyle(back).visibility === 'hidden'
        const paw = front.querySelector('svg')?.getAttribute('viewBox') === '0 0 80 80'
        return !hidden || paw
      })
    })
    expect(pawsOnArt).toBe(false)
    await page.screenshot({ path: `/opt/cursor/artifacts/elephant-${size.name}.png`, animations: 'disabled' })

    await page.goto('/')
    await tap(page, 'button[aria-label="Play"]', size.width)
    await tap(page, '[data-animal="monkey"]', size.width)
    await expect(page.locator('.hold')).toBeVisible()
    await page.waitForTimeout(500)
    await page.screenshot({ path: `/opt/cursor/artifacts/play-${size.name}.png`, animations: 'disabled' })
    const hold = page.locator('.hold')
    await hold.screenshot({ path: `/opt/cursor/artifacts/hold-${size.name}.png`, animations: 'disabled' })
    await page.locator('.jar').screenshot({ path: `/opt/cursor/artifacts/jar-${size.name}.png`, animations: 'disabled' })
    const clip = await page.evaluate(() => {
      const pose = document.querySelector('.mascot-pose')?.getBoundingClientRect()
      const held = document.querySelector('.held')?.getBoundingClientRect()
      if (!pose || !held) return null
      const left = Math.max(0, Math.min(pose.left, held.left) - 24)
      const top = Math.max(0, Math.min(pose.top, held.top) - 28)
      const right = Math.max(pose.right, held.right) + 28
      const bottom = pose.bottom + 16
      return { x: left, y: top, width: right - left, height: bottom - top }
    })
    if (clip) await page.screenshot({ path: `/opt/cursor/artifacts/monkey-${size.name}.png`, clip, animations: 'disabled' })

    await tap(page, 'button[aria-label="Levels"]', size.width)
    await expect(page.locator('.level-node')).toHaveCount(12)
    await page.waitForFunction(() =>
      [...document.querySelectorAll<HTMLImageElement>('.node-thumb img')].every((img) => img.complete && img.naturalWidth > 0),
    )
    await page.screenshot({ path: `/opt/cursor/artifacts/map-${size.name}.png`, animations: 'disabled' })
    if (size.name === '390' || size.name === '844x390') {
      const scenes = [
        { level: 1, name: 'jungle' },
        { level: 4, name: 'beach' },
        { level: 7, name: 'night' },
        { level: 10, name: 'snow' },
        { level: 12, name: 'candy' },
      ]
      for (const scene of scenes) {
        await tap(page, `.level-node[data-level="${scene.level}"]`, size.width)
        await expect(page.locator('.monkey-game')).toHaveAttribute('data-scene', scene.name === 'candy' ? 'candy' : scene.name)
        await expect(page.locator('.hold')).toBeVisible()
        await page.waitForTimeout(350)
        await page.screenshot({ path: `/opt/cursor/artifacts/scene-${scene.name}-${size.name}.png`, animations: 'disabled' })
        if (scene !== scenes[scenes.length - 1]) await tap(page, 'button[aria-label="Levels"]', size.width)
      }
      if (size.name === '390') {
        await tap(page, 'button[aria-label="Levels"]', size.width)
        await tap(page, '.level-node[data-level="1"]', size.width)
        await expect(page.locator('.hold')).toBeVisible()
        for (let attempt = 0; attempt < 12; attempt++) {
          const filled = Number((await page.locator('.meter').getAttribute('data-filled')) ?? '0')
          if (filled >= 4) break
          const spot = await page.evaluate(() => {
            for (const node of document.querySelectorAll<HTMLElement>('.balloon[data-match="yes"]')) {
              const box = node.getBoundingClientRect()
              const y = box.top + box.height / 2
              const x = box.left + box.width / 2
              if (y < 80 || y > window.innerHeight - 80) continue
              if (document.elementFromPoint(x, y)?.closest('.balloon') !== node) continue
              return { x, y }
            }
            return null
          })
          if (!spot) {
            await page.waitForTimeout(200)
            continue
          }
          await page.mouse.click(spot.x, spot.y)
          await page.waitForTimeout(350)
        }
        await expect(page.locator('.jar .candy')).toHaveCount(4)
        await page.locator('.jar').screenshot({ path: '/opt/cursor/artifacts/jar-full-390.png', animations: 'disabled' })
        await page.screenshot({ path: '/opt/cursor/artifacts/play-jar-full-390.png', animations: 'disabled' })
      }
    }

    await page.goto('/')
    await tap(page, 'button[aria-label="Play"]', size.width)
    await expect(page.locator('.hub-screen')).toBeVisible()
    await page.screenshot({ path: `/opt/cursor/artifacts/hub-${size.name}.png`, animations: 'disabled' })
  }

  await page.addInitScript(() => {
    localStorage.setItem(
      'tinyzoo.save.v2',
      JSON.stringify({
        v: 2,
        stickers: {},
        sfx: 0,
        music: 0,
        voice: false,
        monkey: { unlocked: 1, stars: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      }),
    )
  })
  for (const size of [
    { name: '390', width: 390, height: 844 },
    { name: '844x390', width: 844, height: 390 },
  ]) {
    await page.setViewportSize({ width: size.width, height: size.height })
    await page.goto('/')
    await tap(page, 'button[aria-label="Play"]', size.width)
    await tap(page, '[data-animal="monkey"]', size.width)
    await tap(page, 'button[aria-label="Levels"]', size.width)
    await expect(page.locator('.level-node.locked')).toHaveCount(11)
    await page.screenshot({ path: `/opt/cursor/artifacts/map-fresh-${size.name}.png`, animations: 'disabled' })
  }

  await page.addInitScript(() => {
    localStorage.setItem(
      'tinyzoo.save.v2',
      JSON.stringify({
        v: 2,
        stickers: {},
        sfx: 0,
        music: 0,
        voice: false,
        monkey: { unlocked: 6, stars: [3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      }),
    )
  })
  for (const size of [
    { name: '390', width: 390, height: 844 },
    { name: '844x390', width: 844, height: 390 },
  ]) {
    await page.setViewportSize({ width: size.width, height: size.height })
    await page.goto('/')
    await tap(page, 'button[aria-label="Play"]', size.width)
    await tap(page, '[data-animal="monkey"]', size.width)
    await tap(page, 'button[aria-label="Levels"]', size.width)
    await expect(page.locator('.level-node.done')).toHaveCount(3)
    await expect(page.locator('.level-node.locked')).toHaveCount(6)
    await page.screenshot({ path: `/opt/cursor/artifacts/map-partial-${size.name}.png`, animations: 'disabled' })
  }
})
