import { expect, test, type Page } from '@playwright/test'
import { DIRS, LEVELS, isGrey, run, startPos, type Side } from '../src/games/hippo/logic.ts'

const DIR: Record<string, [number, number]> = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }

/** iPhone 14 safe areas (DESIGN.md §4 table), as the full-screen app gets them. */
const IPHONE14 = { portrait: '47px 0px 34px 0px', landscape: '0px 47px 21px 47px' }

async function boot(page: Page, tray: number, width: number, height: number, iphone = false) {
  await page.setViewportSize({ width, height })
  if (iphone) {
    const [t, r, b, l] = (height > width ? IPHONE14.portrait : IPHONE14.landscape).split(' ')
    await page.addInitScript(
      ([t, r, b, l]) => {
        document.addEventListener('DOMContentLoaded', () => {
          const style = document.createElement('style')
          style.textContent = `:root { --safe-t: ${t} !important; --safe-r: ${r} !important; --safe-b: ${b} !important; --safe-l: ${l} !important; }`
          document.head.append(style)
        })
      },
      [t, r, b, l],
    )
  }
  await page.addInitScript((open) => {
    localStorage.setItem(
      'tinyzoo.save.v2',
      JSON.stringify({ v: 2, stickers: {}, sfx: 0, music: 0, voice: false, monkey: { unlocked: 1, stars: [] }, hippo: open }),
    )
  }, tray)
  await page.goto('/')
  await page.locator('.title:not(.preparing)').waitFor()
  await page.getByRole('button', { name: 'Play' }).click({ force: true })
  await page.locator('.hub-screen:not(.preparing)').waitFor()
  await page.locator('[data-animal="hippo"]').click({ force: true })
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-state', 'play', { timeout: 30_000 })
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-tray', String(tray))
  // The first tray is in place while the screen prepares; play starts once the screen is shown.
  await page.locator('.screen:not(.preparing) .hippo-game').waitFor()
  // Tray in -> greet (Rive mapping); a bonk after it is not overwritten by the greeting.
  await expect(page.locator('.hp-rig')).toHaveAttribute('data-last', 'greet', { timeout: 10_000 })
}

const cellOf = (page: Page) => page.locator('.hippo-game').evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--hp-cell')))

/** One straight finger drag of toy i by `cells` (or out through its door when cells < 0). */
async function drag(page: Page, toy: string, dir: string, cells: number, hold?: () => Promise<void>) {
  const cell = await cellOf(page)
  const box = (await page.locator(`.hp-toy[data-i="${toy}"]`).boundingBox())!
  const [dx, dy] = DIR[dir]!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  // An exit drag runs past the far rim of the widest tray (6 cells), so it always reaches the door.
  const dist = (cells < 0 ? 7.5 : cells) * cell
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let k = 1; k <= 16; k++) {
    await page.mouse.move(x + (dx * dist * k) / 16, y + (dy * dist * k) / 16)
    if (k === 6 && hold) await hold()
  }
  await page.mouse.up()
}

async function solveTray(page: Page) {
  const game = page.locator('.hippo-game')
  for (let guard = 0; guard < 40; guard++) {
    if ((await game.getAttribute('data-state')) === 'clear') return
    const hint = await game.getAttribute('data-hint')
    if (!hint) {
      await page.waitForTimeout(150)
      continue
    }
    const [toy, dir, cells] = hint.split(',')
    await drag(page, toy!, dir!, Number(cells))
    await page.waitForTimeout(Number(cells) < 0 ? 900 : 300)
  }
}

/** The first tray with a toy that, from the start, can slide one cell and back (no rocks or toys in the way). */
function slidable(): { tray: number; toy: number; dir: Side } {
  for (const level of LEVELS) {
    const pos = startPos(level)
    for (let toy = 0; toy < level.toys.length; toy++)
      for (const [dir, back] of [['E', 'W'], ['S', 'N'], ['W', 'E'], ['N', 'S']] as Array<[Side, Side]>)
        if (run(level, pos, toy, dir).cells >= 1 && run(level, pos, toy, back).cells === 0) return { tray: level.level, toy, dir }
  }
  throw new Error('no slidable toy')
}

/** The first tray with a toy already against a door that is not its own. */
function wrongDoor(): { tray: number; toy: number; dir: Side; colour: string } {
  for (const level of LEVELS) {
    const pos = startPos(level)
    for (let toy = 0; toy < level.toys.length; toy++)
      for (const dir of Object.keys(DIRS) as Side[]) {
        const r = run(level, pos, toy, dir)
        if (r.stop.kind === 'door' && r.cells === 0) return { tray: level.level, toy, dir, colour: level.toys[toy]!.colour }
      }
  }
  throw new Error('no toy against a wrong door')
}

for (const [width, height] of [
  [390, 844],
  [844, 390],
] as const) {
  test(`hippo: the 6x7 tray sits clear of Hippo and the back button at ${width}x${height}, cells >= ${height > width ? 51 : 44} pt (iPhone 14 insets)`, async ({ page }) => {
    await boot(page, 15, width, height, true)
    const tray = (await page.locator('.hp-tray').boundingBox())!
    const rig = (await page.locator('.hp-rig').boundingBox())!
    const cell = Math.floor(await cellOf(page))
    expect(cell).toBeGreaterThanOrEqual(height > width ? 51 : 44)
    test.info().annotations.push({ type: 'cell', description: `${width}x${height}: ${cell} pt` })
    expect(tray.x).toBeGreaterThanOrEqual(0)
    expect(tray.x + tray.width).toBeLessThanOrEqual(width)
    expect(tray.y + tray.height).toBeLessThanOrEqual(height)
    if (height > width) expect(rig.y).toBeGreaterThan(tray.y + tray.height + 8)
    else expect(rig.x).toBeGreaterThan(tray.x + tray.width)
    // Every door sits on the rim at its own cells, never over the floor.
    const floor = (await page.locator('.hp-floor').boundingBox())!
    for (const door of await page.locator('.hp-door').all()) {
      const r = (await door.boundingBox())!
      const inside = r.x >= floor.x + 1 && r.x + r.width <= floor.x + floor.width - 1 && r.y >= floor.y + 1 && r.y + r.height <= floor.y + floor.height - 1
      expect(inside).toBe(false)
    }
  })
}

test('hippo: touching a brick draws no ring or highlight; its own door pulses; a short drag stays and drags back', async ({ page }) => {
  const { tray, toy, dir } = slidable()
  await boot(page, tray, 390, 844)
  const el = page.locator(`.hp-toy[data-i="${toy}"]`)
  const before = (await el.boundingBox())!
  const colour = await el.getAttribute('data-colour')
  await drag(page, String(toy), dir, 1, async () => {
    const look = await el.evaluate((node) => ({
      after: getComputedStyle(node, '::after').content,
      outline: getComputedStyle(node).outlineStyle,
      filter: getComputedStyle(node.querySelector('img')!).filter,
      tap: getComputedStyle(node).getPropertyValue('-webkit-tap-highlight-color'),
    }))
    expect(look.after === 'none' || look.after === 'normal').toBe(true)
    expect(look.outline).toBe('none')
    expect(look.filter).toBe('none')
    expect(look.tap).toMatch(/rgba\(0, 0, 0, 0\)|transparent/)
    const pulsing = await page.locator('.hp-door.pulse').evaluateAll((doors) => doors.map((d) => (d as HTMLElement).dataset.colour))
    expect(pulsing.length).toBeGreaterThan(0)
    expect(pulsing.every((c) => c === colour)).toBe(true)
  })
  await page.waitForTimeout(300)
  await expect(page.locator('.hp-door.pulse')).toHaveCount(0)
  const after = (await el.boundingBox())!
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(40)
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-moves', '1')
  const back = { E: 'W', W: 'E', N: 'S', S: 'N' }[dir]
  await drag(page, String(toy), back, 1)
  await page.waitForTimeout(300)
  const home = (await el.boundingBox())!
  expect(Math.hypot(home.x - before.x, home.y - before.y)).toBeLessThan(2)
})

test('hippo: a wrong door bonks, Hippo says "oh", and the brick\'s own door glows', async ({ page }) => {
  const { tray, toy, dir, colour } = wrongDoor()
  await boot(page, tray, 390, 844)
  const count = await page.locator('.hp-toy').count()
  await drag(page, String(toy), dir, 1)
  await expect(page.locator('.hp-door.glow').first()).toBeVisible()
  const glowing = await page.locator('.hp-door.glow').evaluateAll((doors) => doors.map((d) => (d as HTMLElement).dataset.colour))
  expect(glowing.every((c) => c === colour)).toBe(true)
  await expect(page.locator('.hp-rig')).toHaveAttribute('data-last', 'tap')
  await expect(page.locator('.hp-toy')).toHaveCount(count)
})

test('hippo: bricks slide out and vanish (no pond), Hippo cheers, and the next tray slides in', async ({ page }) => {
  await boot(page, 2, 390, 844)
  await solveTray(page)
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-state', 'clear')
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-out', '2')
  await expect(page.locator('.hp-toy')).toHaveCount(0)
  await expect(page.locator('.hp-floater, .hp-splash, .hp-flyer')).toHaveCount(0)
  await expect(page.locator('.hp-rig')).toHaveAttribute('data-last', 'greet')
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-tray', '3', { timeout: 6000 })
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-state', 'play', { timeout: 4000 })
})

test('hippo: grey toys never leave; once the coloured toys are out they poof away, then Hippo greets', async ({ page }) => {
  const tray = LEVELS.findIndex((l) => l.toys.some(isGrey)) + 1
  await boot(page, tray, 390, 844)
  const greys = LEVELS[tray - 1]!.toys.filter(isGrey).length
  await expect(page.locator('.hp-toy[data-colour="X"]')).toHaveCount(greys)
  await solveTray(page)
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-state', 'clear')
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-greys', 'gone')
  await expect(page.locator('.hp-toy')).toHaveCount(0)
  await expect(page.locator('.hp-rig')).toHaveAttribute('data-last', 'greet')
})

test('hippo: idle shows a soft glow on the next useful brick (no ring), then the ghost hand', async ({ page }) => {
  await boot(page, 1, 390, 844)
  await expect(page.locator('.hp-toy.hint')).toHaveCount(1, { timeout: 7000 })
  const look = await page.locator('.hp-toy.hint').evaluate((node) => ({ after: getComputedStyle(node, '::after').content, anim: getComputedStyle(node.querySelector('img')!).animationName }))
  expect(look.after === 'none' || look.after === 'normal').toBe(true)
  expect(look.anim).toBe('hp-toy-glow')
  await expect(page.locator('.hp-ghost')).toHaveCount(1, { timeout: 9000 })
})

test('hippo: the big trays hint from the stored line (6x7 tray 15 clears by following hints)', async ({ page }) => {
  await boot(page, 15, 844, 390)
  await solveTray(page)
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-state', 'clear')
  await expect(page.locator('.hippo-game')).toHaveAttribute('data-moves', String(LEVELS[14]!.minMoves))
})

test('hippo: the last tray ends with the celebration and the rubber-duck sticker', async ({ page }) => {
  await boot(page, 15, 390, 844)
  await solveTray(page)
  await expect(page.locator('.celebrate')).toBeVisible({ timeout: 8000 })
  await expect(page.locator('.celebrate .hp-duck')).toBeVisible()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tinyzoo.save.v2') ?? '{}'))
  expect(saved.stickers.hippo).toBe(1)
  expect(saved.hippo).toBe(1)
})
