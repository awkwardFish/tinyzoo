const { chromium } = require('/Users/erezfishhimer/github.com/tinyzoo/node_modules/@playwright/test')
const fs = require('fs'), path = require('path')
;(async () => {
  const [dir, out, title] = process.argv.slice(2)
  const order = ['Play-zoo', 'zoo-elephant', 'elephant-zoo', 'zoo-monkey-map', 'map-L1', 'L1-map', 'map-zoo', 'zoo-hippo', 'hippo-zoo']
  const files = order.map((n) => path.join(dir, `strip-${n}.jpg`)).filter(fs.existsSync)
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
  const p = await b.newPage({ viewport: { width: 1700, height: 400 } })
  const imgs = files.map((f) => `<img src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}" style="display:block;margin:0 0 6px">`).join('')
  await p.setContent(`<body style="margin:0;padding:8px;background:#111;color:#fff;font:15px sans-serif;width:fit-content"><div style="margin:0 0 8px">${title}</div>${imgs}</body>`)
  await p.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 85 })
  await b.close()
})()
