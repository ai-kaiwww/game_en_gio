// Kiểm tra tự động: node tools/shot.mjs <thư mục ảnh> <kịch bản>
import { chromium } from 'playwright-core';
const [out, sc = 'title', time = '0'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); const err = [];
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') err.push(m.text().slice(0, 900)); }); p.on('pageerror', (e) => err.push('PAGE ' + e.stack.slice(0, 600)));
await p.goto('http://localhost:5180/'); const t0 = Date.now(); await p.waitForFunction(() => window.__g, null, { timeout: 40000 }).catch(() => {}); console.log('load ms', Date.now() - t0);
if (await p.evaluate(() => !!window.__g)) {
  await p.evaluate((t) => window.__g.sky.set(+t, true), time); await p.waitForTimeout(1500);
  if (sc === 'title') await p.screenshot({ path: `${out}/title${time}.png` });
  if (sc === 'demo') { await p.evaluate(() => window.__g.go('demo')); for (let i = 0; i < 6; i++) { await p.waitForTimeout(2300); await p.screenshot({ path: `${out}/demo${time}_${i}.png` }); } }
  if (sc === 'pose') { // chụp cận nhân vật theo từng trạng thái
    await p.evaluate(() => { window.__cam = (c, r) => { const f = window.__g.player.fwd; const a = Math.atan2(f.x, f.z) + 2.1; c.position.set(r.x + Math.sin(a) * 3.6, r.y + 0.7, r.z + Math.cos(a) * 3.6); c.up.set(0, 1, 0); c.lookAt(r.x, r.y + 0.15, r.z); c.fov = 50; c.updateProjectionMatrix(); }; });
    await p.screenshot({ path: `${out}/pose_idle.png` }); await p.evaluate(() => window.__g.go('demo')); const seen = {};
    for (let i = 0; i < 160 && Object.keys(seen).length < 7; i++) { const m = await p.evaluate(() => { const q = window.__g.player; return q.mode === 'swing' ? (q.swT < 0.35 ? '' : q.vel.y > 4 ? 'swingUp' : 'swingDown') : q.mode === 'air' && q.air < 0.2 ? '' : q.mode; }); if (m && !seen[m]) { seen[m] = 1; await p.screenshot({ path: `${out}/pose_${m}.png` }); } await p.waitForTimeout(90); }
    console.log(Object.keys(seen).join());
  }
  if (sc === 'wide') { await p.evaluate(() => { window.__cam = (c, r) => { c.position.set(r.x + 16, r.y + 5, r.z + 12); c.up.set(0, 1, 0); c.lookAt(r); c.fov = 45; c.updateProjectionMatrix(); }; }); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/wide.png` }); }
  console.log(JSON.stringify(await p.evaluate(() => window.__g.stats())));
}
console.log(err.slice(0, 6).join('\n---\n') || 'no console errors'); await b.close();
