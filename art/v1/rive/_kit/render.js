// usage: node render.js file.riv W H script.json outdir [bg]
const puppeteer = require('puppeteer-core'); const fs = require('fs');
(async()=>{
  const [riv, W, H, scriptPath, outdir] = process.argv.slice(2);
  const script = JSON.parse(fs.readFileSync(scriptPath)); // {fps, events:[{t, input, value}], duration}
  fs.mkdirSync(outdir, {recursive:true});
  const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', args:['--no-sandbox','--headless=new']});
  const p = await b.newPage();
  await p.setViewport({width:+W, height:+H});
  p.on('console', m=>console.log('console:', m.text()));
  p.on('pageerror', e=>console.log('pageerror:', e.message));
  await p.goto('http://127.0.0.1:8765/render.html');
  console.log('inputs', await p.evaluate((u,W,H)=>window.setup(u,+W,+H), riv, W, H));
  const fps = script.fps || 30, n = Math.round(script.duration * fps);
  const ev = script.events.slice().sort((a,b)=>a.t-b.t); let ei = 0; const log = [];
  for (let f = 0; f < n; f++) {
    const t = f / fps;
    while (ei < ev.length && ev[ei].t <= t + 1e-6) { await p.evaluate((a,v)=>window.input(a,v), ev[ei].input, ev[ei].value); ei++; }
    const url = await p.evaluate(dt=>window.step(dt), f === 0 ? 0 : 1/fps);
    const st = await p.evaluate(()=>window.states()); if (st.length) log.push([t.toFixed(2), st]);
    fs.writeFileSync(`${outdir}/f${String(f).padStart(5,'0')}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
  fs.writeFileSync(`${outdir}/states.json`, JSON.stringify(log));
  await b.close();
})();
