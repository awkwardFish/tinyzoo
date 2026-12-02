// node record.js W H outdir [variant]  (server on :8765 serving rive-tools/www; mock at /hippo-mock/mock.html)
const puppeteer = require('/workspace/tinyzoo/rive-tools/node_modules/puppeteer-core'); const fs = require('fs');
(async () => {
  const [W, H, outdir, variant] = process.argv.slice(2); fs.mkdirSync(outdir, { recursive: true });
  const levels = JSON.parse(fs.readFileSync(process.env.LEVELS_FILE || (__dirname + '/../levels.json'))).levels;
  const planPath = process.env.PLAN_FILE || (variant === 'raft' ? __dirname + '/plan-raft.json' : __dirname + '/plan.json');
  const plan = JSON.parse(fs.readFileSync(planPath));
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--headless=new'] });
  const p = await b.newPage(); await p.setViewport({ width: +W, height: +H });
  p.on('console', m => console.log('console:', m.text())); p.on('pageerror', e => console.log('pageerror:', e.message));
  await p.goto('http://127.0.0.1:8765/hippo-mock/mock.html');
  await p.evaluate((W, H, L, P, V) => window.setup(W, H, 2, L, P, V), +W, +H, levels, plan, variant || 'bank');
  for (let f = 0; f < 3000; f++) {
    const r = await p.evaluate(() => window.step());
    fs.writeFileSync(`${outdir}/f${String(f).padStart(5, '0')}.jpg`, Buffer.from(r.url.split(',')[1], 'base64'));
    if (r.done) { console.log('done at frame', f); break; }
    if (f % 100 === 0) console.log('frame', f);
  }
  await b.close();
})();
