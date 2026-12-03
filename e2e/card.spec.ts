import { expect, test } from '@playwright/test'
import { ARTIFACTS } from './artifacts.ts'

/**
 * Level 1's target is the red balloon in the monkey's fist. The balloon is drawn into the Rive rig
 * (monkey.riv `balloon_img`), so check that the rig got the red round balloon and is holding it.
 */
test('the level 1 target is a whole red balloon in his hand', async ({ page }) => {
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
  const hold = page.locator('.hold')
  await expect(hold).toBeVisible()
  await expect(hold).toHaveAttribute('data-rule', 'color')
  await expect(hold).toHaveAttribute('data-color', 'red')
  await expect(hold).toHaveAttribute('data-held-art', /^circle:#ff4b5c:false:null:1$/, { timeout: 10_000 })
  await expect(page.locator('.hold .rig')).toHaveAttribute('data-hold', 'yes', { timeout: 10_000 })
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${ARTIFACTS}/card-level1-390.png`, animations: 'disabled' })
})
