import * as THREE from 'three';

export const MAT = { PLAIN: 0, FACADE: 1, TILE: 2, STONE: 3, LEAF: 4, GLOW: 5, CLOTH: 6, ROCK: 7, WOOD: 8 };

// Gom hình học tĩnh vào ít mesh. Mỗi toà nhà có hệ toạ độ riêng (frame) đã xoay theo vòng thành phố.
export class Builder {
  constructor(cap = 8192) {
    this.n = 0; this.cap = cap; this.idx = [];
    this.pos = new Float32Array(cap * 3); this.nor = new Int8Array(cap * 4);
    this.uv = new Float32Array(cap * 2); this.col = new Uint8Array(cap * 4); this.info = new Uint16Array(cap * 4);
    this.frame(0, 0, 1, 0);
  }
  frame(cx, cz, ux, uz) { this.cx = cx; this.cz = cz; this.ux = ux; this.uz = uz; this.vx = -uz; this.vz = ux; }
  grow() {
    this.cap *= 2;
    for (const k of ['pos', 'nor', 'uv', 'col', 'info']) { const a = new this[k].constructor(this[k].length * 2); a.set(this[k]); this[k] = a; }
  }
  v(x, y, z, nx, ny, nz, u, v, c, mat, seed, W = 1, H = 1) {
    if (this.n >= this.cap) this.grow();
    const i = this.n++, p = i * 3, q = i * 4;
    this.pos[p] = this.cx + x * this.ux + z * this.vx; this.pos[p + 1] = y; this.pos[p + 2] = this.cz + x * this.uz + z * this.vz;
    const wx = nx * this.ux + nz * this.vx, wz = nx * this.uz + nz * this.vz, l = 127 / (Math.hypot(wx, ny, wz) || 1);
    this.nor[q] = wx * l; this.nor[q + 1] = ny * l; this.nor[q + 2] = wz * l;
    this.uv[i * 2] = u; this.uv[i * 2 + 1] = v;
    this.col[q] = c[0] * 255; this.col[q + 1] = c[1] * 255; this.col[q + 2] = c[2] * 255; this.col[q + 3] = 255;
    this.info[q] = mat; this.info[q + 1] = seed * 65535; this.info[q + 2] = Math.min(65535, W * 64); this.info[q + 3] = Math.min(65535, H * 64);
    return i;
  }
  tri(a, b, c) { // tự lật mặt cho khớp pháp tuyến
    const P = this.pos, N = this.nor, A = a * 3, B = b * 3, C = c * 3;
    const ax = P[B] - P[A], ay = P[B + 1] - P[A + 1], az = P[B + 2] - P[A + 2], bx = P[C] - P[A], by = P[C + 1] - P[A + 1], bz = P[C + 2] - P[A + 2];
    const d = (ay * bz - az * by) * N[a * 4] + (az * bx - ax * bz) * N[a * 4 + 1] + (ax * by - ay * bx) * N[a * 4 + 2];
    if (d >= 0) this.idx.push(a, b, c); else this.idx.push(a, c, b);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }

  // Lăng trụ đứng từ đa giác [x,z][] (ngược chiều kim đồng hồ)
  prism(pts, y0, y1, c, mat, seed, { cap = true, bottom = false, capMat = MAT.STONE, capCol = c, taper = 1 } = {}) {
    const n = pts.length, H = y1 - y0;
    for (let i = 0; i < n; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % n];
      const dx = x1 - x0, dz = z1 - z0, W = Math.hypot(dx, dz), nx = dz / W, nz = -dx / W;
      const a = this.v(x0, y0, z0, nx, 0, nz, 0, 0, c, mat, seed, W, H), b = this.v(x1, y0, z1, nx, 0, nz, W, 0, c, mat, seed, W, H);
      const d = this.v(x1 * taper, y1, z1 * taper, nx, 0, nz, W, H, c, mat, seed, W, H), e = this.v(x0 * taper, y1, z0 * taper, nx, 0, nz, 0, H, c, mat, seed, W, H);
      this.quad(a, b, d, e);
    }
    if (cap) this.poly(pts, y1, 1, capCol, capMat, seed, taper);
    if (bottom) this.poly(pts, y0, -1, c, MAT.WOOD, seed, 1);
  }
  poly(pts, y, ny, c, mat, seed, s = 1) {
    const f = pts.map(([x, z]) => this.v(x * s, y, z * s, 0, ny, 0, x * s, z * s, c, mat, seed, 100, 100));
    for (let i = 1; i < f.length - 1; i++) this.tri(f[0], f[i], f[i + 1]);
  }
  shiftPoly(x, z, pts, y, c, mat) { this.poly(pts.map(([a, b]) => [a + x, b + z]), y, 1, c, mat, 0); }
  box(x, y, z, hx, hy, hz, c, mat = MAT.PLAIN, seed = 0) {
    this.prism([[x - hx, z - hz], [x + hx, z - hz], [x + hx, z + hz], [x - hx, z + hz]], y - hy, y + hy, c, mat, seed, { capMat: mat, bottom: true });
  }
  // Mái cong: vành giữa đa giác ngoài P và trong Q, góc vểnh lên
  roof(P, Q, y0, H, lift, c, seed, under = [0.23, 0.12, 0.08], segs = 6) {
    const n = P.length, K = 3, curve = (k) => k * (0.5 + 0.5 * k);
    for (let i = 0; i < n; i++) {
      const p0 = P[i], p1 = P[(i + 1) % n], q0 = Q[i], q1 = Q[(i + 1) % n];
      const W = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      const at = (s, k) => {
        const t = Math.pow(Math.abs(2 * s - 1), 4) * (1 - k) * (1 - k), f = 1 + 0.05 * t;
        const ox = p0[0] + (p1[0] - p0[0]) * s, oz = p0[1] + (p1[1] - p0[1]) * s, ix = q0[0] + (q1[0] - q0[0]) * s, iz = q0[1] + (q1[1] - q0[1]) * s;
        return [(ox + (ix - ox) * k) * f, y0 + H * curve(k) + lift * t, (oz + (iz - oz) * k) * f];
      };
      const nx = (p1[1] - p0[1]) / W, nz = -(p1[0] - p0[0]) / W;
      const run = Math.max(0.5, Math.hypot((p0[0] + p1[0] - q0[0] - q1[0]) / 2, (p0[1] + p1[1] - q0[1] - q1[1]) / 2)), slope = Math.hypot(run, H);
      const g = [], g2 = [];
      for (let k = 0; k <= K; k++) for (let j = 0; j <= segs; j++) {
        const s = j / segs, kk = k / K, a = at(s, kk);
        const e = 0.02, sa = at(Math.min(1, s + e), kk), sb = at(Math.max(0, s - e), kk), ka = at(s, Math.min(1, kk + e)), kb = at(s, Math.max(0, kk - e));
        const T = [sa[0] - sb[0], sa[1] - sb[1], sa[2] - sb[2]], B = [ka[0] - kb[0], ka[1] - kb[1], ka[2] - kb[2]];
        let N = [T[1] * B[2] - T[2] * B[1], T[2] * B[0] - T[0] * B[2], T[0] * B[1] - T[1] * B[0]];
        if (N[1] < 0) N = N.map((v) => -v);
        if (Math.hypot(...N) < 1e-7) N = [nx, 1, nz];
        const w = W * (1 - kk) + Math.hypot(q1[0] - q0[0], q1[1] - q0[1]) * kk;
        g.push(this.v(a[0], a[1], a[2], N[0], N[1], N[2], (s - 0.5) * w + 500, kk * slope, c, MAT.TILE, seed, W, slope));
        if (k < 2) g2.push(this.v(a[0], a[1] - 0.45 + 0.1 * k, a[2], -nx * 0.2, -1, -nz * 0.2, s * W, kk * slope, under, MAT.WOOD, seed, W, slope));
      }
      const R = segs + 1;
      for (let k = 0; k < K; k++) for (let j = 0; j < segs; j++) this.quad(g[k * R + j], g[k * R + j + 1], g[(k + 1) * R + j + 1], g[(k + 1) * R + j]);
      for (let j = 0; j < segs; j++) {
        this.quad(g2[j], g2[j + 1], g2[R + j + 1], g2[R + j]);
        const a = at(j / segs, 0), b = at((j + 1) / segs, 0), ec = [0.78, 0.58, 0.28]; // viền diềm mái vàng
        const v0 = this.v(a[0], a[1] - 0.45, a[2], nx, 0, nz, 0, 0, ec, MAT.PLAIN, seed), v1 = this.v(b[0], b[1] - 0.45, b[2], nx, 0, nz, 1, 0, ec, MAT.PLAIN, seed);
        const v2 = this.v(b[0], b[1] + 0.04, b[2], nx, 0, nz, 1, 1, ec, MAT.PLAIN, seed), v3 = this.v(a[0], a[1] + 0.04, a[2], nx, 0, nz, 0, 1, ec, MAT.PLAIN, seed);
        this.quad(v0, v1, v2, v3);
      }
    }
  }
  // Đèn lồng / khối tròn xoay ít cạnh
  lathe(x, y, z, prof, c, mat, seed, sides = 7) {
    const rows = prof.length, g = [];
    for (let r = 0; r < rows; r++) for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2, [R, Y] = prof[r];
      const pr = prof[Math.max(0, r - 1)], nx2 = prof[Math.min(rows - 1, r + 1)], dr = nx2[0] - pr[0], dy = nx2[1] - pr[1];
      g.push(this.v(x + Math.cos(a) * R, y + Y, z + Math.sin(a) * R, Math.cos(a) * Math.abs(dy) + 1e-4, -dr * Math.sign(dy || 1), Math.sin(a) * Math.abs(dy), s / sides, r / (rows - 1), c, mat, seed));
    }
    for (let r = 0; r < rows - 1; r++) for (let s = 0; s < sides; s++) {
      const a = r * (sides + 1) + s; this.quad(g[a], g[a + 1], g[a + sides + 2], g[a + sides + 1]);
    }
  }
  lantern(x, y, z, r, c, seed) {
    this.lathe(x, y, z, [[r * 0.35, -r], [r * 0.85, -r * 0.6], [r, 0], [r * 0.85, r * 0.6], [r * 0.35, r]], c, MAT.GLOW, seed, 7);
  }
  // Dây mảnh giữa hai điểm, võng xuống
  rope(a, b, sag, w, c, segs = 8, each) {
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, sx = -(b[2] - a[2]) / L, sz = (b[0] - a[0]) / L;
    let pv;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t);
      const cur = [this.v(x, y - w, z, sx, 0.2, sz, 0, t, c, MAT.PLAIN, 0), this.v(x, y + w, z, sx, 0.2, sz, 1, t, c, MAT.PLAIN, 0), this.v(x, y - w, z, -sx, 0.2, -sz, 0, t, c, MAT.PLAIN, 0), this.v(x, y + w, z, -sx, 0.2, -sz, 1, t, c, MAT.PLAIN, 0)];
      if (pv) { this.quad(pv[0], cur[0], cur[1], pv[1]); this.quad(pv[2], cur[2], cur[3], pv[3]); }
      pv = cur;
      if (each && i > 0 && i < segs) each(x, y, z, i);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 4), 4, true));
    g.setAttribute('aUv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, n * 4), 4, true));
    g.setAttribute('aInfo', new THREE.BufferAttribute(this.info.slice(0, n * 4), 4));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.idx), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
