// node record.js outdir mode   (mode: video | stills). Serves nothing: start `python3 -m http.server 8797` in this folder first.
const puppeteer = require('/workspace/tinyzoo/rive-tools/node_modules/puppeteer-core'); const fs = require('fs');
(async () => {
  const [outdir, mode] = process.argv.slice(2); fs.mkdirSync(outdir, { recursive: true });
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--headless=new'] });
  const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
  p.on('console', m => console.log('console:', m.text())); p.on('pageerror', e => console.log('pageerror:', e.message));
  await p.goto('http://127.0.0.1:8797/mock.html');
  if (mode === 'stills') {
    await p.evaluate(() => window.setup(3, []));
    const shots = JSON.parse(fs.readFileSync(__dirname + '/stills.json'));
    for (const s of shots) { const url = await p.evaluate((s) => window.still(s.lv, s.t, s.o), s); fs.writeFileSync(`${outdir}/${s.name}.png`, Buffer.from(url.split(',')[1], 'base64')); console.log('still', s.name); }
  } else {
    const plan = JSON.parse(fs.readFileSync(__dirname + '/plan.json'));
    const total = await p.evaluate((pl) => window.setup(1, pl), plan); console.log('total s', total);
    for (let f = 0; f < 4000; f++) { const r = await p.evaluate(() => window.step()); if (r.done) { console.log('done', f); break; }
      fs.writeFileSync(`${outdir}/f${String(f).padStart(5, '0')}.jpg`, Buffer.from(r.url.split(',')[1], 'base64')); if (f % 150 === 0) console.log('frame', f); }
  }
  await b.close();
})();
