// Record a scripted session at 390x844 (video), then cut a 10 fps strip (1.2 s) after each tap.
// usage: node strips.cjs <url> <outdir>   (FAST=1: 4G phone; default: no throttling, cached after the first visit)
const { chromium } = require('/Users/erezfishhimer/github.com/tinyzoo/node_modules/@playwright/test')
const fs = require('fs')
const path = require('path')
;(async () => {
  const [url, out] = process.argv.slice(2)
  fs.mkdirSync(out, { recursive: true })
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', recordVideo: { dir: out, size: { width: 390, height: 844 } } })
  await ctx.addInitScript(() => localStorage.setItem('tinyzoo.save.v2', JSON.stringify({ v: 2, stickers: {}, sfx: 0, music: 0, voice: false, monkey: { unlocked: 1, stars: [] }, monkeyLevels: { open: ['pop-colour', 'pop-shape', 'twins', 'track', 'pattern', 'steer', 'climb'], stars: {} }, hippo: 1 })))
  const p = await ctx.newPage()
  const t0 = Date.now()
  const marks = []
  const tap = async (name, sel, wait = 2500) => {
    await p.locator(sel).first().waitFor({ state: 'attached' })
    marks.push([name, (Date.now() - t0) / 1000])
    await p.locator(sel).first().tap({ force: true })
    await p.waitForTimeout(wait)
  }
  await p.goto(url)
  // Let the title and its preloads settle (a returning child: files cached).
  await p.waitForTimeout(6000)
  await tap('Play -> zoo', '.title .play', 6000)
  await tap('zoo -> elephant', '[data-animal="elephant"]')
  await tap('elephant -> zoo', '.home-back')
  await tap('zoo -> monkey map', '[data-animal="monkey"]')
  await tap('map -> L1', '.level-node[data-level="1"]', 3500)
  await tap('L1 -> map', '.open-map')
  await tap('map -> zoo', '.home-back')
  await tap('zoo -> hippo', '[data-animal="hippo"]')
  await tap('hippo -> zoo', '.home-back')
  await p.close()
  const video = await p.video().path()
  await ctx.close()
  fs.writeFileSync(path.join(out, 'marks.json'), JSON.stringify(marks))
  fs.writeFileSync(path.join(out, 'view.html'), `<body style="margin:0;background:#111"><video id=v muted preload=auto src="${path.basename(video)}"></video></body>`)
  const b2 = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--allow-file-access-from-files', '--disable-web-security'] })
  const v = await b2.newPage({ viewport: { width: 1600, height: 900 } })
  await v.goto('file://' + path.join(out, 'view.html'))
  for (const [name, at] of marks) {
    const url2 = await v.evaluate(async ([name, at]) => {
      const vid = document.getElementById('v')
      if (vid.readyState < 1) await new Promise((r) => (vid.onloadedmetadata = r))
      const fw = 130, fh = Math.round((fw * 844) / 390), n = 13
      const c = document.createElement('canvas'); c.width = fw * n; c.height = fh + 22
      const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height); g.font = '12px sans-serif'; g.fillStyle = '#fff'
      for (let k = 0; k < n; k++) {
        const t = at - 0.1 + k * 0.1
        vid.currentTime = Math.max(0, t); await new Promise((r) => (vid.onseeked = r))
        g.drawImage(vid, k * fw, 22, fw - 2, fh)
        g.fillStyle = '#fff'; g.fillText(k === 0 ? `${name}` : `+${((k - 1) * 0.1).toFixed(1)}s`, k * fw + 3, 15)
      }
      return c.toDataURL('image/jpeg', 0.85)
    }, [name, at])
    const file = path.join(out, `strip-${name.replace(/[^a-z0-9]+/gi, '-')}.jpg`)
    fs.writeFileSync(file, Buffer.from(url2.split(',')[1], 'base64'))
    console.log(file)
  }
  await b.close(); await b2.close()
})()
