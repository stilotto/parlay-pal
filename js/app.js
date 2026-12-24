// The board: live slips, polling ESPN, animations when things change.
import { S, load, save, exportJSON, importJSON } from './store.js';
import { LEAGUES, MOCK, statDef, scoreboard, summary } from './espn.js';
import { evalSlip, fmtOdds, money, elapsed } from './model.js';
import { openBuilder, legLabel, logo, face, teamColor } from './entry.js';
import { esc, $, tween, confetti, burstAt, toast, openSheet, closeSheet, reduced } from './fx.js';

load();
const sim = MOCK ? await import('./mock.js') : null;
if (sim) S.slips = sim.demoSlips(); // the demo starts fresh on every visit
const evs = new Map(); // "lg:id" → merged event (scoreboard + summary)
const evKey = l => l.lg + ':' + l.eventId;
const getEv = l => (l.kind === 'custom' || !l.eventId ? null : evs.get(evKey(l)) || null);
let tab = 'live', results = new Map(), firstPaint = true, autoTab = true; // autoTab: open on Live if anything is live

const pctN = v => (v <= 0 ? '0%' : v < 0.1 ? '<0.1%' : v < 9.95 ? v.toFixed(1).replace(/\.0$/, '') + '%' : v > 99 && v < 100 ? '99%' : Math.round(v) + '%'); // long shots keep a decimal
const pct = p => pctN(p * 100);
const heat = p => (p >= 0.6 ? 3 : p >= 0.3 ? 2 : p >= 0.1 ? 1 : 0); // blue → pink → orange → yellow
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
        m.first = s.first; // a score can be taken back on review
        evs.set(k, m);
      } catch { /* try next round */ }
    }));
  } finally { busy = false; }
  paint();
  S.slips.forEach(x => seen.add(x.id));
  autoTab = false;
  schedule();
}
function schedule() {
  clearTimeout(timer);
  const open = S.slips.filter(s => !s.result);
  if (!open.length) return;
  const legs = open.flatMap(s => s.legs).filter(l => l.eventId);
  const live = legs.some(l => getEv(l)?.state === 'in');
  const soon = legs.some(l => Math.abs(new Date(l.date) - Date.now()) < 20 * 60e3);
  timer = setTimeout(refresh, MOCK ? 1000 : live || soon ? 20000 : 120000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

/* ---------- plain-language status ---------- */
const seen = new Set(); // slips painted with real scores at least once
const justDone = new Set(); // settled while watching: stay on Live until she changes tab
const scoreWas = new Map();
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const ptWord = lg => ({ hockey: 'goal', baseball: 'run' })[LEAGUES[lg]?.sport] || 'point';
const round = x => Math.round(x * 10) / 10;

// What this leg still needs, in words.
function needText(l, lr, e, res) {
  if (l.kind === 'custom') return l.manual ? 'Marked by hand' : l.future ? `Settles around ${new Date(l.date).toLocaleDateString([], { month: 'short', day: 'numeric' })}. Tap to mark it.` : 'Tap to mark won or lost';
  const st = lr.status, d = l.kind === 'prop' ? statDef(l.lg, l.stat) : null;
  if (st === 'void') return 'Doesn\'t count';
  if (res && st !== 'won' && st !== 'lost') return 'Bet was already decided';
  if (d?.first) {
    if (st === 'won') return `Scored the first ${d.first}`;
    if (st === 'lost') return lr.by ? `${lr.by} scored first` : 'Someone else scored first';
    return lr.ask ? 'Can\'t tell who scored first. Tap to mark it' : `Needs the game's first ${d.first}`;
  }
  if (d) {
    const u = d.unit || '', cur = lr.cur;
    if (st === 'won') return d.yes ? 'Done' : cur != null ? `Done with ${cur} ${u}` : 'Done';
    if (st === 'lost') return d.yes ? 'Never got there' : `Finished with ${cur ?? 0} ${u}`;
    if (cur == null) return d.yes ? 'Needs just one' : `Needs ${l.side === 'under' ? 'under' : 'over'} ${l.line} ${u}`;
    if (l.side === 'under') return `At ${cur} ${u}, must stay under ${l.line}`;
    if (d.yes) return `Needs a ${{ td: 'touchdown', goal: 'goal', hr: 'home run' }[d.id] || 'score'}`;
    return `Needs ${Math.floor(l.line) + 1 - cur} more ${u}`;
  }
  if (st === 'won') return 'Done';
  if (st === 'lost') return 'Didn\'t get there';
  if (!e || e.state !== 'in') return l.kind === 'ml' ? 'Needs the win' : l.kind === 'spread' ? (l.line < 0 ? `Needs to win by ${Math.floor(-l.line) + 1}` : `Can lose by up to ${Math.ceil(l.line) - 1}`) : `Needs ${l.side} ${l.line} ${ptWord(l.lg)}s`;
  if (l.kind === 'total') {
    const tot = e.home.score + e.away.score;
    if (l.side === 'over') return `Needs ${plural(Math.floor(l.line) + 1 - tot, 'more ' + ptWord(l.lg))}`;
    return `${tot} so far, must stay under ${l.line}`;
  }
  const lead = (e.home.score - e.away.score) * (l.side === 'home' ? 1 : -1);
  if (l.kind === 'ml') return lead > 0 ? `Up ${lead}, hold on` : lead < 0 ? `Down ${-lead}, needs a comeback` : 'Tied up';
  const c = round(lead + l.line);
  return c > 0 ? `Covering by ${c}` : c < 0 ? `${-c} short of covering` : 'Right on the number';
}

// "3:32 - 2nd" → "3:32 left in the 2nd half"
function clockWords(e, lg) {
  const m = /^(\d*:?\d+(?:\.\d+)?) - (\d)(st|nd|rd|th|Q)?|^(\d*:?\d+(?:\.\d+)?) - Q(\d)/.exec(e?.detail || '');
  if (!m) return e?.detail || '';
  const L = LEAGUES[lg], n = +(m[2] || m[5]), part = L.periods === 2 ? 'half' : L.periods === 3 ? 'period' : 'quarter';
  return n > L.periods ? e.detail : `${m[1] || m[4]} left in the ${n}${['', 'st', 'nd', 'rd', 'th'][n]} ${part}`;
}
// Why the chance drifted, when no single play explains it.
function driftText(s, b, up, moved) {
  const live = s.legs.map((l, i) => ({ l, e: getEv(l), lr: b.legs[i] })).filter(x => x.e?.state === 'in');
  const x = live.sort((m, n) => Math.abs(n.lr.p - 0.5) - Math.abs(m.lr.p - 0.5))[0];
  if (!x || !moved) return up ? 'The clock is on your side' : 'Time is working against you';
  const { e, l, lr } = x, d = l.kind === 'prop' ? statDef(l.lg, l.stat) : null, m = e.home.score - e.away.score;
  if (d && lr.cur != null && !d.yes) return `${l.player.name} has ${lr.cur} ${d.unit || ''}`.trim();
  return `${m ? `${(m > 0 ? e.home : e.away).name} up ${Math.abs(m)}` : 'Tied up'}, ${e.away.abbr} ${e.away.score}–${e.home.score} ${e.home.abbr}`;
}

// Compare two looks at a slip and log what happened, with the chance before and after.
function logPlays(s, a, b) {
  const out = [];
  let clock = '';
  s.legs.forEach((l, i) => {
    const x = a.legs[i], y = b.legs[i], e = getEv(l), d = l.kind === 'prop' ? statDef(l.lg, l.stat) : null;
    const who = l.player?.name;
    if (x.status !== y.status && y.status === 'won') {
      clock = clockWords(e, l.lg) || clock;
      out.push([4, d ? (d.yes ? `${who} ${{ td: 'scores a touchdown', firsttd: 'scores the first touchdown', firstgoal: 'scores the first goal', goal: 'scores', hr: 'homers' }[d.id] || 'did it'}!` : l.side === 'under' ? `${who} stays under ${l.line} ${d.unit}!` : `${who} clears ${l.line} ${d.unit}!`) : `${legLabel(l)}: done!`]);
    } else if (x.status !== y.status && y.status === 'lost') { clock = clockWords(e, l.lg) || clock; out.push([5, d?.first && y.by ? `${y.by} scores first, so ${legLabel(l)} is out` : `${legLabel(l)} is out`]); }
    else if (d && x.cur != null && y.cur > x.cur && LEAGUES[l.lg].sport !== 'basketball') {
      clock = clockWords(e, l.lg) || clock;
      out.push([2, `${who} adds ${y.cur - x.cur} ${d.unit || ''}, now ${y.cur}`]);
    }
  });
  for (const l of s.legs) {
    const e = getEv(l), k = s.id + evKey(l);
    if (!e?.home || scoreWas.get(k) === undefined) { if (e?.home) scoreWas.set(k, [e.away.score, e.home.score]); continue; }
    const [as, hs] = scoreWas.get(k);
    scoreWas.set(k, [e.away.score, e.home.score]);
    if (LEAGUES[l.lg].sport === 'basketball') continue;
    const t = e.home.score > hs ? e.home : e.away.score > as ? e.away : null;
    if (t) { clock = clock || clockWords(e, l.lg); out.push([3, `${out.some(o => o[0] === 4) ? '' : t.name + ' score, '}${e.away.abbr} ${e.away.score}–${e.home.score} ${e.home.abbr}`]); }
  }
  const feed = s.feed ||= [], last = feed[0]?.to ?? evalSlip(s, () => null).p;
  const sc = s.legs.map(l => getEv(l)).map(e => (e?.home ? `${e.away.score}-${e.home.score}` : '')).join();
  let from = a.p, text = out.sort((m, n) => n[0] - m[0]).slice(0, 2).map(o => o[1]).join(' ');
  if (out.length > 1 && !/[!]$/.test(out[0][1])) text = `${out[0][1]}. ${out[1][1]}`;
  if (!text) {
    if (b.status !== 'open' || Math.abs(b.p - last) < 0.06) return;
    from = last;
    text = driftText(s, b, b.p > last, feed[0]?.sc !== sc);
    const l = s.legs.find(x => getEv(x)?.state === 'in');
    clock = l ? clockWords(getEv(l), l.lg) : '';
  }
  feed.unshift({ id: Date.now() + Math.random(), clock, text, from, to: b.p, sc });
  feed.length = Math.min(feed.length, 5);
  save();
}

/* ---------- settle ---------- */
function settle(slip, r) {
  slip.result = { status: r.status, potential: r.payout, payout: r.status === 'won' ? r.payout : r.status === 'void' ? slip.stake : r.status === 'cashed' ? slip.manual.amount : 0, at: Date.now() };
  slip.legs.forEach((l, i) => {
    const e = getEv(l), lr = r.legs[i];
    l.final = { status: lr.status, cur: lr.cur ?? null, as: e?.away?.score ?? null, hs: e?.home?.score ?? null, score: e?.home ? `${e.away.abbr} ${e.away.score}–${e.home.score} ${e.home.abbr}` : '' };
  });
  save();
}

/* ---------- list view ---------- */
// One line per bet. S.prefs.list remembers the choice; tapping a line only peeks at the tickets.
const listEl = $('#list'), viewBtn = $('#viewBtn');
let peek = false, listY = 0, shown = 0;
const listOn = () => !!S.prefs.list && !peek && shown > 1;
function rowText(s, r) {
  const res = s.result;
  if (res) return `${money(s.stake)} on ${new Date(res.at).toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
  const st = r.legs.map(x => x.status), hit = st.filter(x => x === 'won').length;
  const left = s.legs.map((l, i) => i).filter(i => !['won', 'lost', 'void'].includes(st[i]));
  const games = new Map(s.legs.map(l => [evKey(l), getEv(l)]).filter(([, e]) => e?.state === 'in'));
  const g = [...games.values()][0];
  const score = games.size > 1 ? `${games.size} games on` : g ? `${g.away.abbr} ${g.away.score}–${g.home.score} ${g.home.abbr}` : '';
  if (left.length === 1 && (g || hit)) {
    const l = s.legs[left[0]], need = needText(l, r.legs[left[0]], getEv(l), null);
    return s.legs.length > 1 ? `Last leg: ${legLabel(l)}. ${need}` : `${need}${score ? ' · ' + score : ''}`;
  }
  if (g || hit) return [`${hit} hit, ${left.length} to go`, score].filter(Boolean).join(' · ');
  const t = firstStart(s), l = s.legs[0];
  return s.legs.every(x => x.kind === 'custom') ? needText(l, r.legs[0], null, null) : isFinite(t) ? kickoff(t) : '';
}
function paintList(list, prev) {
  shown = list.length;
  const on = listOn();
  listEl.hidden = !on;
  board.classList.toggle('off', on);
  viewBtn.hidden = shown < 2;
  const want = on ? 'tickets' : 'list';
  if (viewBtn.dataset.to !== want) {
    viewBtn.dataset.to = want;
    viewBtn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${on ? '<rect x="4" y="3" width="16" height="8" rx="2"/><rect x="4" y="14" width="16" height="7" rx="2"/>' : '<path d="M4 6h16M4 12h16M4 18h16"/>'}</svg>${on ? 'Tickets' : 'List'}`;
  }
  const ids = new Set(list.map(s => s.id));
  [...listEl.children].forEach(el => { if (!ids.has(el.dataset.id)) el.remove(); });
  list.forEach((s, i) => {
    let el = [...listEl.children].find(c => c.dataset.id === s.id);
    if (!el) {
      el = document.createElement('button');
      el.className = 'row'; el.dataset.id = s.id;
      el.innerHTML = '<b class="r-p"></b><span class="r-m"><b></b><span class="r-pips" aria-hidden="true"></span><small></small></span><span class="r-pay"><b></b><small></small></span>';
    }
    if (listEl.children[i] !== el) listEl.insertBefore(el, listEl.children[i] || null);
    const res = s.result, r = res ? null : results.get(s.id), p = res ? (res.status === 'lost' ? 0 : 1) : r.p, n = s.legs.length;
    el.dataset.state = res ? res.status : r.status;
    el.dataset.heat = heat(p);
    el.querySelector('.r-p').textContent = res ? { won: 'Won', lost: 'Bust', void: 'Push', cashed: 'Cashed out' }[res.status] : pct(p);
    el.querySelector('.r-m b').textContent = `${n > 1 ? n + ' legs: ' : ''}${s.legs.map(l => (n > 1 && l.player ? l.player.name.split(' ').slice(1).join(' ') || l.player.name : n > 1 ? legLabel(l).replace(/ to win$/, '') : legLabel(l))).join(', ')}`;
    el.querySelector('.r-m small').textContent = rowText(s, r);
    el.querySelector('.r-pips').innerHTML = n > 1 ? s.legs.map((l, k) => { const x = res ? l.final?.status : r.legs[k].status; return `<i class="${x === 'won' ? 'w' : x === 'lost' ? 'l' : ''}"></i>`; }).join('') : '';
    el.querySelector('.r-pay b').textContent = res ? money(res.payout - s.stake, true) : money(r.payout);
    const was = prev.get(s.id), d = was && r && seen.has(s.id) ? Math.round(p * 100) - Math.round(was.p * 100) : 0, tip = el.querySelector('.r-pay small');
    if (d) tip.textContent = `${d > 0 ? '▲' : '▼'} ${Math.abs(d)}`; else if (res || !tip.textContent) tip.textContent = res ? '' : `${money(s.stake)} bet`;
    tip.className = d ? (d > 0 ? 'g' : 'b') : tip.className;
    if (d && !reduced) { el.classList.remove('up', 'down'); void el.offsetWidth; el.classList.add(d > 0 ? 'up' : 'down'); }
  });
}
viewBtn.addEventListener('click', () => {
  if (listOn()) { S.prefs.list = false; peek = false; save(); paint(); scrollTo(0, Math.min(scrollY, board.offsetTop)); }
  else { const back = peek; S.prefs.list = true; peek = false; save(); paint(); scrollTo(0, back ? listY : Math.min(scrollY, listEl.offsetTop - 80)); }
});
listEl.addEventListener('click', e => {
  const row = e.target.closest('.row');
  if (!row) return;
  listY = scrollY; peek = true;
  paint();
  spotlight(row.dataset.id);
});
function spotlight(id) {
  const el = (listOn() ? listEl : board).querySelector(`[data-id="${id}"]`);
  if (!el) return;
  el.scrollIntoView({ behavior: 'instant', block: 'start' });
  el.classList.remove('spot'); void el.offsetWidth; el.classList.add('spot');
}

/* ---------- paint ---------- */
const board = $('#board');
function bucket(s, r) {
  if (s.result) return justDone.has(s.id) ? 'live' : 'settled';
  const started = s.legs.some((l, i) => (l.kind === 'custom' && !l.future) || ['live', 'won', 'lost', 'void'].includes(r.legs[i].status) || getEv(l)?.state === 'in');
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
    if (seen.has(s.id) && prev.has(s.id)) logPlays(s, prev.get(s.id), r);
    if (r.status !== 'open') { settle(s, r); if (seen.has(s.id)) justDone.add(s.id); if (r.status === 'won' && !firstPaint) celebrate.push(s); }
  }
  // Summary tiles over open slips.
  const open = S.slips.filter(s => !s.result);
  const risk = open.reduce((a, s) => a + s.stake, 0);
  const pot = open.reduce((a, s) => a + results.get(s.id).payout, 0);
  const ev = open.reduce((a, s) => a + results.get(s.id).ev, 0);
  tween($('[data-k="risk"]'), risk, v => money(v));
  tween($('[data-k="pot"]'), pot, v => money(v >= 100 ? Math.round(v) : v));
  const evEl = $('[data-k="ev"]');
  tween(evEl, ev, v => money(v, true));
  evEl.className = ev >= 0 ? 'pos' : 'neg';

  document.body.classList.toggle('lit', open.some(s => s.legs.some(l => getEv(l)?.state === 'in')));

  const groups = { live: [], upcoming: [], settled: [] };
  for (const s of S.slips) groups[bucket(s, results.get(s.id))].push(s);
  if (autoTab) tab = groups.live.length || !groups.upcoming.length ? 'live' : 'upcoming';
  document.querySelectorAll('.tabs button').forEach(b => {
    b.classList.toggle('on', b.dataset.tab === tab);
    b.querySelector('i').textContent = groups[b.dataset.tab].length || '';
  });
  let list = groups[tab];
  if (tab === 'upcoming') list.sort((a, b) => firstStart(a) - firstStart(b));
  if (tab === 'settled') list.sort((a, b) => b.result.at - a.result.at);

  const want = new Set(list.map(s => s.id));
  [...board.children].forEach(el => { if (el.dataset.id && !want.has(el.dataset.id)) el.remove(); });
  $('.season')?.remove();
  if (tab === 'settled' && list.length) listEl.before(season(list));
  let after = null;
  for (const s of list) {
    let el = board.querySelector(`.slip[data-id="${s.id}"]`);
    const fresh = !el;
    if (fresh) { el = card(s); el.classList.add('enter'); }
    if (after) after.after(el); else board.prepend(el);
    after = el;
    update(el, s, s.result ? null : results.get(s.id), prev.get(s.id), fresh);
  }
  paintList(list, prev);
  $('#empty').hidden = list.length > 0;
  $('#empty').innerHTML = PLANE + (tab === 'live' ? '<b>Nothing in the air</b>Live bets land here once a game kicks off.'
    : tab === 'upcoming' ? '<b>No bets waiting</b>Tap New bet to line one up.' : '<b>No results yet</b>Finished bets show up here.');
  if (celebrate.length) winScreen(celebrate.reduce((a, s) => a + s.result.payout, 0));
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

const PLANE = '<svg class="pp" viewBox="0 0 64 48" aria-hidden="true"><path d="M2 22L62 2 40 46 28 30z" fill="#fff"/><path d="M62 2L28 30 24 44 20 26z" fill="#d9d3e0"/><path d="M28 30L24 44 34 38z" fill="#a59bb0"/></svg>';

let winT;
function winScreen(total) {
  if (reduced) return toast(`Bet won! ${money(total)}`);
  const w = $('#win'), b = w.querySelector('b');
  w.hidden = false;
  b.dataset.v = 0;
  tween(b, total, v => money(v), 1400);
  const boom = (x, y) => confetti(innerWidth * x, innerHeight * y, 110, 1.2);
  boom(0.5, 0.4); setTimeout(() => boom(0.15, 0.5), 350); setTimeout(() => boom(0.85, 0.5), 700);
  clearTimeout(winT);
  winT = setTimeout(() => { w.hidden = true; }, 5000);
}
$('#win').addEventListener('click', () => { clearTimeout(winT); $('#win').hidden = true; });

// The flight path: a curve from the stake to the payout. The plane sits at the hit chance.
const Q = [[14, 72], [170, -34], [304, 30]];
const FLIGHT = `M${Q[0]} Q${Q[1]} ${Q[2]}`;
const TRAIL = 40;
function placePlane(el, t) {
  const at = (i, u) => (1 - u) ** 2 * Q[0][i] + 2 * (1 - u) * u * Q[1][i] + u * u * Q[2][i];
  const d = i => 2 * (1 - t) * (Q[1][i] - Q[0][i]) + 2 * t * (Q[2][i] - Q[1][i]);
  el.querySelector('.plane').setAttribute('transform', `translate(${at(0, t)} ${at(1, t)}) rotate(${Math.atan2(d(1), d(0)) * 180 / Math.PI})`);
  const pts = [];
  for (let k = 0; k <= TRAIL; k++) pts.push(at(0, t * k / TRAIL).toFixed(1) + ' ' + at(1, t * k / TRAIL).toFixed(1));
  el.querySelector('.done').setAttribute('d', 'M' + pts.join('L'));
}
function fly(el, to) {
  const from = el._t ?? 0;
  el._t = to;
  cancelAnimationFrame(el._fly);
  if (reduced || from === to) return placePlane(el, to);
  placePlane(el, from);
  const t0 = performance.now();
  const step = n => {
    const k = Math.min(1, (n - t0) / 1300), e = 1 - (1 - k) ** 3;
    placePlane(el, from + (to - from) * e);
    if (k < 1) el._fly = requestAnimationFrame(step);
  };
  el._fly = requestAnimationFrame(step);
}
function card(s) {
  const el = document.createElement('article');
  el.className = 'slip';
  el.dataset.id = s.id;
  el.innerHTML = `<div class="stub">
      <div class="st-top"><span class="kind"></span><span class="badge" hidden>Kamikaze</span><button class="more" data-act="slip" aria-label="Bet options">⋯</button></div>
      <svg class="flight" viewBox="0 0 320 84" aria-hidden="true"><path class="path" d="${FLIGHT}"/><path class="done"/>
        <circle class="t1" cx="304" cy="30" r="11"/><circle class="t2" cx="304" cy="30" r="5"/>
        <g class="plane"><g class="bob"><path d="M-17 -9L19 0 -17 11 -10 1z" fill="#fff"/><path d="M19 0L-10 1 -17 11z" fill="#16130e" opacity=".28"/></g></g></svg>
      <div class="nums"><div class="chance"><b class="pct"></b><small></small><small class="st0"></small></div>
        <div class="pay"><b class="payout"></b><small class="stake"></small></div></div>
      <div class="tally"><span class="pips"></span><span class="tx"></span></div>
      <div class="evl"></div><div class="stamp" hidden></div></div>
    <div class="now" aria-live="polite" hidden></div>
    <ol class="legs"></ol><div class="log" hidden></div>`;
  return el;
}
const STAMP = { won: 'Won', lost: 'Busted', void: 'Push', cashed: 'Cashed out' };
function update(el, s, r, prev, fresh) {
  const res = s.result;
  const status = res ? res.status : r.status;
  const p = res ? (res.status === 'lost' ? 0 : 1) : r.p;
  const wasOpen = el.dataset.state === 'open';
  el.dataset.state = status;
  el.dataset.heat = heat(p);
  const n = s.legs.length;
  el.querySelector('.kind').textContent = `${n > 1 ? n + '-leg parlay' : 'Single'} ${fmtOdds(s.odds)}`;
  el.querySelector('.badge').hidden = !(n >= 3 && s.odds >= 1000);
  el.querySelector('.stake').textContent = `${money(s.stake)} ${res?.status === 'lost' ? 'could have won' : res ? 'paid' : 'wins'}`;
  const po = el.querySelector('.payout');
  tween(po, res ? (res.status === 'lost' ? res.potential ?? 0 : res.payout) : r.payout, v => money(v));
  po.classList.toggle('long', money(res?.potential ?? res?.payout ?? r?.payout ?? 0).length > 6);
  const evl = el.querySelector('.evl');
  if (res) {
    evl.innerHTML = `<b>${money(res.payout - s.stake, true)}</b> on ${new Date(res.at).toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
  } else {
    if (!evl.querySelector('b')) evl.innerHTML = 'Expected profit <b></b>';
    tween(evl.querySelector('b'), r.ev, v => money(v, true));
  }
  const lst = res ? s.legs.map(l => l.final?.status) : r.legs.map(x => x.status);
  const hit = lst.filter(x => x === 'won').length, left = lst.filter(x => x !== 'won' && x !== 'lost' && x !== 'void').length;
  el.querySelector('.tally').hidden = n < 2 || !!res;
  el.querySelector('.pips').innerHTML = lst.map(x => `<i class="${x === 'won' ? 'w' : x === 'lost' ? 'l' : ''}"></i>`).join('');
  el.querySelector('.tx').textContent = hit ? `${hit} hit, ${left} to go` : `${n} legs to go`;
  if (!res) {
    const p0 = evalSlip(s, () => null).p, moved = Math.abs(p0 - p) > 0.005;
    el.querySelector('.st0').textContent = moved ? `started at ${pct(p0)}` : '';
  } else el.querySelector('.st0').textContent = '';
  paintFeed(el, s, r);
  const stamp = el.querySelector('.stamp');
  stamp.hidden = !res;
  stamp.textContent = res ? STAMP[res.status] || '' : '';
  stamp.classList.toggle('slam', !!res && wasOpen);
  fly(el, res ? (res.status === 'lost' ? 0.42 : 1) : Math.max(0.02, Math.min(1, p)));
  const pc = el.querySelector('.pct');
  pc.nextElementSibling.textContent = res ? (n > 1 ? 'legs hit' : '') : 'chance to win';
  const told = n < 2 || !res || s.legs.some(l => ['won', 'lost'].includes(l.final?.status)); // do we know which legs hit?
  if (!told) { pc.textContent = res.status === 'lost' ? 'Miss' : ''; pc.nextElementSibling.textContent = ''; }
  else if (res) pc.textContent = n > 1 ? `${s.legs.filter(l => l.final?.status === 'won').length}/${n}` : res.status === 'won' ? 'Hit' : res.status === 'lost' ? 'Miss' : '';
  else tween(pc, p * 100, pctN);
  const diff = prev && !res && seen.has(s.id) ? Math.round(p * 100) - Math.round(prev.p * 100) : 0;
  if (!fresh && !reduced && Math.abs(diff) >= 1) {
    const cls = diff > 0 ? 'up' : 'down';
    el.classList.remove('up', 'down', 'big'); void el.offsetWidth; el.classList.add(cls);
    if (Math.abs(diff) >= 4) el.classList.add('big');
  }
  // Legs, grouped under a scoreboard for each game.
  const ol = el.querySelector('.legs'), groups = new Map();
  s.legs.forEach((l, i) => { const k = l.eventId ? evKey(l) : l.id; groups.has(k) ? groups.get(k).push(i) : groups.set(k, [i]); });
  let at = 0;
  const place = (id, make) => {
    let li = [...ol.children].find(c => c.dataset.id === id);
    if (!li) li = make();
    if (ol.children[at] !== li) ol.insertBefore(li, ol.children[at] || null);
    at++;
    return li;
  };
  for (const [k, idx] of groups) {
    const g = s.legs[idx[0]];
    if (g.eventId) paintGame(place('g' + k, () => gameEl(g, 'g' + k)), g, res, fresh);
    for (const i of idx) {
      const l = s.legs[i];
      const lr = res ? { status: l.final?.status || res.status, p: 0, cur: l.final?.cur } : r.legs[i];
      paintLeg(place(l.id, () => legEl(l)), l, lr, res, fresh);
    }
  }
  while (ol.children.length > at) ol.lastChild.remove();
  if (fresh && !firstPaint && !reduced) setTimeout(() => el.classList.remove('enter'), 600);
  else el.classList.remove('enter');
}
const chg = f => `<span class="chg ${f.to >= f.from ? 'g' : 'b'}">${pct(f.from)} → ${pct(f.to)}</span>`;
function paintFeed(el, s, r) {
  const feed = s.feed || [], now = el.querySelector('.now'), log = el.querySelector('.log');
  const res = s.result;
  now.hidden = !feed.length || (!!res && !justDone.has(s.id));
  log.hidden = feed.length < 2;
  const key = String(feed[0]?.id);
  if (el.dataset.feed === key) return;
  const first = el.dataset.feed === undefined;
  el.dataset.feed = key;
  if (!feed.length) return;
  const f = feed[0];
  now.className = `now ${f.to >= f.from ? 'g' : 'b'}`;
  now.innerHTML = `<div><small>${f.clock ? `As of ${esc(f.clock)}` : 'Latest'}</small><b>${esc(f.text)}</b></div>${chg(f)}`;
  if (!first && !reduced) { void now.offsetWidth; now.classList.add('new'); }
  log.innerHTML = '<b>Earlier</b>' + feed.slice(1, 4).map(x => `<div><span>${esc(x.text)}${x.clock ? `<small>${esc(x.clock)}</small>` : ''}</span>${chg(x)}</div>`).join('');
}
function gameEl(l, id) {
  const li = document.createElement('li');
  li.className = 'gm';
  li.dataset.id = id;
  const t = x => `<span class="ta">${logo(x.logo, x.abbr)}<span>${esc(x.abbr)}</span></span>`;
  li.innerHTML = `<div class="gt aw">${t(l.ev.away)}<b></b></div><div class="gc"><span></span><div class="gp"><i></i></div></div><div class="gt hm"><b></b>${t(l.ev.home)}</div>`;
  return li;
}
function paintGame(li, l, res, fresh) {
  const e = getEv(l), pre = !res && (!e || e.state === 'pre');
  const as = res ? l.final?.as ?? e?.away?.score : e?.away?.score, hs = res ? l.final?.hs ?? e?.home?.score : e?.home?.score;
  li.style.setProperty('--a', teamColor(l.ev.away.color || e?.away?.color));
  li.style.setProperty('--b', teamColor(l.ev.home.color || e?.home?.color, '#6b1a3c'));
  li.dataset.state = pre ? 'pre' : e?.state === 'in' && (!res || justDone.size) ? 'in' : 'post';
  for (const [side, v] of [['aw', as], ['hm', hs]]) {
    const b = li.querySelector(`.${side} b`), t = pre || v == null ? '' : String(v);
    if (b.textContent !== t) {
      const had = b.textContent !== '';
      b.textContent = t;
      if (had && !fresh && !reduced) { b.classList.remove('scored'); void b.offsetWidth; b.classList.add('scored'); }
    }
  }
  li.querySelector('.gc span').textContent = pre ? kickoff(e?.date || l.date) : li.dataset.state === 'in' ? e.detail : (hs == null && l.final?.score) || 'Final';
  li.querySelector('.gp i').style.width = (pre ? 0 : e ? elapsed(e) * 100 : 100) + '%';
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
  const who = l.kind === 'prop' ? (l.player.team === l.ev?.home?.abbr ? 'home' : 'away') : l.side;
  const tm = l.ev?.[who];
  li.style.setProperty('--a', teamColor(tm?.color || getEv(l)?.[who]?.color));
  li.innerHTML = `<div class="ava ${l.kind}">${ic}<i class="mark"></i></div><div class="lm"><div class="lt"></div><div class="ls"></div><div class="bar"><i></i></div></div><div class="lp"><b></b><small></small></div>`;
  return li;
}
function paintLeg(li, l, lr, res, fresh) {
  const e = getEv(l);
  const old = li.dataset.status;
  const st = lr.status;
  li.dataset.status = st;
  li.querySelector('.lt').textContent = legLabel(l) + (l.odds != null && !res && e?.state !== 'in' ? ` (${fmtOdds(l.odds)})` : '');
  li.querySelector('.ls').textContent = needText(l, lr, e, res);
  // Bar: props fill toward the line; everything else shows the hit chance.
  const bar = li.querySelector('.bar i'), d = l.kind === 'prop' ? statDef(l.lg, l.stat) : null;
  let fill = lr.p;
  if (d && lr.cur != null) fill = lr.prog ?? 0;
  if (st === 'won') fill = 1;
  if (st === 'lost') fill = d ? fill : 0;
  bar.style.width = (Math.max(0, Math.min(1, fill)) * 100).toFixed(1) + '%';
  li.querySelector('.bar').classList.toggle('prog', !!(d && lr.cur != null));
  if (!li.style.getPropertyValue('--a') || li.style.getPropertyValue('--a') === '#3a2a4d') {
    const who = l.kind === 'prop' ? (l.player.team === e?.home?.abbr ? 'home' : 'away') : l.side;
    li.style.setProperty('--a', teamColor(e?.[who]?.color)); // bets saved before colours were stored
  }
  const lp = li.querySelector('.lp b'), small = li.querySelector('.lp small');
  if (st === 'won') { lp.textContent = 'Hit'; small.textContent = ''; }
  else if (st === 'lost') { lp.textContent = 'Miss'; small.textContent = ''; }
  else if (st === 'void') { lp.textContent = 'Void'; small.textContent = ''; }
  else if (res) { lp.textContent = '–'; small.textContent = ''; }
  else { lp.textContent = pct(lr.p); small.textContent = ''; }
  if (d && lr.cur != null && st !== 'void') small.textContent = d.yes ? '' : `${lr.cur} / ${l.line}`;
  li.dataset.heat = heat(st === 'won' ? 1 : lr.p);
  if (old && old !== st && (st === 'won' || st === 'lost') && !fresh && !reduced) {
    li.classList.remove('flash'); void li.offsetWidth; li.classList.add('flash');
    if (st === 'won') burstAt(li);
  }
}

/* ---------- interactions ---------- */
$('#newBet').addEventListener('click', () => openBuilder(slip => {
  autoTab = false;
  tab = slip.legs.some(l => (l.kind === 'custom' && !l.future) || new Date(l.date) < Date.now()) ? 'live' : 'upcoming';
  toast('Locked in. Good luck!');
  paint(); refresh();
  spotlight(slip.id);
}));
document.querySelector('.tabs').addEventListener('click', e => {
  const b = e.target.closest('button[data-tab]');
  if (!b || b.dataset.tab === tab) return;
  autoTab = false;
  tab = b.dataset.tab;
  justDone.clear();
  peek = false;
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
    items.push({ label: 'I cashed out…', keep: true, run: p => cashOut(p, s) });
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
        <button class="mi" data-xmas>🎄 Watch the Christmas greeting</button>
        <a class="mi" href="${MOCK ? './' : '?mock'}">${MOCK ? '← Leave demo mode' : '▶ Watch the demo night'}</a>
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

/* ---------- demo controls ---------- */
if (sim) {
  const bar = document.createElement('div');
  bar.className = 'demo';
  bar.innerHTML = '<div><b>Demo night</b><small>Made-up games</small></div><button data-d="pause">Pause</button><button data-d="next">Next play</button><button data-d="again">Replay</button>';
  $('.tabs').before(bar);
  const label = () => { bar.querySelector('[data-d="pause"]').textContent = sim.demo.paused() ? 'Play' : 'Pause'; };
  bar.onclick = e => {
    const d = e.target.closest('[data-d]')?.dataset.d;
    if (d === 'pause') sim.demo.toggle();
    if (d === 'next' && !sim.demo.next()) toast('That\'s the whole night. Tap Replay.');
    if (d === 'again') {
      sim.demo.restart();
      evs.clear(); seen.clear(); justDone.clear(); scoreWas.clear(); results = new Map();
      S.slips = sim.demoSlips(); tab = 'live'; autoTab = true; firstPaint = true; board.innerHTML = '';
      $('#win').hidden = true;
    }
    label();
    if (d) refresh();
  };
}

/* ---------- Christmas greeting ---------- */
// index.html adds #xmas when it hasn't been seen on this device (or with ?xmas).
const greet = () => import('./xmas.js').then(m => m.playGreeting()).catch(() => { document.getElementById('xmas')?.remove(); toast('Couldn\'t load the greeting'); });
document.addEventListener('click', e => { if (e.target.closest('[data-xmas]')) { if (!$('#sheet').hidden) closeSheet(); greet(); } });
if (document.getElementById('xmas')) greet();

hello();
paint();
refresh();
