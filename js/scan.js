// Screenshot → bet. Text recognition runs on the phone (vendored Tesseract), so the
// picture is never uploaded. Then teams and players are matched to ESPN's games.
import { LEAGUES, scoreboard, roster, ymd } from './espn.js';
import { parseSlip, statFor, teamScore, findPlayer, norm, isFd, parseFd } from './sliptext.js';
import { uid } from './store.js';

const DIR = new URL('../vendor/tesseract/', import.meta.url).href;
let worker = null, onLoad = null;
function getWorker() {
  worker ||= (async () => {
    const T = (await import('../vendor/tesseract/tesseract.esm.min.js')).default;
    return T.createWorker('eng', 1, { workerPath: DIR + 'worker.min.js', corePath: DIR, langPath: DIR, workerBlobURL: false,
      logger: m => { if (!/recognizing/.test(m.status)) onLoad?.(); } });
  })().catch(e => { worker = null; throw e; });
  return worker;
}
// Phone-sized greyscale copy; dark-mode screenshots are inverted.
async function prep(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1290 / img.naturalWidth, 2.5, 4200 / img.naturalHeight), c = document.createElement('canvas');
    const s = img.naturalWidth > 1000 && img.naturalWidth < 1400 ? 1 : k;
    c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
    let sum = 0;
    for (let i = 0; i < p.length; i += 4) { const g = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11; p[i] = p[i + 1] = p[i + 2] = g; sum += g; }
    if (sum / (p.length / 4) < 110) { for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = 255 - p[i]; }
    x.putImageData(d, 0, 0);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

export async function readShots(files, say) {
  onLoad = () => say('Getting the reader ready (first time only)');
  const w = await getWorker();
  onLoad = null;
  const main = [], extra = [];
  const each = [];
  let nBets = 0, many = false;
  for (const [i, f] of files.entries()) {
    say(files.length > 1 ? `Reading screenshot ${i + 1} of ${files.length}` : 'Reading the bet');
    const c = await prep(f);
    await w.setParameters({ tessedit_pageseg_mode: '3' });
    const a = (await w.recognize(c)).data.text;
    await w.setParameters({ tessedit_pageseg_mode: '11' }); // finds small or crossed-out numbers the first pass misses
    const e = (await w.recognize(c)).data.text, one = parseSlip([a, e]);
    main.push(a); extra.push(e);
    if (one.bets?.length > 1) many = true;
    each.push(...(one.bets || [one]));
    nBets = Math.max(nBets, one.nBets);
  }
  const texts = [main.join('\n'), extra.join('\n')], shots = main.map((a, i) => [a, extra[i]]);
  if (!many && files.length > 1 && main.every((a, i) => isFd(a) || isFd(extra[i]))) return { ...parseFd(shots), nBets, texts };
  if (many) { const bets = each.filter(b => b.legs.length || b.hidden); return { ...bets[0], nBets: bets.length, bets, texts }; }
  return { ...parseSlip(texts, new Date(), { split: false }), nBets, texts }; // several screenshots of one bet
}

export function snapEv(g) {
  const t = x => ({ id: x.id, abbr: x.abbr, name: x.name, logo: x.logo, color: x.color });
  return { name: g.name, home: t(g.home), away: t(g.away) };
}
const plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

export async function matchBet(bet, say) {
  if (bet.settled) return bet.legs.map(l => ({ id: uid(), kind: 'custom', lg: null, odds: l.odds, check: '', text: [l.sel, l.market.toLowerCase()].filter(Boolean).join(', '), date: new Date().toISOString() }));
  const boards = new Map(), rosters = new Map(), found = new Map();
  let reached = false;
  const day = d => {
    const k = ymd(d);
    if (!boards.has(k)) boards.set(k, Promise.all(Object.keys(LEAGUES).map(lg =>
      scoreboard(lg, k).then(gs => { reached = true; return gs.map(g => ({ ...g, qdate: k })); }, () => []))).then(x => x.flat()));
    return boards.get(k);
  };
  async function findGame(a, b, date, legs) {
    const days = date ? [0, 1, -1].map(n => plus(date, n)) : [0, 1, -1, 2, 3, 4, 5, 6].map(n => plus(new Date(), n));
    for (const d of days) {
      let best = null, bs = 0;
      for (const g of await day(d)) {
        const pair = (x, y) => { const p = teamScore(x, g.away), q = teamScore(y, g.home); return p && q ? p + q : 0; };
        let s = b ? Math.max(pair(a, b), pair(b, a)) : Math.max(teamScore(a, g.home), teamScore(a, g.away));
        if (s < 2) continue;
        s += legs.filter(l => l.kind === 'prop' && statFor(LEAGUES[g.lg].sport, l)).length; // Rangers NHL vs MLB
        if (s > bs) { bs = s; best = g; }
      }
      if (best) return best;
    }
    return null;
  }
  // A closed slip shows a player but no teams: look through the rosters of the next few days.
  async function nextGame(l) {
    const t = `${l.sel} ${l.market}`, lg = /\bgoals?\b|saves/i.test(t) ? 'nhl' : /touchdown|\btd\b|passing|rushing|receiv|reception/i.test(t) ? 'nfl' : null, name = norm(l.sel);
    if (!lg || !name.includes(' ')) return null;
    say('Finding the player');
    for (let n = 0; n < 7; n++) {
      const gs = (await day(plus(new Date(), n))).filter(g => g.lg === lg && g.state !== 'post');
      const hits = await Promise.all(gs.map(async g => {
        const both = await Promise.all([g.away, g.home].map(x => {
          const rk = lg + x.id;
          if (!rosters.has(rk)) rosters.set(rk, roster(lg, x.id).catch(() => []));
          return rosters.get(rk);
        }));
        return both.flat().some(p => norm(p.name).includes(' ') && ` ${name} `.includes(` ${norm(p.name)} `)) ? g : null;
      }));
      const g = hits.find(Boolean);
      if (g) return g;
    }
    return null;
  }
  const byHand = (l, why) => ({ id: uid(), kind: 'custom', lg: null, odds: l.odds, future: !!l.future, check: why,
    text: [l.sel, l.kind === 'custom' ? '' : l.market.toLowerCase()].filter(Boolean).join(', '), date: (l.date || l.game?.date || new Date()).toISOString() });

  const out = [];
  for (const l of bet.legs) {
    if (l.kind === 'custom') { out.push(byHand(l, l.why || '')); continue; }
    say('Finding the ' + (bet.legs.length > 1 ? 'games' : 'game'));
    let a = l.game?.a || l.team, b = l.game?.b;
    if (!a && l.kind === 'prop') {
      const hit = await nextGame(l);
      if (hit) { a = hit.away.full; b = hit.home.full; found.set(`${a}|${b}`, hit); bet.warn.push(`The teams weren't showing, so I used ${l.sel}'s next game. Check it's the right one.`); }
    }
    if (!a) { out.push(byHand(l, 'No teams showing. Open the full slip and take the screenshot again to follow it live')); continue; }
    const k = `${a}|${b}`;
    if (!found.has(k)) found.set(k, await findGame(a, b, l.game?.date, bet.legs.filter(x => (x.game?.a || x.team) === a)));
    const g = found.get(k);
    if (!g) { out.push(byHand(l, reached ? 'Couldn\'t find this game on ESPN' : 'Couldn\'t reach ESPN')); continue; }
    const base = { id: uid(), kind: l.kind, lg: g.lg, eventId: g.id, qdate: g.qdate, date: g.date, ev: snapEv(g), odds: l.odds, line: l.line };
    if (l.kind === 'total') {
      if (l.line == null || !l.side) out.push(byHand(l, 'Couldn\'t read the total'));
      else out.push({ ...base, side: l.side });
    } else if (l.kind === 'prop') {
      const st = statFor(LEAGUES[g.lg].sport, l);
      let p = null;
      if (st) for (const t of [g.away, g.home]) {
        const rk = g.lg + t.id;
        if (!rosters.has(rk)) rosters.set(rk, roster(g.lg, t.id).catch(() => []));
        p = findPlayer(`${l.sel} ${l.market}`, await rosters.get(rk));
        if (p) { p = { id: p.id, name: p.name, img: p.img, pos: p.pos, team: t.abbr }; break; }
      }
      out.push(!st ? byHand(l, 'I can\'t follow this kind of bet live') : !p ? byHand(l, 'Couldn\'t find this player') : { ...base, ...st, player: p });
    } else {
      const h = teamScore(l.team, g.home), w = teamScore(l.team, g.away);
      if (h === w) out.push(byHand(l, 'Not sure which team this is'));
      else out.push({ ...base, side: h > w ? 'home' : 'away', line: l.kind === 'ml' ? null : l.line });
    }
  }
  // Overlapping screenshots of one long parlay repeat legs.
  const seen = new Set();
  return out.filter(l => { const k = l.kind === 'custom' ? l.text.toLowerCase() : [l.kind, l.eventId, l.side, l.line, l.stat, l.player?.id].join(); return !seen.has(k) && seen.add(k); });
}
