#!/usr/bin/env node
/**
 * Hub stills: a small WebP of each animal's rest pose, so the hub shows every animal at once without
 * the Rive runtime and eight .riv files (about 9 MB). The hub swaps each still for the live Rive animal
 * once that has loaded in the background.
 *
 * Source: art/v1/animals/<animal>/assembled.png (the approved rest pose the rigs were built from; it is
 * only read). Each still is cropped to the visible animal, which is the rig's body box (RIGS in
 * src/fx/rive.ts) to within 2 px, so the still fills the rig element exactly where the Rive animal draws.
 * Widths 160, 320 and 480 px; the hub picks one for the screen with srcset.
 *
 *   node scripts/make-hub-stills.mjs      (writes src/assets/hub-stills/<animal>-<width>.webp)
 *
 * Needs Chrome for the WebP encoder: CHROME_PATH, the macOS app, or Playwright's own Chromium.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(REPO, 'src/assets/hub-stills')
const ANIMALS = ['elephant', 'penguin', 'lion', 'monkey', 'giraffe', 'panda', 'hippo', 'turtle']
export const WIDTHS = [160, 320, 480]
const QUALITY = 0.86

const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const executablePath = process.env.CHROME_PATH ?? (existsSync(MAC_CHROME) ? MAC_CHROME : undefined)

mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ executablePath })
const page = await browser.newPage()
let total = 0
for (const animal of ANIMALS) {
  const png = readFileSync(path.join(REPO, 'art/v1/animals', animal, 'assembled.png')).toString('base64')
  const files = await page.evaluate(
    async ({ png, widths, quality }) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + png
      await img.decode()
      const full = new OffscreenCanvas(img.width, img.height)
      const g = full.getContext('2d')
      g.drawImage(img, 0, 0)
      const px = g.getImageData(0, 0, img.width, img.height).data
      let x0 = img.width
      let y0 = img.height
      let x1 = 0
      let y1 = 0
      for (let y = 0; y < img.height; y++)
        for (let x = 0; x < img.width; x++)
          if (px[(y * img.width + x) * 4 + 3] > 8) {
            x0 = Math.min(x0, x)
            y0 = Math.min(y0, y)
            x1 = Math.max(x1, x + 1)
            y1 = Math.max(y1, y + 1)
          }
      const out = []
      for (const w of widths) {
        const h = Math.round(((y1 - y0) / (x1 - x0)) * w)
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        const cg = c.getContext('2d')
        cg.imageSmoothingQuality = 'high'
        cg.drawImage(img, x0, y0, x1 - x0, y1 - y0, 0, 0, w, h)
        out.push({ w, data: c.toDataURL('image/webp', quality).split(',')[1] })
      }
      return out
    },
    { png, widths: WIDTHS, quality: QUALITY },
  )
  for (const file of files) {
    const buf = Buffer.from(file.data, 'base64')
    total += buf.length
    writeFileSync(path.join(OUT, `${animal}-${file.w}.webp`), buf)
  }
  console.log(animal, files.map((f) => `${f.w}w ${Math.round((f.data.length * 0.75) / 1024)} KB`).join(', '))
}
await browser.close()
console.log(`wrote ${ANIMALS.length * WIDTHS.length} stills, ${Math.round(total / 1024)} KB in all, to ${path.relative(REPO, OUT)}`)
