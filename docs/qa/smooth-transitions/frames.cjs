// Time-to-complete-frame for each screen, on Chrome's Slow 4G preset (or FAST=1: a 4G phone).
// usage: node frames.cjs <url> <label>   prints one JSON line per step.
const path = require('path')
const { chromium } = require(path.join(__dirname, '../../../node_modules/@playwright/test'))
const DWELL = Number(process.env.DWELL ?? 3000)
;(async () => {
  const [url, label] = process.argv.slice(2)
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
  await ctx.addInitScript(() => {
    localStorage.setItem('tinyzoo.save.v2', JSON.stringify({ v: 2, stickers: {}, sfx: 0, music: 0, voice: false, monkey: { unlocked: 1, stars: [] }, monkeyLevels: { open: ['pop-colour', 'pop-shape', 'twins', 'track', 'pattern', 'steer', 'climb'], stars: {} }, hippo: 1 }))
    // Every frame: is the visible screen complete? (all shown pictures decoded, every animal drawn, no
    // spinner, nothing waiting at opacity 0, no plain background where the scenery should be).
    const isShown = (el) => {
      for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
        const s = getComputedStyle(n)
        if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) return false
      }
      const r = el.getBoundingClientRect()
      return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
    }
    const bgDone = new Map()
    const bgUrls = (el) => [...getComputedStyle(el).backgroundImage.matchAll(/url\("?([^")]+)"?\)/g)].map((m) => m[1])
    const bgLoaded = (u) => {
      if (!bgDone.has(u)) {
        const img = new Image()
        img.src = u
        bgDone.set(u, img)
      }
      const img = bgDone.get(u)
      return img.complete && img.naturalWidth > 0
    }
    window.__frames = { log: [], step: 'open', t0: 0, want: '.title .play' }
    const tick = () => {
      const f = window.__frames
      // The screen on top that is not still preparing (the new one once it shows).
      const scr = [...document.querySelectorAll('.screen:not(.preparing)')].pop()
      if (scr && f.step) {
        const why = []
        const spinner = [...document.querySelectorAll('.scene-loader, .mk4-spinner, .soft-loader')].some(isShown)
        if (spinner) why.push('spinner')
        if (!isShown(scr)) why.push('screen hidden')
        for (const img of scr.querySelectorAll('img')) if (isShown(img) && img.getAttribute('src') && !(img.complete && img.naturalWidth > 0)) why.push('img ' + (img.className || img.src.slice(-30)))
        for (const el of [scr, ...scr.querySelectorAll('.play-screen, .mk4-painting, .title, .hub-screen')]) for (const u of bgUrls(el)) if (!bgLoaded(u) && isShown(el)) why.push('bg ' + u.slice(-30))
        for (const rig of scr.querySelectorAll('.rig')) {
          if (!isShown(rig)) continue
          const still = [...rig.querySelectorAll('.rig-still')].some((i) => i.complete && i.naturalWidth > 0)
          if (rig.dataset.ready !== 'yes' && !still) why.push('rig ' + rig.dataset.rig)
        }
        // A layered scene that is mounted but still blank.
        for (const ls of scr.querySelectorAll('.layered-scene')) if (isShown(ls) && ![...ls.querySelectorAll('img')].some((i) => !i.hidden && i.complete && i.naturalWidth > 0)) why.push('blank scene')
        // The step is done only when its own screen (the want selector) is on show.
        const target = f.want ? document.querySelector(f.want) : scr
        if (!target || !isShown(target)) why.push('next screen not shown yet')
        const now = performance.now()
        const complete = why.length === 0
        const visibleHalf = !complete && isShown(scr) && !why.includes('screen hidden') && why.some((w) => w !== 'spinner' && w !== 'next screen not shown yet')
        f.log.push({ t: now, complete, visibleHalf, spinner, why: why.slice(0, 3).join(', ') })
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Network.enable')
  const fast = process.env.FAST === '1'
  await cdp.send('Network.emulateNetworkConditions', fast ? { offline: false, latency: 60, downloadThroughput: 9e6 / 8, uploadThroughput: 2e6 / 8 } : { offline: false, latency: 562.5, downloadThroughput: 180000, uploadThroughput: 84375 })
  let bytes = 0
  cdp.on('Network.loadingFinished', (e) => (bytes += e.encodedDataLength))
  const rows = []
  /** Run `act`, then wait until a frame is complete and stays complete for 300 ms (screen `want`). */
  const step = async (name, act, want) => {
    const b0 = bytes
    if (rows.length || page.url() !== 'about:blank')
      await page.evaluate(([n, w]) => {
        window.__frames.step = n
        window.__frames.want = w
        window.__frames.log = []
        window.__frames.t0 = performance.now()
      }, [name, want])
    else await ctx.addInitScript((w) => (window.__frameWant = w), want)
    await act()
    let res = null
    const end = Date.now() + 240000
    while (Date.now() < end) {
      res = await page.evaluate((want) => {
        const f = window.__frames
        const ok = !want || !!document.querySelector(want)
        const log = f.log
        if (!ok || !log.length) return null
        // the first complete frame after which every frame for 300 ms stayed complete
        let start = null
        for (const e of log) {
          if (e.complete) {
            if (start === null) start = e.t
          } else start = null
        }
        const last = log[log.length - 1]
        if (start === null || last.t - start < 300) return null
        const dur = (pred) => {
          let ms = 0
          for (let i = 1; i < log.length; i++) if (pred(log[i - 1]) && log[i - 1].t < start) ms += log[i].t - log[i - 1].t
          return ms
        }
        const reasons = [...new Set(log.filter((e) => !e.complete).map((e) => e.why))].slice(0, 4)
        return { complete: ((start - f.t0) / 1000).toFixed(2), halfShown: (dur((e) => e.visibleHalf) / 1000).toFixed(2), spinner: (dur((e) => e.spinner) / 1000).toFixed(2), reasons }
      }, want)
      if (res) break
      await page.waitForTimeout(100)
    }
    rows.push({ label, step: name, ...(res ?? { complete: 'timeout' }), mb: ((bytes - b0) / 1048576).toFixed(2) })
    await page.waitForTimeout(DWELL)
  }
  const tap = (sel) => page.locator(sel).first().click({ force: true })
  await step('open site -> title', () => page.goto(url, { waitUntil: 'commit' }), '.title .play')
  await step('Play -> zoo', () => tap('.title .play'), '.hub-screen')
  await step('zoo -> elephant game', () => tap('[data-animal="elephant"]'), '.elephant-game')
  await step('elephant -> zoo (back)', () => tap('.home-back'), '.hub-screen')
  await step('zoo -> monkey map', () => tap('[data-animal="monkey"]'), '.level-map')
  await step('map -> monkey L1', () => tap('.level-node[data-level="1"]'), '.monkey-game[data-mode="play"]')
  await step('L1 -> map', () => tap('.open-map'), '.level-map')
  await step('map -> monkey L2', () => tap('.level-node[data-level="2"]'), '.monkey-game[data-mode="play"]')
  await step('L2 -> map', () => tap('.open-map'), '.level-map')
  await step('map -> monkey L3 (snow)', () => tap('.level-node[data-level="3"]'), '.mk4-painting')
  await step('L3 -> map', () => tap('.open-map'), '.level-map')
  await step('map -> monkey L6 (sky)', () => tap('.level-node[data-level="6"]'), '.mk4-sky')
  await step('L6 -> map', () => tap('.open-map'), '.level-map')
  await step('map -> monkey L7 (finale)', () => tap('.level-node[data-level="7"]'), '.monkey-game.climb')
  await step('monkey -> zoo (back)', () => tap('.home-back'), '.hub-screen')
  await step('zoo -> hippo tray 1', () => tap('[data-animal="hippo"]'), '.hippo-game')
  for (const r of rows) console.log(JSON.stringify(r))
  await browser.close()
})()
