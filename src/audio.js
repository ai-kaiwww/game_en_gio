// Toàn bộ âm thanh tổng hợp trực tiếp, nhạc nền sinh ngẫu nhiên trên thang ngũ cung.
export class Sound {
  constructor() { // dựng sẵn dữ liệu nhiễu lúc tải trang để bấm vào chơi không bị khựng
    this.on = true; try { this.on = localStorage.getItem('engio.tieng') !== '0'; } catch {}
    const nz = (this.nz = new Float32Array(96000)); let l = 0; for (let i = 0; i < nz.length; i++) { l = l * 0.96 + (Math.random() * 2 - 1) * 0.2; nz[i] = l; }
    this.ir = [0, 1].map(() => { const a = new Float32Array(96000); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3); return a; });
  }
  wake() { if (this.c && this.vao && this.on && !document.hidden) this.c.resume(); }
  mute(off) { // tắt hẳn bộ xử lý âm thanh chứ không chỉ vặn nhỏ, đỡ tốn máy
    this.on = !off; try { localStorage.setItem('engio.tieng', off ? '0' : '1'); } catch {} if (!this.c) return; const t = this.c.currentTime, g = this.m.gain; g.cancelScheduledValues(t); g.setTargetAtTime(off ? 0 : 0.8, t, 0.03); clearTimeout(this.tat); if (off) this.tat = setTimeout(() => !this.on && this.c.suspend(), 180); else this.wake();
  }
  start() { this.vao = true; this.prep(); this.wake(); }
  prep() { // mở thiết bị âm thanh từ lúc còn màn chờ, để yên tới khi người chơi bấm vào chơi
    if (this.c || !(window.AudioContext || window.webkitAudioContext)) return; const C = (this.c = new (window.AudioContext || window.webkitAudioContext)()); this.m = C.createGain(); this.m.gain.value = this.on ? 0.8 : 0; const cp = C.createDynamicsCompressor(); this.m.connect(cp); cp.connect(C.destination);
    const nb = (this.nb = C.createBuffer(1, this.nz.length, C.sampleRate)); nb.copyToChannel(this.nz, 0);
    const w = C.createBufferSource(); w.buffer = nb; w.loop = true; this.wf = C.createBiquadFilter(); this.wf.type = 'bandpass'; this.wf.Q.value = 0.7; this.wg = C.createGain(); this.wg.gain.value = 0; w.connect(this.wf); this.wf.connect(this.wg); this.wg.connect(this.m); w.start();
    const ir = C.createBuffer(2, this.ir[0].length, C.sampleRate); this.ir.forEach((a, k) => ir.copyToChannel(a, k)); this.rv = C.createConvolver(); this.rv.buffer = ir; const rg = C.createGain(); rg.gain.value = 0.35; this.rv.connect(rg); rg.connect(this.m); this.next = C.currentTime + 0.4; this.beat = 0; this.deg = 5; C.suspend();
  }
  pluck(f, t, g, dur = 1.6) { const C = this.c, o = C.createOscillator(), o2 = C.createOscillator(), a = C.createGain(), lp = C.createBiquadFilter(); o.type = 'triangle'; o2.type = 'sawtooth'; o.frequency.setValueAtTime(f * 1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); o2.frequency.value = f * 2.002; lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 9, t); lp.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.5); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.004); a.gain.exponentialRampToValueAtTime(0.0008, t + dur); const g2 = C.createGain(); g2.gain.value = 0.22; o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(a); a.connect(this.m); a.connect(this.rv); o.start(t); o2.start(t); o.stop(t + dur); o2.stop(t + dur); }
  pad(f, t, d) { const C = this.c, a = C.createGain(), lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.045, t + d * 0.4); a.gain.linearRampToValueAtTime(0, t + d * 1.15); for (const k of [1, 1.003, 1.5]) { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * k; o.connect(lp); o.start(t); o.stop(t + d * 1.2); } lp.connect(a); a.connect(this.rv); a.connect(this.m); }
  noise(f0, f1, d, g) { if (!this.c || !this.on) return; const C = this.c, t = C.currentTime, s = C.createBufferSource(), f = C.createBiquadFilter(), a = C.createGain(); s.buffer = this.nb; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(f); f.connect(a); a.connect(this.m); s.start(t, Math.random()); s.stop(t + d); }
  sfx(n, x) {
    if (!this.c || !this.on) return; const t = this.c.currentTime; if (n === 'cast') { this.noise(3200, 700, 0.22, 1.1); this.pluck(196 + Math.random() * 20, t + 0.09, 0.16, 0.5); } else if (n === 'release') this.noise(500, 2400, 0.35, 0.7); else if (n === 'jump') this.noise(400, 1300, 0.2, 0.6); else if (n === 'land') this.noise(220, 70, 0.28, Math.min(2.4, 0.6 + (x || 0) * 0.04)); else if (n === 'wall') this.noise(500, 160, 0.16, 1.1); else if (n === 'open') this.noise(260, 1100, 0.4, 1.4); else if (n === 'fold') this.noise(1100, 300, 0.25, 0.9); else if (n === 'splash') { this.noise(1800, 260, 0.9, 2.2); this.noise(300, 1900, 1.1, 1.2); } else if (n === 'deliver') [0, 2, 4, 7, 9].forEach((d, i) => this.pluck(440 * Math.pow(2, [0, 2, 4, 7, 12][i] / 12), t + i * 0.075, 0.2, 1.8));
  }
  update(speed) {
    if (!this.c || !this.on || !this.vao) return; const C = this.c, t = C.currentTime; this.wg.gain.setTargetAtTime(0.1 + Math.min(1.5, Math.pow(speed / 48, 2) * 1.5), t, 0.12); this.wf.frequency.setTargetAtTime(240 + speed * 15, t, 0.15);
    const S = [0, 2, 4, 7, 9], R = 146.83; while (this.next < t + 0.3) { const b = this.beat++, bar = Math.floor(b / 16), root = [0, 9, 7, 4][bar % 4]; if (b % 16 === 0) this.pad((R / 2) * Math.pow(2, root / 12), this.next, 5); if (Math.random() < (b % 4 === 0 ? 0.85 : b % 2 === 0 ? 0.5 : 0.18)) { this.deg = Math.max(0, Math.min(14, this.deg + Math.round((Math.random() - 0.5) * 5))); this.pluck(R * 2 * Math.pow(2, Math.floor(this.deg / 5) - 0 + S[this.deg % 5] / 12), this.next, 0.055 + (b % 8 === 0 ? 0.03 : 0), 2); } this.next += 0.29; }
  }
}
