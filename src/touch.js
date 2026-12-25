// Điều khiển cảm ứng: cần gạt bên trái, vuốt để nhìn, cụm nút bên phải.
const ICON = {
  swing: '<path d="M5 3l7 8"/><circle cx="14" cy="13" r="2.6"/><path d="M14 16v3M11 21l3-3 3 3"/>',
  glide: '<path d="M2 13c5-7 8-6 10-2 2-4 5-5 10 2-5-2-8-1-10 2-2-3-5-4-10-2z"/>',
  zip: '<path d="M4 20L18 6M10 5h9v9"/>',
  dive: '<path d="M12 3v16M5 13l7 7 7-7"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  time: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
};
const btn = (k, label) => `<button type="button" data-t="${k}" aria-label="${label}"><svg viewBox="0 0 24 24">${ICON[k]}</svg><span>${label}</span></button>`;

export const isTouch = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');

export class Touch {
  constructor({ look, jump, zip, pause, time }) {
    this.x = 0; this.y = 0; this.mag = 0; this.swing = this.glide = this.dive = false; this.live = false;
    const el = (this.el = document.createElement('div')); el.id = 'touch'; el.hidden = true;
    el.innerHTML = `<div class="zone"></div><div class="stick"><i></i></div><div class="pad">${btn('dive', 'Bổ nhào')}${btn('zip', 'Kéo')}${btn('glide', 'Lượn')}${btn('swing', 'Đu')}</div><div class="top">${btn('time', 'Đổi giờ')}${btn('pause', 'Dừng')}</div>`;
    document.body.append(el); const zone = el.querySelector('.zone'), stick = el.querySelector('.stick'), knob = stick.firstElementChild, R = 52;
    this.ids = new Map(); // mỗi ngón tay giữ một vai: 'stick', 'look' hoặc tên nút
    const home = () => { stick.style.left = stick.style.top = ''; stick.classList.remove('on'); knob.style.transform = ''; this.x = this.y = this.mag = 0; };
    zone.addEventListener('pointerdown', (e) => {
      zone.setPointerCapture(e.pointerId); const left = e.clientX < innerWidth * 0.45 && ![...this.ids.values()].some((v) => v.k === 'stick');
      this.ids.set(e.pointerId, { k: left ? 'stick' : 'look', x: e.clientX, y: e.clientY }); if (left) { stick.classList.add('on'); stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; }
    });
    const move = (e) => {
      const s = this.ids.get(e.pointerId); if (!s) return;
      if (s.k === 'stick') { let dx = e.clientX - s.x, dy = e.clientY - s.y; const l = Math.hypot(dx, dy), k = Math.min(1, l / R); if (l > R) { dx *= R / l; dy *= R / l; } knob.style.transform = `translate(${dx}px,${dy}px)`; const dead = k < 0.16; this.x = dead ? 0 : dx / R; this.y = dead ? 0 : -dy / R; this.mag = dead ? 0 : k; return; }
      look(e.clientX - s.x, e.clientY - s.y); s.x = e.clientX; s.y = e.clientY; // vuốt trên nút cũng xoay được camera
    };
    const up = (e) => { const s = this.ids.get(e.pointerId); if (!s) return; this.ids.delete(e.pointerId); if (s.k === 'stick') home(); else if (s.b) { s.b.classList.remove('on'); if (s.k in this) this[s.k] = false; } };
    zone.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) zone.addEventListener(n, up);
    for (const b of el.querySelectorAll('[data-t]')) {
      const k = b.dataset.t; b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); this.ids.set(e.pointerId, { k, b, x: e.clientX, y: e.clientY }); if (k === 'swing') { this.swing = true; jump(); } else if (k === 'glide' || k === 'dive') this[k] = true; else if (k === 'zip') zip(); else if (k === 'time') time(); });
      b.addEventListener('pointermove', (e) => { if (k !== 'pause' && k !== 'time') move(e); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, (e) => { up(e); if (k === 'pause' && n === 'pointerup') pause(); });
    }
    this.home = home; el.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('touchmove', (e) => { if (this.live && !el.hidden) e.preventDefault(); }, { passive: false });
  }
  reset() { this.ids.clear(); this.swing = this.glide = this.dive = false; this.home(); for (const b of this.el.querySelectorAll('.on')) b.classList.remove('on'); }
  show(on, demo) { this.live = on; this.el.hidden = !on; this.el.classList.toggle('demo', !!demo); if (!on) this.reset(); }
}
