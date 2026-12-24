// The "New bet" builder: league → game → tap markets / pick props → review → save.
import { LEAGUES, statDef, scoreboard, roster, ymd } from './espn.js';
import { S, save, uid } from './store.js';
import { dec, toAm, fmtOdds, money, evalSlip } from './model.js';
import { readShots, matchBet, snapEv } from './scan.js';
import { esc, openSheet, closeSheet, toast, haptic, reduced } from './fx.js';

let B, P, onSaved;
const cache = new Map(); // "lg|date" → { at, games }
const rosters = new Map(); // "lg|team" → players

export function legLabel(l) {
  if (l.kind === 'custom') return l.text || 'Custom bet';
  const t = l.side === 'home' ? l.ev.home : l.ev.away;
  if (l.kind === 'ml') return `${t.name} to win`;
  if (l.kind === 'spread') return `${t.name} ${l.line > 0 ? '+' : ''}${l.line}`;
  if (l.kind === 'total') return `${l.side === 'over' ? 'Over' : 'Under'} ${l.line} total`;
  const d = statDef(l.lg, l.stat);
  if (!d) return l.player?.name || 'Prop';
  if (d.yes) return `${l.player.name} ${d.verb}`;
  return `${l.player.name} ${l.side === 'under' ? 'under' : 'over'} ${l.line} ${d.name.toLowerCase()}`;
}
export const legSub = l => (l.kind === 'custom' ? (l.future ? 'Season-long bet, you settle it' : 'You settle it') : `${l.ev.away.abbr} @ ${l.ev.home.abbr}`);

const when = iso => {
  const d = new Date(iso), now = new Date();
  const t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (ymd(d) === ymd(now)) return t;
  return d.toLocaleDateString([], { weekday: 'short' }) + ' ' + t;
};
export const logo = (src, abbr, cls = 'lg') =>
  src ? `<img class="${cls}" src="${esc(src)}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'${cls} mono',textContent:'${esc(abbr).slice(0, 3)}'}))">`
      : `<span class="${cls} mono">${esc(abbr).slice(0, 3)}</span>`;
// Team colour, darkened when it's too pale to carry white text.
export function teamColor(c, fallback = '#3a2a4d') {
  if (!/^#[0-9a-f]{6}$/i.test(c || '')) return fallback;
  let v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const lum = (0.3 * v[0] + 0.59 * v[1] + 0.11 * v[2]) / 255;
  if (lum > 0.42) v = v.map(x => Math.round(x * 0.42 / lum));
  return `rgb(${v.join(' ')})`;
}
const duo = g => `--a:${teamColor(g.away.color)};--b:${teamColor(g.home.color, '#6b1a3c')}`;
const initials = n => esc(String(n).split(/\s+/).map(w => w[0]).join('').slice(0, 2));
export const face = (src, name, cls = 'face') =>
  src ? `<img class="${cls}" src="${esc(src)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`
      : `<span class="${cls} mono">${initials(name)}</span>`;

function oddsField(k, val, ph = 'odds', sign = '+') {
  const sg = val == null ? sign : val < 0 ? '−' : '+';
  return `<div class="odds-in" data-sign="${sg}"><button type="button" class="sg" data-act="sign" data-k="${k}" aria-label="Flip plus or minus">${sg}</button>` +
    `<input data-k="${k}" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="${ph}" value="${val == null ? '' : Math.abs(val)}"></div>`;
}
const lineField = (k, val, step = 0.5) =>
  `<div class="stepper"><button type="button" data-act="step" data-k="${k}" data-d="${-step}" aria-label="Lower">−</button>` +
  `<input data-line="${k}" inputmode="decimal" value="${val}"><button type="button" data-act="step" data-k="${k}" data-d="${step}" aria-label="Higher">+</button></div>`;

export function openBuilder(saved) {
  onSaved = saved;
  B = { view: 'games', lg: S.prefs.lg || 'nfl', day: 0, game: null, team: 'away', q: '', prop: null, legs: [],
        stake: S.prefs.stake || 10, odds: null, oddsTouched: false };
  openSheet(p => { P = p; P.onclick = onClick; P.oninput = onInput; P.onchange = e => { if (e.target.id === 'shots') scan([...e.target.files]); }; render(); });
}

function render() {
  const v = { games: vGames, game: vGame, prop: vProp, review: vReview, custom: vCustom, scan: vScan }[B.view];
  P.innerHTML = `<div class="grab"></div>${v()}${tray()}`;
  P.scrollTop = 0;
  if (B.view === 'games') loadGames();
  if (B.view === 'game') loadRosters();
  if (B.view === 'review') updatePreview();
}

function tray() {
  if (!B.legs.length || B.view === 'review' || B.view === 'prop' || B.view === 'scan') return '';
  const n = B.legs.length;
  return `<div class="tray"><div class="tray-l"><b>${n}</b> leg${n > 1 ? 's' : ''} on your slip</div>
    <button class="btn hot" data-act="review">Review slip →</button></div>`;
}

/* ---------- games ---------- */
function vGames() {
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => {
    const d = new Date(); d.setDate(d.getDate() + i);
    const n = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString([], { weekday: 'short' });
    return `<button class="chip ${B.day === i ? 'on' : ''}" data-act="day" data-i="${i}">${n}</button>`;
  }).join('');
  const lgs = Object.values(LEAGUES).map(L =>
    `<button class="chip lgc ${B.lg === L.key ? 'on' : ''}" data-act="lg" data-k="${L.key}"><i>${L.icon}</i>${L.name}</button>`).join('');
  return `<div class="bh"><h2>New bet</h2><button class="x" data-act="close" aria-label="Close">✕</button></div>
    ${B.legs.length ? '' : `<div class="shot"><label class="shot-main"><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="12" y="4" width="24" height="40" rx="5" fill="#fff"/><path d="M17 13h14M17 20h10M17 27h14" stroke="#16130e" stroke-width="3" stroke-linecap="round"/><path d="M4 14V6h8M44 14V6h-8M4 34v8h8M44 34v8h-8" fill="none" stroke="#ffb612" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <span><b>Use a screenshot</b><small>Bet slip or a bet you already placed</small></span><input type="file" id="shots" accept="image/*" multiple></label>
      ${navigator.clipboard?.read ? '<button data-act="paste">Paste</button>' : ''}</div>
    <h3>Or pick a game</h3>`}
    <div class="chips scroll">${lgs}</div><div class="chips scroll days">${days}</div>
    <div id="games" class="games"><div class="loading"><span></span><span></span><span></span></div></div>
    <button class="link" data-act="custom">Something else? Add it by hand</button>`;
}
function dayDate() { const d = new Date(); d.setDate(d.getDate() + B.day); return ymd(d); }
async function loadGames() {
  const key = B.lg + '|' + dayDate(), lg = B.lg, day = B.day;
  let c = cache.get(key);
  try {
    if (!c || Date.now() - c.at > 60000) { c = { at: Date.now(), games: await scoreboard(B.lg, dayDate()) }; cache.set(key, c); }
  } catch (e) {
    if (B.view === 'games' && B.lg === lg && B.day === day) document.getElementById('games').innerHTML =
      `<p class="note">Couldn't reach the scores service. Check your connection, or add the bet by hand.</p>`;
    return;
  }
  if (B.view !== 'games' || B.lg !== lg || B.day !== day) return;
  const games = c.games.filter(g => g.state !== 'post').sort((a, b) => (a.state === 'in' ? -1 : 0) - (b.state === 'in' ? -1 : 0) || new Date(a.date) - new Date(b.date));
  const el = document.getElementById('games');
  if (!games.length) { el.innerHTML = `<p class="note">No ${LEAGUES[lg].name} games ${B.day === 0 ? 'left today' : 'that day'}.</p>`; return; }
  el.innerHTML = games.map((g, i) => {
    const live = g.state === 'in';
    const mid = live ? `<b class="sc">${g.away.score}–${g.home.score}</b><small class="live">${esc(g.detail)}</small>` : `<small>${when(g.date)}</small>`;
    const o = g.odds;
    const ln = o && o.homeSpread != null ? `${g.home.abbr} ${o.homeSpread > 0 ? '+' : ''}${o.homeSpread}${o.total ? '\nO/U ' + o.total : ''}` : '';
    return `<button class="game" data-act="game" data-id="${esc(g.id)}" style="--d:${i * 30}ms;${duo(g)}">
      <span class="tm">${logo(g.away.logo, g.away.abbr)}<b>${esc(g.away.name)}</b></span>
      <span class="mid">${mid}${ln ? `<small class="ln">${esc(ln)}</small>` : ''}</span>
      <span class="tm r"><b>${esc(g.home.name)}</b>${logo(g.home.logo, g.home.abbr)}</span></button>`;
  }).join('');
}

/* ---------- one game ---------- */
function mkBtn(m, top, sub, on) {
  const side = m.split(':')[1], t = B.game[side];
  return `<button class="mk ${on ? 'added' : ''}" style="--a:${t ? teamColor(t.color) : 'var(--ink)'}" data-act="add" data-m="${m}"><span>${esc(top)}</span><b>${esc(sub)}</b></button>`;
}
const hasLeg = (kind, side) => B.legs.some(l => l.eventId === B.game.id && l.kind === kind && l.side === side);
function vGame() {
  const g = B.game, o = g.odds || {};
  const hs = o.homeSpread, as = hs == null ? null : -hs, sgn = x => (x > 0 ? '+' : '') + x;
  return `<div class="bh"><button class="x back" data-act="back" aria-label="Back">←</button><h2>${esc(g.away.abbr)} @ ${esc(g.home.abbr)}</h2><button class="x" data-act="close" aria-label="Close">✕</button></div>
    <div class="matchup" style="${duo(g)}"><div>${logo(g.away.logo, g.away.abbr, 'lg big')}<b>${esc(g.away.name)}</b><small>${esc(g.away.record)}</small></div>
      <div class="vs">${g.state === 'in' ? `<b class="sc">${g.away.score}–${g.home.score}</b><small class="live">${esc(g.detail)}</small>` : `<small>${when(g.date)}</small>`}</div>
      <div>${logo(g.home.logo, g.home.abbr, 'lg big')}<b>${esc(g.home.name)}</b><small>${esc(g.home.record)}</small></div></div>
    <h3>Moneyline</h3><div class="mks">${mkBtn('ml:away', g.away.abbr, fmtOdds(o.awayML), hasLeg('ml', 'away'))}${mkBtn('ml:home', g.home.abbr, fmtOdds(o.homeML), hasLeg('ml', 'home'))}</div>
    <h3>Spread</h3><div class="mks">${mkBtn('spread:away', g.away.abbr, as == null ? 'set line' : sgn(as), hasLeg('spread', 'away'))}${mkBtn('spread:home', g.home.abbr, hs == null ? 'set line' : sgn(hs), hasLeg('spread', 'home'))}</div>
    <h3>Total</h3><div class="mks">${mkBtn('total:over', 'Over', o.total ?? 'set line', hasLeg('total', 'over'))}${mkBtn('total:under', 'Under', o.total ?? 'set line', hasLeg('total', 'under'))}</div>
    <h3>Player props</h3>
    <div class="seg"><button class="${B.team === 'away' ? 'on' : ''}" data-act="team" data-k="away">${esc(g.away.name)}</button><button class="${B.team === 'home' ? 'on' : ''}" data-act="team" data-k="home">${esc(g.home.name)}</button></div>
    <input class="search" id="psearch" placeholder="Search players" value="${esc(B.q)}" autocomplete="off">
    <div id="players" class="players"><div class="loading"><span></span><span></span><span></span></div></div>`;
}
const SKIP = { football: /^(OT|OG|G|C|T|OL|DT|DE|DL|NT|LB|ILB|OLB|MLB|CB|S|FS|SS|DB|LS|P|K|PK)$/, hockey: /^G$/ };
const ORDER = { QB: 1, RB: 2, WR: 3, TE: 4, FB: 5 };
async function loadRosters() {
  const g = B.game, side = B.team, t = g[side], key = g.lg + '|' + t.id;
  let list = rosters.get(key);
  if (!list) {
    try { list = await roster(g.lg, t.id); rosters.set(key, list); }
    catch { if (B.view === 'game') document.getElementById('players').innerHTML = `<p class="note">Couldn't load the roster.</p>`; return; }
  }
  if (B.view !== 'game' || B.game !== g || B.team !== side) return;
  drawPlayers(list);
}
function drawPlayers(list) {
  const el = document.getElementById('players');
  if (!el) return;
  const q = B.q.trim().toLowerCase(), sport = LEAGUES[B.game.lg].sport, recent = S.prefs.players || [];
  let ps = list.filter(p => (q ? p.name.toLowerCase().includes(q) : !(SKIP[sport]?.test(p.pos))));
  ps.sort((a, b) => {
    const ra = recent.indexOf(a.id), rb = recent.indexOf(b.id);
    if ((ra >= 0) !== (rb >= 0)) return ra >= 0 ? -1 : 1;
    return (ORDER[a.pos] || 9) - (ORDER[b.pos] || 9);
  });
  el.innerHTML = ps.length ? ps.slice(0, 80).map(p => `<button class="pl" data-act="player" data-id="${esc(p.id)}">
      ${face(p.img, p.name)}<span><b>${esc(p.name)}</b><small>${esc(p.pos)}${p.jersey ? ' · #' + esc(p.jersey) : ''}${recent.includes(p.id) ? ' · recent' : ''}</small></span><i>›</i></button>`).join('')
    : `<p class="note">No players match.</p>`;
}

/* ---------- prop ---------- */
function vProp() {
  const p = B.prop, g = B.game, L = LEAGUES[g.lg], d = statDef(g.lg, p.stat);
  const chips = L.stats.map(s => `<button class="chip ${s.id === p.stat ? 'on' : ''}" data-act="stat" data-k="${s.id}">${esc(s.name)}</button>`).join('');
  const team = g[B.team];
  return `<div class="bh"><button class="x back" data-act="back" aria-label="Back">←</button><h2>Player prop</h2><button class="x" data-act="close" aria-label="Close">✕</button></div>
    <div class="pcard" style="--a:${teamColor(team.color)}">${face(p.player.img, p.player.name, 'face big')}<div><b>${esc(p.player.name)}</b><small>${esc(team.name)} · ${esc(p.player.pos)}</small></div></div>
    <div class="chips wrap">${chips}</div>
    ${d.yes ? `<p class="hint">Hits if ${esc(p.player.name.split(' ').slice(-1)[0])} ${d.first ? `scores the game's first ${d.first}` : 'records at least one'}.</p>` : `
      <div class="row2"><div class="seg sm"><button class="${p.side === 'over' ? 'on' : ''}" data-act="pside" data-k="over">Over</button><button class="${p.side === 'under' ? 'on' : ''}" data-act="pside" data-k="under">Under</button></div>
      ${lineField('prop', p.line, d.unit === 'yds' ? 1 : 0.5)}</div>`}
    <label class="lbl">Odds for this leg <small>(optional, makes the hit chance smarter)</small></label>
    ${oddsField('prop', p.odds, 'e.g. 150')}
    <button class="btn hot wide" data-act="addprop">Add to slip</button>`;
}

/* ---------- screenshot ---------- */
function vScan() {
  const s = B.scan;
  if (s.picks) return `<div class="bh"><button class="x back" data-act="back" aria-label="Back">←</button><h2>Which bet?</h2><button class="x" data-act="close" aria-label="Close">✕</button></div>
    <div class="picks">${s.picks.map((b, i) => `<button data-act="pickbet" data-i="${i}"><span><b>${b.hidden ? b.count + ' legs' : b.legs.length > 1 ? b.legs.length + ' legs' : 'Single'}${b.odds != null ? ' ' + fmtOdds(b.odds) : ''}</b>${b.settled ? `<i>${{ won: 'Won', lost: 'Lost', void: 'Push' }[b.settled]}</i>` : ''}</span>
      <small>${b.hidden ? 'Legs are hidden. Tap DETAILS in FanDuel first.' : esc(b.legs.map(l => l.sel).join(', '))}</small>${b.legs[0]?.game ? `<small>${esc(`${b.legs[0].game.a} @ ${b.legs[0].game.b}`)}</small>` : ''}</button>`).join('')}</div>`;
  return `<div class="bh"><button class="x back" data-act="back" aria-label="Back">←</button><h2>${s.err === HIDDEN ? 'Almost there' : s.err ? 'That didn\'t work' : 'Reading your bet'}</h2><button class="x" data-act="close" aria-label="Close">✕</button></div>
    <div class="scan ${s.err ? 'off' : ''}">${s.urls.map(u => `<img src="${u}" alt="Your screenshot">`).join('')}<i></i></div>
    ${s.err ? `<p class="hint">${esc(s.err)}</p><label class="btn hot wide pick">Try another screenshot<input type="file" id="shots" accept="image/*" multiple></label><button class="link" data-act="back">Pick the game instead</button>`
      : `<p class="say" id="say" role="status">Opening the screenshot</p><p class="hint">It's read right here on your phone. The picture isn't sent anywhere.</p>`}`;
}
const HIDDEN = 'FanDuel is hiding the legs of this parlay. Tap DETAILS on the bet so the legs and teams show, then take the screenshot again.';
async function scan(files) {
  files = files.filter(f => f.type.startsWith('image/')).slice(0, 6);
  if (!files.length) return;
  B.scan?.urls.forEach(u => URL.revokeObjectURL(u));
  const me = B, job = B.scan = { urls: files.map(f => URL.createObjectURL(f)), err: '', warn: [] };
  B.view = 'scan';
  render();
  const here = () => B === me && B.scan === job && B.view === 'scan' && P.querySelector('.scan');
  const say = t => { if (here()) document.getElementById('say').textContent = t; };
  const fail = t => { if (here()) { job.err = t; render(); } };
  try {
    const bet = await readShots(files, say);
    if (!here()) return;
    if (bet.bets?.length > 1) { job.picks = bet.bets; return render(); }
    if (bet.nBets > 1 && !bet.bets) return fail(`I see ${bet.nBets} bets in that screenshot. Crop it to one bet and try again.`);
    if (!bet.legs.length && !bet.hidden) return fail('I couldn\'t find a bet in that picture. Make sure the pick, the odds and the wager are all showing.');
    await finish(job, bet, say, here);
  } catch (e) {
    console.warn(e);
    fail('Something went wrong reading that picture. Check your connection and try again.');
  }
}
async function finish(job, bet, say, here) {
  if (bet.hidden) { if (here()) { job.err = HIDDEN; render(); } return; }
  const legs = await matchBet(bet, say);
  if (!here()) return;
  if (bet.ref && S.slips.some(x => x.ref === bet.ref)) job.warn.push('This bet is already on your board.');
  if (bet.count > 1 && bet.count !== legs.length) job.warn.push(`The slip says ${bet.count} legs and I found ${legs.length}. If it's a long one, choose all its screenshots together.`);
  if (bet.stake == null) job.warn.push('I couldn\'t see the wager, so check the stake.');
  job.warn.push(...bet.warn);
  if (bet.boosted) job.warn.push('Profit boost found. The payout uses the boosted odds and the chance uses the original ones.');
  if (bet.settled) job.warn.push(`This one is already marked ${bet.settled === 'void' ? 'void' : bet.settled}, so it goes straight to Settled.`);
  B.legs = legs; B.ref = bet.ref; B.done = bet.settled || null; B.game = null;
  if (bet.stake != null) B.stake = bet.stake;
  B.odds = legs.length > 1 || bet.boosted ? bet.odds : null;
  B.view = 'review';
  haptic();
  render();
}
async function paste() {
  try {
    const files = [];
    for (const it of await navigator.clipboard.read()) { const t = it.types.find(x => x.startsWith('image/')); if (t) files.push(await it.getType(t)); }
    if (files.length) scan(files); else toast('Copy a screenshot first');
  } catch { toast('Copy a screenshot first, then tap Paste'); }
}

/* ---------- custom ---------- */
function vCustom() {
  return `<div class="bh"><button class="x back" data-act="back" aria-label="Back">←</button><h2>Add by hand</h2><button class="x" data-act="close" aria-label="Close">✕</button></div>
    <label class="lbl">What's the bet?</label><input class="search" id="ctext" placeholder="e.g. Chiefs score first" autocomplete="off">
    <label class="lbl">Odds</label>${oddsField('custom', null, 'e.g. 250')}
    <p class="hint">You'll mark this one won or lost yourself — tap it on your board.</p>
    <button class="btn hot wide" data-act="addcustom">Add to slip</button>`;
}

/* ---------- review ---------- */
function vReview() {
  const n = B.legs.length;
  const legs = B.legs.map((l, i) => {
    const d = l.kind === 'prop' ? statDef(l.lg, l.stat) : null;
    const hasLine = l.kind === 'spread' || l.kind === 'total' || (l.kind === 'prop' && !d?.yes);
    const ic = l.kind === 'prop' ? face(l.player.img, l.player.name) : l.kind === 'custom' ? `<span class="face mono">✎</span>`
      : l.kind === 'total' ? `<span class="face mono">${l.side === 'over' ? 'O' : 'U'}</span>` : logo((l.side === 'home' ? l.ev.home : l.ev.away).logo, (l.side === 'home' ? l.ev.home : l.ev.away).abbr, 'face');
    return `<div class="rleg" style="--d:${i * 40}ms">${ic}<div class="rl-main">${l.kind === 'custom' ? `<textarea class="rl-name" rows="${Math.max(1, Math.ceil(l.text.length / 22))}" data-name="${i}" aria-label="Name of this bet">${esc(l.text)}</textarea>` : `<b data-label="${i}">${esc(legLabel(l))}</b>`}<small>${esc(legSub(l))}</small>${l.check ? `<small class="chk">${esc(l.check)}. You can settle it by hand, or remove it and pick the game.</small>` : ''}
      <div class="rl-edit">${hasLine ? lineField('leg:' + i, l.line, d?.unit === 'yds' ? 1 : 0.5) : ''}${oddsField('leg:' + i, l.odds, n > 1 ? 'leg odds' : 'odds')}</div></div>
      <button class="x sm" data-act="rm" data-i="${i}" aria-label="Remove leg">✕</button></div>`;
  }).join('');
  const stakes = S.prefs.stakes.map(s => `<button class="chip ${+B.stake === s ? 'on' : ''}" data-act="stake" data-v="${s}">$${s}</button>`).join('');
  return `<div class="bh"><button class="x back" data-act="back" aria-label="Back">←</button><h2>${n > 1 ? n + '-leg parlay' : 'Your bet'}</h2><button class="x" data-act="close" aria-label="Close">✕</button></div>
    ${B.scan && !B.scan.err ? `<div class="got"><img src="${B.scan.urls[0]}" alt=""><div><b>Got it. Quick check?</b>${B.scan.warn.map(w => `<p>${esc(w)}</p>`).join('') || '<p>Make sure this matches your bet.</p>'}</div></div>` : ''}
    <div class="rlegs">${legs || '<p class="note">No legs yet.</p>'}</div>
    <button class="link" data-act="more">+ Add another leg</button>
    <label class="lbl">Stake</label>
    <div class="chips wrap">${stakes}<div class="money-in"><span>$</span><input id="stake" inputmode="decimal" value="${B.stake}"></div></div>
    ${n > 1 || B.odds != null ? `<label class="lbl">${n > 1 ? 'Parlay odds <small>(from your app, since same-game parlays get special odds)</small>' : 'Payout odds <small>(after the boost)</small>'}</label>${oddsField('total', B.odds, 'auto')}` : ''}
    <div class="preview" id="preview"></div>
    <button class="btn hot wide big" data-act="save" ${n ? '' : 'disabled'}>Lock it in</button>`;
}
function totalOdds() {
  if (B.odds != null) return B.odds;
  if (B.legs.length === 1) return B.legs[0].odds;
  if (B.legs.every(l => l.odds != null)) return toAm(B.legs.reduce((a, l) => a * dec(l.odds), 1));
  return null;
}
function draft() {
  return { id: 'draft', stake: +B.stake || 0, odds: totalOdds(), legs: B.legs };
}
function updatePreview() {
  const el = document.getElementById('preview');
  if (!el) return;
  const s = draft();
  const inp = P.querySelector('input[data-k="total"]');
  if (inp && B.odds == null) inp.placeholder = s.odds != null ? fmtOdds(s.odds) + ' (auto)' : 'needed';
  if (s.odds == null) {
    el.innerHTML = `<p class="note">${B.legs.length > 1 ? 'Add the parlay odds (or every leg\'s odds)' : 'Add the odds'} to see the payout.</p>`;
    return;
  }
  const r = evalSlip(s, () => null);
  el.innerHTML = `<div><small>Pays</small><b>${money(r.payout)}</b></div><div><small>Odds</small><b>${fmtOdds(s.odds)}</b></div>
    <div><small>Hit chance</small><b>${pct(r.p)}</b></div><div><small>Expected</small><b class="${r.ev >= 0 ? 'pos' : 'neg'}">${money(r.ev, true)}</b></div>`;
}
const pct = p => (p < 0.01 ? '<1%' : p > 0.99 ? '>99%' : Math.round(p * 100) + '%');

/* ---------- events ---------- */
function baseLeg(kind, side) {
  const g = B.game;
  return { id: uid(), kind, side, lg: g.lg, eventId: g.id, qdate: g.qdate, date: g.date, ev: snapEv(g) };
}
function addLeg(leg, btn) {
  B.legs.push(leg);
  haptic();
  if (btn) btn.classList.add('added');
  toast('Added: ' + legLabel(leg));
  const t = P.querySelector('.tray');
  if (t) { t.outerHTML = tray(); bump(); } else { P.insertAdjacentHTML('beforeend', tray()); bump(); }
}
function bump() { const t = P.querySelector('.tray'); if (t && !reduced) { t.classList.remove('bump'); void t.offsetWidth; t.classList.add('bump'); } }

function parseOddsInput(k) {
  const inp = P.querySelector(`input[data-k="${CSS.escape(k)}"]`);
  if (!inp) return undefined;
  const n = parseInt(inp.value.replace(/\D/g, ''), 10);
  if (!n || n < 100) return n ? (inp.closest('.odds-in').dataset.sign === '−' ? -n : n) : null;
  return inp.closest('.odds-in').dataset.sign === '−' ? -n : n;
}
function setOdds(k) {
  const v = parseOddsInput(k);
  const ok = v == null || Math.abs(v) >= 100;
  const val = ok ? v : null;
  if (k === 'prop') B.prop.odds = val;
  else if (k === 'total') { B.odds = val; }
  else if (k.startsWith('leg:')) B.legs[+k.slice(4)].odds = val;
  else if (k === 'custom') B.customOdds = val;
  updatePreview();
}
function setLine(k, v) {
  if (!isFinite(v)) return;
  if (k === 'prop') B.prop.line = v;
  else if (k.startsWith('leg:')) {
    const i = +k.slice(4), l = B.legs[i];
    l.line = v;
    const lab = P.querySelector(`[data-label="${i}"]`);
    if (lab) lab.textContent = legLabel(l);
  }
  updatePreview();
}

function onInput(e) {
  const t = e.target;
  if (t.id === 'psearch') { B.q = t.value; const k = B.game.lg + '|' + B.game[B.team].id; if (rosters.has(k)) drawPlayers(rosters.get(k)); return; }
  if (t.id === 'stake') { B.stake = parseFloat(t.value) || 0; P.querySelectorAll('[data-act="stake"]').forEach(b => b.classList.toggle('on', +b.dataset.v === B.stake)); updatePreview(); return; }
  if (t.dataset.name) { B.legs[+t.dataset.name].text = t.value.replace(/\s+/g, ' ').trimStart(); return; }
  if (t.dataset.k) return setOdds(t.dataset.k);
  if (t.dataset.line) return setLine(t.dataset.line, parseFloat(t.value));
}

async function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const a = b.dataset.act;
  if (a === 'close') return closeSheet();
  if (a === 'lg') { B.lg = b.dataset.k; S.prefs.lg = B.lg; save(); return render(); }
  if (a === 'day') { B.day = +b.dataset.i; return render(); }
  if (a === 'paste') return paste();
  if (a === 'pickbet') {
    const me = B, job = B.scan, bet = job.picks[+b.dataset.i];
    job.picks = null; render();
    const here = () => B === me && B.scan === job && B.view === 'scan' && P.querySelector('.scan'), say = t => { if (here()) document.getElementById('say').textContent = t; };
    return finish(job, bet, say, here).catch(e => { console.warn(e); if (here()) { job.err = 'Something went wrong finding that bet. Try again.'; render(); } });
  }
  if (a === 'custom') { B.view = 'custom'; B.customOdds = null; return render(); }
  if (a === 'review') { B.view = 'review'; return render(); }
  if (a === 'more') { B.view = B.game ? 'game' : 'games'; return render(); }
  if (a === 'back') {
    B.view = B.view === 'prop' ? 'game' : B.view === 'review' ? (B.game ? 'game' : 'games') : 'games';
    return render();
  }
  if (a === 'game') {
    const c = cache.get(B.lg + '|' + dayDate());
    const g = c?.games.find(x => x.id === b.dataset.id);
    if (!g) return;
    B.game = { ...g, qdate: dayDate() }; B.view = 'game'; B.q = ''; B.team = 'away';
    return render();
  }
  if (a === 'team') { B.team = b.dataset.k; B.q = ''; render(); return; }
  if (a === 'add') {
    const [kind, side] = b.dataset.m.split(':'), o = B.game.odds || {};
    if (hasLeg(kind, side)) { // tap again to remove
      B.legs = B.legs.filter(l => !(l.eventId === B.game.id && l.kind === kind && l.side === side));
      b.classList.remove('added');
      const t = P.querySelector('.tray'); if (t) t.outerHTML = tray();
      return;
    }
    const leg = baseLeg(kind, side);
    if (kind === 'ml') leg.odds = side === 'home' ? o.homeML : o.awayML;
    if (kind === 'spread') { leg.line = o.homeSpread == null ? 0 : side === 'home' ? o.homeSpread : -o.homeSpread; leg.odds = -110; }
    if (kind === 'total') { leg.line = o.total ?? 0; leg.odds = -110; }
    leg.odds ??= null;
    return addLeg(leg, b);
  }
  if (a === 'player') {
    const list = rosters.get(B.game.lg + '|' + B.game[B.team].id) || [];
    const p = list.find(x => x.id === b.dataset.id);
    if (!p) return;
    const def = LEAGUES[B.game.lg].stats[0];
    B.prop = { player: p, stat: def.id, line: def.line ?? 0.5, side: 'over', odds: null };
    B.view = 'prop';
    return render();
  }
  if (a === 'stat') {
    const d = statDef(B.game.lg, b.dataset.k);
    B.prop.stat = d.id; B.prop.line = d.line ?? 0.5;
    return render();
  }
  if (a === 'pside') { B.prop.side = b.dataset.k; P.querySelectorAll('[data-act="pside"]').forEach(x => x.classList.toggle('on', x === b)); return; }
  if (a === 'sign') {
    const w = b.closest('.odds-in'); w.dataset.sign = w.dataset.sign === '+' ? '−' : '+'; b.textContent = w.dataset.sign;
    return setOdds(b.dataset.k);
  }
  if (a === 'step') {
    const inp = P.querySelector(`input[data-line="${CSS.escape(b.dataset.k)}"]`);
    const v = Math.round(((parseFloat(inp.value) || 0) + +b.dataset.d) * 2) / 2;
    inp.value = v; return setLine(b.dataset.k, v);
  }
  if (a === 'addprop') {
    const p = B.prop, d = statDef(B.game.lg, p.stat);
    const leg = { ...baseLeg('prop', d.yes ? 'over' : p.side), player: { id: p.player.id, name: p.player.name, img: p.player.img, pos: p.player.pos, team: B.game[B.team].abbr },
                  stat: p.stat, line: d.yes ? 0.5 : p.line, odds: p.odds };
    const rec = S.prefs.players = [p.player.id, ...(S.prefs.players || []).filter(x => x !== p.player.id)].slice(0, 30);
    S.prefs.players = rec; save();
    addLeg(leg);
    B.view = 'game';
    return render();
  }
  if (a === 'addcustom') {
    const text = document.getElementById('ctext').value.trim();
    if (!text) { document.getElementById('ctext').focus(); return; }
    B.legs.push({ id: uid(), kind: 'custom', text, odds: B.customOdds ?? null, lg: null, date: new Date().toISOString() });
    B.view = 'review';
    return render();
  }
  if (a === 'rm') { B.legs.splice(+b.dataset.i, 1); if (B.legs.length < 2) B.odds = null; return render(); }
  if (a === 'stake') { B.stake = +b.dataset.v; document.getElementById('stake').value = B.stake; P.querySelectorAll('[data-act="stake"]').forEach(x => x.classList.toggle('on', x === b)); return updatePreview(); }
  if (a === 'save') {
    const s = draft();
    if (!s.legs.length) return;
    if (!(s.stake > 0)) { document.getElementById('stake').focus(); return toast('How much did you bet?'); }
    if (s.odds == null) { P.querySelector('input[data-k="total"], input[data-k^="leg:"]')?.focus(); return toast(B.legs.length > 1 ? 'Add the parlay odds from your app' : 'Add the odds'); }
    const slip = { id: uid(), created: Date.now(), stake: s.stake, odds: s.odds, oddsAuto: B.legs.length > 1 && B.odds == null, legs: B.legs };
    if (B.ref) slip.ref = B.ref;
    if (B.done) { slip.manual = { status: B.done }; if (B.done === 'won' || B.legs.length === 1) B.legs.forEach(l => { l.manual = B.done; }); }
    slip.legs.forEach(l => delete l.check);
    S.slips.unshift(slip);
    S.prefs.stake = s.stake; save();
    haptic();
    closeSheet();
    onSaved?.(slip);
  }
}
