// Khối va chạm: hộp xoay quanh trục đứng + mái dốc, tra cứu bằng lưới ô vuông.
const CELL = 50;
export class Colliders {
  constructor() { this.map = new Map(); this.list = []; this.stamp = 0; }
  add(c) { // {cx,cz,ux,uz,hx,hz,y0,y1,roof?:{hx,hz,ihx,ihz,H}}
    c.vx = -c.uz; c.vz = c.ux; c.s = 0;
    const ehx = c.roof ? c.roof.hx : c.hx, ehz = c.roof ? c.roof.hz : c.hz;
    const ex = Math.abs(c.ux) * ehx + Math.abs(c.vx) * ehz, ez = Math.abs(c.uz) * ehx + Math.abs(c.vz) * ehz;
    for (let i = Math.floor((c.cx - ex) / CELL); i <= Math.floor((c.cx + ex) / CELL); i++)
      for (let j = Math.floor((c.cz - ez) / CELL); j <= Math.floor((c.cz + ez) / CELL); j++) {
        const k = i * 10007 + j; let a = this.map.get(k); if (!a) this.map.set(k, (a = [])); a.push(c);
      }
    this.list.push(c);
  }
  near(x, z, r, out = []) {
    out.length = 0; const st = ++this.stamp;
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
        const a = this.map.get(i * 10007 + j); if (!a) continue;
        for (const c of a) if (c.s !== st) { c.s = st; out.push(c); }
      }
    return out;
  }
  static roofY(c, lx, lz) {
    const r = c.roof; if (!r) return Math.abs(lx) <= c.hx && Math.abs(lz) <= c.hz ? c.y1 : -1e9;
    const kx = (r.hx - Math.abs(lx)) / (r.hx - r.ihx), kz = (r.hz - Math.abs(lz)) / (r.hz - r.ihz), k = Math.min(1, kx, kz);
    if (k < 0) return -1e9;
    return r.y0 + r.H * k * (0.5 + 0.5 * k);
  }
  // Tia vs hộp. Trả về {t, nx,ny,nz, c}
  ray(ox, oy, oz, dx, dy, dz, max) {
    let best = null, bt = max; const st = ++this.stamp;
    const steps = Math.ceil(max / (CELL * 0.5));
    let last = null;
    for (let s = 0; s <= steps; s++) {
      const q = Math.min(max, s * CELL * 0.5);
      if (q - CELL > bt) break;
      const ci = Math.floor((ox + dx * q) / CELL), cj = Math.floor((oz + dz * q) / CELL), key = ci * 10007 + cj;
      if (key === last) continue; last = key;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const a = this.map.get((ci + di) * 10007 + cj + dj); if (!a) continue;
        for (const c of a) {
          if (c.s === st) continue; c.s = st;
          const px = ox - c.cx, pz = oz - c.cz, lx = px * c.ux + pz * c.uz, lz = px * c.vx + pz * c.vz, rx = dx * c.ux + dz * c.uz, rz = dx * c.vx + dz * c.vz;
          let t0 = 0, t1 = bt, ax = -1, sg = 0;
          const slab = (o, d, lo, hi, id) => {
            if (Math.abs(d) < 1e-9) return o >= lo && o <= hi;
            let a0 = (lo - o) / d, a1 = (hi - o) / d, g = -1; if (a0 > a1) { const w = a0; a0 = a1; a1 = w; g = 1; }
            if (a0 > t0) { t0 = a0; ax = id; sg = g; } if (a1 < t1) t1 = a1; return t0 <= t1;
          };
          if (!slab(lx, rx, -c.hx, c.hx, 0) || !slab(oy, dy, c.y0, c.y1, 1) || !slab(lz, rz, -c.hz, c.hz, 2) || ax < 0) continue;
          if (t0 < bt) { bt = t0; best = { t: t0, c, nx: ax === 0 ? sg * c.ux : ax === 2 ? sg * c.vx : 0, ny: ax === 1 ? sg : 0, nz: ax === 0 ? sg * c.uz : ax === 2 ? sg * c.vz : 0 }; }
        }
      }
    }
    if (best) { best.x = ox + dx * bt; best.y = oy + dy * bt; best.z = oz + dz * bt; }
    return best;
  }
  clearance(x, y, z, r) { // khoảng trống tới công trình gần nhất
    let m = r;
    for (const c of this.near(x, z, r)) {
      const px = x - c.cx, pz = z - c.cz, lx = Math.abs(px * c.ux + pz * c.uz) - c.hx, lz = Math.abs(px * c.vx + pz * c.vz) - c.hz, ly = Math.max(c.y0 - y, y - (c.roof ? c.roof.y0 + c.roof.H : c.y1));
      m = Math.min(m, Math.hypot(Math.max(lx, 0), Math.max(ly, 0), Math.max(lz, 0)));
    }
    return m;
  }
}
