import '@fontsource/phudu/700.css'; import '@fontsource/phudu/800.css'; import '@fontsource/be-vietnam-pro/500.css'; import '@fontsource/be-vietnam-pro/600.css'; import './style.css';
import * as THREE from 'three';
import { U } from './glsl.js'; import { Sky, TIMES } from './sky.js'; import { City } from './city.js'; import { Water } from './water.js'; import { Hero } from './hero.js'; import { Player } from './player.js'; import { Post } from './post.js'; import { FX } from './fx.js'; import { Sound } from './audio.js'; import { Touch, isTouch } from './touch.js';

const $ = (s) => document.querySelector(s), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;
await new Promise((r) => setTimeout(r, 60));
const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: false, powerPreference: 'high-performance', depth: false });
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.3, 5200); camera.layers.enable(1);
const sky = new Sky(renderer, scene, isTouch), city = new City(scene), water = new Water(scene, isTouch), hero = new Hero(scene), fx = new FX(scene), post = new Post(renderer, isTouch), sound = new Sound();

document.body.classList.toggle('touch', isTouch); const MAXS = Math.min(devicePixelRatio, 1.5), MINS = isTouch ? 0.6 : 0.75; let scale = isTouch ? Math.min(MAXS, 1.2) : MAXS, W = 0, H = 0; const TOP = scale;
function resize() { W = innerWidth; H = innerHeight; renderer.setPixelRatio(scale); renderer.setSize(W, H, false); const w = Math.floor(W * scale), h = Math.floor(H * scale); post.resize(w, h); water.resize(w, h); camera.aspect = W / H; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---------- điều khiển ----------
const keys = new Set(), mouse = { l: false }; let yaw = 0, pitch = -0.08, lookIdle = 9, jumpQ = 0, zipQ = false, drag = false;
function lockMouse() { if (isTouch) return; try { const p = $('#c').requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch {} }
const loa = $('#tieng'), veLoa = () => { loa.classList.toggle('tat', !sound.on); loa.setAttribute('aria-pressed', !sound.on); loa.setAttribute('aria-label', sound.on ? 'Tắt tiếng' : 'Bật tiếng'); loa.title = (sound.on ? 'Tắt tiếng' : 'Bật tiếng') + (isTouch ? '' : ' (M)'); };
const doiTieng = () => { sound.mute(sound.on); veLoa(); say(sound.on ? 'Đã bật tiếng' : 'Đã tắt tiếng'); };
loa.addEventListener('click', () => { doiTieng(); loa.blur(); }); veLoa();
const nextTime = () => { sky.set(sky.index + 1); say(TIMES[sky.index].name); };
const touch = isTouch ? new Touch({ look: (dx, dy) => { if (state === 'demo') return; const k = 2.6 / Math.min(innerWidth, innerHeight); yaw -= dx * k; pitch = clamp(pitch - dy * k * 0.8, -1.35, 1.1); lookIdle = 0; }, jump: () => (jumpQ = 0.14), zip: () => (zipQ = true), pause: () => togglePause(), time: nextTime }) : null;
document.addEventListener('visibilitychange', () => { if (document.hidden) { nho(); sound.c?.suspend(); if (playing() && !paused && state !== 'demo') togglePause(); } else sound.wake(); });
addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (e.code === 'Space') jumpQ = 0.14; if (e.code === 'KeyE') zipQ = true; if (e.code === 'KeyT') nextTime(); if (e.code === 'KeyM') doiTieng(); if (e.code === 'KeyR' && playing()) respawn(); if (e.code === 'Escape' && !document.pointerLockElement) togglePause(); if (e.code === 'KeyP') togglePause(); });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); mouse.l = false; }); addEventListener('contextmenu', (e) => e.preventDefault());
$('#c').addEventListener('mousedown', (e) => { if (isTouch || !playing() || state === 'demo') return; if (!document.pointerLockElement) { lockMouse(); } drag = true; if (e.button === 0) { mouse.l = true; jumpQ = 0.14; } if (e.button === 2) zipQ = true; });
addEventListener('mouseup', (e) => { drag = false; if (e.button === 0) mouse.l = false; });
addEventListener('mousemove', (e) => { if (!playing() || state === 'demo' || (!document.pointerLockElement && !drag)) return; yaw -= e.movementX * 0.0023; pitch = clamp(pitch - e.movementY * 0.002, -1.35, 1.1); lookIdle = 0; });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && playing() && state !== 'demo' && !paused) togglePause(); });

// ---------- trạng thái ----------
let state = 'title', paused = false, clock = 0, letters = 0, mailT = 0, gate = null, flash = 0, shake = 0; const NEED = 10, playing = () => state === 'mail' || state === 'free' || state === 'demo';
const player = new Player(city.col, (n, x) => { sound.sfx(n, x); if (n === 'release' && x) hero.trick(); if (n === 'jump') { if (Math.random() < 0.35) hero.trick(); } if (n === 'land') shake = Math.min(0.5, (x || 0) * 0.012); if (n === 'splash') { shake = 0.4; say('Gió đỡ!'); } });
player.floats = city.floats;
const start = (() => { let b = null, s = -1e9; for (const r of city.roofs) { if (!r.flat || r.r < 150) continue; const h = city.col.ray(r.x, 400, r.z, 0, -1, 0, 390), v = (h ? h.y : 0) - Math.abs(r.r - 260) * 0.5; if (v > s) { s = v; b = r; } } return b; })();
function respawn() { // đứng ở mép sân thượng, nhìn về Tháp Hải Đăng
  const dx = -Math.cos(start.a), dz = -Math.sin(start.a), sx = Math.sin(start.a), sz = -Math.cos(start.a), k = start.hz - 0.2, q = -start.hx * 0.45, x = start.x + dx * k + sx * q, z = start.z + dz * k + sz * q; player.spawn(x, 0, z, dx, dz); let y = -1e9; for (const c of city.col.near(x, z, 2)) { const ex = x - c.cx, ez = z - c.cz, v = player.col.constructor.roofY(c, ex * c.ux + ez * c.uz, ex * c.vx + ez * c.vz); if (v > y) y = v; } player.pos.y = player.prev.y = y + 0.95; yaw = Math.atan2(dx, dz); pitch = -0.12; hero.ribbons.forEach((r) => r.reset()); camPos.set(x - dx * 6, y + 4, z - dz * 6); }
const camPos = V(), camVel = V(), camWant = V(), camS = V(); let fov = 62, roll = 0, squeeze = 0; // squeeze: bị tường ép thì camera né ra và nhìn về Én
function say(t) { const e = $('#say'); e.textContent = t; e.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => e.classList.remove('on'), 1500); }
function nextGate() { // chọn chỗ thoáng, cách 170–300 m, ưu tiên phía trước
  let best = null, bs = -1e9; const f = V(Math.sin(yaw), 0, Math.cos(yaw)); for (let i = 0; i < 260; i++) { const a = Math.random() * 6.283, d = 170 + Math.random() * 130, p = V(player.pos.x + Math.sin(a) * d, 26 + Math.random() * 58, player.pos.z + Math.cos(a) * d), R = Math.hypot(p.x, p.z); if (R > 690 || R < 72) continue; const cl = city.col.clearance(p.x, p.y, p.z, 16); if (cl < 8.5) continue; const s = V(Math.sin(a), 0, Math.cos(a)).dot(f) * 5 + cl * 0.3 + Math.random() * 3 - (R / 700) * 4; if (s > bs) { bs = s; best = p; } } gate = best || V(0, 120, 100); fx.setGate(gate); }
// Mời ghé kênh: hai link lúc vào chơi, hai link nữa sau NGHI giây chơi thật. Trình duyệt chỉ cho mở tab khi người chơi vừa bấm,
// mỗi lần bấm một tab, nên mỗi nút mở một link. Nhớ theo tab: tải lại hoặc bấm Quay lại không bị mời lại từ đầu.
const KENH = ['https://www.youtube.com/@kaiwin9931?sub_confirmation=1', 'https://vt.tiktok.com/ZSteaGeP7/'], NGHI = 120;
let ghe = 0, choi = 0; try { ghe = +sessionStorage.getItem('engio.ghe') || 0; choi = +sessionStorage.getItem('engio.choi') || 0; } catch {}
function nho() { try { sessionStorage.setItem('engio.ghe', ghe); sessionStorage.setItem('engio.choi', choi); } catch {} }
const conKenh = () => ghe < (choi >= NGHI ? 4 : 2);
function moKenh() { if (!conKenh()) return false; const url = KENH[ghe++ % 2]; nho(); const w = window.open(url, '_blank'); if (!w) return false; try { w.opener = null; } catch {} return true; }
const full = () => { if (isTouch && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {}); };
function go(m, cho = false) { // cho: vừa mở tab mới, vào game ở trạng thái dừng để chờ người chơi quay lại
  if (m === 'resume') return togglePause(); $('#end').hidden = $('#pause').hidden = true; paused = false; if (m === 'title') { state = 'title'; gate = null; fx.setGate(null); $('#title').hidden = false; $('#hud').hidden = true; touch?.show(false); respawn(); return; }
  sound.start(); state = m; $('#title').hidden = true; $('#hud').hidden = false; touch?.show(true, m === 'demo'); if (!cho) full(); document.activeElement?.blur(); letters = 0; mailT = 0; respawn(); const mail = m !== 'free'; $('#seals').innerHTML = mail ? '<i></i>'.repeat(NEED) : ''; $('#time').textContent = ''; if (mail) { nextGate(); say(m === 'demo' ? 'Én tự bay' : 'Giao đủ 10 lá thư'); if (m === 'demo') { demoT = 0; $('#time').innerHTML = '<small>Én tự bay. ' + (isTouch ? 'Chạm nút dừng' : 'Bấm Esc') + ' để tự chơi</small>'; } } else { gate = null; fx.setGate(null); say('Vân Cảng là của bạn'); }
  if (cho) togglePause(); else if (m !== 'demo') { lockMouse(); }
}
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { const m = b.dataset.go, mo = m !== 'title' && moKenh(); if (!mo || m !== 'resume') go(m, mo); }));
function togglePause() { if (!playing()) return; paused = !paused; $('#pause').hidden = !paused; $('#pause p').hidden = !conKenh(); if (!paused) full(); keys.clear(); mouse.l = false; touch?.show(!paused, state === 'demo'); if (paused) document.exitPointerLock?.(); else if (state !== 'demo') { lockMouse(); } }
const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
function deliver() {
  fx.celebrate(gate); sound.sfx('deliver'); flash = 1; $('#seals').children[letters]?.classList.add('on'); letters++; if (letters < NEED) { say(['Thư tới nơi!', 'Nhanh như gió!', 'Đèn sáng rồi!', 'Đẹp lắm!'][letters % 4]); nextGate(); return; }
  if (state === 'demo') { letters = 0; for (const e of $('#seals').children) e.classList.remove('on'); nextGate(); return; } gate = null; fx.setGate(null); const best = +(localStorage.getItem('engio.best') || 1e9), nb = mailT < best; if (nb) localStorage.setItem('engio.best', mailT); const rk = mailT < 95 ? 'Én chúa' : mailT < 140 ? 'Én lành nghề' : 'Én tập sự'; $('#end h2').textContent = rk; $('#end p').textContent = `10 lá thư trong ${fmt(mailT)}\n${nb ? 'Kỷ lục mới của bạn!' : 'Kỷ lục: ' + fmt(best)}`; state = 'end'; $('#end').hidden = false; $('#hud').hidden = true; touch?.show(false); document.exitPointerLock?.();
}

// ---------- phi công tự động ----------
const NOTOUCH = { x: 0, y: 0, mag: 0, swing: false, glide: false, dive: false }; let demoT = 0; const bot = { swing: false, glide: false, yaw: 0, t: 0, jump: false, stuck: 0 };
function pilot(dt) {
  const p = player.pos, v = player.vel, d = gate.clone().sub(p), dist = Math.hypot(d.x, d.z), want = Math.atan2(d.x, d.z); bot.t -= dt; bot.jump = false; const clear = (a, y = 0) => { const h = city.col.ray(p.x, p.y, p.z, Math.sin(a) * Math.cos(y), Math.sin(y), Math.cos(a) * Math.cos(y), 80); return h ? h.t : 80; };
  if (bot.t < 0) { bot.t = 0.1; let ba = want, bs = -1e9; for (const o of [0, 0.2, -0.2, 0.42, -0.42, 0.7, -0.7, 1, -1, 1.4, -1.4]) { const c = Math.min(clear(want + o), clear(want + o + 0.09), clear(want + o - 0.09)), s = Math.min(c, Math.min(dist, 72)) - Math.abs(o) * 24 - Math.abs(Math.atan2(Math.sin(want + o - bot.yaw), Math.cos(want + o - bot.yaw))) * 8; if (s > bs) { bs = s; ba = want + o; } } bot.yaw = ba; }
  const m = player.mode, above = p.y - gate.y, sp = v.length(), hs = Math.hypot(v.x, v.z), W = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const near = dist < 85 && above > -6 && above < 30 + dist * 0.6 && clear(want, Math.atan2(d.y, dist)) > Math.min(dist, 78) - 5, slip = hs > 6 ? clamp(W(want - Math.atan2(v.x, v.z)), -0.9, 0.9) : 0;
  const ty = near ? want + slip * 0.8 : bot.yaw; yaw += W(ty - yaw) * (1 - Math.exp(-(near ? 7 : 3.8) * dt)); const tp = m === 'glide' ? clamp(Math.atan2(d.y, dist) * 1.15 - 0.1, -0.95, 0.3) : clamp(-0.1 + Math.atan2(d.y, dist) * 0.25, -0.35, 0.2); pitch += (tp - pitch) * (1 - Math.exp(-(near ? 6 : 2.5) * dt)); lookIdle = 0;
  if (m === 'ground') { bot.jump = (bot.stuck += dt) > 0.45; if (bot.jump) bot.stuck = 0; bot.swing = bot.glide = bot.dive = false; return; } bot.stuck = 0;
  const past85 = Math.abs(W(want - Math.atan2(v.x, v.z))) > 1.7; // vượt quá cổng thì đu vòng lại thay vì lượn
  bot.glide = near && !past85 && sp > 15 && p.y > 9 && m !== 'swing'; bot.dive = m === 'air' && !bot.glide && above > 55 && p.y > 60 && clear(Math.atan2(v.x, v.z), -0.5) > 30;
  if (m === 'air') bot.swing = !bot.glide && !bot.dive && (v.y < -4 || (p.y < 26 && v.y < 6)); else if (m === 'swing') { const pa = (p.x - player.pivot.x) * v.x + (p.z - player.pivot.z) * v.z; if ((near && !past85 && player.swT > 0.35 && sp > 22) || (pa > 0 && v.y > Math.max(11, sp * (above < -10 ? 0.62 : 0.42)))) bot.swing = false; } else if (m === 'glide') bot.swing = false; else if (m === 'wall') bot.jump = player.wallT > 0.6;
}

// ---------- camera ----------
function moveCam(dt, pos) {
  const v = player.vel, sp = v.length(); lookIdle += dt;
  if (state !== 'demo' && lookIdle > 1.1 && Math.hypot(v.x, v.z) > 7) { const t = Math.atan2(v.x, v.z), d = Math.atan2(Math.sin(t - yaw), Math.cos(t - yaw)), k = 1 - Math.exp(-1.7 * dt * Math.min(1, lookIdle - 1.1)); if (Math.abs(d) < 2.4) yaw += d * k; pitch += (clamp(v.y * 0.006 - 0.12, -0.5, 0.15) - pitch) * k * 0.8; }
  const dir = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), dist = 5.2 + Math.min(2.6, sp * 0.05) + (player.mode === 'glide' ? 1.6 : 0), f = V().copy(pos).add(V(0, 1.15, 0)), want = f.clone().addScaledVector(dir, -dist); camVel.copy(v).multiplyScalar(-0.022); want.add(camVel);
  const d = want.clone().sub(f), L = d.length(); d.divideScalar(L); const h = city.col.ray(f.x, f.y, f.z, d.x, d.y, d.z, L + 0.5); let sq = 0; if (h) { want.copy(f).addScaledVector(d, Math.max(0.9, h.t - 0.5)); sq = 1 - clamp((h.t - 1) / 4.5, 0, 1); const o = V(h.nx, h.ny, h.nz).multiplyScalar(4.6 * sq); o.y += 1.6 * sq; const l = o.length(); if (l > 0.05) { o.divideScalar(l); const k = city.col.ray(want.x, want.y, want.z, o.x, o.y, o.z, l + 0.6); want.addScaledVector(o, k ? Math.max(0, k.t - 0.6) : l); } } squeeze += (sq - squeeze) * (1 - Math.exp(-9 * dt)); if (want.y < 1) want.y = 1; 
  // Bám đích đang di chuyển bằng nghiệm chính xác: độ trễ không đổi theo thời gian khung, nên Én không giật trên màn hình khi khung hình dao động.
  const lam = h ? 57 : 19.5; camS.copy(want).sub(camWant); if (camS.length() > 14) camS.set(0, 0, 0); camPos.sub(want).add(camS); camS.divideScalar(lam * Math.max(dt, 1e-4)); camPos.add(camS).multiplyScalar(Math.exp(-lam * dt)).add(want).sub(camS); camWant.copy(want); if (camPos.distanceTo(want) > 14) camPos.copy(want);
  camera.position.copy(camPos); shake *= Math.exp(-7 * dt); if (shake > 0.004) camera.position.add(V((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake)); if (squeeze > 0.02) dir.lerp(f.clone().sub(camPos).normalize(), Math.min(1, squeeze * 1.3)).normalize(); camera.up.set(0, 1, 0); camera.lookAt(camera.position.x + dir.x, camera.position.y + dir.y, camera.position.z + dir.z);
  const sd = V(-Math.cos(yaw), 0, Math.sin(yaw)); let tr = 0; if (player.mode === 'swing') tr = clamp(player.anchor.clone().sub(pos).dot(sd) * -0.0034, -0.13, 0.13); else if (player.mode === 'glide') tr = player.bank * 0.17; roll += (tr - roll) * (1 - Math.exp(-4 * dt)); camera.rotateZ(roll); fov += (62 + clamp((sp - 14) * 0.42, 0, 20) - fov) * (1 - Math.exp(-4 * dt)); camera.fov = W < H ? Math.min(98, fov * 1.17) : fov; camera.updateProjectionMatrix(); // màn dọc: mở rộng góc nhìn
}
function titleCam(t) { const a = Math.atan2(player.fwd.x, player.fwd.z) + 2.62 + Math.sin(t * 0.13) * 0.24, p = player.pos, r = 4.3; camera.position.set(p.x + Math.sin(a) * r, p.y + 0.55 + Math.sin(t * 0.2) * 0.15, p.z + Math.cos(a) * r); camera.up.set(0, 1, 0); camera.lookAt(p.x, p.y + (W < H ? -0.75 : 0.42), p.z); if (W >= H) camera.rotateY(0.3); fov = 50; camera.fov = fov; camera.updateProjectionMatrix(); camPos.copy(camera.position); }

// ---------- vòng lặp ----------
const mk = $('#mark'), spd = $('#speed b'), tm = $('#time'), rp = V(), pr = V(); let acc = 0, last = performance.now(), dtS = 1 / 60, chuT = 0;
const chu = (e, t) => { if (e.textContent !== t) e.textContent = t; };
function hud(dt) {
  const viet = (chuT -= dt) < 0; if (viet) { chuT = 0.09; chu(spd, String(Math.round(player.vel.length() * 3.6))); if (state === 'mail') chu(tm, fmt(mailT)); } if (!gate) { mk.style.display = 'none'; return; } pr.copy(gate).project(camera); const beh = pr.z > 1; let x = pr.x, y = pr.y; if (beh) { x = -x; y = -1; } const m = Math.max(Math.abs(x) / 0.92, Math.abs(y) / 0.84); if (m > 1 || beh) { x /= m || 1; y /= m || 1; } const d = gate.distanceTo(player.pos); mk.style.display = d < 26 ? 'none' : ''; mk.style.transform = `translate(${((x + 1) / 2) * W}px,${((1 - y) / 2) * H}px)`; if (viet) chu(mk.lastElementChild, Math.round(d) + ' m');
}
function frame(now) {
  requestAnimationFrame(frame); const gap = now - last; last = now; if (paused) return; let dt = Math.min(0.05, gap / 1000); if (gap < 250) fAvg += (gap - fAvg) * 0.05; dtS += (dt - dtS) * 0.15; if (Math.abs(dt - dtS) < dtS * 0.35) dt = dtS; // lọc rung nhịp nhỏ, khựng thật thì giữ nguyên
  if (window.__slow) dt *= window.__slow; clock += dt; U.uTime.value = clock; sky.update(dt); city.update(clock, camera.position);
  if (playing()) {
    if (state !== 'demo' && choi < NGHI && (choi += dt) >= NGHI) { ghe = Math.max(ghe, 2); nho(); togglePause(); return; }
    if (state === 'mail') mailT += dt; if (state === 'demo') { pilot(dt); demoT += dt; if (demoT > 32) { demoT = 0; sky.set(sky.index + 1); say(TIMES[sky.index].name); } } jumpQ -= dt; const T = touch || NOTOUCH, hold = keys.has('Space') || mouse.l || T.swing, demo = state === 'demo', inp = { x: T.x + (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0), y: T.y + (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0), jump: jumpQ > 0, swing: hold, glide: keys.has('ShiftLeft') || keys.has('ShiftRight') || T.glide, sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || T.glide || T.mag > 0.92, dive: keys.has('KeyC') || T.dive, camDir: V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)) }; if (demo) Object.assign(inp, { x: 0, y: 1, jump: bot.jump, swing: bot.swing, glide: bot.glide, sprint: true, dive: bot.dive });
    if (zipQ) { zipQ = false; if (!player.zip(camera.position, inp.camDir)) say('Ngoài tầm dây'); } acc += dt; const h = 1 / 120; while (acc >= h) { player.step(h, inp); if (inp.jump) { inp.jump = false; jumpQ = 0; } acc -= h; if (gate && player.pos.distanceTo(gate) < 11) deliver(); } rp.copy(player.prev).lerp(player.pos, acc / h);
  } else { const idle = { x: 0, y: 0, camDir: V(Math.sin(yaw), 0, Math.cos(yaw)) }; for (let i = 0; i < 2; i++) player.step(1 / 120, idle); rp.copy(player.pos); }
  hero.update(dt, { pos: rp, vel: player.vel, fwd: player.fwd, mode: player.mode, anchor: player.anchor, ropeTo: player.ropeTo, ropeT: player.ropeT, hand: player.hand, wallN: player.wallN, bank: player.bank, dive: player.dive }); if (state === 'title') titleCam(clock); else moveCam(dt, rp); if (window.__cam) window.__cam(camera, rp);
  camera.updateMatrixWorld(); fx.update(dt, clock, player.vel, camera, city.col, rp); sound.update(playing() ? player.vel.length() : 0); if (playing()) hud(dt); flash *= Math.exp(-3.2 * dt); renderer.info.reset(); water.render(renderer, scene, camera); post.render(scene, camera, { speed: clamp((player.vel.length() - 30) / 30, 0, 1) * (playing() ? 1 : 0), flash });
  chinhNet(dt);
}
// Tự chỉnh độ nét để giữ mượt. Chậm thì giảm theo mức quá tải; giảm hết cỡ mà không nhanh hơn nghĩa là máy đang khoá nhịp (tiết kiệm pin 30 Hz,
// màn 50 Hz) nên trả lại độ nét. Ổn định một lúc thì thử nét hơn, thử hụt thì nhớ mức đó làm trần.
let fAvg = 16.7, frames = 0, cham = 0, deu = 0, tran = TOP, goc = null, thu = 0, khoa = 0;
function datNet(s) { scale = s; frames = cham = deu = 0; fAvg = 16.7; water.every = isTouch || s < TOP * 0.8 ? 2 : 1; resize(); }
function chinhNet(dt) {
  if (document.hidden || ++frames < 60) return; if (fAvg > 18.6) { cham += dt; deu = 0; } else { deu += dt; cham = 0; }
  if (deu > 3) goc = null; if (deu > 5) thu = 0;
  if (cham > 0.8 && clock > khoa) {
    if (thu) { tran = thu; thu = 0; datNet(tran); return; } goc ||= { s: scale, f: fAvg };
    if (scale > MINS) datNet(Math.max(MINS, Math.min(scale - 0.1, scale * Math.sqrt(16 / fAvg)))); else { if (fAvg > goc.f * 0.93) datNet(goc.s); goc = null; khoa = clock + 300; }
  } else if (deu > 8 && scale < tran) { const s = Math.min(tran, scale + 0.12); thu = scale; datNet(s); }
}
function khoiDong() { // vẽ thử mọi thứ, kể cả thứ đang ẩn, trong lúc còn màn chờ: shader và dữ liệu lên GPU trước, vào chơi không khựng
  sound.prep(); titleCam(0); camera.updateMatrixWorld(); const L = []; scene.traverse((o) => { L.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); water.n = 0; water.render(renderer, scene, camera); post.warm(); post.render(scene, camera, { speed: 0, flash: 0 }); for (const [o, v, f] of L) { o.visible = v; o.frustumCulled = f; }
}
window.__g = { touch, water, post, sound, scene, sim(sec) { // mô phỏng nhanh không vẽ, dùng để chỉnh phi công tự động
  const H = {}, tr = []; let n = 0, k = 0; for (let t = 0; t < sec; t += 1 / 60) { pilot(1 / 60); const inp = { x: 0, y: 1, jump: bot.jump, swing: bot.swing, glide: bot.glide, sprint: true, dive: bot.dive, camDir: V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)) }; for (let i = 0; i < 2; i++) { player.step(1 / 120, inp); inp.jump = false; } H[player.mode] = (H[player.mode] || 0) + 1; if (player.pos.distanceTo(gate) < 11) { n++; nextGate(); } if (k++ % 45 === 0) tr.push([+t.toFixed(1), player.mode, Math.round(player.pos.distanceTo(gate)), Math.round(player.pos.y - gate.y), Math.round(player.pos.y), Math.round(player.vel.length())].join(' ')); }
  for (const q in H) H[q] = +(H[q] / 60).toFixed(1); return { n, H, tr }; }, gate: () => gate, player, sky, city, camera, renderer, go, bot, stats: () => ({ fps: +(1000 / fAvg).toFixed(1), scale, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, cityTris: city.tris, state, mode: player.mode, pos: player.pos.toArray().map((v) => +v.toFixed(1)), speed: +player.vel.length().toFixed(1), letters }) };
respawn(); requestAnimationFrame((t) => { last = t; khoiDong(); frame(t); $('#title').hidden = false; $('#load').classList.add('off'); if (new URLSearchParams(location.search).has('demo')) setTimeout(() => state === 'title' && go('demo'), 2600); });
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => sound.wake());
