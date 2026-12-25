import * as THREE from 'three';
import { Colliders } from './colliders.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), FOOT = 0.93, RAD = 0.55, UP = V(0, 1, 0);

export class Player {
  constructor(col, on) { this.col = col; this.on = on; this.pos = V(); this.prev = V(); this.vel = V(); this.fwd = V(0, 0, 1); this.mode = 'air'; this.anchor = V(); this.pivot = V(); this.ropeTo = null; this.ropeT = 99; this.hand = -1; this.wallN = V(); this.bank = 0; this.air = 0; this.cool = 0; this.wallT = 0; this.combo = 0; this.tmp = []; }
  spawn(x, y, z, fx, fz) { this.pos.set(x, y, z); this.prev.copy(this.pos); this.vel.set(0, 0, 0); this.fwd.set(fx, 0, fz).normalize(); this.mode = 'air'; this.ropeTo = null; this.dive = false; }

  // Tìm điểm móc: quét quạt tia phía trước, ưu tiên điểm cao, cách vừa phải, luân phiên trái/phải
  findAnchor(dir) {
    const base = Math.atan2(dir.x, dir.z); let best = null, bs = -1e9; const o = this.pos;
    for (const yaw of [14, 27, 40, 55, 72]) for (const sg of [1, -1]) for (const pit of [30, 44, 58]) {
      const a = base + (sg * yaw * Math.PI) / 180, p = (pit * Math.PI) / 180, dx = Math.sin(a) * Math.cos(p), dy = Math.sin(p), dz = Math.cos(a) * Math.cos(p), h = this.col.ray(o.x, o.y + 1, o.z, dx, dy, dz, 105);
      if (!h || h.t < 12 || Math.abs(h.ny) > 0.5) continue; const up = h.y - o.y; if (up < 9) continue;
      const s = -Math.abs(h.t - 46) * 0.7 - Math.abs(up - 32) * 0.6 - Math.abs(yaw - 32) * 0.35 + (sg === -this.hand ? 0 : 9) + Math.random() * 2; if (s > bs) { bs = s; best = { h, sg }; }
    }
    for (const l of this.floats || []) { // đèn trời: chỉ dùng khi không có tường tốt hơn
      const dx = l.x - o.x, dz = l.z - o.z, up = l.y - 1.7 - o.y; if (up < 9 || up > 75) continue; const h2 = Math.hypot(dx, dz); if (h2 > 85 || h2 < 8) continue; const fd = (dx * dir.x + dz * dir.z) / h2; if (fd < 0.35) continue;
      const t = Math.hypot(h2, up), s = -Math.abs(t - 46) * 0.7 - Math.abs(up - 32) * 0.6 - (1 - fd) * 30 - 14; if (s > bs && !this.col.ray(o.x, o.y + 1, o.z, dx / t, up / t, dz / t, t - 2)) { bs = s; best = { h: { x: l.x, y: l.y - 1.7, z: l.z, t }, sg: dx * dir.z - dz * dir.x > 0 ? 1 : -1 }; }
    }
    return best;
  }
  startSwing(dir) {
    const f = this.findAnchor(dir); if (!f) return false; const { h, sg } = f; this.anchor.set(h.x, h.y, h.z); this.hand = sg; // sg>0: lệch trái
    const d = this.anchor.clone().sub(this.pos), side = V().crossVectors(UP, dir).normalize(), lat = d.dot(side), fd = Math.max(8, d.dot(dir));
    // Trục đu được kéo về giữa kênh để không đập vào tường
    this.pivot.copy(this.pos).addScaledVector(dir, Math.min(fd, 30)).addScaledVector(side, lat * 0.3); this.pivot.y = this.anchor.y;
    this.len = this.pivot.distanceTo(this.pos); this.mode = 'swing'; this.ropeTo = this.anchor; this.ropeT = 0; this.swT = 0; this.dive = false; if (this.vel.y < 0) { const s = -this.vel.y * 0.28; this.vel.addScaledVector(dir, s); }
    this.on('cast'); return true;
  }
  release(boost) {
    if (this.mode !== 'swing') return; this.mode = 'air'; this.ropeTo = null; this.cool = 0.16; const rising = this.vel.y > 2; if (boost && rising) { this.vel.y += 6; const h = Math.hypot(this.vel.x, this.vel.z) || 1; this.vel.x += (this.vel.x / h) * 3.5; this.vel.z += (this.vel.z / h) * 3.5; } this.on('release', rising && this.vel.length() > 24);
  }
  zip(cam, dir) {
    // ngắm lệch vẫn bắt được: dò thêm vài tia quanh tâm nhìn
    let h = null; const a0 = Math.atan2(dir.x, dir.z), p0 = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
    for (const [a, q] of [[0, 0], [0.07, 0], [-0.07, 0], [0, 0.07], [0, -0.07], [0.16, 0], [-0.16, 0], [0.16, -0.12], [-0.16, -0.12], [0.3, -0.05], [-0.3, -0.05], [0.45, -0.1], [-0.45, -0.1]]) { h = this.col.ray(cam.x, cam.y, cam.z, Math.sin(a0 + a) * Math.cos(p0 + q), Math.sin(p0 + q), Math.cos(a0 + a) * Math.cos(p0 + q), 175); if (h && h.t > 16 && Math.hypot(h.x - this.pos.x, h.y - this.pos.y, h.z - this.pos.z) > 10) break; h = null; }
    if (!h) return false; const t = V(h.x + h.nx * 0.8, h.y, h.z + h.nz * 0.8), top = h.c.roof ? h.c.roof.y0 + h.c.roof.H : h.c.y1; if (top - h.y < 14) t.y = top + 1.4; else t.y += 1; if (t.distanceTo(this.pos) > 185) return false;
    this.zipTo = t; this.mode = 'zip'; this.zipT = 0; this.ropeTo = this.zipTo; this.ropeT = 0; this.dive = false; this.on('cast'); return true;
  }
  step(dt, inp) {
    this.prev.copy(this.pos); this.ropeT += dt; this.cool -= dt; const v = this.vel, p = this.pos, cf = inp.camDir, f = V(cf.x, 0, cf.z).normalize(), r = V().crossVectors(f, UP), mv = V().addScaledVector(f, inp.y).addScaledVector(r, inp.x), has = mv.lengthSq() > 0.01; if (has) mv.normalize();
    const hs = Math.hypot(v.x, v.z), hd = hs > 4 ? V(v.x / hs, 0, v.z / hs) : f.clone(); const want = has ? hd.clone().multiplyScalar(0.55).add(mv).normalize() : hd;
    if (this.mode === 'ground') {
      const tgt = has ? (inp.sprint ? 21 : 13) : 0, a = has ? 70 : 60; const dx = mv.x * tgt - v.x, dz = mv.z * tgt - v.z, l = Math.hypot(dx, dz) || 1, s = Math.min(l, a * dt); v.x += (dx / l) * s; v.z += (dz / l) * s; v.y = -3; if (inp.jump) { v.y = 17; if (has) v.addScaledVector(mv, 5); this.mode = 'air'; this.air = 0; this.cool = 0.32; this.on('jump'); }
      if (hs > 0.6) this.fwd.lerp(hd, 1 - Math.exp(-14 * dt)).normalize();
    } else if (this.mode === 'swing') {
      this.swT += dt; v.y -= 27 * dt; const minY = 7.5, need = this.pivot.y - minY; const tl = Math.min(this.len, Math.max(12, need), this.swT < 0.8 ? this.len - 7 * dt : this.len); this.len += Math.max(tl - this.len, -20 * dt);
      const d = p.clone().sub(this.pivot), L = d.length(), n = d.clone().divideScalar(L); // lái + bơm lực theo tiếp tuyến
      const steer = want.clone().addScaledVector(n, -want.dot(n)); if (steer.lengthSq() > 0.01) v.addScaledVector(steer.normalize(), (has ? 17 : 9) * dt); v.multiplyScalar(1 - 0.045 * dt);
      p.addScaledVector(v, dt); d.copy(p).sub(this.pivot); const l2 = d.length(); if (l2 > this.len) { n.copy(d).divideScalar(l2); p.copy(this.pivot).addScaledVector(n, this.len); const o = v.dot(n); if (o > 0) { const sp = v.length(); v.addScaledVector(n, -o); const ns = v.length(); if (ns > 0.1) v.multiplyScalar(Math.min(sp, ns * 1.03) / ns); } }
      const sp = v.length(); if (sp > 66) v.multiplyScalar(66 / sp); this.fwd.lerp(hd, 1 - Math.exp(-7 * dt)).normalize();
      const past = (p.x - this.pivot.x) * hd.x + (p.z - this.pivot.z) * hd.z; if (!inp.swing) this.release(true); else if ((past > 0 && v.y > 0 && past / this.len > 0.74) || this.swT > 4.5 || (past > 4 && v.y < -1)) this.release(true);
      this.collide(false); return;
    } else if (this.mode === 'zip') {
      this.zipT += dt; const d = this.zipTo.clone().sub(p), l = d.length(); if (l < 3.2 || this.zipT > 2.6) { this.mode = 'air'; this.ropeTo = null; v.multiplyScalar(0.42); v.y = Math.max(v.y, 11); this.cool = 0.2; this.on('release', false); } else { d.divideScalar(l); v.lerp(d.multiplyScalar(66), 1 - Math.exp(-8 * dt)); } if (inp.jump) { this.mode = 'air'; this.ropeTo = null; v.y += 9; this.on('release', true); } this.fwd.lerp(hd, 1 - Math.exp(-9 * dt)).normalize();
    } else if (this.mode === 'glide') {
      let s = v.length(); const g = cf.clone(); g.y = THREE.MathUtils.clamp(g.y + 0.1, -0.85, 0.45); if (has) g.addScaledVector(r, inp.x * 0.7); g.normalize(); s += (-g.y * 24 - 0.0048 * s * s + 1.2) * dt; s = THREE.MathUtils.clamp(s, 9, 70); const t = g.clone().multiplyScalar(s); if (s < 17) t.y -= (17 - s) * 1.3; const cr = v.x * g.z - v.z * g.x; this.bank += (THREE.MathUtils.clamp((cr / (s || 1)) * 3, -1, 1) - this.bank) * (1 - Math.exp(-5 * dt)); v.lerp(t, 1 - Math.exp(-2.4 * dt)); this.fwd.lerp(hd, 1 - Math.exp(-8 * dt)).normalize(); if (!inp.glide) { this.mode = 'air'; this.on('fold'); } if (inp.swing && this.cool < 0) { if (!this.startSwing(want)) this.cool = 0.2; }
    } else if (this.mode === 'wall') {
      this.wallT += dt; v.addScaledVector(this.wallN, -v.dot(this.wallN)); v.y -= 11 * dt; v.addScaledVector(this.wallN, -2); const h = this.col.ray(p.x, p.y, p.z, -this.wallN.x, 0, -this.wallN.z, 2.2); if (inp.jump) { v.addScaledVector(this.wallN, 15); v.y = Math.max(v.y, 4) + 12; this.mode = 'air'; this.cool = 0.25; this.on('jump'); } else if (!h) { this.mode = 'air'; v.addScaledVector(this.wallN, -5); v.y = Math.max(v.y, 0) + 7; this.cool = 0.15; } else if (this.wallT > 1.9 || v.y < -9) { this.mode = 'air'; v.addScaledVector(this.wallN, 6); this.cool = 0.1; }
    } else { // trên không
      this.air += dt; this.dive = inp.dive; v.y -= (inp.dive ? 44 : 27) * dt; if (has) v.addScaledVector(mv, 17 * dt); const s = v.length(), dr = inp.dive ? 0.0028 : 0.0062; v.addScaledVector(v, -dr * s * dt); this.fwd.lerp(has && hs < 5 ? mv : hd, 1 - Math.exp(-6 * dt)).normalize();
      if (inp.glide && this.air > 0.12) { this.mode = 'glide'; this.dive = false; this.on('open'); } else if (inp.swing && this.cool < 0) { if (!this.startSwing(want)) this.cool = 0.12; }
    }
    p.addScaledVector(v, dt); this.collide(true);
  }
  collide(canWall) {
    const p = this.pos, v = this.vel, list = this.col.near(p.x, p.z, 4, this.tmp); let ground = -1e9; const foot = p.y - FOOT, was = this.mode === 'ground';
    for (const c of list) {
      const dx = p.x - c.cx, dz = p.z - c.cz, lx = dx * c.ux + dz * c.uz, lz = dx * c.vx + dz * c.vz, sy = Colliders.roofY(c, lx, lz), inside = Math.abs(lx) < c.hx && Math.abs(lz) < c.hz;
      if (sy > -1e8 && foot <= sy + (was ? 0.55 : 0.02) && (foot > sy - (was ? 1.4 : 1.6) || (c.roof && inside && foot > c.y0)) && v.y <= 2) { ground = Math.max(ground, sy); continue; }
      if (foot > c.y1 - 0.3 || p.y + 0.8 < c.y0) continue; const ox = Math.abs(lx) - c.hx, oz = Math.abs(lz) - c.hz; if (ox > RAD || oz > RAD) continue;
      let nx = 0, nz = 0, pen; if (ox > oz) { nx = Math.sign(lx); pen = RAD - ox; } else { nz = Math.sign(lz); pen = RAD - oz; } const wx = nx * c.ux + nz * c.vx, wz = nx * c.uz + nz * c.vz; p.x += wx * pen; p.z += wz * pen; const vn = v.x * wx + v.z * wz;
      if (vn < 0) { const sp = Math.hypot(v.x, v.z); v.x -= wx * vn; v.z -= wz * vn; const head = this.mode === 'swing' && this.swT > 0.25 && -vn > 6 && -vn > sp * 0.5; if ((head || (canWall && this.mode !== 'swing' && this.mode !== 'wall' && this.mode !== 'ground')) && this.cool < 0 && sp > 7) { this.mode = 'wall'; this.ropeTo = null; this.wallT = 0; this.wallN.set(wx, 0, wz); v.y = Math.max(v.y, 0) * 0.6 + Math.min(20, 9 + -vn * 0.45); this.on('wall'); } }
    }
    if (ground > -1e8 && this.mode !== 'swing') { p.y = ground + FOOT; if (this.mode !== 'ground') { this.on('land', -v.y); this.mode = 'ground'; this.ropeTo = null; this.air = 0; this.dive = false; } v.y = 0; } else if (ground > -1e8) { p.y = Math.max(p.y, ground + FOOT); v.y = Math.max(0, v.y); } else if (was) { this.mode = 'air'; this.air = 0; this.cool = Math.max(this.cool, 0.05); v.y = Math.max(v.y, 0); }
    if (p.y < 1.2 && ground < -1e8) { this.on('splash'); p.y = 1.3; v.multiplyScalar(0.7); v.y = 44; this.mode = 'air'; this.ropeTo = null; this.cool = 0.55; } // luồng gió hất lên
    const R = Math.hypot(p.x, p.z); if (R > 980) { const k = (R - 980) * 0.02; v.x -= (p.x / R) * k; v.z -= (p.z / R) * k; }
  }
}
