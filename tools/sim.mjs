// node tools/sim.mjs <giây> [trace]
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] }), p = await b.newPage({ viewport: { width: 320, height: 200 } });
await p.goto('http://localhost:5180/'); await p.waitForFunction(() => window.__g); await p.evaluate(() => window.__g.go('demo')); const r = await p.evaluate((s) => window.__g.sim(s), +process.argv[2]); console.log('thư:', r.n, JSON.stringify(r.H)); if (process.argv[3]) console.log(r.tr.slice(0, 70).join('\n')); await b.close();
