#!/usr/bin/env node
/* global process, Buffer, console, Image, document */
/**
 * TEMPORARY game art for penguin ski L1: trims the sheet cutouts to their visible pixels, scales them
 * down and writes WebP copies to art/v1/games/penguin/ (the sheet PNGs stay the masters). Uses
 * Playwright's Chromium canvas, so it needs no image library.
 *
 *   node games/penguin-ski/tools/make-game-art.mjs
 *
 * Replace these with production art (a Rive ski rig and a slope kit, DESIGN.md §9) when it exists.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const SHEET = path.join(REPO, 'games/penguin-ski/sheet')
const OUT = path.join(REPO, 'art/v1/games/penguin')

// name → [source, max height in px of the output (about 3x its on-screen size)]
const JOBS = {
  'ski-side': ['penguin-ski-side.png', 240],
  bump: ['parts/bump.png', 140],
  splash: ['parts/splash.png', 300],
}

mkdirSync(OUT, { recursive: true })
const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const executablePath = process.env.CHROME_PATH ?? (existsSync(MAC_CHROME) ? MAC_CHROME : undefined)
const browser = await chromium.launch({ executablePath })
const page = await browser.newPage()
for (const [name, [src, maxH]] of Object.entries(JOBS)) {
  const data = readFileSync(path.join(SHEET, src)).toString('base64')
  const out = await page.evaluate(
    async ({ data, maxH }) => {
      const img = new Image()
      img.src = `data:image/png;base64,${data}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.naturalWidth
      c.height = img.naturalHeight
      const g = c.getContext('2d')
      g.drawImage(img, 0, 0)
      const px = g.getImageData(0, 0, c.width, c.height).data
      let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1
      for (let y = 0; y < c.height; y++)
        for (let x = 0; x < c.width; x++)
          if (px[(y * c.width + x) * 4 + 3] > 8) {
            if (x < x0) x0 = x
            if (x > x1) x1 = x
            if (y < y0) y0 = y
            if (y > y1) y1 = y
          }
      const w = x1 - x0 + 1, h = y1 - y0 + 1
      const s = Math.min(1, maxH / h)
      const o = document.createElement('canvas')
      o.width = Math.round(w * s)
      o.height = Math.round(h * s)
      const og = o.getContext('2d')
      og.imageSmoothingQuality = 'high'
      og.drawImage(c, x0, y0, w, h, 0, 0, o.width, o.height)
      const corner = px[3]
      return { url: o.toDataURL('image/webp', 0.9), w: o.width, h: o.height, trim: [x0, y0, w, h], corner }
    },
    { data, maxH },
  )
  writeFileSync(path.join(OUT, `${name}.webp`), Buffer.from(out.url.split(',')[1], 'base64'))
  console.log(name, `${out.w}x${out.h}`, 'trim', out.trim.join(','), 'corner alpha', out.corner)
}
await browser.close()
