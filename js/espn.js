// ESPN's public site API: scores, odds, box scores, rosters. No key needed.
export const MOCK = new URLSearchParams(location.search).has('mock');
const BASE = 'https://site.api.espn.com/apis/site/v2/sports';

// Prop markets per sport. `parts` are summed; each part is a list of
// alternative stat paths ("group.key", "group.#LABEL", "*" = any group).
const FB = [
  { id: 'td', name: 'Anytime TD', yes: true, verb: 'anytime TD', dist: 'p',
    parts: [['rushing.rushingtouchdowns', 'rushing.#td'], ['receiving.receivingtouchdowns', 'receiving.#td'],
            ['kickreturns.kickreturntouchdowns'], ['puntreturns.puntreturntouchdowns']] },
  { id: 'firsttd', name: 'First TD', yes: true, first: 'touchdown', rate: 4.8, verb: 'first TD', of: 'td' },
  { id: 'recyds', name: 'Rec yds', unit: 'yds', dist: 'n', cv: 0.55, line: 44.5, parts: [['receiving.receivingyards', 'receiving.#yds']] },
  { id: 'rushyds', name: 'Rush yds', unit: 'yds', dist: 'n', cv: 0.5, line: 54.5, parts: [['rushing.rushingyards', 'rushing.#yds']] },
  { id: 'passyds', name: 'Pass yds', unit: 'yds', dist: 'n', cv: 0.3, line: 224.5, parts: [['passing.passingyards', 'passing.#yds']] },
  { id: 'rec', name: 'Receptions', unit: 'rec', dist: 'p', line: 3.5, parts: [['receiving.receptions', 'receiving.#rec']] },
  { id: 'passtd', name: 'Pass TDs', unit: 'TD', dist: 'p', line: 1.5, parts: [['passing.passingtouchdowns', 'passing.#td']] },
  { id: 'rushrec', name: 'Rush + Rec yds', unit: 'yds', dist: 'n', cv: 0.5, line: 64.5,
    parts: [['rushing.rushingyards', 'rushing.#yds'], ['receiving.receivingyards', 'receiving.#yds']] },
];
const BB = [
  { id: 'pts', name: 'Points', unit: 'pts', dist: 'n', cv: 0.32, line: 19.5, parts: [['*.points', '*.#pts']] },
  { id: 'reb', name: 'Rebounds', unit: 'reb', dist: 'n', cv: 0.38, line: 6.5, parts: [['*.rebounds', '*.#reb']] },
  { id: 'ast', name: 'Assists', unit: 'ast', dist: 'p', line: 4.5, parts: [['*.assists', '*.#ast']] },
  { id: '3pm', name: '3-pointers', unit: '3PM', dist: 'p', line: 1.5,
    parts: [['*.threepointfieldgoalsmade-threepointfieldgoalsattempted', '*.#3pt']] },
  { id: 'pra', name: 'Pts + Reb + Ast', unit: 'PRA', dist: 'n', cv: 0.28, line: 29.5,
    parts: [['*.points', '*.#pts'], ['*.rebounds', '*.#reb'], ['*.assists', '*.#ast']] },
];
const HK = [
  { id: 'goal', name: 'Anytime goal', yes: true, verb: 'to score', dist: 'p', parts: [['*.goals', '*.#g']] },
  { id: 'firstgoal', name: 'First goal', yes: true, first: 'goal', rate: 6, verb: 'first goal', of: 'goal' },
  { id: 'pts', name: 'Points', unit: 'pts', dist: 'p', line: 0.5, parts: [['*.goals', '*.#g'], ['*.assists', '*.#a']] },
  { id: 'ast', name: 'Assists', unit: 'ast', dist: 'p', line: 0.5, parts: [['*.assists', '*.#a']] },
  { id: 'sog', name: 'Shots on goal', unit: 'SOG', dist: 'p', line: 2.5,
    parts: [['*.shotsongoal', '*.shotstotal', '*.shots', '*.#sog', '*.#s']] },
];
const BSB = [
  { id: 'hr', name: 'Home run', yes: true, verb: 'to homer', dist: 'p', parts: [['batting.homeruns', 'batting.#hr']] },
  { id: 'hits', name: 'Hits', unit: 'H', dist: 'p', line: 0.5, parts: [['batting.hits', 'batting.#h']] },
  { id: 'hrr', name: 'Hits + Runs + RBI', unit: 'HRR', dist: 'p', line: 1.5,
    parts: [['batting.hits', 'batting.#h'], ['batting.runs', 'batting.#r'], ['batting.rbis', 'batting.rbi', 'batting.#rbi']] },
  { id: 'rbi', name: 'RBIs', unit: 'RBI', dist: 'p', line: 0.5, parts: [['batting.rbis', 'batting.rbi', 'batting.#rbi']] },
  { id: 'k', name: 'Pitcher Ks', unit: 'K', dist: 'p', line: 5.5, parts: [['pitching.strikeouts', 'pitching.#k']] },
];

// sigma = sd of final margin, sigmaT = sd of final total (used by the live model).
export const LEAGUES = {
  nfl:   { key: 'nfl', name: 'NFL', sport: 'football', league: 'nfl', periods: 4, len: 900, sigma: 13.5, sigmaT: 13, stats: FB, icon: '🏈' },
  nba:   { key: 'nba', name: 'NBA', sport: 'basketball', league: 'nba', periods: 4, len: 720, sigma: 12, sigmaT: 18, stats: BB, icon: '🏀' },
  nhl:   { key: 'nhl', name: 'NHL', sport: 'hockey', league: 'nhl', periods: 3, len: 1200, sigma: 2.1, sigmaT: 2.3, stats: HK, icon: '🏒' },
  mlb:   { key: 'mlb', name: 'MLB', sport: 'baseball', league: 'mlb', periods: 9, len: 0, sigma: 4.2, sigmaT: 4.4, stats: BSB, icon: '⚾' },
  ncaaf: { key: 'ncaaf', name: 'NCAAF', sport: 'football', league: 'college-football', groups: 80, periods: 4, len: 900, sigma: 16, sigmaT: 16, stats: FB, icon: '🏈' },
  ncaab: { key: 'ncaab', name: 'NCAAB', sport: 'basketball', league: 'mens-college-basketball', groups: 50, periods: 2, len: 1200, sigma: 11, sigmaT: 16, stats: BB, icon: '🏀' },
};
export const statDef = (lg, id) => LEAGUES[lg]?.stats.find(s => s.id === id);

async function get(path) {
  if (MOCK) return (await import('./mock.js')).mock(path);
  const r = await fetch(BASE + path);
  if (!r.ok) throw new Error('ESPN ' + r.status);
  return r.json();
}

export const ymd = d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
const num = v => { const m = String(v ?? '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : 0; };
const parseClock = s => { const m = String(s || '').match(/(\d+):(\d+)/); return m ? +m[1] * 60 + +m[2] : null; };

function status(st = {}) {
  const t = st.type || {};
  return { state: t.state || 'pre', done: !!t.completed, detail: t.shortDetail || t.detail || '',
           period: st.period || 0, clock: st.clock ?? parseClock(st.displayClock) };
}
function team(c = {}) {
  const t = c.team || {};
  return { id: String(t.id ?? ''), abbr: t.abbreviation || '?', name: t.shortDisplayName || t.name || t.displayName || '?',
           full: t.displayName || '', logo: t.logo || t.logos?.[0]?.href || '', color: t.color ? '#' + t.color : '',
           score: num(c.score?.value ?? c.score), record: c.records?.[0]?.summary || '' };
}
function odds(c, home, away) {
  const o = c.odds?.[0];
  if (!o) return null;
  const am = v => { const n = Number(String(v ?? '').replace(/[^\d+-]/g, '')); return v == null || v === '' || !isFinite(n) || n === 0 ? null : n; };
  let homeSpread = null;
  const m = String(o.details || '').match(/^(\S+)\s+(-?\d+(\.\d+)?)/);
  if (m) homeSpread = m[1] === home.abbr ? +m[2] : m[1] === away.abbr ? -m[2] : null;
  else if (/even|pk/i.test(o.details || '')) homeSpread = 0;
  if (homeSpread == null && typeof o.spread === 'number') homeSpread = o.spread;
  return {
    homeML: am(o.homeTeamOdds?.moneyLine ?? o.moneyline?.home?.close?.odds),
    awayML: am(o.awayTeamOdds?.moneyLine ?? o.moneyline?.away?.close?.odds),
    homeSpread, total: typeof o.overUnder === 'number' ? o.overUnder : null,
  };
}

function normEvent(lg, e) {
  const c = e.competitions?.[0] || {};
  const comp = side => team((c.competitors || []).find(x => x.homeAway === side));
  const home = comp('home'), away = comp('away');
  return { id: String(e.id), lg, date: e.date, name: e.shortName || `${away.abbr} @ ${home.abbr}`,
           home, away, ...status(c.status || e.status), odds: odds(c, home, away) };
}

export async function scoreboard(lg, date) {
  const L = LEAGUES[lg];
  let q = `/${L.sport}/${L.league}/scoreboard?dates=${date}&limit=300`;
  if (L.groups) q += `&groups=${L.groups}`;
  const d = await get(q);
  return (d.events || []).map(e => normEvent(lg, e));
}

export async function summary(lg, id) {
  const L = LEAGUES[lg];
  const d = await get(`/${L.sport}/${L.league}/summary?event=${id}`);
  const c = d.header?.competitions?.[0];
  const out = { id: String(id), lg, box: {}, wp: null };
  if (c) {
    const comp = side => team((c.competitors || []).find(x => x.homeAway === side));
    Object.assign(out, status(c.status), { home: comp('home'), away: comp('away'), date: c.date });
  }
  for (const t of d.boxscore?.players || []) {
    for (const g of t.statistics || []) {
      const gn = String(g.name || g.type || g.text || 'stats').toLowerCase().replace(/\s+/g, '');
      const keys = g.keys || [], labels = g.labels || g.names || [];
      for (const a of g.athletes || []) {
        const id = String(a.athlete?.id ?? '');
        if (!id) continue;
        const p = out.box[id] ||= { name: a.athlete.displayName, team: String(t.team?.id ?? ''), s: {} };
        (a.stats || []).forEach((v, i) => {
          const n = num(v);
          if (keys[i]) p.s[`${gn}.${String(keys[i]).toLowerCase()}`] = n;
          if (labels[i]) p.s[`${gn}.#${String(labels[i]).toLowerCase()}`] = n;
        });
      }
    }
  }
  out.first = firstScore(L.sport, d);
  const w = d.winprobability;
  if (Array.isArray(w) && w.length) out.wp = w[w.length - 1].homeWinPercentage ?? null;
  return out;
}

// Who scored the game's first touchdown or goal: { id, name }, or null if nobody has (or it
// can't be told). Football lists scoring plays; hockey marks them in the play-by-play.
export function firstScore(sport, d) {
  if (sport !== 'football' && sport !== 'hockey') return null;
  const all = d.scoringPlays?.length ? d.scoringPlays : (d.plays || []).filter(p => p.scoringPlay);
  const kind = p => `${p.scoringType?.name || ''} ${p.scoringType?.abbreviation || ''} ${p.type?.text || ''} ${p.type?.abbreviation || ''}`;
  const list = all.filter(p => (sport === 'hockey' ? !/shootout/i.test(kind(p)) : /touchdown|\btd\b/i.test(kind(p))));
  const total = p => (+p.homeScore || 0) + (+p.awayScore || 0);
  const p = list.sort((a, b) => total(a) - total(b))[0];
  if (!p) return null;
  const who = (p.participants || p.athletesInvolved || []), t = String(p.text || '');
  // "Nico Collins 14 Yd pass from ...", "Jake Guentzel Goal (12) Wrist Shot, assists: ..."
  const name = (sport === 'football' ? t.match(/^(.+?)\s+\d+\s*(?:yd|yard)/i) || t.match(/^(.+?)\s+(?:fumble|interception|blocked|kickoff|punt)\b/i) : t.match(/^(.+?)\s+goal\b/i) || t.match(/goal scored by (.+?)(?: assisted|,|\(|$)/i))?.[1]?.trim();
  const a = who.find(x => /scorer/i.test(x.type || x.playerType?.type || x.playerType?.name || ''))?.athlete || (sport === 'hockey' ? who[0]?.athlete : null);
  return a?.id || name ? { id: a?.id ? String(a.id) : null, name: a?.displayName || name || '' } : null;
}

export async function roster(lg, teamId) {
  const L = LEAGUES[lg];
  const d = await get(`/${L.sport}/${L.league}/teams/${teamId}/roster`);
  const list = [];
  for (const a of d.athletes || []) a.items ? list.push(...a.items) : list.push(a);
  return list.map(a => ({ id: String(a.id), name: a.displayName || a.fullName || '?', pos: a.position?.abbreviation || '',
                          jersey: a.jersey || '', img: a.headshot?.href || '', team: String(teamId) }));
}

function look(s, path) {
  if (path.startsWith('*.')) {
    const suf = path.slice(1);
    for (const k in s) if (k.endsWith(suf)) return s[k];
    return null;
  }
  return s[path] ?? null;
}
// null = player not in the box score (yet).
export function statValue(box, pid, def) {
  const p = box?.[pid];
  if (!p || !def) return null;
  let total = 0;
  for (const alts of def.parts) for (const a of alts) { const v = look(p.s, a); if (v != null) { total += v; break; } }
  return total;
}
