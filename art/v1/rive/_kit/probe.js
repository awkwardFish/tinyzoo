const puppeteer = require('puppeteer-core');
(async()=>{
  const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', args:['--no-sandbox','--headless=new']});
  const p = await b.newPage();
  p.on('console', m=>console.log('console:', m.text()));
  p.on('pageerror', e=>console.log('pageerror:', e.message));
  await p.goto('http://127.0.0.1:8765/probe.html');
  console.log(JSON.stringify(await p.evaluate(u=>window.probe(u), process.argv[2]||'t_min.riv'), null, 1));
  await b.close();
})();
