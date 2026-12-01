#!/usr/bin/env node
/**
 * Layout check: the hub, and every game that is playable on the base ref (default `main`), must look the same on this
 * working tree. Builds the base in a temporary git worktree and this tree into a temp folder, serves both,
 * opens each game (monkey: the level map and every level) at each size with the same random seed and a
 * frozen clock, then compares:
 *   - layout: the box of every element on the play screen (fails on a move or resize over 1 px, or an
 *     element that only one side has; flying balloons get 6 px, and one rising in or floating out
 *     across the screen edge may be a frame early on one side);
 *   - pixels: fails when more than 1% of pixels differ clearly (the same build against itself stays under 0.5%).
 * Writes base | branch | diff images and report.json to the out folder. Exits 1 on any difference.
 *
 *   npm run check:layout -- [--base main] [--sizes 390x844,844x390] [--games monkey,elephant] [--levels 1,12] [--out dir]
 *   (--levels picks monkey levels; 0 is the level map)
 *
 * Needs Chrome: CHROME_PATH, or the macOS app, or Playwright's own Chromium.
 */
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(name)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}
const BASE_REF = opt('--base', 'main')
const OUT = path.resolve(REPO, opt('--out', 'compare-results'))
const SIZES = opt('--sizes', '390x844,844x390')
  .split(',')
  .map((s) => s.split('x').map(Number))
const LEVELS = opt('--levels', '')
  .split(',')
  .filter(Boolean)
  .map(Number)
const ONLY = opt('--games', '')
  .split(',')
  .filter(Boolean)
const LAYOUT_TOLERANCE = 1 // CSS px, for everything that holds still
// Flying balloons keep a sub-frame of motion even on a frozen clock (the same build against itself moves
// them up to 4 px), so they get a little more room. The field, lanes, scene and animal stay at 1 px.
const MOVING = /\.balloon-pos/
const MOVING_TOLERANCE = 6
const PIXEL_DELTA = 48 // per channel, out of 255
const PIXEL_LIMIT = 0.01 // share of pixels; the same build against itself stays under 0.5%

const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const executablePath = process.env.CHROME_PATH ?? (existsSync(MAC_CHROME) ? MAC_CHROME : undefined)

const work = path.join(tmpdir(), 'tinyzoo-compare')
const baseTree = path.join(work, 'base')

function sh(cmd, argv, cwd, quiet = false) {
  execFileSync(cmd, argv, { cwd, stdio: ['ignore', 'ignore', quiet ? 'ignore' : 'inherit'], env: { ...process.env, NODE_NO_WARNINGS: '1' } })
}

function build() {
  mkdirSync(work, { recursive: true })
  try {
    sh('git', ['worktree', 'remove', '--force', baseTree], REPO, true)
  } catch {
    rmSync(baseTree, { recursive: true, force: true })
  }
  sh('git', ['worktree', 'add', '--detach', '--force', '--quiet', baseTree, BASE_REF], REPO)
  symlinkSync(path.join(REPO, 'node_modules'), path.join(baseTree, 'node_modules'))
  const baseRev = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: baseTree }).toString().trim()
  const headRev = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: REPO }).toString().trim()
  const dirty = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { cwd: REPO }).toString().trim() ? '+changes' : ''
  console.log(`building base ${BASE_REF} (${baseRev}) and this tree (${headRev}${dirty})`)
  sh('npx', ['vite', 'build', '--outDir', path.join(work, 'base-dist'), '--emptyOutDir'], baseTree)
  sh('npx', ['vite', 'build', '--outDir', path.join(work, 'head-dist'), '--emptyOutDir'], REPO)
  return { baseRev, headRev: headRev + dirty }
}

async function serve(cwd, dist, port) {
  const child = spawn('npx', ['vite', 'preview', '--outDir', dist, '--port', String(port), '--strictPort', '--host', '127.0.0.1'], {
    cwd,
    stdio: 'ignore',
    detached: true,
  })
  const url = `http://127.0.0.1:${port}`
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(url)).ok) return { url, stop: () => process.kill(-child.pid) }
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error(`preview server on ${port} did not start`)
}

const SAVE = JSON.stringify({ v: 2, stickers: {}, sfx: 0, music: 0, voice: false, monkey: { unlocked: 12, stars: Array(12).fill(1) } })

/** Same random numbers on both sides, so balloons spawn in the same lanes. */
function seedScript(save) {
  let s = 20261201
  // Called just before a game or level starts, so the hub's own draws do not shift the sequence.
  window.__reseed = () => {
    s = 20261201
  }
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  try {
    localStorage.setItem('tinyzoo.save.v2', save)
  } catch {
    /* private mode */
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Wait in real time (images, Rive files) while the page clock stays frozen. */
async function until(page, fn, label, ms = 30000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (await page.evaluate(fn).catch(() => false)) return
    await sleep(100)
  }
  throw new Error(`timed out waiting for ${label}`)
}

const sceneLoaded = () => {
  const imgs = [...document.querySelectorAll('.layered-scene img')].filter((i) => i.getAttribute('src') && !i.hidden)
  return imgs.length > 0 && imgs.every((i) => i.complete && i.naturalWidth > 0)
}

async function capture(browser, url, [width, height], game, level) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, serviceWorkers: 'block' })
  await ctx.addInitScript(seedScript, SAVE)
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  // Files (scene art, the Rive animal) arrive in real time. Only move the frozen clock while nothing is
  // loading, so every run sees them arrive at the same game time.
  let inflight = 0
  let lastChange = Date.now()
  const bump = (d) => {
    inflight += d
    lastChange = Date.now()
  }
  page.on('request', () => bump(1))
  page.on('requestfinished', () => bump(-1))
  page.on('requestfailed', () => bump(-1))
  const quiet = async () => {
    const end = Date.now() + 30000
    while (Date.now() < end && (inflight > 0 || Date.now() - lastChange < 250)) await sleep(50)
  }
  const run = async (ms) => {
    for (let t = 0; t < ms; t += 100) {
      await quiet()
      await page.clock.runFor(100)
    }
  }
  await page.clock.install({ time: new Date('2026-06-01T10:00:00Z') })
  await page.goto(url + '/')
  await run(800)
  await page.getByRole('button', { name: 'Play' }).click({ force: true })
  await run(1200)
  if (game === 'hub') {
    // The hub once every pen shows its live animal, and their greetings are done.
    for (let t = 0; t < 60000; t += 100) {
      if (await page.evaluate(() => [...document.querySelectorAll('.enclosure .rig')].every((r) => r.dataset.ready))) break
      await run(100)
    }
    await run(6000)
  }
  if (game !== 'hub') await page.evaluate(() => window.__reseed())
  if (game !== 'hub') await page.locator(`[data-animal="${game}"]`).click({ force: true })
  await quiet()
  if (game === 'monkey' && level) {
    await run(1200)
    await until(page, () => !!document.querySelector('.level-node'), 'the level map')
    await page.evaluate(() => window.__reseed())
    await page.locator(`.level-node[data-level="${level}"]`).click({ force: true })
    await quiet()
  }
  if (game !== 'hub') {
    await until(page, sceneLoaded, 'the scene images')
    await until(page, () => [...document.querySelectorAll('.play-screen canvas')].every((c) => c.width > 0), 'the animal')
  }
  // Line both sides up on the game's own start (the monkey marks a level ready once it begins),
  // stepping one frame at a time, so frame-by-frame effects match.
  if (game === 'monkey' && level) {
    for (let t = 0; t < 8000; t += 16) {
      if (await page.evaluate(() => document.querySelector('.monkey-game')?.getAttribute('data-ready') === 'yes')) break
      await quiet()
      await page.clock.runFor(16)
    }
  }
  // Let the entrance settle: balloons rise, the animal greets, any fade ends.
  if (game !== 'hub') await run(3500)
  // CSS animations run on the real clock, not the frozen one: end the finite ones and park the looping
  // ones (bobbing, shimmer) at their start, so both sides are measured at the same pose.
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      const timing = a.effect?.getComputedTiming()
      if (timing && Number.isFinite(timing.endTime)) a.finish()
      else {
        a.pause()
        a.currentTime = 0
      }
    }
  })
  const layout = await page.evaluate(() => {
    const out = {}
    const root = document.querySelector('.play-screen') ?? document.querySelector('.hub-screen')
    // Only what a child can see: skip anything hidden or fully transparent (a balloon waiting to spawn).
    const walk = (el, at, alpha) => {
      ;[...el.children].forEach((child, i) => {
        const key = `${at}>${child.tagName.toLowerCase()}${[...child.classList].map((c) => '.' + c).join('')}:${i}`
        const style = getComputedStyle(child)
        const seen = alpha * Number(style.opacity)
        const r = child.getBoundingClientRect()
        if (style.display !== 'none' && style.visibility !== 'hidden' && seen > 0.01 && r.width * r.height > 0) out[key] = [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10)
        if (child.tagName !== 'svg') walk(child, key, seen)
      })
    }
    if (root) walk(root, 'screen', 1)
    return out
  })
  const png = await page.screenshot({ animations: 'disabled' })
  await ctx.close()
  return { layout, png, errors }
}

function compareLayout(a, b, [width, height]) {
  const diffs = []
  // A balloon rising in or floating out, cut by the screen edge, can be a frame early or late on one side.
  const atEdge = ([x, y, w, h]) => x < 0 || y < 0 || x + w > width || y + h > height
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const ra = a[key]
    const rb = b[key]
    if (!ra || !rb) {
      if (MOVING.test(key) && atEdge(ra ?? rb)) continue
      diffs.push(`${ra ? 'only on base' : 'only on branch'}: ${key} [${(ra ?? rb).join(',')}]`)
    }
    else if (ra.some((v, i) => Math.abs(v - rb[i]) > (MOVING.test(key) ? MOVING_TOLERANCE : LAYOUT_TOLERANCE))) diffs.push(`moved: ${key} [${ra.join(',')}] -> [${rb.join(',')}]`)
  }
  return diffs
}

/** Pixel diff and the base | branch | diff picture, drawn in a blank page. */
async function picture(browser, basePng, headPng, title) {
  const page = await browser.newPage()
  const result = await page.evaluate(
    async ({ a, b, title, delta }) => {
      const load = (src) =>
        new Promise((res, rej) => {
          const img = new Image()
          img.onload = () => res(img)
          img.onerror = rej
          img.src = src
        })
      const [ia, ib] = await Promise.all([load('data:image/png;base64,' + a), load('data:image/png;base64,' + b)])
      const w = ia.width
      const h = ia.height
      const read = (img) => {
        const c = new OffscreenCanvas(w, h)
        const g = c.getContext('2d')
        g.drawImage(img, 0, 0)
        return g.getImageData(0, 0, w, h)
      }
      const da = read(ia)
      const db = read(ib)
      const diff = new ImageData(w, h)
      let changed = 0
      for (let p = 0; p < w * h * 4; p += 4) {
        const d = Math.max(Math.abs(da.data[p] - db.data[p]), Math.abs(da.data[p + 1] - db.data[p + 1]), Math.abs(da.data[p + 2] - db.data[p + 2]))
        const grey = (da.data[p] + da.data[p + 1] + da.data[p + 2]) / 3
        if (d > delta) {
          changed++
          diff.data.set([255, 0, 160, 255], p)
        } else diff.data.set([grey, grey, grey, 70], p)
      }
      const gap = 12
      const head = 34
      const canvas = document.createElement('canvas')
      canvas.width = w * 3 + gap * 4
      canvas.height = h + head + gap
      const g = canvas.getContext('2d')
      g.fillStyle = '#fff'
      g.fillRect(0, 0, canvas.width, canvas.height)
      g.fillStyle = '#222'
      g.font = '600 15px system-ui, sans-serif'
      const labels = ['main', 'branch', `diff (${changed} px)`]
      ;[ia, ib, null].forEach((img, i) => {
        const x = gap + i * (w + gap)
        g.fillText(i === 0 ? `${title} - ${labels[0]}` : labels[i], x, 22)
        if (img) g.drawImage(img, x, head)
        else {
          g.drawImage(ia, x, head)
          const c = new OffscreenCanvas(w, h)
          c.getContext('2d').putImageData(diff, 0, 0)
          g.fillStyle = 'rgba(255,255,255,0.75)'
          g.fillRect(x, head, w, h)
          g.drawImage(c, x, head)
        }
        g.strokeStyle = '#bbb'
        g.strokeRect(x - 0.5, head - 0.5, w + 1, h + 1)
      })
      return { changed, total: w * h, png: canvas.toDataURL('image/png').split(',')[1] }
    },
    { a: basePng.toString('base64'), b: headPng.toString('base64'), title, delta: PIXEL_DELTA },
  )
  await page.close()
  return { share: result.changed / result.total, changed: result.changed, png: Buffer.from(result.png, 'base64') }
}

async function main() {
  const revs = build()
  const base = await serve(baseTree, path.join(work, 'base-dist'), 43231)
  const head = await serve(REPO, path.join(work, 'head-dist'), 43232)
  const browser = await chromium.launch({ executablePath })
  const report = { base: `${BASE_REF} ${revs.baseRev}`, branch: revs.headRev, cases: [] }
  let failed = 0
  try {
    // "Every existing game" is every game playable on the base.
    const probe = await browser.newPage()
    await probe.goto(base.url + '/')
    await probe.getByRole('button', { name: 'Play' }).click({ force: true })
    await probe.waitForSelector('[data-animal]', { state: 'attached' })
    const games = (await probe.$$eval('[data-animal]:not([data-locked])', (els) => els.map((e) => e.dataset.animal))).filter((g) => !ONLY.length || ONLY.includes(g))
    await probe.close()
    console.log(`games on ${BASE_REF}: ${games.join(', ')}`)
    rmSync(OUT, { recursive: true, force: true })
    for (const size of SIZES) {
      const dir = path.join(OUT, `${size[0]}x${size[1]}`)
      mkdirSync(dir, { recursive: true })
      for (const game of ONLY.length && !ONLY.includes('hub') ? games : ['hub', ...games]) {
        const all = game === 'monkey' ? [0, ...Array.from({ length: 12 }, (_, i) => i + 1)] : [0]
        const levels = LEVELS.length ? all.filter((l) => LEVELS.includes(l)) : all
        for (const level of levels) {
          const name = game === 'monkey' ? (level ? `monkey-L${String(level).padStart(2, '0')}` : 'monkey-map') : game
          const a = await capture(browser, base.url, size, game, level)
          const b = await capture(browser, head.url, size, game, level)
          const layout = compareLayout(a.layout, b.layout, size)
          const pix = await picture(browser, a.png, b.png, `${name} ${size[0]}x${size[1]}`)
          writeFileSync(path.join(dir, `${name}.png`), pix.png)
          const ok = layout.length === 0 && pix.share <= PIXEL_LIMIT && b.errors.length === 0
          if (!ok) failed++
          report.cases.push({ size: `${size[0]}x${size[1]}`, name, ok, layout: layout.slice(0, 20), layoutDiffs: layout.length, pixels: pix.changed, share: +(pix.share * 100).toFixed(3), errors: b.errors })
          console.log(`${ok ? 'same' : 'DIFF'}  ${size[0]}x${size[1]} ${name.padEnd(10)} layout diffs ${String(layout.length).padStart(3)}  pixels ${(pix.share * 100).toFixed(3)}%${b.errors.length ? '  errors: ' + b.errors[0] : ''}`)
          for (const d of layout.slice(0, 4)) console.log('      ' + d)
        }
      }
    }
  } finally {
    await browser.close()
    base.stop()
    head.stop()
    writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1))
    try {
      sh('git', ['worktree', 'remove', '--force', baseTree], REPO)
    } catch {
      /* left for the next run to clear */
    }
  }
  console.log(failed ? `\n${failed} case(s) differ from ${BASE_REF}. Pictures: ${OUT}` : `\nAll games match ${BASE_REF}. Pictures: ${OUT}`)
  process.exit(failed ? 1 : 0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
