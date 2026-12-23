// Small UI helpers: escaping, number tickers, confetti, toast, bottom sheet.
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const $ = (s, r = document) => r.querySelector(s);

export function tween(el, to, fmt, dur = 800) {
  const from = el.dataset.v == null ? to : +el.dataset.v;
  el.dataset.v = to;
  cancelAnimationFrame(el._raf);
  if (reduced || Math.abs(from - to) < 1e-9) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = t => {
    const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(from + (to - from) * e);
    if (k < 1) el._raf = requestAnimationFrame(step);
  };
  el._raf = requestAnimationFrame(step);
}

// Confetti on a full-screen canvas.
const cv = document.getElementById('fx');
const ctx = cv.getContext('2d');
let parts = [], running = false;
function size() { cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; }
addEventListener('resize', size); size();
const COLORS = ['#ffb612', '#16130e', '#ffd35c', '#ffffff', '#ffb612', '#ff7a1a'];
export function confetti(x = innerWidth / 2, y = innerHeight / 3, n = 140, spread = 1) {
  if (reduced) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (4 + Math.random() * 9) * spread;
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6 * spread, r: 3 + Math.random() * 5,
                 c: COLORS[i % COLORS.length], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, life: 1 });
  }
  if (!running) { running = true; requestAnimationFrame(loop); }
}
function loop() {
  const d = devicePixelRatio;
  ctx.clearRect(0, 0, cv.width, cv.height);
  for (const p of parts) {
    p.vy += 0.32; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 0.008;
    ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
    ctx.translate(p.x * d, p.y * d); ctx.rotate(p.rot); ctx.fillStyle = p.c;
    ctx.fillRect(-p.r * d, -p.r * d * 0.45, p.r * 2 * d, p.r * 0.9 * d); ctx.restore();
  }
  parts = parts.filter(p => p.life > 0 && p.y < innerHeight + 40);
  if (parts.length) requestAnimationFrame(loop); else { running = false; ctx.clearRect(0, 0, cv.width, cv.height); }
}
export function burstAt(el, n = 26) {
  const r = el.getBoundingClientRect();
  if (!r.width) return; // hidden behind the list view
  confetti(r.right - 30, r.top + r.height / 2, n, 0.45);
}

let tt;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2400);
}
export function haptic() { try { navigator.vibrate?.(12); } catch { /* none */ } }

// Bottom sheet. render(panel) fills it; returns nothing.
const sheet = document.getElementById('sheet');
const panel = sheet.querySelector('.sheet-panel');
let onClose = null, gen = 0;
export function openSheet(render, close) {
  gen++;
  onClose = close || null;
  panel.innerHTML = '';
  render(panel);
  sheet.hidden = false;
  document.body.classList.add('locked');
  requestAnimationFrame(() => sheet.classList.add('on'));
}
export function closeSheet() {
  sheet.classList.remove('on');
  document.body.classList.remove('locked');
  const cb = onClose, g = ++gen; onClose = null;
  setTimeout(() => { if (g === gen) { sheet.hidden = true; panel.innerHTML = ''; } }, reduced ? 0 : 260);
  cb?.();
}
export const sheetPanel = panel;
sheet.querySelector('.sheet-scrim').addEventListener('click', closeSheet);
addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
