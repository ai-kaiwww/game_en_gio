// Thử luồng mời ghé kênh với trình chặn popup thật của Chrome (YouTube/TikTok được giả lập): node tools/kenh.mjs [url]
import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://localhost:5180/', ok = (n, v, x = '') => console.log(v ? 'PASS' : 'FAIL', n, x);
async function mo(ten, { cham, truoc } = {}, chay) {
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'], ignoreDefaultArgs: ['--disable-popup-blocking'] });
  try {
    const c = await b.newContext(cham ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } }), p = await c.newPage(), link = [], err = []; p.on('pageerror', (e) => err.push(e.message));
    await c.route(/youtube\.com|tiktok\.com/, (r) => { if (r.request().isNavigationRequest()) link.push(r.request().url().includes('sub_confirmation=1') && r.request().url().includes('@kaiwin9931') ? 'YT' : r.request().url().endsWith('/ZSteaGeP7/') ? 'TT' : '?'); return r.fulfill({ contentType: 'text/html', body: 'x' }); });
    if (truoc) await p.addInitScript(truoc);
    const cho = async () => { await p.waitForFunction(() => window.__g && !document.querySelector('#title').hidden, null, { timeout: 30000 }); await p.waitForTimeout(1200); };
    const bam = async (s) => { await p.bringToFront(); await (cham ? p.tap(s) : p.click(s)); await p.waitForTimeout(700); }, dung = () => p.isVisible('#pause'), loi = () => p.isVisible('#pause p');
    await p.goto(url); await cho(); await chay({ p, link, bam, dung, loi, cho, ok: (n, v, x) => ok(`[${ten}] ${n}`, v, x) }); ok(`[${ten}] không lỗi`, !err.length, err.join(' | '));
  } catch (e) { ok(`[${ten}] chạy hết`, false, e.message.slice(0, 200)); } finally { await b.close(); }
}
const luong = async ({ p, link, bam, dung, loi, ok }) => {
  const R = '#pause [data-go=resume]'; ok('vừa vào chưa bấm thì chưa mở gì', !link.length); await bam('#title [data-go=free]'); ok('bấm vào chơi mở YouTube, game dừng chờ', link.join() === 'YT' && (await dung()) && (await loi()), link.join());
  await bam(R); ok('bấm Bay tiếp mở TikTok, vẫn dừng', link.join() === 'YT,TT' && (await dung()), link.join()); await bam(R); ok('bấm lần nữa vào chơi, không mở thêm', link.length === 2 && !(await dung()), link.join());
  await p.waitForSelector('#pause', { state: 'visible', timeout: 15000 }); ok('đủ 2 phút tự dừng và mời', await loi()); await bam(R); await bam(R); ok('mở lại YouTube rồi TikTok', link.join() === 'YT,TT,YT,TT' && (await dung()), link.join());
  await bam(R); ok('chơi tiếp', !(await dung())); await p.waitForTimeout(2500); ok('không mời thêm nữa', link.length === 4 && !(await dung())); await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP' }))); await p.waitForTimeout(200); ok('dừng thường không còn lời mời', !(await loi()));
};
const gan2p = () => { if (!sessionStorage.getItem('engio.choi')) sessionStorage.setItem('engio.choi', 116); };
await Promise.all([
  mo('máy tính', { truoc: gan2p }, luong), mo('điện thoại', { cham: true, truoc: gan2p }, luong),
  mo('trình duyệt trong app', { cham: true, truoc: () => { window.open = (u) => { location.href = u; return null; }; } }, async ({ p, link, bam, dung, cho, ok }) => { for (let i = 0; i < 2; i++) { await bam('#title [data-go=free]').catch(() => {}); await p.goBack(); await cho(); } await bam('#title [data-go=free]'); ok('mở đè lên game cũng không bị lặp mãi', link.join() === 'YT,TT' && !(await dung()), link.join()); }),
  mo('bị chặn popup', { truoc: () => { window.open = () => null; } }, async ({ bam, dung, ok }) => { await bam('#title [data-go=free]'); ok('vẫn vào chơi bình thường', !(await dung())); }),
]);
