// Turns the text of a sportsbook screenshot (bet slip or placed bet) into a bet.
// Pure functions: no DOM, no network, so this file can be tested in Node.

export const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ')
  .replace(/['’.]/g, '').replace(/[^a-z0-9+]+/g, ' ').replace(/\bst$/, 'state').trim();
export function lev(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const toDec = a => (a > 0 ? 1 + a / 100 : 1 + 100 / -a);
const toAm = d => (d >= 2 ? Math.round((d - 1) * 100) : Math.round(-100 / (d - 1)));

/* ---------- stats ---------- */
// Order matters: combos first. null = a real market this app can't follow.
const STATS = {
  football: [[/pass(ing)?\W+(and|&|\+)?\W*rush/, null], [/rush\w*\W+(and |\+ ?)?rec\w*( y|$)/, 'rushrec'], [/(pass|rush|receiv)\w*\W+(att|comp)|longest|interception|kick|field goal/, null],
    [/pass(ing)?\W+(td|touchdown)/, 'passtd'], [/touchdown|\btds?\b/, 'td'], [/pass(ing)?\W+y/, 'passyds'], [/rush(ing)?\W+y/, 'rushyds'], [/rec(eiving)?\W+y/, 'recyds'], [/receptions?|\brecs?\b/, 'rec']],
  basketball: [[/(pts|points)\W+(and )?(\+ ?)?(reb|rebounds)\W+(and )?(\+ ?)?(ast|assists)|\bpra\b/, 'pra'], [/(pts|points|reb\w*|ast|assists)\W+(\+|and) ?\W*(pts|points|reb|ast|assists)|double|steal|block/, null],
    [/three|3 ?-?pt|3 ?pointer/, '3pm'], [/points|\bpts\b/, 'pts'], [/rebounds?|\breb\b/, 'reb'], [/assists?|\bast\b/, 'ast']],
  hockey: [[/power ?play|block|save/, null], [/shots? on goal|\bsog\b/, 'sog'], [/goal/, 'goal'], [/assists?/, 'ast'], [/points?|\bpts\b/, 'pts']],
  baseball: [[/hits?\W+(\+ ?|and )?runs?\W+(\+ ?|and )?rbi/, 'hrr'], [/total bases|stolen|walk|allowed|earned|outs/, null], [/home runs?|\bhrs?\b/, 'hr'], [/strikeouts?/, 'k'], [/\brbis?\b/, 'rbi'], [/\bhits?\b/, 'hits']],
};
const YES = new Set(['td', 'goal', 'hr']);
// → { stat, side, line } or null when we can't track it.
export function statFor(sport, leg) {
  const t = norm(`${leg.market} ${leg.sel}`);
  const only = /\b(half|quarter|period|inning|team|either|or)\b/.test(t) || /\b(last|2nd|3rd|4th)\b/.test(t) ? null : t.match(/\b(?:first|1st) (?:any ?time )?(touchdown|td|goal)\b/)?.[1];
  if (only && (leg.line ?? 0.5) === 0.5) {
    if (sport === 'football' && only !== 'goal') return { stat: 'firsttd', side: 'over', line: 0.5 };
    if (sport === 'hockey' && only === 'goal') return { stat: 'firstgoal', side: 'over', line: 0.5 };
  }
  if (/\b(first|1st|last|2nd|3rd|4th|half|quarter|period|inning)\b/.test(t)) return null;
  const hit = STATS[sport]?.find(([re]) => re.test(t.replace(/\d+\+/g, ' ').replace(/\s+/g, ' ')));
  if (!hit || !hit[1]) return null;
  const stat = hit[1];
  if (YES.has(stat)) return (leg.line ?? 0.5) === 0.5 && leg.side !== 'under' ? { stat, side: 'over', line: 0.5 } : null;
  return leg.line == null ? null : { stat, side: leg.side === 'under' ? 'under' : 'over', line: leg.line };
}
const PROP = /touchdown|\btds?\b|yards|\byds\b|receptions|goal ?scorer|any ?time goal|shots on goal|assists|rebounds|threes|3-?pointers|three pointers|home runs?|strikeouts|\brbis?\b|player|to record|\bto score\b|(pts|points) (scored|o\/u)|\d\+ (points|pts|goals?|hits?|made)|\bhits\b|\bpoints\b.*\bover\b|alt(ernate)? (points|assists|rebounds)/i;
const MARKET = [
  ['ml', /^(money ?line|to win( the)?( game| match)?|match winner|game winner)\b/i],
  ['spread', /^(alt(ernate)? )?(point )?(spread|spread betting|run line|puck line|handicap)\b/i],
  ['total', /^(alt(ernate)? )?(game )?(total( points| goals| runs| match points)?|over\/under|total points o\/u)\b/i],
];
const FUTURE = /futures?\b|to make |to win (the )?(super|afc|nfc|al |nl |nba|nhl|mlb|world|stanley|division|east|west|conference|national)|champion|mvp|rookie|of the year|regular season wins|playoffs|(conference|division|season|outright|tournament|league|cup|series)\b.*\bwinner|heisman|cy young/i;

/* ---------- lines ---------- */
const NOISE = /^(bet ?slip|my bets|active|open|settled|live|details|share|reuse|rewards?|view rewards|profit boost|sgp|sgpx?\+?|parlay|single|straight|cash ?out.*|bet ids?:.*|placed:?.*|add (more|1|\d).*|an sgp|remove all.*|edit.*|keep.*|log ?in.*|\d{1,2}:\d\d ?([ap]m)?|.{0,2})$/i;
const GAME = /^(.{2,40}?)\s+(@|vs?\.?|at)\s+(.{2,40})$/i;
const ODDS = /(?:^|\s)([+\-−–—])\s?(\d{3,6})(?=$|\s|\))/g;
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DOW = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export function findDate(t, now = new Date()) {
  const day = n => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n, 12); return d; };
  const s = t.toLowerCase();
  if (/\b(today|tonight)\b/.test(s)) return day(0);
  if (/\btomorrow\b/.test(s)) return day(1);
  let m = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (20\d\d))?/);
  let mo, dd, yy;
  if (m) { mo = MON.indexOf(m[1]); dd = +m[2]; yy = m[3]; }
  else if ((m = s.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/)) && +m[1] <= 12 && +m[2] <= 31) { mo = m[1] - 1; dd = +m[2]; yy = m[3] && (m[3].length === 2 ? '20' + m[3] : m[3]); }
  if (mo != null) {
    const d = new Date(yy ? +yy : now.getFullYear(), mo, dd, 12);
    if (!yy && d - now < -200 * 864e5) d.setFullYear(d.getFullYear() + 1);
    if (!yy && d - now > 200 * 864e5) d.setFullYear(d.getFullYear() - 1);
    return d;
  }
  m = s.match(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?,? (?:at )?\d{1,2}(:\d\d)? ?[ap]m/);
  return m ? day((DOW.indexOf(m[1]) - now.getDay() + 7) % 7) : null;
}
const stripDate = t => t.replace(/[•·|»_~]+/g, ' ').replace(/\s[+*.,-]\s/g, ' ')
  .replace(/\b(today|tonight|tomorrow)\b.*$/i, '').replace(/,?\s*\b(sun|mon|tue|wed|thu|fri|sat)(?:day|s|sday|nesday|rs|r|rsday|urday)?\b\.?,? .*\d.*$/i, '')
  .replace(/\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sept?(ember)?|oct(ober)?|nov(ember)?|dec(ember)?)\b\.? \d.*$/i, '').replace(/\b\d{1,2}\/\d{1,2}\b.*$/, '')
  .replace(/\b\d{1,2}:\d\d.*$/, '').replace(/[\s,.]+$/, '').trim();
const cents = s => +s.replace(/,/g, '');
const cap = s => s.toLowerCase().replace(/(^|[\s(-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(Afc|Nfc|Nfl|Nba|Nhl|Mlb|Mvp|Td|Sgp)\b/g, x => x.toUpperCase());
const cleanSel = s => s.replace(ODDS, ' ').replace(/ cash ?out\b.*$/i, '').replace(/^[^A-Za-z0-9+\-−]+/, '').replace(/^\w{1,2}\) +/, '').replace(/^\d{1,2} (?!pick|leg)(?=[A-Z][a-z]+ [A-Z][a-z])/i, '').replace(/^\w{1,2} (?=(ALT|SPREAD|MONEY ?LINE|ANY ?TIME|TOTAL|PLAYER|TO [A-Z]{3})\b)/, '').replace(/^[a-z©®@&]{1,2}\)?\s+(?=[A-Z])/, '').replace(/[^\w)%'.+]+$/, '').replace(/\s+/g, ' ').trim();

function money(lines) {
  let wager = null, payout = null;
  const amt = s => [...s.matchAll(/\$\s?([\d,]+(?:\.\d\d)?)/g)].map(m => cents(m[1]));
  const W = '(?:total )?(?:wager|stake|risk|bet amount|place bet|bet)(?: amount)?', P = '(?:total |potential |est\\.? )?(?:payout|to pay|returns?|returned|paid)';
  lines.forEach((l, i) => {
    if (/cash ?out/i.test(l) && !/wager|payout|paid/i.test(l)) return;
    let m = l.match(new RegExp(`\\b${W}\\b\\s*:?\\s*\\$\\s?([\\d,]+(?:\\.\\d\\d)?)`, 'i'));
    if (m) wager ??= cents(m[1]);
    const next = (lines[i + 1] || '').match(/^\$\s?([\d,]+\.\d\d)$/)?.[1]; // the amount on its own line
    if (next && /^(total )?wager( amount)?:?$/i.test(l.trim())) wager ??= cents(next);
    if (next && /^(total|potential) payout:?$/i.test(l.trim())) payout ??= cents(next);
    m = l.match(new RegExp(`\\b${P}\\b\\s*:?\\s*\\$\\s?([\\d,]+(?:\\.\\d\\d)?)`, 'i'));
    if (m) payout ??= cents(m[1]);
    m = l.match(/\bto win\b\s*:?\s*\$\s?([\d,]+(?:\.\d\d)?)/i);
    if (m && wager != null) payout ??= wager + cents(m[1]);
    // FanDuel's slip: "WAGER   TO WIN" over "$10   $14,188.67", on two lines or four
    if (/^wager( to win)?$/i.test(l.trim()) && /to win/i.test(l + (lines[i + 1] || ''))) {
      const a = amt(lines.slice(i + 1, i + 5).join(' ')).slice(0, 2);
      if (a.length === 2) { wager ??= a[0]; payout ??= a[0] + a[1]; }
    }
    // "$10.00   $145.00" sitting above or below "TOTAL WAGER   PAYOUT"
    if (/\b(wager|stake)\b.*\b(payout|to pay|paid|returned)\b/i.test(l) && !l.includes('$')) {
      const a = [lines[i - 1], lines[i + 1]].map(x => amt(x || '')).find(x => x.length === 2);
      if (a) { wager ??= a[0]; payout ??= a[1]; }
    }
  });
  return { wager, payout };
}

/* ---------- BetMGM ---------- */
// The slip lists a parlay, then every leg again under "Straights" with its own price. A pick
// ("Yes", "Over 4.5") sits above its market, and long lines wrap. My Bets has "market - pick".
const MGM = /\bstraights? ?\(\d|bet ?slip id|(view|hide) (parlay|selections)|(show|hide) legs|\byes\b.*\n.*\bto (score|record)\b|\bto (score|record)\b.*- ?(yes|no)\b/i;
const MGM_STOP = /^\W*(total (stake|payout)|place bet)|clear all/i;
const lastOdds = l => { const m = [...l.matchAll(ODDS)].pop(); return m ? (m[1] === '+' ? 1 : -1) * +m[2] : null; };
function mgmLeg(pick, market, odds) {
  market = market.replace(/\s+/g, ' ').trim();
  const base = { odds, side: null, line: null, team: null }, yn = pick.match(/^(yes|no)$/i);
  if (yn) {
    const no = /no/i.test(yn[1]), m = market.match(/(\d+)\+/);
    return { ...base, kind: 'prop', sel: market + (no ? ': No' : ''), market: '', side: no ? 'under' : 'over', line: m ? m[1] - 0.5 : null };
  }
  const ou = pick.match(/\b(over|under)\s?(\d+(?:\.\d)?)/i), sp = pick.match(/^(.*[a-z].*?)\s([+-]\s?\d{1,2}(?:\.\d)?)$/i);
  if (ou) {
    const team = /^(total|game total|totals?( points| goals| runs)?|over\/under)\b/i.test(market) || !market;
    return { ...base, kind: team ? 'total' : 'prop', sel: pick, market, side: ou[1].toLowerCase(), line: +ou[2] };
  }
  if (sp) return { ...base, kind: 'spread', sel: pick, market, team: sp[1].trim(), line: +sp[2].replace(/\s/g, '') };
  if (!market || /money ?line|to win|winner/i.test(market)) return { ...base, kind: 'ml', sel: pick, market, team: pick };
  return { ...base, kind: 'prop', sel: pick, market, line: +(`${pick} ${market}`.match(/(\d+)\+/)?.[1] ?? NaN) - 0.5 || null };
}
function parseMgm(text, now) {
  const lines = text.split('\n').map(l => l.replace(/[−–—]/g, '-').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const placed = /my bets|potential payout|bet ?slip id/i.test(text);
  const legs = [], staked = [];
  let cur = null, open = null, game = null, straight = false, summary = '', inSum = false, parlayStake = false;
  const strip = l => l.replace(ODDS, ' ').replace(/\$[\d,.]+/g, ' ').replace(/\bstake\b/i, ' ').replace(/^\W*(?:[x×©®oq@0]{1,2}\W+)?(?=\w)/i, '').replace(/[^\w)%+.]+$/, '').replace(/\s+/g, ' ').trim();
  const done = () => { if (open) { legs.push({ ...mgmLeg(open.pick, open.market.join(' '), open.odds), game: cur, straight, staked: open.staked }); open = null; } };
  // "Saquon Barkley to score 1+ TDs - Yes"
  const split = t => { const m = t.match(/^(.{4,}?) - ((?:yes|no|over|under)\b.*|[^-]+)$/i); return m && mgmLeg(m[2].trim(), m[1], null); };
  let half = '';
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i], c = strip(l);
    if (placed ? /^\W*(stake:|potential payout|cash ?out)|bet ?slip id/i.test(l) : MGM_STOP.test(l)) break;
    if (/^\W*parlays?\b/i.test(l) || /^\W*(stake:|cash ?out)/i.test(l)) { done(); continue; }
    if (/straights? ?\(?\d?/i.test(l) && !/\bto\b/.test(l)) { done(); straight = true; cur = null; game = null; continue; }
    if (/(show|hide) legs|(view|hide) (parlay|selections)|edit picks|add promo/i.test(l)) { done(); inSum = false; half = ''; game = null; if (/payout/i.test(l)) parlayStake = true; continue; }
    if (/\b\d{1,2} (legs|picks)\b/i.test(l)) { inSum = placed; if (l.includes('$')) parlayStake = true; continue; }
    const g = stripDate(c).match(GAME);
    if (g && !l.includes('|')) {
      done();
      const w = x => x.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9.']+$/g, '');
      game = { i, a: w(g[1]), b: w(g[3]), date: findDate(l, now) };
      const wait = legs.filter(x => !x.game && x.straight === straight);
      if (wait.length) { wait.forEach(x => { x.game = game; }); cur = null; } else cur = game;
      inSum = false; half = '';
      continue;
    }
    if (game && !open) {
      const d = /^[A-Z]{2} \W/.test(l) ? null : findDate(l, now);
      if (d) { game.date ??= d; game = null; continue; }
      // the end of a wrapped team name
      if (/^[A-Za-z][A-Za-z.' ]{2,22}$/.test(c) && l.replace(/\W+$/, '') === c && !/^(yes|no|stake|close|payout)$/i.test(c)) { game.b += ' ' + c; game = null; continue; }
    }
    if (inSum) { summary += ' ' + l; if (!l.includes('|') || placed) { const nx = lines[i + 1] || ''; if (/^\W*[o©®@0q]\W* [A-Z]/i.test(nx)) inSum = false; } continue; }
    if (placed) {
      half = (half + ' ' + c).trim();
      const leg = split(half);
      if (leg) { legs.push({ ...leg, game: cur, straight }); half = ''; } else if (half.length > 90 || !/\b(to|total|money|over|under|spread|\d\+)/i.test(half)) half = '';
      continue;
    }
    if (/payout/i.test(l)) { if (!straight) parlayStake = true; continue; }
    const odds = lastOdds(l);
    if (/^(yes|no)$/i.test(c) || (odds != null && Math.abs(odds) >= 100 && c) || /^(over|under) \d+(\.\d)?$/i.test(c)) {
      done(); game = null; open = { pick: c, market: [], odds, staked: l.includes('$') };
    } else if (open) {
      if (l.includes('$')) open.staked = true;
      if (odds != null && Math.abs(odds) >= 100) open.odds ??= odds;
      if (/[a-z0-9]{2}/i.test(c)) open.market.push(c);
    }
  }
  done();
  if (!legs.length && summary) for (const t of summary.split('|')) { const leg = split(t.trim()); if (leg) legs.push({ ...leg, game: cur || game }); }
  // The parlay's own list and "Straights" repeat each other: merge, keeping price and game.
  const out = [];
  for (const l of legs) {
    const k = norm(`${l.sel} ${l.market}`), was = out.find(x => lev(norm(`${x.sel} ${x.market}`), k) <= 1 && x.side === l.side && x.line === l.line && (!x.game || !l.game || norm(x.game.a) === norm(l.game.a)));
    if (was && straight) { was.odds ??= l.odds; was.game = l.game || was.game; was.staked ||= l.staked; } else out.push(l);
  }
  for (const l of out) if (l.staked) staked.push(l);
  const single = !parlayStake && staked.length === 1;
  return { legs: single ? staked : out, bets: placed ? 0 : staked.length + (parlayStake ? 1 : 0), single };
}

/* ---------- bet365 ---------- */
// My Bets lists many bets on one screen. Each starts "$3.00 Straight" (US) or "Bet Builder 11.00"
// (decimal odds), then a pick with its market underneath.
const B365_HEAD = /^\W*(?:[$€£]\s?([\d,]+\.\d\d) (?:straight|single|double|treble|trixie|parlay|same game|bet builder|\d+[ -](?:leg|fold|pick))|bet builder\b)/i;
const B365 = t => /bet ?365/i.test(t) || t.split('\n').some(l => B365_HEAD.test(l));
const B365_MKT = /\b\d-way\b|^(alt\w* )?(game )?(total|points?|goals?|assists?|rebounds?|shots|saves|threes|yards|receptions|touchdowns?|hits|strikeouts|corners|cards|money ?line|match result|full time result|to win|spread|point spread|handicap|puck line|run line|draw no bet|double chance|both teams|result|any ?time|first|last|player|passing|rushing|receiving|home runs?|pitcher|batter)\b/i;
function parse365(text, now) {
  const bets = [];
  let cur = null;
  for (const raw of text.split('\n')) {
    const l = raw.replace(/[−–—]/g, '-').replace(/\s+/g, ' ').trim();
    if (!l) continue;
    const h = l.match(B365_HEAD);
    if (h && !(cur && !h[1] && cur.lines.length < 2 && cur.stake != null)) {
      cur = { stake: h[1] ? cents(h[1]) : null, lines: [], head: l };
      bets.push(cur);
      const g = stripDate(l.replace(B365_HEAD, '').replace(/^[a-z ]*?(?=[A-Z])/, '').replace(/\b(won|lost|void|share|cash out.*)$/i, '').trim()).match(GAME);
      if (g) cur.lines.push(g[0]);
    } else if (cur) cur.lines.push(l);
    else if (/^\W*same game parlay\b/i.test(l)) bets.push(cur = { stake: null, lines: [l], head: '' });
  }
  return bets.map(b => {
    const out = { legs: [], stake: b.stake, odds: null, settled: null, ref: null, count: null, future: false, warn: [] };
    const body = [b.head, ...b.lines], am = l => { const m = [...l.matchAll(ODDS)].pop(); return m && +m[2] >= 100 ? (m[1] === '+' ? 1 : -1) * +m[2] : null; };
    let payout = null, game = null, last = null, plain = [];
    body.forEach((l, i) => {
      const st = l.match(/(?:^|\s)(won|lost|void|push)$/i);
      if (st) out.settled = { won: 'won', lost: 'lost' }[st[1].toLowerCase()] || 'void';
      if (/^\W*returned\b/i.test(l)) out.settled ??= /\$0\.00/.test(l) ? 'lost' : 'won';
      if (/^(wager|stake)\b/i.test(l)) {
        const a = [l, body[i + 1] || '', body[i + 2] || ''].join(' ').match(/[$€£]\s?[\d,]+(\.\d\d)?/g)?.map(x => cents(x.replace(/[$€£\s]/g, ''))) || [];
        out.stake ??= a[0] ?? null; if (a[1] > a[0]) payout = a[1];
      }
      if (/same game parlay|bet builder|\bparlay\b/i.test(l) || i === 0) {
        out.odds ??= am(l);
        const d = l.match(/\s(\d{1,4}\.\d\d)$/); if (d && +d[1] > 1 && !/[$€£]\s?[\d,.]+$/.test(l)) out.odds ??= toAm(+d[1]);
      } else if (i < 3 && /^\d{1,4}\.\d\d$/.test(l) && +l > 1) out.odds ??= toAm(+l);
    });
    const rows = b.lines.filter(l => !/^\W*(same game parlay|bet builder|returned|wager|stake|return|to return|share|cash ?out|won|lost|void|open|edit bet)\b/i.test(l) && !/^[$€£\d.,\s]+$/.test(l) && !/^\W*[$€£]/.test(l))
      .map(l => ({ raw: l, t: l.replace(/^[^A-Za-z0-9]+/, '').replace(/^[a-z©®@¥]\s+(?=[A-Z0-9])/, '').replace(ODDS, ' ').replace(/\s+/g, ' ').trim(), odds: am(l) })).filter(r => r.t.length > 1);
    for (let i = 0; i < rows.length; i++) {
      const { t, odds } = rows[i], next = rows[i + 1]?.t || '', d = findDate(t, now), g = stripDate(t).match(GAME);
      if (g && !/:|\d\+/.test(t)) {
        const at = last = { i, a: g[1].trim(), b: g[3].trim(), date: d }, wait = out.legs.filter(x => !x.game);
        // US lists put the game under its pick; Bet Builder puts it on top.
        wait.forEach(x => { x.game = at; });
        game = wait.length ? null : at;
        continue;
      }
      if (d && !/[a-z]{4}.*:/i.test(t)) { if (last) last.date ??= d; continue; }
      const mk = B365_MKT.test(next) && !/:/.test(next) && !/^(over|under)\b/i.test(next) ? next : '';
      const pl = t.match(/^(.{3,}?): ?(\d+\+ .+|(?:over|under) .+)$/i), res = t.match(/^(?:match result|money ?line|full time result|to win|winner): ?(.+)$/i);
      const leg = { i, odds, market: mk, sel: t, side: null, line: null, team: null, game: null };
      const ou = t.match(/\b(over|under)\s(\d+(?:\.\d)?)/i), n = t.match(/(\d+)\+/), sp = t.match(/^(.*[a-z].*?)\s([+-]\d{1,2}(?:\.\d)?)$/i);
      if (ou) { leg.side = ou[1].toLowerCase(); leg.line = +ou[2]; } else if (n) { leg.side = 'over'; leg.line = n[1] - 0.5; }
      if (pl) leg.kind = 'prop';
      else if (res) Object.assign(leg, { kind: 'ml', team: res[1], sel: res[1] + ' to win', market: '' });
      else if (ou) leg.kind = !/corner|card|player|shots/i.test(mk + t) && /^(over|under)\b/i.test(t) && (!mk || /total|goals|points|runs/i.test(mk)) ? 'total' : 'prop';
      else if (sp && !/scorer/i.test(mk)) Object.assign(leg, { kind: 'spread', team: sp[1], line: +sp[2] });
      else if (/money ?line|to win|result/i.test(mk)) Object.assign(leg, { kind: 'ml', team: t, sel: t + ' to win', market: '' });
      else if (PROP.test(`${t} ${mk}`)) leg.kind = 'prop';
      else if (mk) leg.kind = 'prop';
      else { if (/^[A-Z][A-Za-z.' ]{2,28}$/.test(t)) plain.push(t); continue; }
      if (plain.length >= 2 && !game) game = { i, a: plain[plain.length - 2], b: plain[plain.length - 1], date: null };
      if (game) leg.game = game;
      out.legs.push(leg);
      if (mk) i++;
    }
    if (out.stake > 0 && payout) { const d = payout / out.stake; if (out.odds == null || Math.abs(toDec(out.odds) / d - 1) > 0.012) out.odds = toAm(d); }
    if (out.legs.length === 1) { out.odds ??= out.legs[0].odds; out.legs[0].odds = out.odds; }
    return out;
  }).filter(b => b.legs.length);
}

/* ---------- main ---------- */
// texts: one string per reading of the image, best first. Extra readings only add odds candidates.
/* ---------- DraftKings ---------- */
const DK = /\bDK\d{10,}|\bmy activity\b|\b\d{1,2} ?pick (parlay|sgp)|\bpick'?em\b/i;
const DK_MKT = /^(alt\w* )?(money ?line|spread|total|puck line|run line|point spread)( \(.*\))?$/i;
const DK_TIME = /(?:(?:sun|mon|tue|wed|thu|fri|sat|today|tomorrow|tonight)[a-z]*\.?,? |[a-z]{3} \d{1,2},? )?\d{1,2}:\d\d ?[ap]m/i;
// My Activity stacks bets; each ends at its bet ID. Pieces with no wager are cut off by the screen.
function dkBets(text) {
  const segs = [[]];
  for (const l of text.split('\n')) { segs[segs.length - 1].push(l); if (/bet id/i.test(l)) segs.push([]); }
  return segs.map(s => s.join('\n')).filter(s => /\bwager\b/i.test(s));
}
// Rewrites DraftKings' layouts into the plain "pick / market / A @ B time" the main parser reads.
function tidyDk(text) {
  // An open slip sits over the sportsbook page: read from "Bet Slip" down.
  const slip = text.split('\n').findIndex(l => /^\W*(\d\W+)?bet slip\W*$/i.test(l));
  if (slip >= 0) text = text.split('\n').slice(slip + 1).filter(l => !/fee added|bet protection/i.test(l)).join('\n');
  const src = (dkBets(text)[0] || text).split('\n').map(l => l.replace(/[−–—]/g, '-').replace(/\s+/g, ' ').trim())
    .filter(l => /[A-Za-z]{3}|\d|^\W*[A-Z]{2}\b/.test(l) && !/^\W*[A-Z]?\d{3,4}\W*$/.test(l.replace(/^[+-]\d+$/, 'odds')) && !/\b(horse bets|betting groups|game lines|player props|td scorers)\b/i.test(l));
  let ls = [];
  src.forEach((l, i) => {
    if (/^[+-]\d{3,6}$/.test(l)) { ls.push(l); return; }
    if (i && /\bpick\b.*(parlay|sgp)/i.test(src[i - 1]) && /, /.test(l)) return; // the legs again, as one line
    const one = l.match(/^(.+?) ?[|] ?(.+)$/);
    if (one && (DK_MKT.test(one[2]) || PROP.test(one[2]) && !/[+-]\d{3}/.test(one[2]))) {
      // "220+ | C.J. Stroud Passing Yards": put the player with the number
      const who = /^\W*(\d+\+|(over|under) [\d.]+)$/i.test(one[1]) && one[2].match(/^(.+?) ((?:alt|pass|rush|rec|point|assist|rebound|goal|shot|three|3|made|strikeout|hit|home|total|save)\w*\b.*)$/i);
      return who ? ls.push(`${who[1]} ${one[1].replace(/^\W+/, '')}`, who[2]) : ls.push(one[1], one[2]);
    }
    if (/ @ /.test(l)) l = l.replace(/_+ ?\W?\w?(?= )/g, ' '); // what's left of a dashed underline
    ls.push(l.replace(/^[a-z]{1,2} (?=[A-Z]{2,3} [A-Z])/, ''));
  });
  // "CIN  Sat 4:30 PM  IND", on one line or three
  const T = new RegExp(`^(?:.{0,3}\\s)?\\W*([A-Z]{2,4}) \\W*(${DK_TIME.source})\\W* ([A-Z]{2,4})\\b.{0,5}$`, 'i'), out = [];
  for (let i = 0; i < ls.length; i++) {
    const three = i + 2 < ls.length && new RegExp(`^\\W*${DK_TIME.source}\\W*$`, 'i').test(ls[i + 1]) ? `${ls[i]} ${ls[i + 1]} ${ls[i + 2]}` : '';
    const m = ls[i].match(T) || three.match(T);
    if (m && m[1] === m[1].toUpperCase() && m[3] === m[3].toUpperCase()) { out.push(`${m[1]} @ ${m[3]} ${m[2]}`); if (!ls[i].match(T)) i += 2; continue; }
    out.push(ls[i]);
  }
  // Leg odds sit off to the right, so they land just before or just after the pick.
  ls = out;
  for (let i = 0; i < ls.length; i++) {
    if (!/^[+-]\d{3,6}$/.test(ls[i])) continue;
    const mk = l => DK_MKT.test(l || '') || PROP.test(l || '');
    const head = [i - 1, i - 2].find(k => /\bpick\b.*(parlay|sgp)/i.test(ls[k] || '') && !/[+-]\d{3}/.test(ls[k]));
    if (head != null) { ls[head] += ' ' + ls[i]; ls.splice(i--, 1); }
    else if (i && mk(ls[i + 1]) && !/\$|parlay/i.test(ls[i - 1]) && !mk(ls[i + 2])) { ls[i - 1] += ' ' + ls[i]; ls.splice(i--, 1); }
    else if (ls[i + 1] && mk(ls[i + 2])) { ls[i + 1] += ' ' + ls[i]; ls.splice(i--, 1); }
  }
  return ls.map((l, i) => (DK_MKT.test(ls[i + 1] || '') ? l.replace(/ \d{3}$/, '') : l)).join('\n');
}
function parseDk(texts, now) {
  const words = s => norm(s).split(' ').filter(w => w.length > 1), ts = texts.map(tidyDk);
  const reads = ts.map((t, i) => parseSlip([t, ...ts.filter((_, j) => j !== i)], now, { split: false, dk: false }));
  for (const r of reads) {
    const games = r.legs.map(l => l.game).filter(Boolean), has = (l, g) => g && words(`${g.a} ${g.b}`).some(w => words(l.team).includes(w));
    for (const l of r.legs) if (l.team && !has(l, l.game)) l.game = games.find(g => has(l, g)) || null;
  }
  // My Activity shows only "CIN" and "IND"; the pick has the fuller name for its side.
  for (const r of reads) for (const l of r.legs) {
    if (!l.team || !l.game) continue;
    for (const k of ['a', 'b']) if (/^[A-Z]{2,4}$/.test(l.game[k]) && l.team.startsWith(l.game[k] + ' ')) l.game[k] = l.team.replace(/\s[+-]\d.*$/, '');
  }
  // Dashed underlines and icons spoil lines in one reading or the other: keep the fuller one.
  const score = r => r.legs.reduce((n, l) => n + (l.game ? 1 : l.kind === 'custom' ? 0.3 : 0.5) + (l.odds != null ? 0.1 : 0), 0);
  const best = reads.reduce((a, b) => (score(b) > score(a) ? b : a));
  for (const l of best.legs) l.odds ??= reads.flatMap(r => r.legs).find(x => x.sel === l.sel && x.kind === l.kind && x.odds != null)?.odds ?? null;
  fillGap(best, ts.join());
  return best;
}
// One leg price unreadable: the parlay price gives it away (separate games, no boost).
function fillGap(best, all) {
  const gap = best.legs.filter(l => l.odds == null), games = new Set(best.legs.map(l => l.game && `${l.game.a}|${l.game.b}`));
  if (gap.length === 1 && best.legs.length > 1 && best.legs.length === best.count && games.size === best.legs.length && best.odds && !/boost/i.test(all)) {
    const d = best.legs.reduce((n, l) => (l.odds ? n / toDec(l.odds) : n), toDec(best.odds));
    if (d > 1.01) gap[0].odds = toAm(d);
  }
}

/* ---------- FanDuel bet slip ---------- */
export const isFd = t => /\bbets[il1]{1,3}p?\b/i.test(t) && !B365(t) && !DK.test(t) && !MGM.test(t);
// Odds and times sit in a right-hand column, so OCR drops them on lines of their own. Put each
// back with its pick or its game: "Pick +155 / MARKET / A @ B SAT 6:10PM ET".
function tidyFd(text) {
  const time = /^(?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]* )?\d{1,2}:\d\d ?[ap]m( et)?$/i, od = /^\W*[v▼]? ?([+-]\d{3,6})$/, game = l => / @ /.test(l);
  const ls = text.split('\n').map(l => l.replace(/[−–—]/g, '-').replace(/\s+/g, ' ').replace(/\bcash ?out\b/i, '').replace(/\bclose$/i, '').trim())
    .map(l => (/[a-z]{3}/.test(l) ? l : l.replace(/^.*?((\d+\+ |any ?time |1st |first |last |to (score|record) |player |alt )[A-Z].*)$/i, '$1')))
    .filter(l => od.test(l) || time.test(l) || /\$/.test(l) || /[A-Za-z]{3}/.test(l) && !/^(balance|full game|\d% premium|valid on|straight bets|round robins|always accept|remove all)|reward|^\W*bets[il1]+p?\W*$/i.test(l));
  const out = [];
  let hold = null, when = null;
  ls.forEach(l => {
    const o = l.match(od), last = out.length - 1;
    if (o) { if (last < 0 || game(out[last]) || hold) hold = o[1]; else if (!/[+-]\d{3}/.test(out[last])) out[last] += ' ' + o[1]; return; }
    if (time.test(l)) { if (last >= 0 && game(out[last]) && !/\d:\d\d/.test(out[last])) out[last] += ' ' + l; else when = l; return; }
    if (hold) { l += ' ' + hold; hold = null; }
    if (when && game(l)) { l += ' ' + when; when = null; }
    out.push(l);
  });
  return out.join('\n');
}
// shots: [[reading, second reading], ...], one pair per screenshot of the same slip.
export function parseFd(shots, now = new Date()) {
  const reads = shots.map(s => s.map(tidyFd).map(t => parseSlip([t], now, { split: false, dk: false, slip: true })));
  const all = reads.flat(), pick = k => all.map(r => r[k]).find(v => v != null) ?? null;
  const same = (x, y) => x.kind === y.kind && x.line === y.line && lev(norm(x.sel), norm(y.sel)) <= 1 && lev(norm(x.market), norm(y.market)) <= 2;
  const best = { ...all[0], legs: [], stake: pick('stake'), odds: pick('odds'), count: pick('count'), ref: pick('ref'), nBets: Math.max(...all.map(r => r.nBets)) };
  const add = (l, isNew) => {
    const had = best.legs.find(x => same(x, l));
    if (!had) return isNew && best.legs.push({ ...l });
    had.odds ??= l.odds;
    if (!had.game || !had.game.date && l.game?.date) had.game = l.game || had.game;
  };
  const ranked = reads.map(r => [...r].sort((x, y) => y.legs.length - x.legs.length));
  const votes = all.map(r => r.odds).filter(v => v != null); // the price most readings agree on
  best.odds = votes.sort((x, y) => votes.filter(v => v === y).length - votes.filter(v => v === x).length)[0] ?? null;
  ranked.forEach(r => r[0].legs.forEach(l => add(l, l.kind !== 'custom' || shots.length === 1)));
  ranked.forEach(r => r.slice(1).forEach(x => x.legs.forEach(l => add(l, best.count > best.legs.length && l.kind !== 'custom'))));
  if (best.legs.length === 1 && best.legs[0].odds == null) best.legs[0].odds = best.odds;
  if (best.legs.length > 1 && best.count > 1) fillGap(best, '');
  return best;
}

// FanDuel repeats the legs as one run-on line in capitals above the real list.
function dropSummary(lines) {
  const out = [], loud = l => /[A-Z]{3}/.test(l) && !/[a-z]{2}/.test(l);
  for (let i = 0; i < lines.length; i++) {
    if (loud(lines[i]) && lines[i].length > 24 && /, /.test(lines[i]) && (PROP.test(lines[i]) || /SPREAD|MONEY ?LINE|TOTAL|OVER|UNDER/.test(lines[i])) && lines.slice(i + 1, i + 9).some(l => / @ | vs?\.? /i.test(l))) {
      while (loud(lines[i + 1] || '')) i++;
    } else out.push(lines[i]);
  }
  return out;
}
// Several placed bets on one screen: each ends at its bet ID, or at DETAILS when that is closed.
function splitBets(text) {
  if (DK.test(text)) return dkBets(text);
  const lines = text.split('\n'), at = lines.map((l, i) => (/\bwager\b|\bstake:/i.test(l) ? i : -1)).filter(i => i >= 0), cuts = [0];
  for (let k = 0; k + 1 < at.length; k++) {
    let cut = -1;
    for (const re of [/bet (slip )?id/i, /\bdetails\b/i]) { for (let i = at[k]; i < at[k + 1] && cut < 0; i++) if (re.test(lines[i])) cut = i + 1; if (cut > 0) break; }
    if (cut < 0) return [];
    cuts.push(cut);
  }
  return cuts.map((c, i) => lines.slice(c, cuts[i + 1]).join('\n'));
}
export function parseSlip(texts, now = new Date(), { split = true, dk = true, slip = false } = {}) {
  if (split && !B365(texts[0])) {
    const parts = splitBets(texts[0]), other = splitBets(texts[1] || '');
    if (parts.length > 1) {
      const bets = parts.map((p, i) => parseSlip(other.length === parts.length ? [p, other[i]] : [p], now, { split: false })).filter(b => b.legs.length || b.hidden);
      if (bets.length) return { ...bets[0], nBets: bets.length, bets };
    }
  }
  if (dk && texts.some(t => DK.test(t)) && !B365(texts[0])) return parseDk(texts, now);
  // FanDuel's slip can sit over a board of other players' odds: read only from "Betslip" down.
  // A boost that is "2 available" is an offer, not part of the bet.
  texts = texts.map(t => {
    const ls = t.split('\n'), k = ls.findIndex(l => /\bbets[il1]{1,3}p?\b/i.test(l));
    return (k > 0 && ls.slice(0, k).some(l => /\b(first|anytime|player|close)\b/i.test(l)) ? ls.slice(k) : ls).filter(l => !/boost.*\bavailable\b/i.test(l)).join('\n');
  });
  if (dk && isFd(texts[0]) && !slip) return parseFd([texts], now);
  const lines = dropSummary(texts[0].split('\n').map(l => l.replace(/[−–—]/g, '-').replace(/\s+/g, ' ').trim()).filter(Boolean));
  const all = texts.join('\n').replace(/[−–—]/g, '-');
  const out = { legs: [], future: false, warn: [] };
  if (B365(texts[0])) {
    const bets = parse365(texts[0], now), again = texts[1] ? parse365(texts[1], now) : [];
    if (again.length === bets.length) bets.forEach((b, i) => { b.odds ??= again[i].odds; b.stake ??= again[i].stake; b.settled ??= again[i].settled; if (b.legs.length === 1) b.legs[0].odds ??= b.odds; });
    if (bets.length) return { ...bets[0], nBets: bets.length, bets };
  }
  let { wager, payout } = money(lines);
  if (wager == null || payout == null) for (const t of texts.slice(1)) { const m = money(t.split('\n')); wager ??= m.wager; payout ??= m.payout; }
  out.stake = wager;
  out.ref = (all.match(/bet (?:slip )?id:?\s*([a-z0-9:\-\/]{8,})/i) || all.match(/\b(DK\d{12,})\b/) || [])[1]?.toUpperCase() || null;
  out.nBets = Math.max((texts[0].match(/\bwager\b/gi) || []).length, (texts[0].match(/bet (slip )?id/gi) || []).length, (texts[0].match(/\bstake:/gi) || []).length);
  const cnt = all.match(/\b(\d{1,2})[ -]?(?:leg|pick)s?\b/i) || all.match(/\b(\d{1,2})[ -]?(?:leg|pick|bet)s?\b/i);
  out.count = cnt ? +cnt[1] : null;

  const mgm = dk && MGM.test(texts[0]);
  if (mgm) {
    let m = parseMgm(texts[0], now);
    if (texts[1] && m.legs.length < (out.count ?? 1) && !m.single) { const n = parseMgm(texts[1], now); if (n.legs.length > m.legs.length) m = n; }
    out.legs = m.legs;
    out.nBets = Math.max(out.nBets, m.bets);
    if (m.single) out.count = null;
    if (out.legs.some(l => !l.game)) out.warn.push('In BetMGM, open the legs so the teams show, then take the screenshot.');
  }

  // Games on the slip.
  const games = [];
  lines.forEach((l, i) => {
    const m = stripDate(cleanSel(l)).match(GAME);
    if (!m || /\bbowl\b|, [A-Z]{2}\b|\$|picks|same game/i.test(m[0])) return;
    const near = [l, lines[i + 1], lines[i - 1]].filter(x => x && !/placed/i.test(x));
    const clean = x => x.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9).']+$/g, '').replace(/^\d{1,3}\s(?=[A-Z])/, '');
    games.push({ i, a: clean(m[1]), b: clean(m[3]), date: near.map(x => findDate(x, now)).find(Boolean) || null });
  });
  const isGame = new Set(games.map(g => g.i));
  const bad = i => !lines[i] || isGame.has(i) || NOISE.test(lines[i]) || !stripDate(lines[i]) || /\$|parlay|wager|payout/i.test(lines[i]);

  // Legs: a market line ("Moneyline", "ANYTIME TOUCHDOWN SCORER") with its pick on the line above.
  const used = new Set();
  const lineOf = s => { let m = s.match(/(\d+)\+/); if (m) return +m[1] - 0.5; m = s.match(/\b(?:over|under|o|u)\s?(\d+(?:\.\d)?)/i); return m ? +m[1] : null; };
  const push = (i, kind, sel, market, src) => {
    const text = `${sel} ${market}`, od = [...src.matchAll(ODDS)].map(m => (m[1] === '+' ? 1 : -1) * +m[2]);
    const sp = sel.match(/([+-]\s?\d{1,2}(?:\.\d)?)(?!\d)\s*$/) || sel.match(/\s([+-]\d{1,2}(?:\.\d)?)\b/);
    if (kind === 'spread' && !sp) return;
    out.legs.push({ i, kind, sel, market, odds: od[0] ?? null, side: /\bunder\b|\bu ?\d/i.test(text) ? 'under' : /\bover\b|\bo ?\d/i.test(text) ? 'over' : null,
                    line: kind === 'spread' ? +sp[1].replace(/\s/g, '') : lineOf(sel) ?? lineOf(market), team: kind === 'ml' ? sel : kind === 'spread' ? sel.replace(sp[1], '').trim() : null });
  };
  if (!mgm) lines.forEach((l, i) => {
    if (used.has(i) || isGame.has(i) || NOISE.test(l) || /\$|parlay\b/i.test(l)) return;
    const c = cleanSel(l);
    let kind = MARKET.find(([, re]) => re.test(c) && !FUTURE.test(c))?.[0];
    if (!kind && PROP.test(c) && !FUTURE.test(c)) kind = 'prop';
    if (!kind) return;
    // Pick and market on one line: "Josh Allen Anytime TD Scorer", "Mahomes Over 249.5 Passing Yards"
    const bare = c.replace(/any ?time|touchdown|goal|scorer|player|to (record|score)( an?)?|alt(ernate)?|total|over|under|yards?|yds|passing|rushing|receiving|receptions|points|assists|rebounds|shots on|home runs?|strikeouts|td|o\/u|\d+(\.\d)?\+?|made threes|threes|hits|\W/gi, '');
    const up = !bad(i - 1) && !used.has(i - 1) ? cleanSel(lines[i - 1]) : '';
    if (kind === 'prop' && (!up || !/[a-z]{3}/i.test(up)) && bare.length < 4) return;
    const alone = kind === 'prop' && bare.length >= 4 && (!up || /[A-Z][a-z]+ [A-Z]/.test(c) && PROP.test(up));
    if (alone) { used.add(i); return push(i, kind, c, '', l); }
    if (!up) return;
    used.add(i); used.add(i - 1);
    push(i, kind, up, c, lines[i - 1] + ' ' + l);
  });
  if (!out.legs.length) lines.forEach((l, i) => { // no market words: "Over 48.5" or "Chiefs -3.5"
    if (bad(i)) return;
    const c = cleanSel(l);
    if (/^(over|under) \d+(\.\d)?$/i.test(c)) push(i, 'total', c, '', l);
    else if (games.length && /^[A-Za-z].* [+-]\d{1,2}(\.\d)?$/.test(c)) push(i, 'spread', c, '', l);
  });
  // Tie each leg to a game: the next one below, or the one above when games are headings.
  const headings = games.length && out.legs.length && games[0].i < out.legs[0].i;
  if (slip && !/same game/i.test(all)) out.legs.forEach((l, k) => { // the game sits under its own pick, or was cut off
    l.game = games.find(g => g.i > l.i && g.i < (out.legs[k + 1]?.i ?? Infinity)) || null;
  });
  else if (!mgm) for (const l of out.legs) l.game = (headings ? games.filter(g => g.i < l.i).pop() : games.find(g => g.i > l.i)) || (games.length === 1 ? games[0] : null);

  // A closed FanDuel parlay shows only icons and initials, not enough to follow safely.
  if (!out.legs.length && out.count > 1 && /\bdetails\b/i.test(all) && /\bleg\b.*parlay/i.test(all)) out.hidden = true;

  // Season-long bets have no game to follow. Anything else with money on it still becomes a
  // bet she can name and settle herself, so a clear screenshot never comes back empty.
  if (!out.legs.length && !out.hidden) {
    const isWhat = l => FUTURE.test(l) && !/futures?\b/i.test(l), od = new RegExp(ODDS.source);
    const named = l => od.test(l) && !/\$|parlay|boost|\blegs?\b/i.test(l) && /[a-z]{3}/i.test(cleanSel(l));
    const tidy = x => x.replace(/\s*[|•·]\s*$/, '').trim();
    const k = lines.findIndex(isWhat), above = k > 0 ? lines.slice(Math.max(0, k - 8), k).filter(named).pop() : null;
    let what = k >= 0 ? cleanSel(lines[k]).replace(/( 20\d{0,2})?\.+$/, '') : '', who = '';
    if (above) who = tidy(cleanSel(above)); else if (k > 0 && !bad(k - 1)) who = tidy(cleanSel(lines[k - 1]));
    if (k < 0 && (wager != null || payout != null)) {
      const n = lines.findIndex(named), nx = n >= 0 && !bad(n + 1) ? cleanSel(lines[n + 1]) : '';
      who = n >= 0 ? tidy(cleanSel(lines[n])) : ''; what = /[a-z]{3}/i.test(nx) ? nx : '';
    }
    // An icon can read as a stray letter ("J Pittsburgh"); trust the second reading without it.
    const alt = who.match(/^[A-Za-z] (.{4,})$/)?.[1];
    if (alt && texts.slice(1).some(t => t.split('\n').some(l => l.trim().startsWith(alt)))) who = alt;
    if (what && what === what.toUpperCase()) what = cap(what).replace(/\b(To|Make|Win|The|Of)\b/g, x => x.toLowerCase());
    const when = lines.filter(l => !/placed|bet id/i.test(l)).map(l => findDate(l, now)).filter(Boolean).pop() || null;
    const title = [who, what].filter(Boolean).join(/^to /.test(what) ? ' ' : ': ');
    if (k >= 0 ? title : wager != null || payout != null) {
      out.future = k >= 0 || (when && when - now > 36 * 36e5);
      out.legs.push({ kind: 'custom', future: out.future, sel: title || 'My bet', market: '', odds: null, date: when, why: k >= 0 ? '' : 'I don\'t know this kind of bet, so check the name' });
    }
  }

  // Odds. Wager and payout are the most reliable numbers, so they win over misread odds.
  const cand = [...new Set([...all.matchAll(ODDS)].map(m => (m[1] === '+' ? 1 : -1) * +m[2]))].filter(a => Math.abs(a) >= 100);
  const printed = lines.filter(l => /parlay|\bleg\b|picks/i.test(l)).map(l => [...l.matchAll(ODDS)].map(m => (m[1] === '+' ? 1 : -1) * +m[2]).pop()).find(a => a != null);
  // DraftKings' button can still show the last bet's "$1.00 pays $1.94" before a wager is typed in.
  const stale = wager > 0 && payout > wager && printed != null && /place bet/i.test(all) && Math.max(toDec(printed) * wager / payout, payout / wager / toDec(printed)) > 2.2;
  if (stale) { out.odds = printed; out.stake = null; }
  else if (wager > 0 && payout > wager) {
    const d = payout / wager;
    out.odds = cand.find(a => Math.abs(toDec(a) / d - 1) < 0.012) ?? toAm(d);
  } else {
    const head = lines.find(l => /parlay|\bleg\b|picks/i.test(l) && new RegExp(ODDS.source).test(l));
    out.odds = head ? [...head.matchAll(ODDS)].map(m => (m[1] === '+' ? 1 : -1) * +m[2]).pop() : out.legs.length === 1 ? out.legs[0].odds ?? cand[0] ?? null : null;
  }
  if (out.legs.length === 1) {
    const l = out.legs[0];
    l.odds = out.odds;
    // Profit boost: the original price is the fair guide to the real chance.
    if (/boost/i.test(all) || cand.some(a => a !== out.odds)) {
      const pc = +(all.match(/boost\W{0,6}(\d{2,3})\s?%/i) || all.match(/(\d{2,3})\s?%\s*(?:profit )?boost/i) || [])[1] || null, win = x => toDec(x) - 1;
      const orig = cand.find(a => a !== out.odds && (pc ? [1 + pc / 100] : [1.1, 1.2, 1.25, 1.3, 1.5, 2]).some(k => Math.abs(win(out.odds) / win(a) / k - 1) < 0.012));
      if (orig) { l.odds = orig; out.boosted = true; } else if (pc) { l.odds = toAm(1 + win(out.odds) / (1 + pc / 100)); out.boosted = true; }
    }
  }
  return out;
}

/* ---------- matching names ---------- */
// Sportsbooks and ESPN shorten some teams differently.
const SAME = ['was wsh', 'la lar lak', 'jac jax', 'gs gsw', 'ny nyk', 'sa sas', 'no nop', 'uta utah', 'pho phx', 'mon mtl', 'cls cbj', 'nj njd', 'tb tbl', 'sj sjs', 'cws chw', 'oak ath', 'vgk veg', 'cal cgy', 'win wpg', 'nas nsh', 'az ari'].map(x => x.split(' '));
export function teamScore(text, t) {
  const x = norm(text), full = norm(t.full), name = norm(t.name);
  if (!x) return 0;
  if (x === full || x === name) return 3;
  if (full.startsWith(x + ' ') || x.length > 7 && x.includes(' ') && full.startsWith(x)) return 2; // or cut off: "Montreal Ca..."
  const xt = x.split(' '), ft = full.split(' ');
  if (xt.length > 1 && xt[xt.length - 1] === ft[ft.length - 1]) return 2;
  if (x.length > 5 && (lev(x, full) <= 2 || lev(x, name) <= 1)) return 1.7;
  const ab = norm(t.abbr);
  if (x === ab || SAME.some(s => s.includes(x) && s.includes(ab))) return 1.6;
  return xt.length > 1 && xt.every(w => ft.includes(w)) ? 1.5 : 0;
}
export function findPlayer(text, list) {
  const x = norm(text), words = x.split(' ');
  let best = null, bs = 0;
  for (const p of list) {
    const n = norm(p.name).replace(/ (jr|sr|ii|iii|iv)$/, ''), w = n.split(' ');
    let s = 0;
    if ((' ' + x + ' ').includes(' ' + n + ' ')) s = 3;
    else for (let i = 0; i + w.length <= words.length && s < 2; i++) {
      const y = words.slice(i, i + w.length);
      if (lev(y.join(' '), n) <= (n.length > 9 ? 2 : 1)) s = 2;
      else if (words[i] === w[0] && w.length === 2 && words[i + 2] === w[1]) s = 1.4; // a middle name
      else if (y[0].length === 1 && y[0] === w[0][0] && y.slice(1).join(' ') === w.slice(1).join(' ')) s = 1.5;
    }
    if (s > bs) { bs = s; best = p; }
  }
  return best;
}
