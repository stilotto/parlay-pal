// The board: live slips, polling ESPN, animations when things change.
import { S, load, save, exportJSON, importJSON } from './store.js';
import { LEAGUES, MOCK, statDef, scoreboard, summary } from './espn.js';
import { evalSlip, fmtOdds, money, elapsed } from './model.js';
import { openBuilder, legLabel, logo, face } from './entry.js';
import { esc, $, tween, confetti, burstAt, toast, openSheet, closeSheet, reduced } from './fx.js';

load();
const evs = new Map(); // "lg:id" → merged event (scoreboard + summary)
const evKey = l => l.lg + ':' + l.eventId;
const getEv = l => (l.kind === 'custom' || !l.eventId ? null : evs.get(evKey(l)) || null);
let tab = 'live', results = new Map(), firstPaint = true;

const pct = p => (p < 0.01 && p > 0 ? '<1%' : p > 0.99 && p < 1 ? '>99%' : Math.round(p * 100) + '%');
const hue = p => Math.round(350 + Math.min(1, p * 1.6) * 140) % 360; // pink → gold → green
const kickoff = iso => {
  const d = new Date(iso), t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);
  return days === 0 ? t : days === 1 ? 'Tomorrow ' + t : d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) + ' ' + t;
};

/* ---------- polling ---------- */
let busy = false, timer = 0;
async function refresh() {
  if (busy) return;
  busy = true;
  try {
    const open = S.slips.filter(s => !s.result);
    const legs = open.flatMap(s => s.legs).filter(l => l.eventId && !l.manual);
    const days = new Map();
    for (const l of legs) days.set(l.lg + '|' + l.qdate, [l.lg, l.qdate]);
    await Promise.all([...days.values()].map(async ([lg, d]) => {
      try {
        for (const g of await scoreboard(lg, d)) {
          const k = lg + ':' + g.id, old = evs.get(k);
          evs.set(k, old ? { ...old, ...g, box: old.box, wp: g.state === old.state ? old.wp : null } : g);
        }
      } catch { /* offline: keep what we have */ }
    }));
    // Box scores / win probability for games that have started.
    const need = new Map();
    for (const l of legs) {
      const e = evs.get(evKey(l));
      const started = e ? e.state !== 'pre' : new Date(l.date) < Date.now();
      if (!started) continue;
      if (e && e.state === 'post' && e.box && e.finalBox) continue;
      if (l.kind === 'prop' || l.kind === 'ml' || !e) need.set(evKey(l), l);
    }
    await Promise.all([...need.values()].map(async l => {
      try {
        const s = await summary(l.lg, l.eventId), k = evKey(l), old = evs.get(k) || { id: s.id, lg: l.lg, odds: null };
        const m = { ...old, ...Object.fromEntries(Object.entries(s).filter(([, v]) => v != null)) };
        if (!s.home) { m.home = old.home; m.away = old.away; }
        m.finalBox = s.state === 'post';
        evs.set(k, m);
      } catch { /* try next round */ }
    }));
  } finally { busy = false; }
  paint();
  schedule();
}
function schedule() {
  clearTimeout(timer);
  const open = S.slips.filter(s => !s.result);
  if (!open.length) return;
  const legs = open.flatMap(s => s.legs).filter(l => l.eventId);
  const live = legs.some(l => getEv(l)?.state === 'in');
  const soon = legs.some(l => Math.abs(new Date(l.date) - Date.now()) < 20 * 60e3);
  timer = setTimeout(refresh, MOCK ? 5000 : live || soon ? 20000 : 120000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

/* ---------- settle ---------- */
function settle(slip, r) {
  slip.result = { status: r.status, potential: r.payout, payout: r.status === 'won' ? r.payout : r.status === 'void' ? slip.stake : r.status === 'cashed' ? slip.manual.amount : 0, at: Date.now() };
  slip.legs.forEach((l, i) => {
    const e = getEv(l), lr = r.legs[i];
    l.final = { status: lr.status, cur: lr.cur ?? null, score: e?.home ? `${e.away.abbr} ${e.away.score}–${e.home.score} ${e.home.abbr}` : '' };
  });
  save();
}

/* ---------- paint ---------- */
const board = $('#board');
function bucket(s, r) {
  if (s.result) return 'settled';
  const started = s.legs.some((l, i) => l.kind === 'custom' || ['live', 'won', 'lost', 'void'].includes(r.legs[i].status) || getEv(l)?.state === 'in');
  return started ? 'live' : 'upcoming';
}
function paint() {
  const prev = results;
  results = new Map();
  const celebrate = [];
  for (const s of S.slips) {
    if (s.result) continue;
    const r = evalSlip(s, getEv);
    results.set(s.id, r);
    if (r.status !== 'open') { settle(s, r); if (r.status === 'won' && !firstPaint) celebrate.push(s); }
  }
  // Summary tiles over open slips.
  const open = S.slips.filter(s => !s.result);
  const risk = open.reduce((a, s) => a + s.stake, 0);
  const pot = open.reduce((a, s) => a + results.get(s.id).payout, 0);
  const ev = open.reduce((a, s) => a + results.get(s.id).ev, 0);
  tween($('[data-k="risk"]'), risk, v => money(v));
  tween($('[data-k="pot"]'), pot, v => money(v));
  const evEl = $('[data-k="ev"]');
  tween(evEl, ev, v => money(v, true));
  evEl.className = ev >= 0 ? 'pos' : 'neg';

  const groups = { live: [], upcoming: [], settled: [] };
  for (const s of S.slips) groups[bucket(s, results.get(s.id))].push(s);
  if (firstPaint && !groups.live.length && groups.upcoming.length) tab = 'upcoming';
  document.querySelectorAll('.tabs button').forEach(b => {
    b.classList.toggle('on', b.dataset.tab === tab);
    b.querySelector('i').textContent = groups[b.dataset.tab].length || '';
  });
  let list = groups[tab];
  if (tab === 'upcoming') list.sort((a, b) => firstStart(a) - firstStart(b));
  if (tab === 'settled') list.sort((a, b) => b.result.at - a.result.at);

  const want = new Set(list.map(s => s.id));
  [...board.children].forEach(el => { if (el.dataset.id && !want.has(el.dataset.id)) el.remove(); });
  board.querySelector('.season')?.remove();
  if (tab === 'settled' && list.length) board.prepend(season(list));
  let after = board.querySelector('.season');
  for (const s of list) {
    let el = board.querySelector(`.slip[data-id="${s.id}"]`);
    const fresh = !el;
    if (fresh) { el = card(s); el.classList.add('enter'); }
    if (after) after.after(el); else board.prepend(el);
    after = el;
    update(el, s, s.result ? null : results.get(s.id), prev.get(s.id), fresh);
  }
  $('#empty').hidden = list.length > 0;
  $('#empty').innerHTML = tab === 'live' ? `Nothing live right now.<br><small>Tap <b>New bet</b> to add one.</small>`
    : tab === 'upcoming' ? `No upcoming bets.<br><small>Tap <b>New bet</b> to add one.</small>` : `No settled bets yet.`;
  for (const s of celebrate) {
    const el = board.querySelector(`.slip[data-id="${s.id}"]`);
    toast(`💰 Cashed! ${money(s.result.payout)}`);
    if (el) { const r = el.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + 40, 180); } else confetti();
  }
  firstPaint = false;
}
const firstStart = s => Math.min(...s.legs.map(l => +new Date(l.date) || Infinity));

function season(list) {
  const el = document.createElement('div');
  el.className = 'season';
  const staked = list.reduce((a, s) => a + s.stake, 0), back = list.reduce((a, s) => a + s.result.payout, 0);
  const wins = list.filter(s => s.result.status === 'won').length;
  const best = list.reduce((m, s) => (s.result.status === 'won' && s.result.payout - s.stake > m ? s.result.payout - s.stake : m), 0);
  el.innerHTML = `<div><small>Net</small><b class="${back - staked >= 0 ? 'pos' : 'neg'}">${money(back - staked, true)}</b></div>
    <div><small>Hit</small><b>${wins}/${list.length}</b></div><div><small>Wagered</small><b>${money(staked)}</b></div><div><small>Biggest hit</small><b>${best ? money(best, true) : '—'}</b></div>`;
  return el;
}

const C = 2 * Math.PI * 30;
function card(s) {
  const el = document.createElement('article');
  el.className = 'slip';
  el.dataset.id = s.id;
  el.innerHTML = `<div class="slip-top">
      <div class="ring"><svg viewBox="0 0 72 72" aria-hidden="true"><circle class="trk" cx="36" cy="36" r="30"/><circle class="arc" cx="36" cy="36" r="30" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg><b class="pct">—</b><small>to hit</small></div>
      <div class="slip-h"><div class="kind"></div><div class="pay"><span class="stake"></span><i>→</i><b class="payout"></b></div><div class="evl"></div></div>
      <button class="more" data-act="slip" aria-label="Bet options">⋯</button></div>
    <ol class="legs"></ol>`;
  return el;
}
function update(el, s, r, prev, fresh) {
  const res = s.result;
  const status = res ? res.status : r.status;
  const p = res ? (res.status === 'won' || res.status === 'void' || res.status === 'cashed' ? 1 : 0) : r.p;
  el.dataset.state = status;
  const n = s.legs.length;
  el.querySelector('.kind').textContent = `${n > 1 ? n + '-leg parlay' : 'Single'} · ${fmtOdds(s.odds)}`;
  el.querySelector('.stake').textContent = money(s.stake);
  const po = el.querySelector('.payout');
  tween(po, res ? (res.status === 'lost' ? res.potential ?? 0 : res.payout) : r.payout, v => money(v));
  po.classList.toggle('struck', res?.status === 'lost');
  el.querySelector('.ring small').hidden = !!res || status !== 'open';
  const evl = el.querySelector('.evl');
  if (res) {
    const net = res.payout - s.stake;
    evl.innerHTML = `<b class="${net >= 0 ? 'pos' : 'neg'}">${res.status === 'won' ? 'Won' : res.status === 'lost' ? 'Lost' : res.status === 'cashed' ? 'Cashed out' : 'Push'} ${money(net, true)}</b> · ${new Date(res.at).toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
  } else {
    evl.innerHTML = `Expected <b class="${r.ev >= 0 ? 'pos' : 'neg'}"></b>`;
    tween(evl.querySelector('b'), r.ev, v => money(v, true));
  }
  // Ring.
  const ring = el.querySelector('.ring');
  ring.style.setProperty('--h', status === 'lost' ? 350 : hue(p));
  el.querySelector('.arc').style.strokeDashoffset = status === 'lost' ? C : C * (1 - Math.max(p, 0.002));
  const pc = el.querySelector('.pct');
  if (status === 'won') pc.textContent = '✓';
  else if (status === 'lost') pc.textContent = '✕';
  else if (status === 'void' || status === 'cashed') pc.textContent = '—';
  else tween(pc, p * 100, v => (v < 1 && v > 0 ? '<1%' : Math.round(v) + '%'));
  if (prev && !reduced && !fresh && Math.abs(prev.p - p) > 0.04 && status === 'open') {
    ring.classList.remove('up', 'down'); void ring.offsetWidth; ring.classList.add(p > prev.p ? 'up' : 'down');
  }
  // Legs.
  const ol = el.querySelector('.legs');
  s.legs.forEach((l, i) => {
    let li = ol.children[i];
    if (!li || li.dataset.id !== l.id) { li = legEl(l); ol.insertBefore(li, ol.children[i] || null); }
    const lr = res ? { status: l.final?.status || res.status, p: 0, cur: l.final?.cur } : r.legs[i];
    paintLeg(li, l, lr, res, fresh);
  });
  while (ol.children.length > s.legs.length) ol.lastChild.remove();
  if (fresh && !firstPaint && !reduced) setTimeout(() => el.classList.remove('enter'), 600);
  else el.classList.remove('enter');
}
function legEl(l) {
  const li = document.createElement('li');
  li.className = 'leg';
  li.dataset.id = l.id;
  li.dataset.act = 'leg';
  const side = l.side === 'home' ? l.ev?.home : l.ev?.away;
  const ic = l.kind === 'prop' ? face(l.player.img, l.player.name)
    : l.kind === 'custom' ? '<span class="face mono">✎</span>'
    : l.kind === 'total' ? `<span class="face mono">${l.side === 'over' ? 'O' : 'U'}</span>` : logo(side?.logo, side?.abbr || '?', 'face');
  li.innerHTML = `${ic}<div class="lm"><div class="lt"></div><div class="ls"></div><div class="bar"><i></i></div></div><div class="lp"><b></b><small></small></div>`;
  return li;
}
function paintLeg(li, l, lr, res, fresh) {
  const e = getEv(l);
  const old = li.dataset.status;
  const st = lr.status;
  li.dataset.status = st;
  li.querySelector('.lt').textContent = legLabel(l) + (l.odds != null ? ` (${fmtOdds(l.odds)})` : '');
  // Sub line: score + clock, or kickoff time.
  let sub = '';
  if (l.kind === 'custom') sub = l.manual ? 'Marked by hand' : 'Tap to mark won or lost';
  else if (res) sub = l.final?.score || '';
  else if (e && e.state !== 'pre') sub = `${e.away.abbr} ${e.away.score}–${e.home.score} ${e.home.abbr} · ${e.state === 'post' ? 'Final' : e.detail}`;
  else sub = kickoff(e?.date || l.date) + ' · ' + (l.ev ? `${l.ev.away.abbr} @ ${l.ev.home.abbr}` : '');
  const ls = li.querySelector('.ls');
  ls.innerHTML = `${e?.state === 'in' && !res ? '<span class="dot"></span>' : ''}${esc(sub)}`;
  // Bar: props fill toward the line; everything else shows the hit chance.
  const bar = li.querySelector('.bar i'), d = l.kind === 'prop' ? statDef(l.lg, l.stat) : null;
  let fill = lr.p;
  if (d && lr.cur != null) fill = lr.prog ?? 0;
  if (st === 'won') fill = 1;
  if (st === 'lost') fill = d ? fill : 0;
  bar.style.width = (Math.max(0, Math.min(1, fill)) * 100).toFixed(1) + '%';
  li.querySelector('.bar').classList.toggle('prog', !!(d && lr.cur != null));
  const lp = li.querySelector('.lp b'), small = li.querySelector('.lp small');
  if (st === 'won') { lp.textContent = '✓'; small.textContent = 'hit'; }
  else if (st === 'lost') { lp.textContent = '✕'; small.textContent = 'miss'; }
  else if (st === 'void') { lp.textContent = '—'; small.textContent = 'void'; }
  else { lp.textContent = pct(lr.p); small.textContent = ''; }
  if (d && lr.cur != null && st !== 'void') small.textContent = d.yes ? `${lr.cur} so far` : `${lr.cur} / ${l.line}`;
  li.style.setProperty('--h', st === 'lost' ? 350 : hue(st === 'won' ? 1 : lr.p));
  if (old && old !== st && !fresh && !reduced) {
    li.classList.remove('flash'); void li.offsetWidth; li.classList.add('flash');
    if (st === 'won') burstAt(li);
  }
}

/* ---------- interactions ---------- */
$('#newBet').addEventListener('click', () => openBuilder(slip => {
  tab = slip.legs.some(l => l.kind === 'custom' || new Date(l.date) < Date.now()) ? 'live' : 'upcoming';
  toast('Locked in. Good luck!');
  paint(); refresh();
  const el = board.querySelector(`.slip[data-id="${slip.id}"]`);
  el?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
}));
document.querySelector('.tabs').addEventListener('click', e => {
  const b = e.target.closest('button[data-tab]');
  if (!b || b.dataset.tab === tab) return;
  tab = b.dataset.tab;
  board.innerHTML = '';
  paint();
});
board.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const card = t.closest('.slip'), s = S.slips.find(x => x.id === card?.dataset.id);
  if (!s) return;
  if (t.dataset.act === 'slip') slipMenu(s);
  if (t.dataset.act === 'leg') legMenu(s, s.legs.find(l => l.id === t.dataset.id));
});

function menu(title, items, sub = '') {
  openSheet(p => {
    p.innerHTML = `<div class="grab"></div><div class="bh"><h2>${esc(title)}</h2><button class="x" data-i="x" aria-label="Close">✕</button></div>${sub}
      <div class="menu">${items.map((it, i) => `<button class="mi ${it.cls || ''}" data-i="${i}">${it.label}</button>`).join('')}</div>`;
    p.onclick = e => {
      const b = e.target.closest('[data-i]');
      if (!b) return;
      if (b.dataset.i === 'x') return closeSheet();
      const it = items[+b.dataset.i];
      if (it.keep) return it.run(p);
      closeSheet(); it.run();
    };
    p.oninput = null;
  });
}
function slipMenu(s) {
  const items = [];
  if (s.result) items.push({ label: '↺ Reopen this bet', run: () => { delete s.result; delete s.manual; s.legs.forEach(l => delete l.final); save(); tab = 'live'; board.innerHTML = ''; refresh(); } });
  else {
    items.push({ label: '💸 I cashed out…', keep: true, run: p => cashOut(p, s) });
    items.push({ label: '✓ Mark the whole bet won', run: () => { s.manual = { status: 'won' }; paint(); } });
    items.push({ label: '✕ Mark the whole bet lost', run: () => { s.manual = { status: 'lost' }; paint(); } });
  }
  items.push({ label: 'Delete bet', cls: 'danger', keep: true, run: p => {
    p.querySelector('.menu').innerHTML = `<p class="hint">Delete this ${money(s.stake)} bet for good?</p><button class="mi danger" data-i="${items.length}">Yes, delete it</button>`;
    items.push({ label: '', run: () => { S.slips = S.slips.filter(x => x !== s); save(); board.querySelector(`.slip[data-id="${s.id}"]`)?.remove(); paint(); } });
  } });
  menu(s.legs.length > 1 ? `${s.legs.length}-leg parlay` : 'Single', items, `<p class="hint">${money(s.stake)} at ${fmtOdds(s.odds)}</p>`);
}
function cashOut(p, s) {
  p.querySelector('.menu').innerHTML = `<label class="lbl">How much did you get back?</label>
    <div class="money-in wide"><span>$</span><input id="co" inputmode="decimal" placeholder="0.00"></div><button class="btn hot wide" id="coGo">Save cash out</button>`;
  const go = () => {
    const v = parseFloat($('#co').value);
    if (!(v >= 0)) return $('#co').focus();
    s.manual = { status: 'cashed', amount: v }; closeSheet(); paint();
  };
  p.onclick = e => { if (e.target.id === 'coGo') go(); else if (e.target.closest('[data-i="x"]')) closeSheet(); };
  setTimeout(() => $('#co')?.focus(), 50);
}
function legMenu(s, l) {
  if (!l) return;
  const set = v => () => { if (v) l.manual = v; else delete l.manual; if (s.result) { delete s.result; s.legs.forEach(x => delete x.final); } save(); paint(); refresh(); };
  const items = [
    { label: '✓ Mark this leg won', run: set('won') }, { label: '✕ Mark this leg lost', run: set('lost') },
    { label: '— Void (doesn\'t count)', run: set('void') },
  ];
  if (l.manual) items.push({ label: '↺ Let the scores decide', run: set(null) });
  const e = getEv(l);
  const info = e && l.kind !== 'custom' ? `<p class="hint">${esc(`${e.away.name} ${e.away.score} – ${e.home.score} ${e.home.name}`)} · ${esc(e.state === 'pre' ? kickoff(e.date) : e.state === 'post' ? 'Final' : e.detail)}</p>` : '';
  menu(legLabel(l), items, info);
}

/* ---------- settings ---------- */
$('#menuBtn').addEventListener('click', () => {
  openSheet(p => {
    p.innerHTML = `<div class="grab"></div><div class="bh"><h2>Settings</h2><button class="x" data-a="x" aria-label="Close">✕</button></div>
      <label class="lbl">Whose board is this?</label><input class="search" id="nm" value="${esc(S.prefs.name)}" autocomplete="off">
      <label class="lbl">Quick stake buttons</label><input class="search" id="stk" value="${S.prefs.stakes.join(', ')}" inputmode="decimal">
      <div class="menu">
        <button class="mi" data-a="exp">⬇ Back up my bets</button>
        <label class="mi">⬆ Restore a backup<input type="file" id="imp" accept="application/json,.json" hidden></label>
        <a class="mi" href="${MOCK ? './' : '?mock'}">${MOCK ? '← Leave demo mode' : '▶ Try demo mode (fake games)'}</a>
      </div>
      <p class="hint">Bets are saved in this browser only. On iPhone, tap Share → <b>Add to Home Screen</b> so Safari keeps them, and make a backup now and then.</p>
      <p class="hint">Hit chances start from the odds (minus the book's cut) and update live from the score, the clock and the box score.</p>`;
    p.onclick = e => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'x') closeSheet();
      if (a === 'exp') {
        const u = URL.createObjectURL(exportJSON()), link = document.createElement('a');
        link.href = u; link.download = `parlay-pal-${new Date().toISOString().slice(0, 10)}.json`; link.click();
        setTimeout(() => URL.revokeObjectURL(u), 1000);
      }
    };
    p.oninput = e => {
      if (e.target.id === 'nm') { S.prefs.name = e.target.value.trim() || 'Alley'; save(); hello(); }
      if (e.target.id === 'stk') { const v = e.target.value.split(/[,\s]+/).map(Number).filter(x => x > 0).slice(0, 6); if (v.length) { S.prefs.stakes = v; save(); } }
    };
    p.querySelector('#imp').onchange = async e => {
      const f = e.target.files[0];
      if (!f) return;
      try { const n = importJSON(await f.text()); toast(`Restored ${n} bet${n === 1 ? '' : 's'}`); closeSheet(); board.innerHTML = ''; hello(); refresh(); }
      catch (err) { toast(err.message || 'That file didn\'t work'); }
    };
  });
});
function hello() {
  const n = S.prefs.name || 'Alley';
  $('#hello').textContent = `${n}${/s$/i.test(n) ? '\'' : '\'s'} board${MOCK ? ' · demo' : ''}`;
}

hello();
paint();
refresh();
