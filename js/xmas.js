// The Christmas greeting: a gift on a snowy field opens into a parlay, the ticket folds
// into a paper plane, and the plane strings the lights on a tree. Loaded only when played.
import { reduced } from './fx.js';

export const SEEN = 'parlaypal.xmas26';
const TAU = Math.PI * 2, GOLD = '#ffc220', LIGHTS = ['#ffd21f', '#ff4b7d', '#4d8dff', '#fff1c9', '#ff8a2a', '#43e08a'];
const DISP = '"Big Shoulders Display", "Arial Narrow", Impact, sans-serif', HAND = '"Caveat Brush", "Bradley Hand", cursive';
const LEGS = [['Santa anytime TD', 'Touches down on every roof'], ['Reindeer over 8.5', 'Nine, counting Rudolph'], ['Snow covers the spread', 'And the whole field'], ['Alley on the nice list', 'Lock of the year']];
const HIT = [2.1, 3.0, 3.9, 5.5], CHANCE = ['1%', '9%', '34%', '71%', '100%'];
const FOLD = 6.7, FLY = 7.5, TOP = 12, NAME = 12.5, SIGN = 14.6, END = 16;
const QUOTES = [['Kamikaze bet!', 'chip', 7.7], ['King of the court', 'basketball', 8.8], ['Gauthier anytime', 'puck', 9.9]], QEND = 11.6;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), prog = (t, a, d) => clamp((t - a) / d);
const out3 = k => 1 - (1 - k) ** 3, io = k => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const back = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); draw(c.getContext('2d'), c.width, c.height); return c; }
const glows = {};
const glow = c => glows[c] ||= canvas(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.14, c); g.addColorStop(0.4, c + '55'); g.addColorStop(1, c + '00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });

/* ---------- ornaments ---------- */
const S = 96; // sprite size
function ball(x, base, light) {
  const g = x.createRadialGradient(36, 36, 4, 48, 52, 42); g.addColorStop(0, light); g.addColorStop(0.55, base); g.addColorStop(1, '#00000088');
  x.beginPath(); x.arc(48, 54, 36, 0, TAU); x.fillStyle = base; x.fill(); x.fillStyle = g; x.fill();
}
const cap = x => { x.fillStyle = '#f3c64a'; x.fillRect(41, 8, 14, 12); x.strokeStyle = '#f3c64a'; x.lineWidth = 3; x.beginPath(); x.arc(48, 7, 5, 0, TAU); x.stroke(); };
const line = (x, c, w, f) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); f(); x.stroke(); };
const ORN = {
  football: x => {
    x.save(); x.translate(48, 54); x.rotate(-0.5); x.beginPath(); x.moveTo(-42, 0); x.quadraticCurveTo(0, -46, 42, 0); x.quadraticCurveTo(0, 46, -42, 0);
    const g = x.createRadialGradient(-10, -14, 2, 0, 0, 44); g.addColorStop(0, '#d98448'); g.addColorStop(0.6, '#94471f'); g.addColorStop(1, '#5a240d'); x.fillStyle = g; x.fill();
    x.clip(); line(x, '#fff', 5, () => { x.moveTo(-25, -30); x.lineTo(-25, 30); x.moveTo(25, -30); x.lineTo(25, 30); });
    line(x, '#fff', 3.5, () => { x.moveTo(-13, -4); x.lineTo(13, -4); for (let i = -10; i <= 10; i += 5) { x.moveTo(i, -9); x.lineTo(i, 1); } }); x.restore();
  },
  basketball: x => { ball(x, '#f0761d', '#ffb469'); x.save(); x.beginPath(); x.arc(48, 54, 36, 0, TAU); x.clip(); line(x, '#4a1c06', 3, () => { x.moveTo(12, 54); x.lineTo(84, 54); x.moveTo(48, 18); x.lineTo(48, 90); x.moveTo(20, 26); x.quadraticCurveTo(46, 54, 20, 82); x.moveTo(76, 26); x.quadraticCurveTo(50, 54, 76, 82); }); x.restore(); },
  baseball: x => { ball(x, '#f1ece2', '#fff'); line(x, '#d3202f', 3, () => { x.moveTo(25, 28); x.quadraticCurveTo(46, 54, 25, 80); x.moveTo(71, 28); x.quadraticCurveTo(50, 54, 71, 80); for (const y of [36, 46, 56, 66, 74]) { const d = 9 - Math.abs(y - 54) * 0.33; x.moveTo(24 + d, y); x.lineTo(33 + d, y - 3); x.moveTo(72 - d, y); x.lineTo(63 - d, y - 3); } }); },
  puck: x => { x.fillStyle = '#0c0d14'; x.beginPath(); x.ellipse(48, 66, 40, 17, 0, 0, TAU); x.fill(); x.fillRect(8, 46, 80, 20); x.fillStyle = '#3a3d52'; x.beginPath(); x.ellipse(48, 46, 40, 17, 0, 0, TAU); x.fill(); x.fillStyle = GOLD; x.font = '900 22px ' + DISP; x.textAlign = 'center'; x.save(); x.translate(48, 53); x.scale(1.3, 0.8); x.fillText('★', 0, 0); x.restore(); },
  chip: (x, c = '#e01c63') => {
    x.fillStyle = c; x.beginPath(); x.arc(48, 54, 37, 0, TAU); x.fill();
    x.strokeStyle = '#fff'; x.lineWidth = 12; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(48, 54, 31, i * TAU / 6 - 0.2, i * TAU / 6 + 0.2); x.stroke(); }
    x.fillStyle = '#fff'; x.beginPath(); x.arc(48, 54, 23, 0, TAU); x.fill(); x.fillStyle = c; x.font = '900 34px ' + DISP; x.textAlign = 'center'; x.fillText('$', 48, 66);
  },
  blue: x => ORN.chip(x, '#2b5cff'),
  dice: x => { x.save(); x.translate(48, 55); x.rotate(0.25); x.fillStyle = '#d3202f'; x.beginPath(); x.roundRect(-31, -31, 62, 62, 13); x.fill(); x.fillStyle = '#ffffff2e'; x.beginPath(); x.roundRect(-31, -31, 62, 26, 13); x.fill(); x.fillStyle = '#fff'; for (const [a, b] of [[-15, -15], [15, 15], [0, 0], [15, -15], [-15, 15]]) { x.beginPath(); x.arc(a, b, 6.5, 0, TAU); x.fill(); } x.restore(); },
  gold: x => ball(x, '#f2b01e', '#fff3b8'), rose: x => ball(x, '#d3164f', '#ff9db8'),
};
function star(x, r, inner = 0.46) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * inner : r; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); }
function hat(x, s) { // brim centred on 0,0
  x.save(); x.scale(s, s); x.fillStyle = '#e0203b'; x.beginPath(); x.moveTo(-11, 0); x.quadraticCurveTo(-7, -17, 5, -18); x.quadraticCurveTo(17, -17, 18, -6); x.quadraticCurveTo(11, -12, 8, -9); x.quadraticCurveTo(11, -4, 11, 0); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-14, -3.5, 28, 7.5, 4); x.fill(); x.beginPath(); x.arc(18, -4, 4.4, 0, TAU); x.fill(); x.restore();
}
function plane(x, s, santa) { // nose points along +x
  x.save(); x.scale(s, s); x.rotate(0.55); x.translate(-34, -22);
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(2, 22); x.lineTo(62, 2); x.lineTo(40, 46); x.lineTo(28, 30); x.fill();
  x.fillStyle = '#ffd0c2'; x.beginPath(); x.moveTo(62, 2); x.lineTo(28, 30); x.lineTo(24, 44); x.lineTo(20, 26); x.fill();
  x.fillStyle = '#e88d80'; x.beginPath(); x.moveTo(28, 30); x.lineTo(24, 44); x.lineTo(34, 38); x.fill();
  if (!santa) { x.save(); x.translate(38, 9); x.rotate(-0.42); hat(x, 0.8); x.restore(); }
  x.restore();
  if (santa) {
    x.save(); x.scale(s, s);
    x.fillStyle = '#8a4a20'; x.beginPath(); x.ellipse(-20, -12, 13, 14, -0.2, 0, TAU); x.fill(); x.fillStyle = '#5e2f12'; x.fillRect(-25, -27, 10, 5);
    x.fillStyle = '#d61f38'; x.beginPath(); x.ellipse(2, -10, 12, 14, 0.1, 0, TAU); x.fill(); x.fillStyle = '#1b1020'; x.fillRect(-9, -7, 22, 4); x.fillStyle = GOLD; x.fillRect(3, -8, 6, 6);
    x.strokeStyle = '#d61f38'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(6, -15); x.lineTo(19, -21 + Math.sin(performance.now() / 160) * 5); x.stroke();
    x.fillStyle = '#f7c9a8'; x.beginPath(); x.arc(5, -27, 7.5, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(7, -21, 8, 7, 0, 0, TAU); x.fill();
    x.fillStyle = '#1b1020'; x.beginPath(); x.arc(8.5, -28.5, 1.2, 0, TAU); x.fill(); x.save(); x.translate(4, -32); x.scale(-1, 1); x.rotate(0.1); hat(x, 0.66); x.restore(); x.restore();
  }
}

/* ---------- sound (starts from the tap that opens the gift) ---------- */
function band() {
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return null;
  let c; try { c = new A(); } catch { return null; }
  const m = c.createGain(), lim = c.createDynamicsCompressor(), wet = c.createGain(), dl = c.createDelay(1), fb = c.createGain();
  m.gain.value = 0.5; m.connect(lim); lim.connect(c.destination); dl.delayTime.value = 0.23; fb.gain.value = 0.32; wet.gain.value = 0.3; m.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(lim);
  const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const now = () => c.currentTime + 0.02, hz = n => 440 * 2 ** ((n - 69) / 12);
  const osc = (f, t, d, v, type = 'sine', f2) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(m); o.start(t); o.stop(t + d + 0.02); };
  const noise = (t, d, v, f, type = 'bandpass', q = 1) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b); b.connect(g); g.connect(m); s.start(t, Math.random() * 0.5); s.stop(t + d); };
  const bell = (n, t = now(), v = 0.3) => { osc(hz(n), t, 1.3, v); osc(hz(n) * 2, t, 0.7, v * 0.4); osc(hz(n) * 2.76, t, 0.35, v * 0.22); };
  const shake = (t, v) => noise(t, 0.09, v, 7800, 'highpass');
  function tune(str, beat, bass) { // "76:1" = note:beats
    let t = now() + 0.03; const t0 = t;
    for (const x of str.split(' ')) { const [n, b] = x.split(':'); if (+n) { bell(+n, t, 0.26); bell(+n - 12, t, 0.08); } t += b * beat; }
    for (let k = 0; t0 + k * beat < t - 0.01; k += 0.5) shake(t0 + k * beat, k % 1 ? 0.03 : 0.07);
    bass.split(' ').forEach((x, i, a) => osc(hz(+x), t0 + i * (t - t0) / a.length, 0.7, 0.2, 'triangle'));
  }
  return { ctx: c, bell, tune,
    thunk: () => { const t = now(); osc(120, t, 0.25, 0.5, 'sine', 45); noise(t, 0.06, 0.25, 1800); }, boom: v => { const t = now(); osc(90, t, 0.5, 0.35 * v, 'sine', 35); noise(t, 0.7, 0.12 * v, 900, 'lowpass'); noise(t + 0.12, 0.5, 0.03 * v, 5000, 'highpass'); },
    whoosh: () => { const t = now(); noise(t, 0.7, 0.18, 1400, 'bandpass', 0.7); }, mute: q => { m.gain.value = q ? 0 : 0.5; } };
}

/* ---------- the show ---------- */
let playing = false;
export function playGreeting({ at = null } = {}) {
  if (playing) return;
  playing = true;
  let hand = document.getElementById('xf');
  if (!hand) { const f = hand = document.createElement('link'); f.id = 'xf'; f.ready = new Promise(k => { f.onload = f.onerror = k; }); f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=Caveat+Brush&display=swap'; document.head.append(f); }
  const el = document.querySelector('#xmas') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'xmas' }));
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'A Christmas greeting');
  el.innerHTML = `<canvas aria-hidden="true"></canvas>
    <button class="xgift" aria-label="Open the present. To Alley, from Dan."><span>Tap to open</span></button>
    <div class="xticket" aria-hidden="true"><div class="xstub"><span>Christmas parlay <i>+122500</i></span><b>1%</b><small>chance of a merry Christmas</small></div>
      <ol>${LEGS.map(l => `<li><i><svg viewBox="0 0 24 24"><path d="M5 13l5 5 9-12"/></svg></i><div><b>${l[0]}</b><small>${l[1]}</small></div><em>HIT</em></li>`).join('')}</ol></div>
    <p class="xsr" role="status"></p>
    <div class="xtop"><button class="xmute" aria-label="Turn sound off" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l6 5V4L8 9z" fill="currentColor"/><path class="on" d="M17 8q3 4 0 8M20 5q5 7 0 14"/><path class="off" d="M17 9l5 6M22 9l-5 6"/></svg></button><button class="xskip">Skip</button></div>
    <div class="xend"><button class="btn hot xgo">Open my board</button><small>Tap the sky for fireworks</small></div>`;
  el.hidden = false; el.className = '';
  document.body.classList.add('locked');
  const rest = [...document.body.children].filter(n => n !== el && n.tagName !== 'SCRIPT');
  rest.forEach(n => { n.inert = true; });
  const q = s => el.querySelector(s), cv = q('canvas'), x = cv.getContext('2d'), ticket = q('.xticket'), rows = [...el.querySelectorAll('li')];
  let W, H, D = Math.min(devicePixelRatio || 1, 2), L, bg, lit, fir, name, big, T = -1, last = 0, raf = 0, snd = null, parts = [], slow = 0, done = false, muted = false;
  const fired = new Set(), once = (k, f) => { if (!fired.has(k)) { fired.add(k); f(); } };
  const spr = {}; for (const k in ORN) spr[k] = canvas(S, S, c => { ORN[k](c); if (!['puck', 'football'].includes(k)) cap(c); });
  const snow = Array.from({ length: innerWidth > 800 ? 260 : 170 }, () => ({ x: Math.random(), y: Math.random(), z: rnd(0.25, 1) ** 1.6, p: rnd(0, TAU) }));
  const towels = Array.from({ length: innerWidth > 800 ? 34 : 18 }, (_, i) => ({ x: (i + rnd(0.2, 0.8)) / (innerWidth > 800 ? 34 : 18), r: i % 3, p: rnd(0, TAU), v: rnd(7, 10) }));
  const TURNS = 6.5, bulbs = Array.from({ length: 190 }, (_, i) => ({ u: (i + 0.5) / 190, c: LIGHTS[i % 6], p: rnd(0, TAU) }));
  const kinds = ['football', 'rose', 'puck', 'chip', 'gold', 'basketball', 'baseball', 'blue', 'football', 'dice', 'puck', 'rose'];
  const orns = Array.from({ length: 34 }, (_, i) => { const u = 1 - Math.sqrt(1 - 0.9 * (i + 0.4) / 34); return { u: 0.04 + u * 1.22, a: i * 2.399, k: kinds[i % kinds.length] }; });
  // cone surface: u 0 bottom, 1 top; fir tiers swell the radius
  const radius = u => L.R * (1 - u) * (0.86 + 0.2 * (1 - (u * 5.2 % 1)));
  const on = (u, a, r = 1) => { const rr = L.R * (1 - u) * 1.02 * r; return { x: L.cx + Math.cos(a) * rr, y: L.base - u * L.h + Math.sin(a) * rr * 0.2, z: Math.sin(a) }; };

  function layout() {
    W = el.clientWidth; H = el.clientHeight; cv.width = W * D; cv.height = H * D;
    const wide = W > H * 1.05, foot = q('.xend').offsetTop; // clear of the button and the iPhone home bar
    L = { wide, foot, cx: wide ? W * 0.74 : W / 2, g: Math.min(W * 0.46, H * 0.32, 230) };
    words();
    L.base = wide ? H * 0.86 : L.sign.y - L.sign.s * 1.45;
    L.h = wide ? H * 0.66 : Math.min((L.base - name.y - name.h * 0.93) / 1.1, W * 1.2); L.R = L.h * 0.4;
    L.gx = W / 2; L.gy = H * (wide ? 0.8 : 0.72);
    bg = canvas(W * D, H * D, c => { c.scale(D, D); scenery(c); });
    lit = canvas(W * D / 2, H * D / 2, c => { c.scale(D / 2, D / 2); beams(c); });
    fir = canvas(L.R * 2.6 * D, L.h * 1.24 * D, c => { c.scale(D, D); c.translate(L.R * 1.3, L.h * 1.08); tree(c); });
  }
  function scenery(c) {
    const hz = L.hz = L.wide ? H * 0.6 : H * 0.62;
    let g = c.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#070605'); g.addColorStop(0.5, '#17130c'); g.addColorStop(0.85, '#5c420f'); g.addColorStop(1, '#d9940f');
    c.fillStyle = g; c.fillRect(0, 0, W, hz + 40);
    for (let i = 0; i < W * H / 5200; i++) { c.fillStyle = `rgba(255,245,220,${rnd(0.2, 0.9)})`; c.beginPath(); c.arc(rnd(0, W), rnd(0, hz * 0.75), rnd(0.4, 1.4), 0, TAU); c.fill(); }
    const m = Math.max(W, 600), ys = [[0.17, '#39321f'], [0.115, '#2a2518'], [0.055, '#1b1811']];
    ys.forEach(([k, col], j) => {
      const y0 = hz - H * k + 6, dip = m * 0.05; c.fillStyle = col; c.beginPath(); c.moveTo(0, y0 - dip); c.quadraticCurveTo(W / 2, y0 + dip, W, y0 - dip); c.lineTo(W, hz + 60); c.lineTo(0, hz + 60); c.fill();
      for (let r = 0; r < 3; r++) for (let px = 4; px < W; px += 9) { const t = px / W, y = y0 - dip + 4 * dip * t * (1 - t) + 9 + r * 11 + rnd(-1, 1); c.fillStyle = pick(['#ffb612', '#ffb612', '#fff', '#ffe3a3', '#8d7a48']); c.globalAlpha = rnd(0.25, 0.8); c.beginPath(); c.arc(px + rnd(-2, 2), y, 2.3, 0, TAU); c.fill(); }
      c.globalAlpha = 1; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, y0 - dip); c.quadraticCurveTo(W / 2, y0 + dip, W, y0 - dip); c.stroke();
    });
    // snowy field: stripes and yard lines run to one vanishing point
    g = c.createLinearGradient(0, hz, 0, H); g.addColorStop(0, '#11643f'); g.addColorStop(1, '#0a4a2e'); c.fillStyle = g; c.fillRect(0, hz, W, H);
    for (let i = -14; i < 14; i++) { const w = W * 0.13; if (i % 2) { c.fillStyle = '#ffffff12'; c.beginPath(); c.moveTo(W / 2 + i * w * 0.4, hz); c.lineTo(W / 2 + (i + 1) * w * 0.4, hz); c.lineTo(W / 2 + (i + 1) * w * 2.4, H); c.lineTo(W / 2 + i * w * 2.4, H); c.fill(); } }
    c.fillStyle = '#ffffffb0'; for (let i = 0; i < 6; i++) { const y = hz + (H - hz) * (0.05 + i * i * 0.036 + i * 0.02); c.fillRect(0, y, W, 1.5 + i); }
    const drift = (y, a, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); c.lineTo(0, y); for (let px = 0; px <= W + 40; px += 40) c.quadraticCurveTo(px - 20, y + Math.sin(px * 0.013 + a) * 13 - 8, px, y + Math.sin(px * 0.017 + a) * 11); c.lineTo(W, H); c.fill(); };
    drift(L.base - H * 0.012, 1, '#c9d5f2'); drift(L.base + H * 0.035, 3, '#e6ecfb'); drift(L.base + H * 0.1, 5, '#f3f6fe');
    // floodlight towers
    L.lamps = []; for (const s of [-1, 1]) {
      const tx = s < 0 ? Math.max(W * 0.1, 34) : W - Math.max(W * 0.1, 34), ty = hz - H * (L.wide ? 0.4 : 0.24), pw = L.wide ? 74 : 54;
      c.fillStyle = '#0d0b08'; c.fillRect(tx - 4, ty, 8, hz - ty); c.beginPath(); c.roundRect(tx - pw / 2, ty - 17, pw, 34, 5); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(tx - pw / 2 - 2, ty - 22, pw + 4, 8, 4); c.fill();
      for (let i = 0; i < 6; i++) L.lamps.push({ x: tx + (i % 3 - 1) * pw * 0.3, y: ty + (i < 3 ? -7 : 8), s });
    }
  }
  function beams(c) {
    c.globalCompositeOperation = 'lighter';
    for (const s of [0, 6]) { const p = L.lamps[s + 1], d = s ? -1 : 1; for (const [k, a] of [[0.25, 0.3], [0.62, 0.22]]) { const g = c.createLinearGradient(p.x, p.y, p.x + d * W * k, H); g.addColorStop(0, `rgba(255,240,200,${a})`); g.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(p.x - 18, p.y); c.lineTo(p.x + 18, p.y); c.lineTo(p.x + d * W * k + W * 0.22, H); c.lineTo(p.x + d * W * k - W * 0.22, H); c.fill(); } }
  }
  function tree(c) {
    c.fillStyle = '#4b2412'; c.fillRect(-L.R * 0.1, -4, L.R * 0.2, L.h * 0.07);
    c.fillStyle = '#062a1c'; c.beginPath(); c.moveTo(0, -L.h); c.lineTo(L.R * 0.86, 0); c.quadraticCurveTo(0, L.R * 0.24, -L.R * 0.86, 0); c.fill();
    const n = 5200; c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const u = (1 - Math.sqrt(1 - i / n)) * 1.0, a = Math.sin(i * 7.31) * 1.57 + rnd(-0.1, 0.1), rr = radius(u) * rnd(0.72, 1), px = Math.sin(a) * rr, y = -u * L.h + Math.cos(a) * rr * 0.2, l = L.R * 0.085 * (1.15 - u * 0.6), lean = px / L.R;
      const f = Math.cos(a); c.strokeStyle = Math.random() < 0.055 ? '#eaf3ff' : `hsl(${rnd(146, 164)} ${rnd(48, 66)}% ${8 + f * 13 + rnd(0, 12)}%)`; c.lineWidth = rnd(1, 2.3);
      c.beginPath(); c.moveTo(px, y); c.quadraticCurveTo(px + lean * l * 0.8, y + l * 0.2, px + lean * l * 1.2 + rnd(-3, 3), y + l * rnd(0.6, 1.1)); c.stroke();
    }
  }
  function words() {
    const bw = L.wide ? W * 0.46 : W * 0.9, bx = L.wide ? W * 0.27 : W / 2, fit = (t, w, max) => { x.font = `900 100px ${DISP}`; return Math.min(max, w / x.measureText(t).width * 100); };
    const s1 = fit('Merry Christmas', bw, H * 0.2), s2 = fit('Alley!', bw * 0.86, L.wide ? H * (H < 460 ? 0.32 : 0.36) : H * 0.2), top = L.wide ? H * (H < 460 ? 0.07 : 0.2) : q('.xtop').offsetTop + 46;
    big = { s: s1, y: top + s1 * 0.78, bx, ls: [] }; x.font = `900 ${s1}px ${DISP}`;
    let px = bx - x.measureText('Merry Christmas').width / 2; for (const ch of 'Merry Christmas') { const w = x.measureText(ch).width; big.ls.push({ ch, x: px + w / 2 }); px += w; }
    x.font = `900 ${s2}px ${DISP}`; const nw = x.measureText('Alley!').width + 30, nh = s2 * 1.16, y = big.y + s2 * 0.86 + s1 * 0.14;
    const face = canvas(nw * D, nh * D, c => { c.scale(D, D); c.font = `900 ${s2}px ${DISP}`; c.textAlign = 'center'; const o = s2 * 0.045, X = nw / 2, Y = s2 * 0.9; c.lineJoin = 'round'; c.lineWidth = o * 1.6;
      c.strokeStyle = c.fillStyle = '#000'; c.strokeText('Alley!', X, Y + o); c.fillText('Alley!', X, Y + o); c.strokeStyle = c.fillStyle = '#ffb612'; c.strokeText('Alley!', X, Y - o * 0.8); c.fillText('Alley!', X, Y - o * 0.8); c.fillStyle = '#17130c'; c.fillText('Alley!', X, Y); });
    const pts = [], st = Math.max(6, s2 / 15), mask = canvas(nw, nh, c => { c.font = `900 ${s2}px ${DISP}`; c.textAlign = 'center'; c.fillText('Alley!', nw / 2, s2 * 0.9); }), md = mask.getContext('2d').getImageData(0, 0, mask.width, mask.height).data;
    for (let j = st / 2, r = 0; j < mask.height; j += st * 0.87, r++) for (let i = r % 2 ? st : st / 2; i < mask.width; i += st) if (md[((j | 0) * mask.width + (i | 0)) * 4 + 3] > 200) pts.push({ x: i, y: j, d: rnd(0, 0.55), a: rnd(0, TAU), r: rnd(60, 260), c: pick([GOLD, GOLD, '#fff1c9', '#ffb02e']), p: rnd(0, TAU) });
    name = { face, pts, x: bx - nw / 2, y: y - s2 * 0.9, w: nw, h: nh, st };
    L.sign = { x: L.wide ? bx : W / 2, y: L.wide ? Math.min(y + H * 0.17, L.foot - 16) : L.foot - 16, s: L.wide ? H * 0.12 : Math.min(H * 0.07, 60) };
  }

  // gold towels twirling in the stands
  function rally(now) {
    const a = prog(T, 1.4, 0.6); if (!a) return; const s = L.wide ? 13 : 10; x.fillStyle = '#ffb612';
    for (const t of towels) {
      const y0 = L.hz - H * [0.17, 0.115, 0.055][t.r] + 6, dip = Math.max(W, 600) * 0.05, y = y0 - dip + 4 * dip * t.x * (1 - t.x) + 12, w = reduced ? t.p : now * t.v + t.p, c = Math.cos(w), q = Math.sin(w);
      x.globalAlpha = a; x.beginPath(); x.moveTo(t.x * W, y); x.quadraticCurveTo(t.x * W + c * s * 0.6 - q * 3, y - s * 0.7 + q * s * 0.3, t.x * W + c * s * 1.3, y - s + q * s * 0.5); x.lineTo(t.x * W + c * s * 1.1 + 4, y - s * 0.3 + q * s * 0.5); x.quadraticCurveTo(t.x * W + c * s * 0.5, y - 1, t.x * W + 3, y + 3); x.fill();
    }
    x.globalAlpha = 1;
  }
  // fan signs with her favourite calls, while the tree goes up
  function signs(now) {
    if (T < QUOTES[0][2] || T > QEND + 0.6 || reduced) return;
    const bx = L.wide ? W * 0.27 : W / 2, s = L.wide ? Math.min(H * 0.1, 74) : Math.min(W * 0.108, H * 0.062);
    x.font = `${s}px ${HAND}`; x.textAlign = 'left';
    QUOTES.forEach(([t, k, at], i) => {
      const a = prog(T, at, 0.45), out = prog(T, QEND + i * 0.08, 0.4); if (!a || out >= 1) return;
      const w = x.measureText(t).width + s * 1.95, h = s * 1.38, side = i % 2 ? 1 : -1, z = back(a) * (1 - out * out);
      x.save(); x.translate(bx + side * (L.wide ? W * 0.03 : W * 0.02), (L.wide ? H * 0.22 : H * 0.125) + i * s * (L.wide ? 1.75 : 1.6) - out * 40); x.rotate(side * 0.045 + Math.sin(now * 3 + i) * 0.014); x.scale(z, z);
      x.fillStyle = '#000'; x.beginPath(); x.roundRect(-w / 2 + 4, -h / 2 + 5, w, h, 9); x.fill(); x.fillStyle = i % 2 ? '#fff' : '#ffb612'; x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, 9); x.fill();
      x.fillStyle = '#16130e'; x.fillText(t, -w / 2 + s * 1.5, s * 0.32); x.translate(-w / 2 + s * 0.82, -s * 0.06); x.rotate(Math.sin(now * 4 + i) * 0.2); x.drawImage(spr[k], -s * 0.6, -s * 0.6, s * 1.2, s * 1.2); x.restore();
    });
  }

  const spark = (px, py, n, v, cs = LIGHTS, g = 90, life = 1) => { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), k = v * Math.random() ** 0.5; parts.push({ x: px, y: py, vx: Math.cos(a) * k, vy: Math.sin(a) * k, g, c: pick(cs), l: life * rnd(0.6, 1.2), m: life, s: rnd(4, 9) }); } };
  const toss = (px, py, n, v, keys) => { for (let i = 0; i < n; i++) parts.push({ x: px, y: py, vx: rnd(-0.6, 0.6) * v, vy: -rnd(0.55, 1.1) * v, g: v * 1.25, k: pick(keys), l: 3.4, m: 3.4, s: rnd(20, 38), r: rnd(0, TAU), vr: rnd(-6, 6) }); };
  // shells that burst into a heart, a football, a dollar sign or a star
  const SHAPES = {
    ring: Array.from({ length: 60 }, (_, i) => { const a = i / 60 * TAU, k = i % 3 ? 1 : 0.55; return [Math.cos(a) * k, Math.sin(a) * k]; }),
    heart: Array.from({ length: 56 }, (_, i) => { const a = i / 56 * TAU; return [Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]; }),
    football: [...Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU, c = Math.cos(a); return [c * 1.15, Math.sin(a) * (1 - c * c * 0.35) * 0.62]; }), ...Array.from({ length: 9 }, (_, i) => [(i - 4) * 0.1, 0]), ...[-0.3, -0.1, 0.1, 0.3].flatMap(k => [[k, -0.12], [k, 0.12]])],
    star: Array.from({ length: 60 }, (_, i) => { const e = i / 6, j = e | 0, f = e - j, v = n => { const a = -Math.PI / 2 + n * Math.PI / 5, r = n % 2 ? 0.45 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; }, p = v(j), w = v(j + 1); return [p[0] + (w[0] - p[0]) * f, p[1] + (w[1] - p[1]) * f]; }),
    dollar: (() => { const p = [], c = canvas(60, 80, k => { k.font = '900 78px ' + DISP; k.textAlign = 'center'; k.fillText('$', 30, 68); }).getContext('2d').getImageData(0, 0, 60, 80).data; for (let j = 2; j < 80; j += 6) for (let i = 2; i < 60; i += 6) if (c[(j * 60 + i) * 4 + 3] > 150) p.push([(i - 30) / 38, (j - 40) / 38]); return p; })(),
  };
  function firework(px, py, kind = pick(['ring', 'ring', 'heart', 'football', 'star', 'dollar']), v = rnd(0.8, 1.15)) {
    const c = { heart: '#ff4b7d', football: '#ff8a2a', dollar: '#43e08a', star: GOLD }[kind] || pick(LIGHTS), sp = Math.min(W, H) * 0.34 * v;
    for (const [a, b] of SHAPES[kind]) parts.push({ x: px, y: py, vx: a * sp, vy: b * sp, g: 26, drag: 1.7, c: Math.random() < 0.2 ? '#fff1c9' : c, l: rnd(1.3, 1.9), m: 1.8, s: 9, fw: 1 });
    parts.push({ x: px, y: py, vx: 0, vy: 0, g: 0, c, l: 0.35, m: 0.35, s: 150 });
    snd?.boom(0.8);
  }
  const launch = (px, py, kind) => parts.push({ x: px + rnd(-40, 40), y: L.base, tx: px, ty: py, t: 0, sx: px + rnd(-50, 50), l: 9, m: 9, c: '#fff1c9', s: 10, shell: kind || true });

  function drawParts(dt) {
    x.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      if (p.shell) { p.t += dt / 0.75; const k = out3(clamp(p.t)); p.x = p.sx + (p.tx - p.sx) * k; p.y = L.base + (p.ty - L.base) * k; if (Math.random() < 0.8) parts.push({ x: p.x, y: p.y, vx: rnd(-8, 8), vy: rnd(5, 30), g: 40, c: '#ffb02e', l: 0.45, m: 0.45, s: 5 }); if (p.t >= 1) { p.l = 0; firework(p.tx, p.ty, p.shell === true ? undefined : p.shell); } }
      else { const dr = p.drag ? Math.exp(-p.drag * dt) : 1; p.vx *= dr; p.vy = p.vy * dr + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt; }
      if (p.k) continue;
      const a = clamp(p.l / p.m * 1.6), s = p.s * (p.fw ? 0.75 + 0.5 * a : 1);
      if (a <= 0) continue;
      x.globalAlpha = a * (p.fw && p.l < 0.7 ? rnd(0.35, 1) : 1); x.drawImage(glow(p.c), p.x - s, p.y - s, s * 2, s * 2);
    }
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    for (const p of parts) if (p.k) { p.r += p.vr * dt; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.scale(p.coin ? Math.cos(p.r * 2) : 1, 1); x.globalAlpha = clamp(p.l * 2); x.drawImage(spr[p.k], -p.s / 2, -p.s / 2, p.s, p.s); x.restore(); }
    parts = parts.filter(p => p.l > 0 && p.y < H + 60); if (parts.length > 1500) parts.splice(0, parts.length - 1500);
  }
  function gift(t, now) {
    const open = T < 0 ? 0 : T, s = L.g, fade = 1 - prog(open, 5.8, 0.9); if (fade <= 0) return;
    const wob = T < 0 && !reduced ? Math.sin(now * 14) * Math.max(0, Math.sin(now * 1.7) - 0.55) * 0.12 : 0, hop = T < 0 && !reduced ? Math.max(0, Math.sin(now * 1.7) - 0.55) * -22 : 0, sq = 1 + Math.sin(prog(open, 0, 0.4) * Math.PI) * 0.12;
    x.save(); x.globalAlpha = fade; x.translate(L.gx, L.gy); x.fillStyle = '#0d235055'; x.beginPath(); x.ellipse(0, 4, s * 0.62, s * 0.09, 0, 0, TAU); x.fill();
    x.globalCompositeOperation = 'lighter'; const gl = T < 0 ? 0.35 + 0.12 * Math.sin(now * 2.4) : 0.9; x.globalAlpha = gl * fade; x.drawImage(glow('#ffb02e'), -s * 1.5, -s * 1.9, s * 3, s * 3); x.globalCompositeOperation = 'source-over'; x.globalAlpha = fade;
    x.translate(0, hop); x.rotate(wob); x.scale(2 - sq, sq);
    const w = s * 0.88, h = s * 0.62; let g = x.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, '#15120d'); g.addColorStop(0.5, '#3a3325'); g.addColorStop(1, '#0d0b08');
    x.fillStyle = g; x.beginPath(); x.roundRect(-w / 2, -h, w, h, 7); x.fill(); // wrapped in football laces
    x.save(); x.clip(); x.globalAlpha = 0.45 * fade; for (let i = -2; i <= 2; i++) for (let j = 0; j < 3; j++) x.drawImage(spr[(i + j) % 2 ? 'football' : 'chip'], i * w * 0.23 - 14 + (j % 2) * 14, -h + 6 + j * h * 0.33, 30, 30); x.restore();
    x.fillStyle = GOLD; x.fillRect(-w * 0.09, -h, w * 0.18, h);
    if (T >= 0) { x.globalCompositeOperation = 'lighter'; const b = x.createLinearGradient(0, -h, 0, -h - H * 0.6); b.addColorStop(0, '#fff3c4cc'); b.addColorStop(1, '#fff3c400'); x.globalAlpha = prog(open, 0.25, 0.3) * fade; x.fillStyle = b; x.beginPath(); x.moveTo(-w * 0.44, -h); x.lineTo(w * 0.44, -h); x.lineTo(w * 1.1, -h - H * 0.6); x.lineTo(-w * 1.1, -h - H * 0.6); x.fill(); x.globalCompositeOperation = 'source-over'; x.globalAlpha = fade; }
    const k = prog(open, 0.25, 1.5); if (k < 1) { // lid and bow
      x.save(); x.translate(k * W * 0.5, -h - Math.sin(k * 2.6) * H * 0.42); x.rotate(k * 5); x.fillStyle = '#5a4b28'; x.beginPath(); x.roundRect(-w * 0.55, -s * 0.09, w * 1.1, s * 0.18, 6); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-w * 0.55, -s * 0.12, w * 1.1, s * 0.07, 6); x.fill(); x.fillStyle = GOLD; x.fillRect(-w * 0.09, -s * 0.09, w * 0.18, s * 0.18);
      for (const d of [-1, 1]) { x.fillStyle = '#ffd21f'; x.beginPath(); x.moveTo(0, -s * 0.1); x.bezierCurveTo(d * s * 0.1, -s * 0.42, d * s * 0.42, -s * 0.36, d * s * 0.3, -s * 0.16); x.quadraticCurveTo(d * s * 0.2, -s * 0.06, 0, -s * 0.1); x.fill(); x.fillStyle = '#d99a00'; x.beginPath(); x.ellipse(d * s * 0.2, -s * 0.2, s * 0.07, s * 0.045, d * -0.6, 0, TAU); x.fill(); } x.fillStyle = '#ffe985'; x.beginPath(); x.arc(0, -s * 0.11, s * 0.065, 0, TAU); x.fill(); x.restore();
    }
    if (T < 0.25) { x.save(); x.translate(w * 0.13, -h * 0.5); x.rotate(0.13); x.font = `${s * 0.115}px ${HAND}`; x.fillStyle = '#fffaf0'; x.beginPath(); x.roundRect(-s * 0.08, -s * 0.16, Math.max(x.measureText('From: Dan').width + s * 0.16, s * 0.4), s * 0.32, 6); x.fill(); x.fillStyle = '#c0123f'; x.beginPath(); x.arc(-s * 0.035, 0, s * 0.018, 0, TAU); x.fill(); x.font = `${s * 0.115}px ${HAND}`; x.fillText('To: Alley', s * 0.02, -s * 0.03); x.fillText('From: Dan', s * 0.02, s * 0.095); x.restore(); }
    x.restore();
  }
  function heroTree(t, now) {
    const u = T < FLY ? 0 : io(prog(T, FLY, TOP - FLY)) * 0.45 + prog(T, FLY, TOP - FLY) * 0.55, spin = now * 0.35, inn = prog(T, FLY - 0.3, 0.5); if (!inn) return;
    const pa = u * TURNS * TAU + Math.PI * 0.5, P = on(u, pa, 1.18), flying = T >= FLY && T < TOP, all = T >= TOP, warm = all ? 1 : 0.75;
    const lights = back => { x.globalCompositeOperation = 'lighter'; for (const b of bulbs) { if (b.u > u) break; const p = on(b.u, b.u * TURNS * TAU + Math.PI * 0.5 + (all ? spin - spin0 : 0), 1.0); if (p.z < 0 !== back) continue; const age = u - b.u, tw = reduced ? 0.9 : 0.62 + 0.38 * Math.sin(now * 3.2 + b.p), s = (4.5 + 3.5 * p.z + (age < 0.03 && !all ? 9 : 0)) * L.h / 330 * 2; x.globalAlpha = back ? 0.18 : tw * warm; x.drawImage(glow(b.c), p.x - s, p.y - s, s * 2, s * 2); } x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; };
    if (all && spin0 == null) spin0 = spin;
    x.globalAlpha = 0.5 * inn; x.fillStyle = '#5f76b4'; x.beginPath(); x.ellipse(L.cx, L.base + L.h * 0.055, L.R * 1.05, L.R * 0.17, 0, 0, TAU); x.fill(); x.globalAlpha = 1;
    lights(true); if (flying && P.z < 0) flier(P, pa);
    // the tree is revealed as the plane climbs
    const fw = fir.width / D, fh = fir.height / D, cut = L.base - (u + 0.05) * L.h, y0 = L.base - L.h * 1.08; x.save(); x.beginPath(); x.moveTo(0, H); x.lineTo(0, cut); for (let i = 0; i <= 12; i++) x.lineTo(L.cx - L.R * 1.3 + i * L.R * 0.217, cut + (all ? -L.h : Math.sin(i * 1.3 + now * 5) * 7)); x.lineTo(W, all ? cut - L.h : cut); x.lineTo(W, H); x.clip();
    if (all) { x.globalAlpha = 1; } x.drawImage(fir, L.cx - L.R * 1.3, y0, fw, fh); x.restore();
    const sway = all && !reduced ? spin - spin0 : 0;
    const od = orns.map(o => ({ o, p: on(o.u, o.a + sway * 0.6, 0.97) })).filter(q => q.p.z > -0.12 && q.o.u < u).sort((a, b) => a.p.z - b.p.z);
    for (const { o, p } of od) { const k = back(prog(u - o.u, 0, 0.09)), s = L.h * 0.098 * (0.72 + 0.35 * p.z) * k, edge = clamp((p.z + 0.12) * 5); x.save(); x.globalAlpha = edge; x.translate(p.x, p.y); x.rotate(reduced ? 0 : Math.sin(now * 2 + o.a) * 0.12); x.drawImage(spr[o.k], -s / 2, -s * 0.1, s, s); x.restore(); }
    lights(false); if (flying && P.z >= 0) flier(P, pa);
    // presents under the tree
    const pk = back(prog(T, TOP - 0.6, 0.7)); if (pk > 0) for (const [dx, w, h, c, r] of [[-0.92, 0.34, 0.26, '#2b5cff', '#fff'], [-0.55, 0.26, 0.2, GOLD, '#d3164f'], [0.5, 0.36, 0.24, '#16130e', GOLD], [0.88, 0.24, 0.32, '#fff', '#e01c63']]) { x.save(); x.translate(L.cx + dx * L.R, L.base + L.h * 0.085); x.scale(L.R * pk, L.R * pk); x.fillStyle = c; x.fillRect(-w / 2, -h, w, h); x.fillStyle = '#0000001f'; x.fillRect(0, -h, w / 2, h); x.fillStyle = r; x.fillRect(-0.025, -h, 0.05, h); x.beginPath(); x.ellipse(-0.05, -h - 0.02, 0.055, 0.03, 0.5, 0, TAU); x.ellipse(0.05, -h - 0.02, 0.055, 0.03, -0.5, 0, TAU); x.fill(); x.restore(); }
    if (T > TOP - 0.05) { const k = back(prog(T, TOP - 0.05, 0.6)), r = L.h * 0.075 * k, ty = L.base - L.h * 1.045; x.save(); x.translate(L.cx, ty); x.globalCompositeOperation = 'lighter'; const gs = r * (7 + (reduced ? 0 : Math.sin(now * 2.2) * 0.7)) + (1 - prog(T, TOP, 0.9)) * L.h * 0.8; x.globalAlpha = 0.85; x.drawImage(glow('#ffc83d'), -gs, -gs, gs * 2, gs * 2);
      x.globalAlpha = 0.3; x.fillStyle = '#fff1c9'; x.save(); x.rotate(reduced ? 0 : now * 0.25); for (let i = 0; i < 8; i++) { x.rotate(TAU / 8); x.beginPath(); x.moveTo(-r * 0.14, 0); x.lineTo(0, -r * (i % 2 ? 3 : 4.6)); x.lineTo(r * 0.14, 0); x.fill(); } x.restore(); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; star(x, r); x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.lineWidth = r * 0.16; x.stroke(); x.fillStyle = GOLD; x.fill(); star(x, r * 0.55); x.fillStyle = '#fff3b8'; x.fill(); x.restore(); }
  }
  let spin0 = null, ox = 0, oy = 0;
  function flier(P, a) {
    const s = L.h / 330 * (1.15 + 0.5 * P.z), dx = P.x - ox, dy = P.y - oy; ox = P.x; oy = P.y; const left = -Math.sin(a) < 0;
    x.save(); x.translate(P.x, P.y); if (left) x.scale(-1, 1); x.rotate(clamp(Math.atan2(dy, Math.abs(dx) + 0.01), -0.7, 0.5)); x.globalAlpha = 1; plane(x, s); x.restore();
    if (!reduced) for (let i = 0; i < 3; i++) parts.push({ x: P.x + rnd(-6, 6), y: P.y + rnd(-6, 6), vx: rnd(-25, 25), vy: rnd(-10, 35), g: 60, c: pick(LIGHTS), l: rnd(0.4, 1), m: 0.9, s: rnd(3, 8) });
  }
  function sky(now) { // Santa crosses on the paper plane, dropping winnings
    const t = T - (SIGN + 0.6); if (t < 0 || reduced) return; const n = t / 13 | 0, k = (t % 13) / 6.5; if (k > 1) return;
    const dir = n % 2 ? -1 : 1, px = dir > 0 ? -90 + k * (W + 180) : W + 90 - k * (W + 180), py = (L.wide ? H * 0.17 : L.base - L.h * 0.6) - Math.sin(k * Math.PI) * H * 0.05 + Math.sin(now * 3) * 5, s = L.wide ? 1.75 : 1.25;
    x.save(); x.translate(px, py); x.scale(dir, 1); x.rotate(-Math.cos(k * Math.PI) * 0.16); plane(x, s, true); x.globalCompositeOperation = 'lighter'; const r = 15 + Math.sin(now * 8) * 3; x.drawImage(glow('#ff2a3d'), 34 * s - r, -2 * s - r, r * 2, r * 2); x.restore();
    if (Math.random() < 0.05) parts.push({ x: px, y: py + 14, vx: dir * 30, vy: 20, g: 150, k: pick(['chip', 'blue', 'football', 'chip']), l: 3.4, m: 3.4, s: rnd(24, 34), r: 0, vr: rnd(-5, 5), coin: 0 });
    for (let i = 0; i < 2; i++) parts.push({ x: px - dir * 34, y: py + rnd(-5, 9), vx: -dir * rnd(10, 60), vy: rnd(-12, 22), g: 20, c: pick([GOLD, '#fff1c9', '#ff4b7d']), l: rnd(0.5, 1.3), m: 1.1, s: rnd(3, 8) });
  }
  function headline(now) {
    if (T < TOP) return;
    x.textAlign = 'center'; x.lineJoin = 'round'; const s = big.s; x.font = `900 ${s}px ${DISP}`;
    big.ls.forEach((l, i) => { const t = T - TOP - 0.1 - i * 0.045, k = reduced ? 1 : clamp(t / 0.55); if (k <= 0) return; const y = big.y - (1 - back(k)) * H * 0.16, o = s * 0.05; x.globalAlpha = clamp(k * 3); x.lineWidth = o * 1.5;
      x.strokeStyle = x.fillStyle = '#000'; x.strokeText(l.ch, l.x, y + o); x.fillText(l.ch, l.x, y + o); x.fillStyle = '#fff'; x.fillText(l.ch, l.x, y); });
    // sparks from the star gather into her name
    const f = prog(T, NAME + 0.95, 0.5); if (f > 0) { x.globalAlpha = f; const b = 1 + Math.sin(prog(T, NAME + 0.95, 0.5) * Math.PI) * 0.06; x.save(); x.translate(name.x + name.w / 2, name.y + name.h / 2); x.scale(b, b); x.drawImage(name.face, -name.w / 2, -name.h / 2, name.w, name.h); x.restore(); }
    x.globalCompositeOperation = 'lighter'; const sx = L.cx, sy = L.base - L.h * 1.045;
    for (const p of name.pts) { const k = reduced ? 1 : prog(T, NAME + p.d - 0.4, 1); if (k <= 0) continue; const e = io(k), ex = name.x + p.x, ey = name.y + p.y, c = Math.sin(e * Math.PI), px = sx + (ex - sx) * e + Math.cos(p.a) * p.r * c, py = sy + (ey - sy) * e + Math.sin(p.a) * p.r * c;
      const run = reduced ? 1 : 0.68 + 0.32 * Math.sin(now * 5 - p.x * 0.05 + p.y * 0.02), z = name.st * (k < 1 ? 1.1 : 0.78 + run * 0.2); x.globalAlpha = k < 1 ? 0.9 : 0.5 + run * 0.5; x.drawImage(glow(p.c), px - z, py - z, z * 2, z * 2); }
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    const k = reduced ? 1 : prog(T, SIGN, 0.9); if (k > 0) { const g = L.sign; x.font = `${g.s}px ${HAND}`; const w = x.measureText('From, Dan').width + 20; x.save(); x.beginPath(); x.rect(g.x - w / 2, g.y - g.s * 1.2, w * k, g.s * 2); x.clip(); x.fillStyle = L.wide ? '#fff' : '#c0123f'; x.fillText('From, Dan', g.x, g.y); x.restore(); if (k < 1 && k > 0) spark(g.x - w / 2 + w * k, g.y - g.s * 0.3, 2, 60, [GOLD, '#ff4b7d'], 60, 0.5); }
  }

  function cues() {
    const cen = r => { const b = r.getBoundingClientRect(); return [b.left + 30, b.top + b.height / 2]; };
    [0.35, 0.65, 0.95, 1.25].forEach((t, i) => T >= t && once('l' + i, () => snd?.thunk()));
    if (T >= 0.25) once('burst', () => { spark(L.gx, L.gy - L.g * 0.6, 120, 420, LIGHTS, 200, 1.3); toss(L.gx, L.gy - L.g * 0.5, W > 800 ? 26 : 18, H * 0.85, ['football', 'puck', 'basketball', 'chip', 'blue', 'baseball', 'dice']); snd?.whoosh(); [72, 76, 79, 84].forEach((n, i) => snd?.bell(n, snd.ctx.currentTime + 0.05 + i * 0.08, 0.2)); });
    if (T >= 0.9) once('tk', () => ticket.classList.add('in'));
    HIT.forEach((t, i) => { if (T >= t) once('h' + i, () => { if (i) ticket.classList.add('dark'); rows[i].classList.add('hit'); q('.xstub b').textContent = CHANCE[i + 1]; ticket.style.setProperty('--heat', `var(--h${i + 1})`); const [a, b] = cen(rows[i]); spark(a, b, i === 3 ? 130 : 34, i === 3 ? 420 : 190, LIGHTS, 160, 0.9); snd?.bell([72, 74, 76, 84][i]); if (i === 3) { snd?.bell(79); snd?.bell(76); ticket.classList.add('won'); toss(W / 2, H * 0.45, 12, H * 0.6, ['chip', 'blue']); } }); });
    QUOTES.forEach(([, , t], i) => { if (T >= t) once('q' + i, () => spark(L.wide ? W * 0.27 : W / 2, (L.wide ? H * 0.22 : H * 0.125) + i * H * 0.09, 40, 260, [GOLD, '#ffffff', '#ffb612'], 120, 0.8)); });
    if (T >= HIT[2] + 0.5) once('sweat', () => rows[3].classList.add('sweat'));
    if (T >= FOLD) once('fold', () => { ticket.style.setProperty('--tx', `${L.cx - W / 2}px`); ticket.style.setProperty('--ty', `${L.base - H / 2}px`); ticket.classList.add('fold'); snd?.whoosh(); });
    if (T >= FLY) once('fly', () => { ticket.hidden = true; const b = (TOP - FLY) / 16; snd?.tune('76:1 76:1 76:2 76:1 76:1 76:2 76:1 79:1 72:1.5 74:.5 76:4', b, '48 55 48 55 48 55 48 55'); });
    if (T >= TOP) once('top', () => { const y = L.base - L.h * 1.045; spark(L.cx, y, 190, 520, [GOLD, '#fff1c9', '#ffb02e'], 80, 1.5); snd?.boom(1); });
    if (T >= TOP + 0.35) once('wish', () => snd?.tune('67:1 72:1 72:.5 74:.5 72:.5 71:.5 69:1 69:1 69:1 74:1 74:.5 76:.5 74:.5 72:.5 71:1 67:1 67:1 76:1 76:.5 77:.5 76:.5 74:.5 72:1 69:1 67:.5 67:.5 69:1 74:1 71:1 72:3', 0.34, '48 48 53 53 50 50 55 55 52 52 57 53 55 48'));
    if (T >= TOP + 0.5) once('seen', () => { try { localStorage.setItem(SEEN, '1'); } catch { /* private mode */ } q('.xsr').textContent = 'Merry Christmas Alley! From, Dan'; });
    if (!reduced) { [[12.4, 0.2, 0.3, 'ring'], [13, 0.82, 0.22, 'heart'], [13.7, 0.5, 0.36, 'star'], [14.3, 0.16, 0.42, 'football'], [15, 0.84, 0.4, 'dollar']].forEach(([t, a, b, k], i) => T >= t && once('f' + i, () => launch(W * a, H * b, k)));
      if (T > 16.5) { const n = (T - 16.5) / 1.7 | 0; once('r' + n, () => launch(rnd(0.08, 0.92) * W, rnd(0.1, 0.42) * H)); } }
    if (T >= END) once('end', () => { el.classList.add('done'); q('.xskip').hidden = true; q('.xgo').focus({ preventScroll: true }); });
  }

  function frame(ms) {
    raf = 0; if (done) return; if (!reduced) raf = requestAnimationFrame(frame); const dt = last ? Math.min((ms - last) / 1000, 0.1) : 0.016, now = ms / 1000; last = ms;
    if (T >= 0) T += dt; if (dt > 0.03 && ++slow > 50 && D > 1.2) { slow = 0; D = 1.2; layout(); } else if (dt < 0.02) slow = Math.max(0, slow - 1);
    if (T >= 0) { cues(); if (reduced) parts = []; }
    x.setTransform(D, 0, 0, D, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.drawImage(bg, 0, 0, W, H);
    const lv = T < 0 ? 0 : (prog(T, 0.35, 0.1) + prog(T, 0.65, 0.1) + prog(T, 0.95, 0.1) + prog(T, 1.25, 0.1)) / 4;
    if (lv < 1) { x.globalAlpha = 0.5 * (1 - lv); x.fillStyle = '#050403'; x.fillRect(0, 0, W, H); }
    x.globalCompositeOperation = 'lighter'; x.globalAlpha = lv * 0.6; x.drawImage(lit, 0, 0, W, H);
    L.lamps.forEach((p, i) => { const k = clamp(lv * 4 - (i % 6 / 6 | 0) - (p.s > 0 ? 1 : 0)); x.globalAlpha = 0.12 + k * 0.88; const s = 6 + 22 * k; x.drawImage(glow('#fff1c9'), p.x - s, p.y - s, s * 2, s * 2); });
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    const d = reduced ? 0 : dt; for (const f of snow) { f.y += d * (0.035 + f.z * 0.085); f.x += d * Math.sin(now * 0.7 + f.p) * 0.012; if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); } }
    const flakes = near => { x.fillStyle = '#fff'; for (const f of snow) if (f.z > 0.55 === near) { x.globalAlpha = 0.35 + f.z * 0.55; x.beginPath(); x.arc(f.x * W, f.y * H, 0.8 + f.z * 2.6, 0, TAU); x.fill(); } x.globalAlpha = 1; };
    rally(now); flakes(false); gift(T, now); signs(now); heroTree(T, now); sky(now); drawParts(dt); headline(now); flakes(true);
  }
  const redraw = () => { layout(); last = 0; if (reduced) frame(performance.now()); };
  function open() {
    if (T >= 0) return; el.classList.add('open'); q('.xgift').disabled = true;
    if (at == null) { snd = band(); snd?.ctx.resume?.(); if (snd) q('.xmute').hidden = false; }
    if (reduced) { snd?.ctx.close(); snd = null; q('.xmute').hidden = true; ticket.hidden = true; T = 60; frame(performance.now()); } else T = at ?? 0;
  }
  function close() {
    if (done) return; done = true; playing = false; cancelAnimationFrame(raf); removeEventListener('resize', redraw); document.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', vis);
    try { localStorage.setItem(SEEN, '1'); } catch { /* private mode */ }
    if (snd) { snd.mute(true); setTimeout(() => snd.ctx.close(), 100); }
    rest.forEach(n => { n.inert = false; }); if (document.getElementById('sheet').hidden) document.body.classList.remove('locked'); el.classList.add('bye'); setTimeout(() => el.remove(), reduced ? 0 : 600);
  }
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }, vis = () => { last = 0; if (snd) document.hidden ? snd.ctx.suspend() : snd.ctx.resume(); };
  q('.xgift').onclick = open; q('.xskip').onclick = close; q('.xgo').onclick = close;
  q('.xmute').onclick = e => { muted = !muted; snd?.mute(muted); e.currentTarget.classList.toggle('muted', muted); e.currentTarget.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); };
  cv.onpointerdown = e => { if (T > TOP && !reduced) launch(e.clientX, Math.min(e.clientY, L.base - 60)); };
  addEventListener('resize', redraw); document.addEventListener('keydown', key); document.addEventListener('visibilitychange', vis);
  layout(); el.classList.add('ready'); reduced ? frame(performance.now()) : (raf = requestAnimationFrame(frame)); el.tabIndex = -1; el.focus({ preventScroll: true });
  // letters are drawn on the canvas, so lay out again once the fonts arrive
  Promise.all([document.fonts.load('900 40px "Big Shoulders Display"'), hand.ready.then(() => document.fonts.load('40px "Caveat Brush"'))]).then(() => { if (!done) redraw(); }, () => {});
  document.fonts.addEventListener?.('loadingdone', () => { if (!done && T < TOP) redraw(); }, { once: true });
  if (at != null) open();
}
