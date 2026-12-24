// Odds math and the live "how likely is this to hit" model.
import { LEAGUES, statDef, statValue } from './espn.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const dec = a => (a > 0 ? 1 + a / 100 : 1 + 100 / -a);
export const toAm = d => (d >= 2 ? Math.round((d - 1) * 100) : Math.round(-100 / (d - 1)));
export const implied = a => 1 / dec(a);
const VIG = 1.045;
const FUTURE_VIG = 1.25; // books keep far more on season-long and first-scorer bets
export const fair = (a, vig = VIG) => clamp(implied(a) / vig, 0.0001, 0.995);
export const fmtOdds = a => (a == null || !isFinite(a) ? '—' : (a > 0 ? '+' : '') + Math.round(a));
export const money = (v, sign = false) => {
  if (Math.abs(v) < 0.005) v = 0;
  const s = Math.abs(v) >= 1000 ? Math.round(Math.abs(v)).toLocaleString() : Math.abs(v).toFixed(2).replace(/\.00$/, '');
  return (v < 0 ? '−' : sign && v > 0 ? '+' : '') + '$' + s;
};

function erf(x) {
  const t = 1 / (1 + 0.3275911 * x);
  return 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
}
export const Phi = x => (x >= 0 ? 0.5 * (1 + erf(x / Math.SQRT2)) : 0.5 * (1 - erf(-x / Math.SQRT2)));
function bisect(f, target, lo, hi) { // f increasing
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; f(m) < target ? (lo = m) : (hi = m); }
  return (lo + hi) / 2;
}
const PhiInv = p => bisect(Phi, clamp(p, 1e-6, 1 - 1e-6), -8, 8);
function poisAtLeast(k, lam) { // P(X >= k)
  if (k <= 0) return 1;
  if (lam <= 0) return 0;
  let term = Math.exp(-lam), cdf = term;
  for (let i = 1; i < k; i++) { term *= lam / i; cdf += term; }
  return clamp(1 - cdf, 0, 1);
}

// Fraction of the game played, 0..1.
export function elapsed(ev) {
  if (!ev || ev.state === 'pre') return 0;
  if (ev.state === 'post') return 1;
  const L = LEAGUES[ev.lg];
  if (L.key === 'mlb') {
    const d = (ev.detail || '').toLowerCase(), inn = ev.period || 1;
    const half = d.startsWith('bot') ? 0.75 : d.startsWith('mid') ? 0.5 : d.startsWith('end') ? 1 : 0.25;
    return clamp((inn - 1 + half) / 9, 0, 0.98);
  }
  const per = ev.period || 1;
  if (per > L.periods) return 0.97;
  const clk = ev.clock ?? L.len;
  return clamp(((per - 1) * L.len + (L.len - clk)) / (L.periods * L.len), 0, 0.99);
}

// Pre-game probability for each leg: the leg's own odds, or a share of the
// parlay's odds when the leg odds were left blank.
export function priors(slip) {
  const n = slip.legs.length;
  const known = slip.legs.map(l => (l.odds != null && isFinite(l.odds) ? fair(l.odds, l.future || /^first/.test(l.stat || '') ? FUTURE_VIG : VIG) : null));
  // Blank prices share the parlay's odds evenly, except first scorers, which are always long shots.
  if (slip.odds != null && known.filter(x => x == null).length > 1) {
    const room = implied(slip.odds) / Math.pow(VIG, n);
    slip.legs.forEach((l, i) => { if (known[i] == null && /^first/.test(l.stat || '') && known.filter(x => x == null).length > 1 && room < 0.09) known[i] = 0.1; });
  }
  const unk = known.filter(x => x == null).length;
  let fill = 0.5;
  if (unk && slip.odds != null) {
    const prodK = known.reduce((a, b) => (b == null ? a : a * b), 1);
    const pp = implied(slip.odds) / Math.pow(VIG, n);
    fill = clamp(Math.pow(clamp(pp / prodK, 1e-6, 1), 1 / unk), 0.0005, 0.98);
  }
  // Same-game legs move together, so the parlay's own price beats multiplying the legs.
  const ids = slip.legs.map(l => l.eventId).filter(Boolean);
  if (!unk && n > 1 && slip.odds != null && new Set(ids).size < ids.length) {
    const k = Math.log(clamp(implied(slip.odds) / Math.pow(VIG, n), 1e-6, 0.98)) / Math.log(known.reduce((a, b) => a * b, 1));
    if (k > 0 && isFinite(k)) return known.map(x => clamp(Math.pow(x, k), 0.001, 0.98));
  }
  return known.map(x => x ?? fill);
}

const sideOf = (leg, ev) => (leg.side === 'home' ? [ev.home, ev.away] : [ev.away, ev.home]);

// → { status: pending|live|won|lost|void|open, p, cur, prog }
export function evalLeg(leg, ev, p0) {
  if (leg.manual) return { status: leg.manual, p: leg.manual === 'lost' ? 0 : 1 };
  if (leg.kind === 'custom') return { status: 'open', p: p0 };
  if (!ev) return { status: 'pending', p: p0 };
  const L = LEAGUES[leg.lg];
  const fin = ev.state === 'post', live = ev.state === 'in';
  const rem = 1 - elapsed(ev), sr = Math.sqrt(Math.max(rem, 1e-4));
  const st = fin ? 'final' : live ? 'live' : 'pending';
  const done = x => ({ status: x > 0 ? 'won' : x < 0 ? 'lost' : 'void', p: x > 0 ? 1 : x < 0 ? 0 : 1 });

  if (leg.kind === 'ml' || leg.kind === 'spread') {
    const [me, them] = sideOf(leg, ev);
    const d = me.score - them.score + (leg.kind === 'spread' ? leg.line || 0 : 0);
    if (fin) return done(d);
    if (!live) return { status: st, p: p0 };
    let p;
    if (leg.kind === 'ml' && ev.wp != null) p = leg.side === 'home' ? ev.wp : 1 - ev.wp;
    else p = Phi((d + L.sigma * PhiInv(p0) * rem) / (L.sigma * sr));
    return { status: st, p: clamp(p, 0.001, 0.999) };
  }

  if (leg.kind === 'total') {
    const tot = ev.home.score + ev.away.score, over = leg.side === 'over';
    if (fin) return done(over ? tot - leg.line : leg.line - tot);
    if (tot > leg.line) return over ? { status: 'won', p: 1 } : { status: 'lost', p: 0 };
    if (!live) return { status: st, p: p0, cur: tot };
    const pOver0 = over ? p0 : 1 - p0;
    const shift = L.sigmaT * PhiInv(pOver0);
    const pOver = Phi((tot + (leg.line + shift) * rem - leg.line) / (L.sigmaT * sr));
    return { status: st, p: clamp(over ? pOver : 1 - pOver, 0.001, 0.999), cur: tot };
  }

  if (leg.kind === 'prop') {
    const def = statDef(leg.lg, leg.stat);
    if (def?.first) return evalFirst(leg, ev, p0, def, rem);
    const v = statValue(ev.box, leg.player?.id, def);
    const line = def?.yes ? 0.5 : leg.line, over = leg.side !== 'under';
    const cur = v ?? 0;
    const prog = clamp(cur / Math.max(Math.ceil(line), 1), 0, 1);
    if ((fin || live) && !ev.box) return { status: 'live', p: p0, cur: null, prog: 0 }; // box score not loaded yet
    if (fin && v == null) return Object.keys(ev.box).length ? { status: 'void', p: 1, cur: null } : { status: 'live', p: p0 };
    if (cur > line) return over ? { status: 'won', p: 1, cur, prog: 1 } : { status: 'lost', p: 0, cur, prog: 1 };
    if (fin) return over ? { status: 'lost', p: 0, cur, prog } : { status: 'won', p: 1, cur, prog };
    if (!live || !def) return { status: st, p: p0, cur: live ? cur : null, prog };
    const pOver0 = over ? p0 : 1 - p0;
    let pOver;
    if (def.dist === 'n') {
      const cv = def.cv || 0.4;
      const m = bisect(m => 1 - Phi((line - m) / (cv * m)), pOver0, 0.01, line * 6 + 50);
      const rm = m * rem, rs = Math.max(cv * m * sr, 0.01);
      pOver = 1 - Phi((line - cur - rm) / rs);
    } else {
      const k = Math.floor(line) + 1;
      const lam = bisect(l => poisAtLeast(k, l), pOver0, 1e-4, 300);
      pOver = poisAtLeast(k - cur, lam * rem);
    }
    return { status: st, p: clamp(over ? pOver : 1 - pOver, 0.001, 0.999), cur, prog };
  }
  return { status: 'open', p: p0 };
}

const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').replace(/ (jr|sr|ii|iii|iv)$/, '').trim();
// First touchdown / first goal: decided by the first score of the game, whoever gets it.
function evalFirst(leg, ev, p0, def, rem) {
  const fin = ev.state === 'post', me = leg.player || {};
  if (ev.state === 'pre') return { status: 'pending', p: p0 };
  const won = { status: 'won', p: 1 }, lost = by => ({ status: 'lost', p: 0, by });
  const f = ev.first;
  if (f) {
    if (f.id && me.id) return f.id === String(me.id) ? won : lost(f.name);
    const a = plain(f.name).split(' '), b = plain(me.name).split(' ');
    if (a.join(' ') === b.join(' ')) return won;
    // "Gabe Davis" and "Gabriel Davis" may be one player: only sure if the names really differ.
    if (a[a.length - 1] !== b[b.length - 1] || a[0][0] !== b[0][0] || Object.values(ev.box || {}).some(p => plain(p.name) === a.join(' '))) return lost(f.name);
    return { status: fin ? 'open' : 'live', p: 0.5, ask: true };
  }
  // No play list: the box score can still settle it when only one side of the question has scored.
  const base = statDef(leg.lg, def.of), mine = statValue(ev.box, me.id, base) || 0;
  let others = 0;
  for (const id in ev.box || {}) if (id !== String(me.id)) others += statValue(ev.box, id, base) || 0;
  if (others && !mine) return lost('');
  if (mine && !others && def.of === 'goal') return won;
  if (mine) return { status: fin ? 'open' : 'live', p: 0.5, ask: true };
  if (fin) return ev.box && Object.keys(ev.box).length ? { status: 'open', p: 0.5, ask: true } : { status: 'live', p: p0 };
  return { status: 'live', p: clamp(p0 * (1 - Math.exp(-def.rate * rem)) / (1 - Math.exp(-def.rate)), 0.001, 0.999) };
}

// → { status: open|won|lost|void|cashed, p, payout, ev, legs:[...] }
export function evalSlip(slip, getEv) {
  const p0 = priors(slip);
  const legs = slip.legs.map((l, i) => evalLeg(l, getEv(l), p0[i]));
  const isVoid = legs.map(r => r.status === 'void');
  let d;
  if (slip.odds != null) {
    d = dec(slip.odds);
    slip.legs.forEach((l, i) => { if (isVoid[i] && l.odds != null) d /= dec(l.odds); });
  } else d = slip.legs.reduce((a, l, i) => (isVoid[i] || l.odds == null ? a : a * dec(l.odds)), 1);
  if (isVoid.every(Boolean)) d = 1;
  const payout = slip.stake * Math.max(d, 1);
  let status = 'open';
  if (legs.some(r => r.status === 'lost')) status = 'lost';
  else if (legs.every(r => r.status === 'won' || r.status === 'void')) status = isVoid.every(Boolean) ? 'void' : 'won';
  if (slip.manual) status = slip.manual.status;
  let p = status === 'lost' ? 0 : status === 'open' ? legs.reduce((a, r) => a * r.p, 1) : 1;
  let ret = status === 'won' ? payout : status === 'void' ? slip.stake : status === 'cashed' ? slip.manual.amount : 0;
  if (status === 'open') ret = p * payout;
  return { status, p, payout, ret, ev: ret - slip.stake, legs };
}
