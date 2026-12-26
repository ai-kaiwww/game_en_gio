import * as THREE from 'three';
import { Builder, MAT } from './builder.js';
import { Colliders } from './colliders.js';
import { cityMaterial, leafMaterial } from './materials.js';

const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const WALLS = ['#e9b44c', '#e3a13a', '#f0dfc0', '#ead2a4', '#d98a5b', '#c96a4a', '#8fb5a4', '#6d9c93', '#f3e6cf', '#d9b98c', '#b9c9b4'].map(hex);
const ROOFS = ['#2f7f6b', '#23695f', '#b4502f', '#a8432a', '#3f8f74', '#2c5566', '#c2663a'].map(hex);
const LANT = ['#ff8a2a', '#ffb13d', '#ff5a36', '#ffc65c', '#ff7a4a', '#6fe0b4'].map(hex);
const BLOOM = ['#e8557a', '#ff8fa0', '#f4a03c', '#ffd36a'].map(hex);
const GREENS = ['#4f8f3c', '#3b7a3a', '#6f9f3f', '#2f6b45'].map(hex);
const WOOD = hex('#5a2f1f'), GOLD = hex('#d9a648'), STONE = hex('#a89c88'), PAVE = hex('#b7a88c');

export const CITY_R = 800, AVENUES = 8, AVE_W = 30;

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const rect = (hx, hz) => [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
const cham = (hx, hz, c) => [[-hx + c, -hz], [hx - c, -hz], [hx, -hz + c], [hx, hz - c], [hx - c, hz], [-hx + c, hz], [-hx, hz - c], [-hx, -hz + c]];
const ngon = (n, a) => { const R = a / Math.cos(Math.PI / n); return Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n) * Math.PI * 2; return [Math.cos(t) * R, Math.sin(t) * R]; }); };

export class City {
  constructor(scene) {
    this.scene = scene; this.col = new Colliders(); this.roofs = []; this.chunks = new Map(); this.rnd = rng(20261);
    this.generate();
    const mat = cityMaterial(), leaf = leafMaterial();
    this.tris = 0;
    for (const { b, f } of this.chunks.values()) {
      if (b.n) { const m = new THREE.Mesh(b.geometry(), mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); this.tris += b.idx.length / 3; }
      if (f.n) { const m = new THREE.Mesh(f.geometry(), leaf); m.receiveShadow = true; m.layers.set(1); m.matrixAutoUpdate = false; scene.add(m); this.tris += f.idx.length / 3; }
    }
    this.chunks = null;
  }
  chunk(x, z) {
    const k = `${Math.floor(x / 190)},${Math.floor(z / 190)}`; let c = this.chunks.get(k);
    if (!c) this.chunks.set(k, (c = { b: new Builder(), f: new Builder(2048) })); return c;
  }
  pick(a) { return a[Math.floor(this.rnd() * a.length)]; }
  R(a, b) { return a + (b - a) * this.rnd(); }

  // Đặt frame cho lô đất ở góc a, bán kính r
  lot(a, r) {
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r, ux = Math.sin(a), uz = -Math.cos(a), c = this.chunk(cx, cz);
    c.b.frame(cx, cz, ux, uz); c.f.frame(cx, cz, ux, uz);
    return { cx, cz, ux, uz, b: c.b, f: c.f };
  }
  solid(L, x, z, hx, hz, y0, y1, roof) {
    this.col.add({ cx: L.cx + x * L.ux - z * L.uz, cz: L.cz + x * L.uz + z * L.ux, ux: L.ux, uz: L.uz, hx, hz, y0, y1, roof });
  }
  world(L, x, y, z) { return [L.cx + x * L.ux - z * L.uz, y, L.cz + x * L.uz + z * L.ux]; }

  clump(f, x, y, z, r, c, n) { // cụm lá
    const q = this.rnd;
    for (let i = 0; i < n; i++) {
      const t = q() * 6.283, ph = Math.acos(2 * q() - 1), sr = r * (0.55 + 0.45 * q());
      const nx = Math.sin(ph) * Math.cos(t), ny = Math.cos(ph) * 0.8, nz = Math.sin(ph) * Math.sin(t);
      const px = x + nx * sr, py = y + ny * sr * 0.75, pz = z + nz * sr, s = r * (0.42 + 0.3 * q());
      let ax = q() - 0.5, ay = q() - 0.5, az = q() - 0.5; const d = ax * nx + ay * ny + az * nz; ax -= d * nx * 0.7; ay -= d * ny * 0.7; az -= d * nz * 0.7;
      const l = s / (Math.hypot(ax, ay, az) || 1); ax *= l; ay *= l; az *= l;
      let bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax; const m = s / (Math.hypot(bx, by, bz) || 1); bx *= m; by *= m; bz *= m;
      const sh = 0.75 + 0.5 * q(), cc = [Math.min(1, c[0] * sh), Math.min(1, c[1] * sh), Math.min(1, c[2] * sh)], sd = q(), ao = 0.45 + 0.55 * (ny * 0.5 + 0.5);
      const N = [nx, ny + 0.45, nz];
      const g = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].map(([u, v, U, V]) => f.v(px + ax * u + bx * v, py + ay * u + by * v, pz + az * u + bz * v, N[0], N[1], N[2], U, V, cc, MAT.LEAF, sd, ao, 1));
      f.idx.push(g[0], g[1], g[2], g[0], g[2], g[3]);
    }
  }
  tree(L, x, y, z, s, blossom) {
    const c = blossom ? this.pick(BLOOM) : this.pick(GREENS);
    L.b.box(x, y + 1.2 * s, z, 0.14 * s, 1.3 * s, 0.14 * s, WOOD);
    this.clump(L.f, x, y + 3 * s, z, 1.7 * s, c, 14); this.clump(L.f, x + 0.9 * s, y + 2.4 * s, z + 0.5 * s, 1.2 * s, c, 9); this.clump(L.f, x - 0.8 * s, y + 2.6 * s, z - 0.6 * s, 1.2 * s, c, 9);
  }
  planter(L, x, y, z, hx, hz) {
    L.b.box(x, y + 0.35, z, hx, 0.35, hz, STONE, MAT.PLAIN); const n = Math.max(2, Math.round(hx + hz));
    for (let i = 0; i < n; i++) this.clump(L.f, x + this.R(-hx, hx), y + 1, z + this.R(-hz, hz), this.R(0.8, 1.5), this.rnd() < 0.3 ? this.pick(BLOOM) : this.pick(GREENS), 7);
  }
  vines(L, hx, hz, y, n) { // dây leo rủ từ mép tầng
    for (let i = 0; i < n; i++) {
      const s = Math.floor(this.rnd() * 4), t = this.R(-0.85, 0.85), x = s < 2 ? t * hx : (s === 2 ? hx : -hx), z = s < 2 ? (s ? hz : -hz) : t * hz, len = this.R(1, 5), c = this.rnd() < 0.35 ? this.pick(BLOOM) : this.pick(GREENS);
      for (let k = 0; k < len; k++) this.clump(L.f, x, y - k * 1.1, z, 1.15 * (1 - k / len * 0.6), c, 5);
    }
  }
  ledge(L, pts, y, out, th, c) {
    const s = (p) => { const l = Math.hypot(...p); return [p[0] * (1 + out / l), p[1] * (1 + out / l)]; };
    L.b.prism(pts.map(s), y, y + th, c, MAT.PLAIN, 0, { bottom: true, capMat: MAT.STONE });
  }
  banner(L, x, y, z, side, len, w, c) { // phướn dọc treo vuông góc mặt nhà
    const nx = side === 0 ? 0 : side, ex = nx * w, ez = side === 0 ? w : 0, b = L.b, sd = this.rnd();
    const fx = side === 0 ? 1 : 0, fz = side === 0 ? 0 : 1;
    for (const g of [1, -1]) {
      const o = g * 0.04, q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => b.v(x + ex * u + fx * o, y - len * v, z + ez * u + fz * o, fx * g, 0, fz * g, u * w, v * len, c, MAT.CLOTH, sd, w, len));
      b.quad(...q);
    }
    b.box(x + ex * 0.5, y + 0.1, z + ez * 0.5, Math.max(0.08, Math.abs(ex) * 0.6), 0.09, Math.max(0.08, Math.abs(ez) * 0.6), GOLD);
  }
  finial(b, x, y, z, s) { b.lathe(x, y, z, [[0.5 * s, 0], [0.22 * s, 0.5 * s], [0.5 * s, 1 * s], [0.12 * s, 1.6 * s], [0.02 * s, 3.4 * s]], GOLD, MAT.PLAIN, 0, 6); }

  topRoof(L, x, z, hx, hz, y, c, k = 0.62) {
    const o = 1.9, ihx = Math.max(0.25, hx - hz) + 0.2, ihz = Math.max(0.25, hz - hx) + 0.2, H = Math.min(hx, hz) * k + 1.5, sh = (p) => p.map(([a, b]) => [a + x, b + z]);
    this.shift(L, x, z, () => L.b.roof(rect(hx + o, hz + o), rect(ihx, ihz), y, H, 1.5, c, this.rnd()));
    L.b.box(x, y + H + 0.15, z, ihx + 0.25, 0.35, ihz + 0.25, GOLD);
    this.finial(L.b, x, y + H + 0.4, z, 0.8);
    this.solid(L, x, z, hx, hz, y - 0.5, y, { hx: hx + o, hz: hz + o, ihx, ihz, y0: y, H });
  }
  shift(L, x, z, fn) { // dời frame cục bộ
    const b = L.b, cx = b.cx, cz = b.cz; b.cx = cx + x * L.ux - z * L.uz; b.cz = cz + x * L.uz + z * L.ux; fn(); b.cx = cx; b.cz = cz;
  }
  eave(L, hx, hz, ihx, ihz, y, H, c) { L.b.roof(rect(hx + 2.1, hz + 2.1), rect(ihx, ihz), y, H, 1.1, c, this.rnd()); }
  cornerLanterns(L, hx, hz, y, s = 0.55) {
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { L.b.box(sx * hx, y, sz * hz, 0.03, 0.7, 0.03, GOLD); L.b.lantern(sx * hx, y - 1.2, sz * hz, s, this.pick(LANT), this.rnd()); }
  }

  towerTier(L, h) { // tháp nhiều tầng mái cong
    let hx = this.R(13, 17), hz = this.R(13, 17.5), y = 3; const wall = this.pick(WALLS), wall2 = this.rnd() < 0.4 ? this.pick(WALLS) : wall, roof = this.pick(ROOFS), seed = this.rnd();
    const n = Math.max(2, Math.round(h / this.R(22, 32)));
    for (let i = 0; i < n; i++) {
      const th = (h / n) * (i === 0 ? 1.15 : 1 - i * 0.03), y1 = y + th;
      L.b.prism(rect(hx, hz), y, y1, i % 2 ? wall2 : wall, MAT.FACADE, (seed + i * 0.013) % 1, { cap: true });
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) L.b.box(sx * hx, (y + y1) / 2, sz * hz, 0.5, th / 2, 0.5, WOOD);
      this.solid(L, 0, 0, hx, hz, y, y1);
      if (th > 16) this.ledge(L, rect(hx, hz), y + th * 0.5, 1.1, 0.35, WOOD);
      if (i === n - 1) { this.topRoof(L, 0, 0, hx, hz, y1, roof); this.cornerLanterns(L, hx + 1.7, hz + 1.7, y1 + 0.5); break; }
      const s = this.R(0.84, 0.92), nhx = hx * s, nhz = hz * s;
      this.eave(L, hx, hz, nhx - 0.1, nhz - 0.1, y1 - 0.6, 2.3, roof);
      if (this.rnd() < 0.55) this.cornerLanterns(L, hx + 1.8, hz + 1.8, y1 - 0.3);
      if (this.rnd() < 0.4) this.vines(L, hx + 1.4, hz + 1.4, y1 - 0.8, 4);
      y = y1; hx = nhx; hz = nhz;
    }
    return { hx, hz };
  }
  towerSlab(L, h) { // cao ốc vát góc, vườn trên mái
    const hx = this.R(13, 17), hz = this.R(13, 17.5), c = 2.6, pts = cham(hx, hz, c), wall = this.pick(WALLS), seed = this.rnd(), trim = this.rnd() < 0.5 ? GOLD : WOOD;
    const y1 = 3 + h; L.b.prism(pts, 3, y1, wall, MAT.FACADE, seed); this.solid(L, 0, 0, hx, hz, 3, y1);
    const step = this.R(14, 24);
    for (let y = 3 + step; y < y1 - 6; y += step) { this.ledge(L, pts, y, 1.5, 0.45, trim); if (this.rnd() < 0.5) this.vines(L, hx + 0.9, hz + 0.9, y + 0.5, 3); }
    this.ledge(L, pts, y1 - 0.4, 1.4, 0.9, trim);
    this.solid(L, 0, 0, hx + 0.8, hz + 0.8, y1 - 0.4, y1 + 0.5);
    const top = y1 + 0.5;
    if (this.rnd() < 0.55) { // lầu nhỏ
      const a = hx * 0.5, b = hz * 0.5, r = this.pick(ROOFS); L.b.prism(rect(a, b), top, top + 7, this.pick(WALLS), MAT.FACADE, this.rnd()); this.solid(L, 0, 0, a, b, top, top + 7); this.topRoof(L, 0, 0, a, b, top + 7, r); this.cornerLanterns(L, a + 1.6, b + 1.6, top + 7.4, 0.45);
    } else { L.b.lathe(0, top, 0, [[4, 0], [4.3, 1.5], [3.6, 4.2], [1.8, 6.2], [0.05, 7]], this.pick(ROOFS), MAT.PLAIN, 0, 12); this.finial(L.b, 0, top + 6.8, 0, 1.3); this.solid(L, 0, 0, 3.4, 3.4, top, top + 5); }
    this.planter(L, 0, top, hz - 2, hx * 0.6, 0.9); this.planter(L, hx * 0.5, top, -hz + 2, hx * 0.3, 0.9);
    this.clump(L.f, hx - 2.5, top + 2.6, 0, 2.2, this.pick(BLOOM), 16); L.b.box(hx - 2.5, top + 0.9, 0, 0.16, 0.9, 0.16, WOOD);
    return { hx, hz };
  }
  towerOct(L, h) { // tháp bát giác
    let a = this.R(13, 16), y = 3; const wall = this.pick(WALLS), roof = this.pick(ROOFS), seed = this.rnd(), n = Math.max(3, Math.round(h / this.R(13, 19)));
    for (let i = 0; i < n; i++) {
      const th = h / n, y1 = y + th, na = a * 0.915;
      L.b.prism(ngon(8, a), y, y1, wall, MAT.FACADE, seed); this.solid(L, 0, 0, a * 0.95, a * 0.95, y, y1);
      const last = i === n - 1;
      L.b.roof(ngon(8, a + (last ? 2.4 : 1.9)), ngon(8, last ? 0.3 : na - 0.1), y1 - 0.5, last ? a * 0.95 : 1.9, 0.8, roof, seed, undefined, 4);
      if (last) { this.finial(L.b, 0, y1 + a * 0.95 - 0.7, 0, 1.7); this.solid(L, 0, 0, a * 0.8, a * 0.8, y1 - 0.5, y1, { hx: a + 1.5, hz: a + 1.5, ihx: 0.3, ihz: 0.3, y0: y1 - 0.5, H: a * 0.95 }); }
      y = y1; a = na;
    }
    return { hx: a, hz: a };
  }
  houses(L, W, D) { // cụm nhà thấp
    const nx = 2, nz = 2, sx = W / nx, sz = D / nz;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = -W / 2 + sx * (i + 0.5), z = -D / 2 + sz * (j + 0.5), hx = sx * this.R(0.34, 0.41), hz = sz * this.R(0.34, 0.41), h = this.R(9, 30);
      const w = this.pick(WALLS), r = this.pick(ROOFS), sd = this.rnd();
      this.shift(L, x, z, () => L.b.prism(rect(hx, hz), 3, 3 + h, w, MAT.FACADE, sd)); this.solid(L, x, z, hx, hz, 3, 3 + h); this.topRoof(L, x, z, hx, hz, 3 + h, r, 0.75);
      L.b.lantern(x + hx + 1.2, 2 + h, z + hz + 1.2, 0.5, this.pick(LANT), this.rnd());
    }
    for (let i = 0; i < 4; i++) this.clump(L.f, this.R(-W / 2, W / 2), 5, (this.rnd() < 0.5 ? -1 : 1) * D * 0.48, this.R(1.6, 2.6), this.rnd() < 0.5 ? this.pick(BLOOM) : this.pick(GREENS), 14);
  }
  garden(L) { // cây đa cổ thụ
    const s = this.R(0.85, 1.25), c = this.rnd() < 0.55 ? this.pick(BLOOM) : this.pick(GREENS);
    L.b.lathe(0, 2.6, 0, [[5 * s, 0], [2.7 * s, 3 * s], [2.1 * s, 12 * s], [2.6 * s, 19 * s], [0.6 * s, 25 * s]], WOOD, MAT.PLAIN, 0, 9); this.solid(L, 0, 0, 2 * s, 2 * s, 2, 22 * s);
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + this.rnd(), r = 9.5 * s; L.b.rope([0, 15 * s, 0], [Math.cos(a) * r, (21 + this.R(-2, 3)) * s, Math.sin(a) * r], 1.2, 0.55 * s, WOOD, 5); this.clump(L.f, Math.cos(a) * r, (23 + this.R(-2, 2)) * s, Math.sin(a) * r, 6.2 * s, c, 34); L.b.lantern(Math.cos(a) * r, 16 * s, Math.sin(a) * r, 0.7, this.pick(LANT), this.rnd()); }
    this.clump(L.f, 0, 28 * s, 0, 7.5 * s, c, 46);
  }

  generate() {
    const lots = [];
    const near = (a, r) => { const st = (Math.PI * 2) / AVENUES, d = Math.abs(((a % st) + st) % st); return Math.min(d, st - d) * r; };
    for (let ri = 0; ri < 10; ri++) {
      const r = 118 + ri * 71, n = Math.floor((2 * Math.PI * r) / 46), ring = [];
      for (let k = 0; k < n; k++) {
        const a = ((k + 0.5) / n) * Math.PI * 2, W = (2 * Math.PI * r) / n;
        if (near(a, r) < AVE_W / 2 + W * 0.36) { ring.push(null); continue; }
        const L = this.lot(a, r), hw = Math.min(21, W * 0.44), hd = 23;
        L.b.prism(rect(hw, hd), -4, 3, STONE, MAT.STONE, this.rnd(), { capCol: PAVE }); this.solid(L, 0, 0, hw, hd, -4, 3);
        L.b.box(0, 2.9, hd + 0.4, hw + 0.4, 0.3, 0.5, GOLD); L.b.box(0, 2.9, -hd - 0.4, hw + 0.4, 0.3, 0.5, GOLD);
        const q = this.rnd(), mid = Math.exp(-Math.pow((r - 380) / 240, 2)); let h = this.R(38, 82) + mid * this.R(10, 95), f = { hx: 14, hz: 14 }, kind;
        if (ri > 8) h *= 0.7; if (ri === 0) h *= 0.72;
        if (q < 0.4) { f = this.towerTier(L, h); kind = 1; } else if (q < 0.7) { f = this.towerSlab(L, h * 1.1); kind = 2; } else if (q < 0.82) { f = this.towerOct(L, h); kind = 3; } else if (q < 0.94) { this.houses(L, hw * 1.9, hd * 1.85); h = 20; kind = 4; } else { this.garden(L); h = 24; kind = 5; }
        if (kind < 4) {
          if (this.rnd() < 0.6) this.banner(L, 14.5, this.R(20, 40), this.R(-7, 7), 1, this.R(9, 16), 2.4, this.pick([hex('#c8452f'), hex('#1f6f68'), hex('#d98a2b')]));
          for (const s of [-1, 1]) for (let i = 0; i < 2; i++) this.clump(L.f, this.R(-hw, hw) * 0.9, 4.4, s * (hd - 2), this.R(1.3, 2.2), this.rnd() < 0.4 ? this.pick(BLOOM) : this.pick(GREENS), 12);
          this.quay(L, hw, hd);
          this.roofs.push({ x: L.cx, z: L.cz, y: 3 + h, r, a, hx: f.hx, hz: f.hz, flat: kind === 2 });
        }
        ring.push({ L, h, f, a, r, kind });
      }
      lots.push(ring);
      // dây đèn lồng nối các nhà liền kề
      for (let k = 0; k < ring.length; k++) {
        const A = ring[k], B = ring[(k + 1) % ring.length]; if (!A || !B || A.kind > 3 || B.kind > 3 || this.rnd() < 0.35) continue;
        this.string(A, B, Math.min(A.h, B.h) * this.R(0.25, 0.6) + 6);
        if (this.rnd() < 0.3) this.bridge(A, B, Math.min(A.h, B.h) * this.R(0.35, 0.7) + 4);
      }
    }
    // dây đèn băng qua kênh vòng
    for (let i = 0; i < lots.length - 1; i++) for (const A of lots[i]) {
      if (!A || A.kind > 3 || this.rnd() < 0.45) continue; let best = null, bd = 0.09;
      for (const B of lots[i + 1]) if (B && B.kind < 4 && Math.abs(B.a - A.a) < bd) { bd = Math.abs(B.a - A.a); best = B; }
      if (best) this.string(A, best, Math.min(A.h, best.h) * this.R(0.3, 0.6) + 5);
    }
    this.central(); this.mountains(); this.boats(); this.skyLanterns();
  }
  edge(A, B, y) { // điểm trên mặt nhà A hướng về B
    const dx = B.L.cx - A.L.cx, dz = B.L.cz - A.L.cz, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, lx = Math.abs(ux * A.L.ux + uz * A.L.uz), lz = Math.abs(-ux * A.L.uz + uz * A.L.ux);
    const h = this.col.ray(B.L.cx, y, B.L.cz, -ux, 0, -uz, l); const t = h && h.c.cx === A.L.cx ? l - h.t : Math.min(12 / (lx || 1), 12 / (lz || 1));
    return [A.L.cx + ux * t, y, A.L.cz + uz * t];
  }
  string(A, B, y) {
    const p = this.edge(A, B, y), q = this.edge(B, A, y + this.R(-3, 3)), d = Math.hypot(p[0] - q[0], p[2] - q[2]); if (d > 75 || d < 6) return;
    const b = this.chunk(p[0], p[2]).b; b.frame(0, 0, 1, 0); const n = Math.max(4, Math.round(d / 3.6)), c = this.pick(LANT), c2 = this.pick(LANT);
    b.rope(p, q, d * 0.09, 0.05, WOOD, n, (x, yy, z, i) => b.lantern(x, yy - 0.75, z, 0.52, i % 2 ? c : c2, this.rnd()));
  }
  bridge(A, B, y) { // cầu gỗ có mái giữa hai toà
    const p = this.edge(A, B, y), q = this.edge(B, A, y), dx = q[0] - p[0], dz = q[2] - p[2], d = Math.hypot(dx, dz); if (d > 50 || d < 5) return;
    const cx = (p[0] + q[0]) / 2, cz = (p[2] + q[2]) / 2, ux = dx / d, uz = dz / d, b = this.chunk(cx, cz).b; b.frame(cx, cz, ux, uz); const L = { cx, cz, ux, uz, b };
    b.box(0, y, 0, d / 2 + 1, 0.4, 2.2, WOOD, MAT.PLAIN); b.box(0, y + 1.2, 2.1, d / 2, 0.1, 0.1, GOLD); b.box(0, y + 1.2, -2.1, d / 2, 0.1, 0.1, GOLD);
    for (let i = -2; i <= 2; i++) for (const s of [-2.1, 2.1]) b.box((i * d) / 5, y + 2, s, 0.13, 1.9, 0.13, WOOD);
    b.roof(rect(d / 2 + 0.6, 3.1), rect(d / 2 - 0.6, 0.2), y + 3.8, 1.7, 0.5, this.pick(ROOFS), this.rnd()); this.solid(L, 0, 0, d / 2, 2.2, y - 0.4, y + 0.4); this.solid(L, 0, 0, d / 2, 2.6, y + 3.8, y + 4.2, { hx: d / 2 + 0.6, hz: 3.1, ihx: d / 2 - 0.6, ihz: 0.2, y0: y + 3.8, H: 1.7 });
  }
  quay(L, hw, hd) { // đời sống dưới kè: sạp hàng, cột đèn, cầu tàu
    const AWN = [hex('#d9482b'), hex('#e8a033'), hex('#2c8577'), hex('#f0dfc0')];
    for (const s of [-1, 1]) {
      const n = 2 + Math.floor(this.rnd() * 2);
      for (let i = 0; i < n; i++) { const x = -hw + 4 + ((2 * hw - 8) * (i + this.rnd() * 0.6)) / n, z = s * (hd - 2.3), c = this.pick(AWN);
        L.b.box(x, 3.9, z, 1.7, 0.9, 0.9, WOOD); for (const q of [-1.7, 1.7]) L.b.box(x + q, 4.6, z + s * 0.9, 0.06, 1.6, 0.06, WOOD);
        this.shift(L, x, z, () => L.b.roof(rect(2.3, 1.7), rect(1.9, 0.12), 6.1, 0.8, 0.15, c, 0.5, undefined, 3)); L.b.lantern(x + 1.6, 5.5, z + s * 1.4, 0.32, this.pick(LANT), this.rnd()); }
      for (const q of [-1, 1]) { const x = q * (hw - 0.8), z = s * (hd - 0.8); L.b.box(x, 5.2, z, 0.1, 2.3, 0.1, WOOD); L.b.lantern(x, 7.7, z, 0.5, this.pick(LANT), this.rnd()); }
      if (this.rnd() < 0.5) { const x = this.R(-hw, hw) * 0.6; L.b.box(x, 0.9, s * (hd + 3), 1.4, 0.15, 3.4, WOOD); for (const q of [-1.2, 1.2]) L.b.box(x + q, 0.7, s * (hd + 6), 0.13, 1.6, 0.13, WOOD); L.b.lantern(x + 1.2, 2.9, s * (hd + 6), 0.42, this.pick(LANT), this.rnd()); }
      for (let i = 0; i < 2; i++) this.tree(L, this.R(-hw + 3, hw - 3), 3, s * (hd - 3.5), this.R(0.9, 1.7), this.rnd() < 0.55);
    }
    for (let i = 0; i < 5; i++) { const x = this.R(-hw, hw), z = (this.rnd() < 0.5 ? -1 : 1) * (hd + this.R(2.5, 8)), rr = this.R(0.5, 1.3); L.b.shiftPoly(x, z, ngon(7, rr), 0.1, this.pick(GREENS), MAT.PLAIN); if (this.rnd() < 0.4) this.clump(L.f, x, 0.45, z, 0.5, BLOOM[1], 5); }
  }
  central() { // Tháp Hải Đăng: mốc định hướng giữa thành phố
    const L = this.lot(0, 0); L.b.frame(0, 0, 1, 0); L.ux = 1; L.uz = 0; L.b.prism(ngon(16, 52), -4, 3.5, STONE, MAT.STONE, 0.3, { capCol: PAVE }); this.solid(L, 0, 0, 48, 48, -4, 3.5);
    let a = 25, y = 3.5; const roof = hex('#23695f');
    for (let i = 0; i < 11; i++) {
      const th = 25 - i * 0.9, y1 = y + th, na = a * 0.9; L.b.prism(ngon(12, a), y, y1, i % 2 ? hex('#f0dfc0') : hex('#e3a13a'), MAT.FACADE, 0.55 + i * 0.002); this.solid(L, 0, 0, a * 0.93, a * 0.93, y, y1);
      L.b.roof(ngon(12, a + 4), ngon(12, na - 0.1), y1 - 0.8, 3.8, 1.8, roof, 0.4, undefined, 5);
      for (let k = 0; k < 12; k++) { const t = ((k + 0.5) / 12) * 6.283, R = (a + 4) / Math.cos(Math.PI / 12) - 0.3; L.b.lantern(Math.cos(t) * R, y1 - 1.2, Math.sin(t) * R, 0.9, LANT[k % 4], k / 12); }
      y = y1; a = na;
    }
    L.b.lathe(0, y, 0, [[4, 0], [8.5, 5], [10, 11], [8.5, 17], [4, 22]], hex('#ffb13d'), MAT.GLOW, 0.2, 20); L.b.roof(ngon(12, 12), ngon(12, 0.4), y + 21, 9, 2, roof, 0.4, undefined, 5); this.finial(L.b, 0, y + 29, 0, 4); this.solid(L, 0, 0, 8, 8, y, y + 22, { hx: 11, hz: 11, ihx: 0.4, ihz: 0.4, y0: y + 21, H: 9 });
    for (let i = 0; i < 16; i++) { const t = (i / 16) * 6.283 + 0.2; this.clump(L.f, Math.cos(t) * 42, 8, Math.sin(t) * 42, 4.5, this.pick(BLOOM), 34); L.b.box(Math.cos(t) * 42, 5, Math.sin(t) * 42, 0.35, 2.5, 0.35, WOOD); }
    this.beaconY = y + 11;
  }
  mountains() { // núi đá vôi nhô lên từ biển
    for (let i = 0; i < 64; i++) {
      const a = this.rnd() * 6.283, r = this.R(1250, 3100), x = Math.cos(a) * r, z = Math.sin(a) * r, R = this.R(60, 170), H = R * this.R(1.1, 2.5) * (0.7 + r / 4500), b = this.chunk(Math.cos(a) * 1500, Math.sin(a) * 1500).b; b.frame(x, z, 1, 0);
      const S = 18, K = 11, g = [], ph = this.rnd() * 99, hAt = (s, k) => { const t = (s / S) * 6.283, kk = k / K, prof = Math.pow(1 - Math.pow(kk, 2.6), 0.55), w = 1 + 0.24 * Math.sin(t * 2 + ph) + 0.15 * Math.sin(t * 5 + ph * 2 + kk * 5) + 0.1 * Math.sin(kk * 17 + t * 3 + ph); return [Math.cos(t) * R * prof * w, kk * H * (1 + 0.08 * Math.sin(t * 3 + ph)) - 6, Math.sin(t) * R * prof * w]; };
      for (let k = 0; k <= K; k++) for (let s = 0; s <= S; s++) { const p = hAt(s, k), t = (s / S) * 6.283, kk = k / K; g.push(b.v(p[0], p[1], p[2], Math.cos(t), kk * kk * 2.2, Math.sin(t), s, k, [0.4, 0.4, 0.35], MAT.ROCK, 0)); }
      for (let k = 0; k < K; k++) for (let s = 0; s < S; s++) { const q = k * (S + 1) + s; b.quad(g[q], g[q + 1], g[q + S + 2], g[q + S + 1]); }
    }
  }
  skyLanterns() { // đèn trời: móc dây được khi bay cao hơn mái nhà
    const b = new Builder(256); b.frame(0, 0, 1, 0); b.lathe(0, 0, 0, [[0.95, -1.7], [1.45, -0.4], [1.55, 0.7], [1.1, 1.6], [0.1, 1.95]], hex('#ff9a3a'), MAT.GLOW, 0.35, 10); b.box(0, -1.75, 0, 0.9, 0.05, 0.05, GOLD); b.box(0, -1.75, 0, 0.05, 0.05, 0.9, GOLD);
    this.floats = []; for (let i = 0; i < 2600 && this.floats.length < 850; i++) { const a = this.rnd() * 6.283, r = Math.sqrt(this.rnd()) * 860, y = 60 + Math.pow(this.rnd(), 0.8) * 190, x = Math.cos(a) * r, z = Math.sin(a) * r; if (this.col.clearance(x, y, z, 8) < 6) continue; this.floats.push({ x, y, z, y0: y, p: this.rnd() * 9 }); }
    this.lamp = new THREE.InstancedMesh(b.geometry(), cityMaterial(), this.floats.length); this.lamp.frustumCulled = false; this.scene.add(this.lamp);
  }
  boats() { // thuyền thả đèn, chuyển động nhẹ
    const b = new Builder(1024); b.frame(0, 0, 1, 0);
    b.prism([[-1.1, -3], [0, -5.6], [1.1, -3], [1.2, 2.5], [0.5, 4.4], [-0.5, 4.4], [-1.2, 2.5]], -0.25, 0.75, WOOD, MAT.PLAIN, 0, { capMat: MAT.WOOD });
    b.roof(rect(1.5, 2.1), rect(0.15, 1.7), 2.1, 0.8, 0.25, hex('#c9a45a'), 0.3); for (const [x, z] of [[1, 1.4], [-1, 1.4], [1, -1.4], [-1, -1.4]]) b.box(x, 1.4, z, 0.06, 0.8, 0.06, WOOD);
    b.box(0, 1.7, -4.2, 0.05, 1.1, 0.05, WOOD); b.lantern(0, 2.5, -4.6, 0.5, LANT[1], 0.4); b.lantern(0, 1.7, 0, 0.35, LANT[0], 0.7);
    this.boatN = 90; this.boat = new THREE.InstancedMesh(b.geometry(), cityMaterial(), this.boatN); this.boat.frustumCulled = false; this.scene.add(this.boat);
    this.boatD = Array.from({ length: this.boatN }, () => { const ring = Math.floor(this.rnd() * 9); return { r: 82.5 + ring * 71 + this.R(-9, 9), a: this.rnd() * 6.283, s: this.R(1.5, 4) * (this.rnd() < 0.5 ? -1 : 1), p: this.rnd() * 9 }; });
  }
  update(t, eye) { // đèn trời ở xa chỉ cập nhật luân phiên một phần tư mỗi khung
    const k4 = (this._k = ((this._k || 0) + 1) % 4), all = !this._ok; this._ok = true;
    const m = (this._m ||= new THREE.Matrix4()), q = (this._q ||= new THREE.Quaternion()), e = (this._e ||= new THREE.Euler()), p = (this._p ||= new THREE.Vector3()), one = (this._o ||= new THREE.Vector3(1, 1, 1));
    this.boatD.forEach((d, i) => { const a = d.a + (d.s * t) / d.r; p.set(Math.cos(a) * d.r, 0.05 + Math.sin(t * 1.1 + d.p) * 0.1, Math.sin(a) * d.r); e.set(Math.sin(t + d.p) * 0.03, -a + (d.s > 0 ? Math.PI : 0), Math.sin(t * 0.8 + d.p) * 0.05); m.compose(p, q.setFromEuler(e), one); this.boat.setMatrixAt(i, m); });
    this.boat.instanceMatrix.needsUpdate = true;
    this.floats.forEach((d, i) => { if (!all && i % 4 !== k4 && Math.abs(d.x - eye.x) + Math.abs(d.z - eye.z) > 260) return; d.y = d.y0 + Math.sin(t * 0.4 + d.p) * 2.2; p.set(d.x, d.y, d.z); e.set(Math.sin(t * 0.7 + d.p) * 0.08, d.p, Math.cos(t * 0.6 + d.p) * 0.08); m.compose(p, q.setFromEuler(e), one); this.lamp.setMatrixAt(i, m); }); this.lamp.instanceMatrix.needsUpdate = true;
  }
}
