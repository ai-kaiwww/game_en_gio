import * as THREE from 'three';
import { heroMaterial } from './materials.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const col = (h) => new THREE.Color(h);
const SKIN = col('#d9966b'), HAIR = col('#17120f'), TUNIC = col('#1c6b62'), TRIM = col('#e2ae4a'), SASH = col('#e4572e'), PANTS = col('#efe0c2'), BOOT = col('#6b3a22'), GLOVE = col('#8a4a28');

// Khung xương: [tên, cha, vị trí bind]
const BONES = [
  ['hips', null, V(0, 0, 0)], ['spine', 'hips', V(0, 0.1, 0)], ['chest', 'spine', V(0, 0.26, 0)], ['neck', 'chest', V(0, 0.48, 0)], ['head', 'neck', V(0, 0.56, 0.005)],
  ['uaL', 'chest', V(0.165, 0.42, 0)], ['faL', 'uaL', V(0.43, 0.42, 0)], ['haL', 'faL', V(0.66, 0.42, 0)],
  ['uaR', 'chest', V(-0.165, 0.42, 0)], ['faR', 'uaR', V(-0.43, 0.42, 0)], ['haR', 'faR', V(-0.66, 0.42, 0)],
  ['thL', 'hips', V(0.088, -0.05, 0)], ['shL', 'thL', V(0.095, -0.46, 0)], ['ftL', 'shL', V(0.095, -0.85, 0)],
  ['thR', 'hips', V(-0.088, -0.05, 0)], ['shR', 'thR', V(-0.095, -0.46, 0)], ['ftR', 'shR', V(-0.095, -0.85, 0)],
];
const BI = Object.fromEntries(BONES.map((b, i) => [b[0], i]));

// Thân người dựng từ trường khoảng cách (SDF) rồi trích lưới → bề mặt liền mạch, không phải ghép que.
function prims() {
  const p = [], a = (bone, A, B, ra, rb, c, pr = 0) => p.push({ b: BI[bone], A, d: B.clone().sub(A), ra, rb, c, pr, L2: B.distanceToSquared(A) || 1e-9 });
  a('hips', V(-0.05, -0.02, 0), V(0.05, -0.02, 0), 0.108, 0.108, TUNIC);
  a('spine', V(0, 0.06, 0), V(0, 0.2, 0), 0.105, 0.112, TUNIC);
  a('chest', V(-0.07, 0.34, 0.005), V(0.07, 0.34, 0.005), 0.112, 0.112, TUNIC);
  a('chest', V(-0.13, 0.42, -0.005), V(0.13, 0.42, -0.005), 0.062, 0.062, TUNIC);
  a('spine', V(-0.055, 0.075, 0), V(0.055, 0.075, 0), 0.103, 0.103, SASH, 0.012);
  a('neck', V(0, 0.46, 0), V(0, 0.56, 0.008), 0.05, 0.044, SKIN);
  a('chest', V(0, 0.455, 0), V(0, 0.47, 0), 0.068, 0.062, TRIM, 0.004);
  a('head', V(0, 0.665, 0.012), V(0, 0.61, 0.035), 0.094, 0.062, SKIN);
  a('head', V(0, 0.685, -0.022), V(0, 0.64, -0.04), 0.104, 0.08, HAIR, 0.004);
  a('head', V(0, 0.655, 0.106), V(0, 0.64, 0.112), 0.011, 0.013, SKIN);
  for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
    a('ua' + k, V(0.17 * s, 0.42, 0), V(0.42 * s, 0.42, 0), 0.06, 0.046, TUNIC);
    a('fa' + k, V(0.43 * s, 0.42, 0), V(0.5 * s, 0.42, 0), 0.046, 0.045, TUNIC);
    a('fa' + k, V(0.5 * s, 0.42, 0), V(0.65 * s, 0.42, 0), 0.05, 0.039, GLOVE, 0.002);
    a('fa' + k, V(0.49 * s, 0.42, 0), V(0.505 * s, 0.42, 0), 0.053, 0.053, TRIM, 0.006);
    a('ha' + k, V(0.68 * s, 0.42, 0), V(0.76 * s, 0.415, 0.004), 0.037, 0.026, GLOVE);
    a('ha' + k, V(0.68 * s, 0.42, 0.02), V(0.72 * s, 0.41, 0.055), 0.017, 0.013, GLOVE);
    a('th' + k, V(0.088 * s, -0.06, 0), V(0.095 * s, -0.44, 0), 0.092, 0.07, PANTS);
    a('sh' + k, V(0.095 * s, -0.46, 0), V(0.095 * s, -0.6, -0.008), 0.072, 0.062, PANTS);
    a('sh' + k, V(0.095 * s, -0.6, -0.008), V(0.095 * s, -0.84, 0), 0.06, 0.045, BOOT, 0.003);
    a('sh' + k, V(0.095 * s, -0.585, -0.008), V(0.095 * s, -0.6, -0.008), 0.066, 0.066, TRIM, 0.004);
    a('ft' + k, V(0.095 * s, -0.875, -0.025), V(0.1 * s, -0.89, 0.135), 0.046, 0.034, BOOT);
  }
  return p;
}
function buildBody() {
  const P = prims(), K = 0.028;
  const dOne = (q, x, y, z) => { const px = x - q.A.x, py = y - q.A.y, pz = z - q.A.z; let t = (px * q.d.x + py * q.d.y + pz * q.d.z) / q.L2; t = t < 0 ? 0 : t > 1 ? 1 : t; const a = px - q.d.x * t, b = py - q.d.y * t, c = pz - q.d.z * t; return Math.sqrt(a * a + b * b + c * c) - (q.ra + (q.rb - q.ra) * t); };
  const sdf = (x, y, z) => { let s = 0; for (const q of P) { const d = dOne(q, x, y, z); if (d < 0.16) s += Math.exp(-d / K * 2.2); } return s > 0 ? (-Math.log(s) * K) / 2.2 : 0.16; };
  const h = 0.0125, x0 = -0.84, y0 = -0.96, z0 = -0.18, nx = Math.ceil(1.68 / h), ny = Math.ceil(1.8 / h), nz = Math.ceil(0.4 / h);
  const F = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { const y = y0 + j * h; for (let i = 0; i < nx; i++) { const x = x0 + i * h; F[id(i, j, k)] = Math.abs(x) > 0.24 && (y < 0.28 || y > 0.56) ? 0.16 : sdf(x, y, z0 + k * h); } }
  const vi = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { // surface nets
    let m = 0; const c = []; for (let q = 0; q < 8; q++) { const v = F[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; c.push(v); if (v < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue; let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    vi[id(i, j, k)] = pos.length / 3; pos.push(x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = F[id(i, j, k)] < 0, q = (p0, p1, p2, p3, f) => { if (p0 < 0 || p1 < 0 || p2 < 0 || p3 < 0) return; f ? idx.push(p0, p1, p2, p0, p2, p3) : idx.push(p0, p2, p1, p0, p3, p2); };
    if (a !== F[id(i + 1, j, k)] < 0) q(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], a);
    if (a !== F[id(i, j + 1, k)] < 0) q(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], a);
    if (a !== F[id(i, j, k + 1)] < 0) q(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], a);
  }
  const n = pos.length / 3, nor = new Float32Array(n * 3), cc = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), g = 0.006;
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const a = sdf(x + g, y, z) - sdf(x - g, y, z), b = sdf(x, y + g, z) - sdf(x, y - g, z), c = sdf(x, y, z + g) - sdf(x, y, z - g), l = Math.hypot(a, b, c) || 1;
    nor.set([a / l, b / l, c / l], i * 3);
    const bd = new Float32Array(BONES.length).fill(9); let best = 9, C = SKIN;
    for (const q of P) { const d = dOne(q, x, y, z); if (d < bd[q.b]) bd[q.b] = d; if (d - q.pr < best) { best = d - q.pr; C = q.c; } }
    cc.set([C.r, C.g, C.b], i * 3);
    const o = [...bd.keys()].sort((p, q) => bd[p] - bd[q]).slice(0, 4), w = o.map((q) => Math.exp(-(bd[q] - bd[o[0]]) / 0.018)), s = w.reduce((p, q) => p + q); si.set(o, i * 4); sw.set(w.map((v) => v / s), i * 4);
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  G.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); G.setIndex(idx); return G;
}

// Dải vải mô phỏng Verlet (khăn quàng, vạt áo đuôi én)
class Ribbon {
  constructor(scene, bone, off, { n = 10, seg = 0.12, w0 = 0.1, w1 = 0.05, c0, c1, side = V(1, 0, 0), fork = false, stiff = 0 }) {
    Object.assign(this, { bone, off, n, seg, w0, w1, side, stiff }); this.p = Array.from({ length: n }, () => V(0, 0, 0)); this.q = this.p.map((v) => v.clone()); this.ph = Math.random() * 9;
    const g = (this.g = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 9), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 9), 3));
    const cc = new Float32Array(n * 9), ix = []; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const c = c0.clone().lerp(c1, Math.pow(i / (n - 1), 2)); if (i > n - 3 && i < n - 1) c.copy(TRIM); cc.set([c.r, c.g, c.b], (i * 3 + k) * 3); }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g.setIndex(ix); this.fork = fork;
    this.m = new THREE.Mesh(g, heroMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 }, 0.6)); this.m.frustumCulled = false; scene.add(this.m);
  }
  reset() { this.init = false; }
  update(dt, t, sideW, down) {
    const r = this.off.clone().applyMatrix4(this.bone.matrixWorld);
    if (!this.init) { this.p.forEach((v, i) => v.copy(r).addScaledVector(down, i * this.seg)); this.q.forEach((v, i) => v.copy(this.p[i])); this.init = true; }
    const d = V(0, 0, 0), sp = r.distanceTo(this.p[0]) / Math.max(dt, 1e-3), fl = 3 + Math.min(sp, 60) * 0.55;
    this.p[0].copy(r); this.q[0].copy(r);
    for (let i = 1; i < this.n; i++) {
      const p = this.p[i], q = this.q[i]; d.copy(p).sub(q).multiplyScalar(Math.pow(0.02, dt)); q.copy(p); p.add(d);
      p.y -= 6 * dt * dt * 3; const w = Math.sin(t * (6 + fl * 0.22) - i * 0.85 + this.ph) * fl * dt * dt * 5; p.addScaledVector(sideW, w); p.y += Math.cos(t * (5 + fl * 0.2) - i * 0.7 + this.ph) * fl * dt * dt * 3;
      if (this.stiff) { d.copy(r).addScaledVector(down, i * this.seg).sub(p); p.addScaledVector(d, this.stiff * Math.min(1, dt * 60)); }
      d.copy(p).sub(this.p[i - 1]); const l = d.length() || 1e-4; p.copy(this.p[i - 1]).addScaledVector(d, this.seg / l);
    }
    const P = this.g.attributes.position.array, N = this.g.attributes.normal.array, s = V(0, 0, 0), T = V(0, 0, 0), nn = V(0, 0, 0);
    for (let i = 0; i < this.n; i++) {
      T.copy(this.p[Math.min(i + 1, this.n - 1)]).sub(this.p[Math.max(i - 1, 0)]).normalize(); s.copy(sideW).addScaledVector(T, -sideW.dot(T)); if (s.lengthSq() < 0.05) s.set(0, 1, 0).addScaledVector(T, -T.y); s.normalize(); nn.crossVectors(T, s);
      const w = this.w0 + (this.w1 - this.w0) * (i / (this.n - 1)), p = this.p[i], tip = this.fork && i === this.n - 1 ? 0.1 : 0;
      for (let k = 0; k < 3; k++) { const o = (i * 3 + k) * 3, u = (k - 1) * w, bow = k === 1 ? 0.012 - tip : 0; P[o] = p.x + s.x * u + (k === 1 ? nn.x * bow + (tip ? -T.x * tip : 0) : 0); P[o + 1] = p.y + s.y * u + (k === 1 ? nn.y * bow + (tip ? -T.y * tip : 0) : 0); P[o + 2] = p.z + s.z * u + (k === 1 ? nn.z * bow + (tip ? -T.z * tip : 0) : 0); N[o] = nn.x; N[o + 1] = nn.y; N[o + 2] = nn.z; }
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
  }
}

function hat() { // nón lá
  const g = new THREE.Group(), c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#e9d29a'; x.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 420; i++) { x.strokeStyle = `rgba(${120 + Math.random() * 90},${85 + Math.random() * 60},40,${0.12 + Math.random() * 0.2})`; x.beginPath(); const u = Math.random() * 1024; x.moveTo(u, 0); x.lineTo(u + 4, 256); x.stroke(); }
  for (let i = 0; i < 15; i++) { x.fillStyle = 'rgba(120,75,30,.5)'; x.fillRect(0, i * 17 + 4, 1024, 2.5); } x.fillStyle = '#c4472a'; x.fillRect(0, 0, 1024, 9);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const pts = [[0.262, 0], [0.265, 0.006], [0.2, 0.052], [0.12, 0.112], [0.045, 0.17], [0.002, 0.2]].map(([a, b]) => new THREE.Vector2(a, b));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), heroMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.7 }, 0.7)); g.add(m); g.position.set(0, 0.155, -0.02); g.rotation.x = -0.2; return g;
}
function kite() { // diều chim én, xoè ra khi lượn
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#f2673a'); gr.addColorStop(1, '#b8321f'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 512);
  x.strokeStyle = '#f6cf72'; x.lineWidth = 7; for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.quadraticCurveTo(i * 128 + 60, 260, i * 128 + 20, 512); x.stroke(); }
  x.lineWidth = 5; for (let i = 0; i < 7; i++) for (let r = 18; r < 60; r += 15) { x.beginPath(); x.arc(i * 128 + 84, 372, r, Math.PI, 0); x.stroke(); }
  x.fillStyle = '#14403f'; x.fillRect(0, 0, 1024, 52); x.fillStyle = '#f6cf72'; x.fillRect(0, 52, 1024, 9);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const mat = heroMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.6 }, 0.5), G = new THREE.Group(), wings = [];
  for (const s of [1, -1]) {
    const n = 14, pos = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const u = i / n, lead = 0.42 - 1.0 * Math.pow(u, 1.8), chord = 1.02 * Math.pow(1 - u, 0.75) + 0.05; for (let k = 0; k <= 4; k++) { const v = k / 4; pos.push(s * u * 2.5, lead - chord * v - (k === 4 ? 0.09 * Math.abs(Math.sin(u * 22)) : 0), -0.12 - 0.42 * u * (1 - u) * 1.6 - Math.sin(v * 3.14) * 0.09); uv.push(u, 1 - v); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k; ix.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); wings.push(m); G.add(m);
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute([0, -0.4, -0.12, s * 0.24, -0.5, -0.12, s * 0.62, -1.6, -0.2, s * 0.12, -0.95, -0.14], 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0.8, 0.2, 0.8, 0.3, 0, 0, 0.3], 2)); tg.setIndex([0, 1, 3, 1, 2, 3]); tg.computeVertexNormals(); G.add(new THREE.Mesh(tg, mat));
  }
  G.wings = wings; return G;
}

const D = (o) => o; // tư thế: hướng từng đoạn chi trong hệ thân (x trái, y lên, z trước)
const POSES = {
  idle: D({ uaL: [0.24, -1, 0.02], faL: [0.08, -1, 0.3], uaR: [-0.24, -1, 0.02], faR: [-0.08, -1, 0.3], thL: [0.12, -1, 0.06], shL: [0.05, -1, -0.06], thR: [-0.14, -1, -0.04], shR: [-0.05, -1, -0.08], sp: [0.03, 0, 0], hd: [0, 0, 0], pt: 0 }),
  fall: D({ uaL: [0.85, 0.42, -0.05], faL: [0.55, 0.8, 0.25], uaR: [-0.9, 0.3, -0.1], faR: [-0.6, 0.75, 0.2], thL: [0.25, -0.8, 0.5], shL: [0.05, -0.9, -0.45], thR: [-0.22, -1, -0.1], shR: [-0.05, -0.8, -0.6], sp: [0.12, 0, 0], hd: [0.1, 0, 0], pt: 0.6 }),
  dive: D({ uaL: [0.42, -0.9, -0.15], faL: [0.25, -1, -0.12], uaR: [-0.42, -0.9, -0.15], faR: [-0.25, -1, -0.12], thL: [0.06, -1, -0.02], shL: [0.02, -1, -0.1], thR: [-0.06, -1, 0.04], shR: [-0.02, -1, -0.22], sp: [-0.06, 0, 0], hd: [-0.45, 0, 0], pt: 1 }),
  glide: D({ uaL: [0.95, 0.28, -0.12], faL: [0.95, 0.12, -0.15], uaR: [-0.95, 0.28, -0.12], faR: [-0.95, 0.12, -0.15], thL: [0.1, -1, -0.08], shL: [0.03, -1, -0.2], thR: [-0.1, -1, -0.02], shR: [-0.03, -1, -0.34], sp: [-0.12, 0, 0], hd: [-0.6, 0, 0], pt: 1 }),
  zip: D({ uaL: [0.12, 1, 0.12], faL: [-0.05, 1, 0.1], uaR: [-0.12, 1, 0.12], faR: [0.05, 1, 0.1], thL: [0.12, -0.7, 0.75], shL: [0.02, -0.7, -0.7], thR: [-0.08, -1, -0.1], shR: [-0.02, -1, -0.35], sp: [0.05, 0, 0], hd: [-0.4, 0, 0], pt: 1 }),
  tuck: D({ uaL: [0.5, -0.6, 0.6], faL: [-0.3, -0.5, 0.8], uaR: [-0.5, -0.6, 0.6], faR: [0.3, -0.5, 0.8], thL: [0.14, 0.05, 1], shL: [0.03, -0.9, -0.4], thR: [-0.14, 0.05, 1], shR: [-0.03, -0.9, -0.4], sp: [0.5, 0, 0], hd: [0.35, 0, 0], pt: 0.6 }),
  swF: D({ uaL: [0.75, 0.1, 0.35], faL: [0.6, 0.45, 0.55], uaR: [-0.12, 1, 0.12], faR: [0.02, 1, 0.08], thL: [0.14, -0.45, 0.9], shL: [0.04, -0.75, 0.6], thR: [-0.1, -0.75, 0.66], shR: [-0.02, -0.95, -0.15], sp: [-0.16, 0.18, 0.06], hd: [0.05, 0, 0], pt: 0.8 }),
  swB: D({ uaL: [0.8, -0.3, -0.45], faL: [0.6, -0.55, -0.3], uaR: [-0.1, 1, 0.15], faR: [0.02, 1, 0.1], thL: [0.14, -0.7, 0.6], shL: [0.04, -0.6, -0.8], thR: [-0.08, -0.92, -0.42], shR: [-0.02, -0.6, -0.85], sp: [0.12, 0.18, 0.06], hd: [-0.1, 0, 0], pt: 0.9 }),
};
const KEYS = ['uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'thR', 'shR'], BIND = { uaL: V(1, 0, 0), faL: V(1, 0, 0), uaR: V(-1, 0, 0), faR: V(-1, 0, 0), thL: V(0, -1, 0), shL: V(0, -1, 0), thR: V(0, -1, 0), shR: V(0, -1, 0) };
const mirror = (P) => { const o = { sp: [P.sp[0], -P.sp[1], -P.sp[2]], hd: [P.hd[0], -P.hd[1], -P.hd[2]], pt: P.pt }; for (const k of KEYS) { const s = P[k.slice(0, 2) + (k[2] === 'L' ? 'R' : 'L')]; o[k] = [-s[0], s[1], s[2]]; } return o; };

export class Hero {
  constructor(scene) {
    this.scene = scene; this.root = new THREE.Group(); scene.add(this.root); this.b = {};
    const bones = BONES.map(([n, par, p]) => { const b = new THREE.Bone(); b.name = n; this.b[n] = b; const q = par ? BONES[BI[par]][2] : V(0, 0, 0); b.position.copy(p).sub(q); if (par) this.b[par].add(b); return b; });
    this.body = new THREE.SkinnedMesh(buildBody(), heroMaterial({ vertexColors: true, roughness: 0.68 }, 1)); this.body.add(bones[0]); this.body.updateMatrixWorld(true); this.body.bind(new THREE.Skeleton(bones)); this.body.frustumCulled = false; this.root.add(this.body);
    this.hat = hat(); this.b.head.add(this.hat);
    const eye = new THREE.MeshStandardMaterial({ color: '#0c0806', roughness: 0.2 }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 10, 8), eye); e.scale.set(1, 1.35, 0.5); e.position.set(s * 0.036, 0.095, 0.1); this.b.head.add(e); }
    // túi thư + quai
    const lea = heroMaterial({ color: '#7a4324', roughness: 0.6 }, 0.6), gold = heroMaterial({ color: '#e2ae4a', metalness: 0.7, roughness: 0.35 }, 0.6);
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.17, 0.24), lea); bag.position.set(0.165, -0.07, -0.05); this.b.hips.add(bag); const fl = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.09, 0.25), heroMaterial({ color: '#a45a2c', roughness: 0.6 }, 0.6)); fl.position.set(0.168, -0.02, -0.05); this.b.hips.add(fl); const bk = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.035), gold); bk.position.set(0.21, -0.06, -0.05); this.b.hips.add(bk);
    const st = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.013, 6, 36), lea); st.scale.set(0.82, 1.2, 0.64); st.rotation.set(0, 0, 0.62); st.position.set(0.02, 0.06, 0.002); st.rotation.y = 0; const sg = new THREE.Group(); st.rotation.x = 0; sg.add(st); this.b.chest.add(sg); st.geometry.rotateX(Math.PI / 2 * 0); sg.visible = false;
    for (const k of ['L', 'R']) { const s = k === 'L' ? 1 : -1, w = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 14), gold); w.position.set(s * 0.13, 0.058, 0); w.rotation.x = Math.PI / 2; this.b['fa' + k].add(w); }
    this.kite = kite(); this.kite.position.set(0, 0.12, -0.13); this.b.chest.add(this.kite); this.open = 0;
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.5, 12), heroMaterial({ color: '#d4482a', roughness: 0.6 }, 0.6)); roll.position.set(0, 0.06, -0.145); roll.rotation.z = 0.5; this.b.chest.add(roll); this.roll = roll; for (const y of [-0.17, 0.17]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.03, 12), gold); r.position.y = y; roll.add(r); }
    this.ribbons = [
      new Ribbon(scene, this.b.chest, V(0.05, 0.2, -0.09), { n: 15, seg: 0.12, w0: 0.035, w1: 0.07, c0: SASH, c1: col('#ff9a4a'), fork: true }), new Ribbon(scene, this.b.chest, V(-0.05, 0.2, -0.09), { n: 13, seg: 0.12, w0: 0.035, w1: 0.06, c0: SASH, c1: col('#ff8038'), fork: true }),
      new Ribbon(scene, this.b.hips, V(0.062, 0.05, -0.108), { n: 8, seg: 0.095, w0: 0.095, w1: 0.05, c0: TUNIC, c1: TUNIC, stiff: 0.05, fork: true }), new Ribbon(scene, this.b.hips, V(-0.062, 0.05, -0.108), { n: 8, seg: 0.095, w0: 0.095, w1: 0.05, c0: TUNIC, c1: TUNIC, stiff: 0.05, fork: true }), new Ribbon(scene, this.b.hips, V(0, 0.05, 0.112), { n: 5, seg: 0.085, w0: 0.1, w1: 0.075, c0: TUNIC, c1: TUNIC, stiff: 0.12 }),
    ];
    this.cur = JSON.parse(JSON.stringify(POSES.idle)); this.quat = new THREE.Quaternion(); this.flip = 1; this.flipAxis = 0; this.run = 0; this.t = 0; this.side = 1;
    // dây móc
    const N = 28, S = 6; this.rN = N; this.rS = S; const g = (this.rg = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * S * 3), 3)); const ix = []; for (let i = 0; i < N - 1; i++) for (let s = 0; s < S; s++) { const a = i * S + s, b = i * S + ((s + 1) % S); ix.push(a, b, a + S, b, b + S, a + S); } g.setIndex(ix);
    this.rope = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.0, 0.65), side: THREE.DoubleSide })); this.rope.frustumCulled = false; this.rope.visible = false; scene.add(this.rope);
    this.hook = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.4, 0.8) })); this.hook.visible = false; scene.add(this.hook);
    this.root.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  }
  trick() { this.flip = 0; this.flipAxis = (this.flipAxis + 1) % 3; }
  runPose(p, sp) {
    const o = {}, a = Math.min(1, sp / 16) * 0.85 + 0.2; for (const [k, s] of [['L', 0], ['R', Math.PI]]) { const sx = k === 'L' ? 1 : -1, f = Math.sin(p + s), kn = Math.max(0, Math.cos(p + s)) * 1.25 * a + 0.22, th = f * a; o['th' + k] = [0.05 * sx, -Math.cos(th), Math.sin(th) + 0.12]; const sh = th - kn; o['sh' + k] = [0.02 * sx, -Math.cos(sh), Math.sin(sh)]; const ar = -f * a * 0.95; o['ua' + k] = [0.3 * sx, -Math.cos(ar), Math.sin(ar)]; o['fa' + k] = [-0.12 * sx, -Math.cos(ar + 1.45), Math.sin(ar + 1.45)]; }
    o.sp = [0.1 + a * 0.2, Math.sin(p) * -0.16 * a, 0]; o.hd = [-0.15 * a, Math.sin(p) * 0.12 * a, 0]; o.pt = 0.2; return o;
  }
  // s: trạng thái từ Player
  update(dt, s) {
    this.t += dt; let P = POSES.fall, rate = 9; const up = V(0, 1, 0), fw = V(s.fwd.x, 0, s.fwd.z); if (fw.lengthSq() < 1e-4) fw.set(0, 0, 1); fw.normalize(); const sp = s.vel.length(), hs = Math.hypot(s.vel.x, s.vel.z);
    if (s.mode === 'ground') { if (hs > 1) { this.run += dt * (5.5 + hs * 0.55); P = this.runPose(this.run, hs); rate = 22; up.addScaledVector(fw, Math.min(0.3, hs * 0.014)); } else { P = POSES.idle; const br = Math.sin(this.t * 1.7) * 0.02; P = { ...P, sp: [0.03 + br, 0.05, 0], hd: [0, Math.sin(this.t * 0.5) * 0.25, 0] }; } }
    else if (s.mode === 'swing') { up.copy(s.anchor).sub(s.pos).normalize().lerp(V(0, 1, 0), 0.18).normalize(); const k = THREE.MathUtils.clamp(s.vel.y / 26 + 0.5, 0, 1), sm = k * k * (3 - 2 * k), A = POSES.swB, B = POSES.swF; P = {}; for (const q of [...KEYS, 'sp', 'hd']) P[q] = A[q].map((v, i) => v + (B[q][i] - v) * sm); P.pt = 0.8; if (s.hand > 0) P = mirror(P); rate = 11; }
    else if (s.mode === 'zip') { up.copy(s.vel).normalize(); fw.copy(V(0, -1, 0)).addScaledVector(fw, 0.4); P = POSES.zip; rate = 14; }
    else if (s.mode === 'glide') { const v = s.vel.clone().normalize(); up.copy(v).addScaledVector(V(0, 1, 0), 0.24).normalize(); fw.set(0, -1, 0); const bank = s.bank || 0, sd = V(0, 1, 0).cross(v).normalize(); fw.addScaledVector(sd, bank * 1.2); P = POSES.glide; }
    else if (s.mode === 'wall') { up.copy(s.wallN).multiplyScalar(0.92).add(V(0, 0.38, 0)).normalize(); fw.copy(s.vel).normalize(); this.run += dt * 15; P = this.runPose(this.run, 15); rate = 22; }
    else if (s.dive) { up.copy(s.vel).normalize(); fw.set(0, -1, 0).addScaledVector(V(s.fwd.x, 0, s.fwd.z), -0.25); if (s.vel.y < -hs) fw.set(-s.fwd.x, -0.2, -s.fwd.z); P = POSES.dive; }
    else { up.addScaledVector(fw, Math.min(0.5, hs * 0.012)); if (s.vel.y > 6) P = { ...POSES.fall, thL: [0.15, -0.35, 0.95], shL: [0.03, -0.95, -0.3] }; }
    if (this.flip < 1) { this.flip = Math.min(1, this.flip + dt / 0.72); if (this.flip < 0.78) { P = POSES.tuck; rate = 16; } }
    const k = 1 - Math.exp(-rate * dt); for (const q of [...KEYS, 'sp', 'hd']) for (let i = 0; i < 3; i++) this.cur[q][i] += (P[q][i] - this.cur[q][i]) * k; this.cur.pt += (P.pt - this.cur.pt) * k;
    // hướng thân
    const y = up.normalize(), z = fw.addScaledVector(y, -fw.dot(y)); if (z.lengthSq() < 1e-4) z.set(0, 0, 1); z.normalize(); const x = V(0, 0, 0).crossVectors(y, z), tq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); this.quat.slerp(tq, 1 - Math.exp(-(s.mode === 'ground' ? 14 : 8) * dt));
    this.root.position.copy(s.pos); this.root.quaternion.copy(this.quat);
    if (this.flip < 1) { const e = this.flip * this.flip * (3 - 2 * this.flip), ax = this.flipAxis === 0 ? V(1, 0, 0) : this.flipAxis === 1 ? V(-1, 0, 0) : V(0.6, 0.8, 0).normalize(); this.root.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(ax, e * Math.PI * 2)); }
    // khớp
    const c = this.cur, b = this.b, q = {}, eul = (a, m = 1) => new THREE.Quaternion().setFromEuler(new THREE.Euler(a[0] * m, a[1] * m, a[2] * m)); b.hips.quaternion.identity(); const sq = eul(c.sp, 0.5); b.spine.quaternion.copy(sq); b.chest.quaternion.copy(sq); const chest = sq.clone().multiply(sq); b.neck.quaternion.copy(eul(c.hd, 0.4)); b.head.quaternion.copy(eul(c.hd, 0.6));
    if (s.mode === 'ground' && hs <= 1) b.hips.position.y = Math.sin(this.t * 1.7) * 0.004 - 0.008; else b.hips.position.y = s.mode === 'ground' ? Math.abs(Math.sin(this.run)) * 0.05 - 0.05 : 0;
    const v = V(0, 0, 0); for (const n of KEYS) { v.fromArray(c[n]).normalize(); q[n] = new THREE.Quaternion().setFromUnitVectors(BIND[n], v); }
    for (const e of ['L', 'R']) { b['ua' + e].quaternion.copy(chest.clone().invert().multiply(q['ua' + e])); b['fa' + e].quaternion.copy(q['ua' + e].clone().invert().multiply(q['fa' + e])); b['th' + e].quaternion.copy(q['th' + e]); b['sh' + e].quaternion.copy(q['th' + e].clone().invert().multiply(q['sh' + e])); b['ft' + e].quaternion.setFromAxisAngle(V(1, 0, 0), c.pt * 0.95); }
    const gl = s.mode === 'glide' ? 1 : 0; this.open += (gl - this.open) * (1 - Math.exp(-9 * dt)); this.kite.visible = this.open > 0.03; this.roll.visible = this.open < 0.4; const o = this.open; this.kite.scale.set(Math.max(0.02, o), 0.35 + 0.65 * o, 1); this.kite.wings.forEach((w, i) => (w.rotation.y = (i ? 1 : -1) * (Math.sin(this.t * 7) * 0.025 + (1 - o) * 0.9)));
    this.root.updateMatrixWorld(true); const side = V(1, 0, 0).applyQuaternion(this.root.quaternion), down = V(0, -1, -0.25).applyQuaternion(this.root.quaternion).normalize(); for (const r of this.ribbons) r.update(Math.min(dt, 1 / 30), this.t, side, down);
    this.drawRope(s, dt);
  }
  hand(s) { return V(0.09 * (s.hand > 0 ? 1 : -1), 0, 0).applyMatrix4(this.b[s.hand > 0 ? 'haL' : 'haR'].matrixWorld); }
  drawRope(s) {
    const on = !!s.ropeTo && s.ropeT < 9; this.rope.visible = this.hook.visible = on; if (!on) return; const h = this.hand(s), a = s.ropeTo, k = Math.min(1, s.ropeT / 0.13), e = V(0, 0, 0).copy(h).lerp(a, k), d = V(0, 0, 0).copy(e).sub(h), L = d.length() || 1; d.divideScalar(L); const u = V(0, 1, 0).cross(d); if (u.lengthSq() < 0.01) u.set(1, 0, 0); u.normalize(); const w = V(0, 0, 0).crossVectors(d, u), amp = Math.max(0, 1 - s.ropeT / 0.42) * 1.5, P = this.rg.attributes.position.array, S = this.rS;
    for (let i = 0; i < this.rN; i++) { const t = i / (this.rN - 1), en = Math.sin(t * Math.PI), o1 = Math.sin(t * 26 - s.ropeT * 40) * amp * en, o2 = Math.cos(t * 26 - s.ropeT * 40) * amp * en, r = 0.02 + 0.022 * Math.min(1, (t * L) / 20); for (let j = 0; j < S; j++) { const g = (j / S) * 6.283, cu = Math.cos(g) * r + o1, cw = Math.sin(g) * r + o2, q = (i * S + j) * 3; P[q] = h.x + d.x * L * t + u.x * cu + w.x * cw; P[q + 1] = h.y + d.y * L * t + u.y * cu + w.y * cw; P[q + 2] = h.z + d.z * L * t + u.z * cu + w.z * cw; } }
    this.rg.attributes.position.needsUpdate = true; this.hook.position.copy(e);
  }
}
