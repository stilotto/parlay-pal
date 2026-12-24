// Demo mode (?mock): a scripted night of fake games, shaped like ESPN's JSON.
// The clock can be paused and skipped from the demo bar; every page load replays it.
const DUR = 150e3;
let T0 = Date.now(), pausedAt = null;
const MOCK_LAG = 60;
const now = () => pausedAt ?? Date.now();
const F0 = 0.03; // the first games are already this far along

// Big plays in the first NFL and NHL games. h = home, a = away; p = player index.
const PLAYS = {
  nfl1: [
    { t: 0.07, team: 'a', pts: 3 }, { t: 0.12, team: 'h', p: 2, yds: 14 }, { t: 0.18, team: 'h', pts: 7, p: 3 },
    { t: 0.27, team: 'h', p: 2, yds: 9 }, { t: 0.32, team: 'a', pts: 7, p: 2 }, { t: 0.44, team: 'h', pts: 3 },
    { t: 0.51, team: 'h', p: 2, yds: 11 }, { t: 0.6, team: 'a', pts: 7, p: 4 }, { t: 0.75, team: 'h', pts: 7, p: 1 },
    { t: 0.83, team: 'h', p: 2, yds: 18 }, { t: 0.93, team: 'h', pts: 3 },
  ],
  nhl1: [{ t: 0.22, team: 'a', pts: 1, p: 1, ast: 2 }, { t: 0.38, team: 'h', pts: 1, p: 2, ast: 0 }, { t: 0.67, team: 'h', pts: 1, p: 1, ast: 3 }],
};
const NAMES = {
  nfl0: ['Marcus Vale', 'Deon Rusk', 'Tyler Quill', 'Andre Bishop', 'Cole Hatcher', 'Sam Orr', 'Lee Dunn'],
  nfl1: ['Eli Strand', 'Jamal Creed', 'Nico Farrow', 'Ty Mercer', 'Owen Lark', 'Ben Stout', 'Ray Colt'],
  nhl0: ['Anders Holm', 'Luca Frey', 'Mika Salo', 'Petr Novak', 'Sean Doyle', 'Jari Lund', 'Max Thorne'],
  nhl1: ['Ivan Petrov', 'Drew Carver', 'Nils Berg', 'Kyle Moss', 'Adam Reid', 'Joel Finn', 'Curt Vance'],
};
const MOMENTS = [...PLAYS.nfl1, ...PLAYS.nhl1].map(e => e.t).concat(0.875, 1).sort((a, b) => a - b);
const progress = () => F0 + (now() - T0) / DUR;
export const demo = {
  paused: () => pausedAt != null,
  toggle() { if (pausedAt == null) pausedAt = Date.now(); else { T0 += Date.now() - pausedAt; pausedAt = null; } },
  next() { const t = MOMENTS.find(m => m > progress()); if (t) T0 -= (t + 0.003 - progress()) * DUR; return !!t; },
  restart() { T0 = Date.now(); pausedAt = null; },
};
// The bets on the board when the demo opens.
export function demoSlips() {
  const leg = (lg, n, id, o) => {
    const g = games(lg)[n], t = i => { const x = team(lg, i); return { id: x.id, abbr: x.abbreviation, name: x.displayName, logo: '', color: '#' + x.color }; };
    return { id, lg, eventId: g.id, qdate: g.day, date: new Date(g.start).toISOString(), ev: { home: t(g.h), away: t(g.a) }, ...o };
  };
  const pl = (lg, i, abbr) => ({ id: `${lg}0p${i}`, name: NAMES[lg + 0][i], img: '', pos: POS[lg][i], team: abbr });
  return [
    { id: 'demo1', created: T0, stake: 10, odds: 4200, legs: [
      leg('nfl', 0, 'd1', { kind: 'ml', side: 'home', odds: -120 }),
      leg('nfl', 0, 'd2', { kind: 'prop', side: 'over', stat: 'td', line: 0.5, odds: 135, player: pl('nfl', 1, 'HAR') }),
      leg('nfl', 0, 'd3', { kind: 'prop', side: 'over', stat: 'recyds', line: 44.5, odds: -110, player: pl('nfl', 2, 'HAR') }),
      leg('nhl', 0, 'd4', { kind: 'prop', side: 'over', stat: 'goal', line: 0.5, odds: 190, player: pl('nhl', 1, 'FRS') }),
      leg('nhl', 0, 'd5', { kind: 'prop', side: 'over', stat: 'pts', line: 0.5, odds: -105, player: pl('nhl', 0, 'FRS') })] },
    { id: 'demo2', created: T0, stake: 20, odds: -110, legs: [leg('nba', 0, 'd6', { kind: 'total', side: 'under', line: 224.5, odds: -110 })] },
    { id: 'demo3', created: T0, stake: 5, odds: 1100, legs: [
      leg('nfl', 2, 'd7', { kind: 'ml', side: 'away', odds: 150 }), leg('nba', 2, 'd8', { kind: 'spread', side: 'home', line: -3.5, odds: -110 }),
      leg('nhl', 2, 'd9', { kind: 'ml', side: 'home', odds: 140 })] },
  ];
}
const ymd = d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;

function rng(seed) { let s = 0; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

const TEAMS = {
  nfl: [['HAR', 'Harbor Hawks', 'e94e77'], ['MES', 'Mesa Coyotes', 'f2a541'], ['NRT', 'North Tide', '3a86ff'], ['PIN', 'Pine Bears', '2a9d8f'], ['IRN', 'Iron Rams', '8d99ae'], ['SUN', 'Sun Valley', 'ff7b00']],
  nba: [['SKY', 'Skyline', '7c5cff'], ['BAY', 'Bay Herons', '00b4d8'], ['RDG', 'Ridge', 'e63946'], ['DUN', 'Dune Cats', 'f4a261'], ['MET', 'Metro', '06d6a0'], ['GLA', 'Glacier', 'a8dadc']],
  nhl: [['FRS', 'Frost', '90e0ef'], ['LUM', 'Lumberjacks', '6a994e'], ['STM', 'Storm', '5a189a'], ['CPR', 'Copper', 'bc6c25'], ['NOR', 'Northmen', '1d3557'], ['BLZ', 'Blaze', 'f94144']],
  mlb: [['CAN', 'Canyon', 'c1121f'], ['LAK', 'Lakers', '0077b6'], ['ORC', 'Orchards', '588157'], ['DSP', 'Depot', '6c757d'], ['RIV', 'Rivets', 'ffb703'], ['ATL', 'Atlas', '3d405b']],
};
TEAMS.ncaaf = TEAMS.nfl; TEAMS.ncaab = TEAMS.nba;
const FIRST = ['Jordan', 'Casey', 'Riley', 'Devin', 'Morgan', 'Quinn', 'Avery', 'Jalen', 'Parker', 'Rowan', 'Skyler', 'Emerson', 'Dakota', 'Reese', 'Hayden', 'Kai'];
const LAST = ['Pike', 'Okafor', 'Lindqvist', 'Moreau', 'Banks', 'Castillo', 'Whitaker', 'Nakamura', 'Ellis', 'Brennan', 'Osei', 'Kowalski', 'Hart', 'Delgado', 'Fontaine', 'Reyes'];
const POS = { nfl: ['QB', 'RB', 'WR', 'WR', 'TE', 'OT', 'LB'], nba: ['G', 'G', 'F', 'F', 'C', 'G'], nhl: ['C', 'LW', 'RW', 'D', 'D', 'C', 'G'], mlb: ['SS', 'CF', '1B', 'RF', 'C', '3B', 'SP'] };
POS.ncaaf = POS.nfl; POS.ncaab = POS.nba;

const sportOf = lg => ({ nfl: 'football', ncaaf: 'football', nba: 'basketball', ncaab: 'basketball', nhl: 'hockey', mlb: 'baseball' })[lg];
function players(lg, ti) {
  const r = rng(lg + ti);
  return POS[lg].map((pos, i) => ({ id: `${lg}${ti}p${i}`, displayName: NAMES[lg + ti]?.[i] || `${FIRST[Math.floor(r() * 16)]} ${LAST[Math.floor(r() * 16)]}`, position: { abbreviation: pos }, jersey: String(1 + Math.floor(r() * 98)) }));
}
function games(lg) {
  const today = new Date(T0), tmr = new Date(T0 + 864e5);
  return [
    { id: lg + '1', h: 0, a: 1, start: T0 - DUR * F0, day: ymd(today) },
    { id: lg + '2', h: 2, a: 3, start: T0 + 75e3, day: ymd(today) },
    { id: lg + '3', h: 4, a: 5, start: +tmr.setHours(19, 0, 0, 0), day: ymd(new Date(T0 + 864e5)) },
  ];
}
// Pre-rolled timeline of what each player does over the whole game.
function script(lg, g) {
  const r = rng(g.id + 'x'), sp = sportOf(lg);
  const side = ti => players(lg, ti).map(p => ({ p, ti, s: {} }));
  const H = side(g.h), A = side(g.a), all = [...H, ...A];
  const ev = []; // { t, team: 'h'|'a', pts, who, kind }
  if (PLAYS[g.id]) {
    if (sp === 'football') for (const ps of [H, A]) ps[0].s = { passingYards: 235 };
    else for (const x of all) x.s = { shots: 3 };
    for (const e of PLAYS[g.id]) {
      const ps = e.team === 'h' ? H : A, rush = e.p === 1;
      ev.push({ t: e.t, team: e.team, pts: e.pts || 0, yds: e.yds, who: ps[e.p], qb: ps[0], ast: ps[e.ast], kind: e.yds ? 'catch' : rush ? 'rush' : 'rec' });
    }
  } else if (sp === 'football') {
    for (const [team, ps] of [['h', H], ['a', A]]) {
      ps[0].s = { passingYards: 180 + r() * 150 };
      ps[1].s = { rushingYards: 40 + r() * 70, receptions: 1 + r() * 3, receivingYards: 10 + r() * 30 };
      for (const k of [2, 3, 4]) ps[k].s = { receptions: 2 + r() * 6, receivingYards: 20 + r() * 80 };
      const n = 2 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const who = ps[1 + Math.floor(r() * 4)];
        ev.push({ t: r(), team, pts: 7, who, kind: who.p.position.abbreviation === 'RB' && r() < 0.6 ? 'rush' : 'rec', qb: ps[0] });
      }
      for (let i = 0; i < 1 + r() * 2; i++) ev.push({ t: r(), team, pts: 3 });
    }
  } else if (sp === 'basketball') {
    for (const ps of [H, A]) ps.forEach((x, i) => { x.s = { points: (i < 2 ? 18 : 8) + r() * 14, rebounds: 2 + r() * 9, assists: r() * 8, threes: r() * 5 }; });
  } else if (sp === 'hockey') {
    for (const [team, ps] of [['h', H], ['a', A]]) {
      ps.forEach(x => { x.s = { shots: r() * 5 }; });
      for (let i = 0; i < 1 + Math.floor(r() * 4); i++) ev.push({ t: r(), team, pts: 1, who: ps[Math.floor(r() * 6)], ast: ps[Math.floor(r() * 6)] });
    }
  } else {
    for (const [team, ps] of [['h', H], ['a', A]]) {
      ps.forEach(x => { x.s = { hits: r() * 2.5 }; });
      ps[6].s = { strikeouts: 3 + r() * 7 };
      for (let i = 0; i < Math.floor(r() * 6); i++) ev.push({ t: r(), team, pts: 1, who: ps[Math.floor(r() * 6)], hr: r() < 0.3 });
    }
  }
  return { H, A, all, ev };
}
function state(lg, g) {
  const f = (now() - g.start) / DUR;
  return f <= 0 ? { f: 0, st: 'pre' } : f >= 1 ? { f: 1, st: 'post' } : { f, st: 'in' };
}
const periods = lg => ({ nfl: 4, ncaaf: 4, nba: 4, ncaab: 2, nhl: 3, mlb: 9 })[lg];
const plen = lg => ({ nfl: 900, ncaaf: 900, nba: 720, ncaab: 1200, nhl: 1200, mlb: 0 })[lg];
function status(lg, g) {
  const { f, st } = state(lg, g), P = periods(lg);
  if (st === 'pre') return { period: 0, clock: 0, type: { state: 'pre', completed: false, shortDetail: new Date(g.start).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) } };
  if (st === 'post') return { period: P, clock: 0, type: { state: 'post', completed: true, shortDetail: 'Final' } };
  const x = f * P, per = Math.floor(x) + 1;
  if (lg === 'mlb') { const half = x % 1 < 0.5 ? 'Top' : 'Bot'; return { period: per, type: { state: 'in', completed: false, shortDetail: `${half} ${per}${['st', 'nd', 'rd'][per - 1] || 'th'}` } }; }
  const clock = Math.round((1 - (x % 1)) * plen(lg)), mm = Math.floor(clock / 60), ss = String(clock % 60).padStart(2, '0');
  const pn = lg === 'nhl' ? `${per}${['st', 'nd', 'rd'][per - 1]}` : lg === 'ncaab' ? `${per}${['st', 'nd'][per - 1]} Half` : `Q${per}`;
  return { period: per, clock, displayClock: `${mm}:${ss}`, type: { state: 'in', completed: false, shortDetail: `${mm}:${ss} - ${pn}` } };
}
function tally(lg, g) {
  const sc = script(lg, g), { f } = state(lg, g), sp = sportOf(lg);
  const out = new Map(sc.all.map(x => [x.p.id, { x, v: {} }]));
  const add = (who, k, n = 1) => { const o = out.get(who.p.id).v; o[k] = (o[k] || 0) + n; };
  let hs = 0, as = 0;
  for (const e of sc.ev) if (e.t <= f) {
    e.team === 'h' ? (hs += e.pts) : (as += e.pts);
    if (e.kind === 'catch') { add(e.who, 'receivingYards', e.yds); add(e.who, 'receptions'); }
    else if (sp === 'football' && e.who) { add(e.who, e.kind === 'rush' ? 'rushingTouchdowns' : 'receivingTouchdowns'); if (e.kind === 'rec') add(e.qb, 'passingTouchdowns'); }
    if (sp === 'hockey') { add(e.who, 'goals'); if (e.ast !== e.who) add(e.ast, 'assists'); add(e.who, 'shots'); }
    if (sp === 'baseball') { add(e.who, 'runs'); add(e.who, 'rbis'); add(e.who, 'hits'); if (e.hr) add(e.who, 'homeRuns'); }
  }
  for (const x of sc.all) for (const [k, v] of Object.entries(x.s)) add(x, k, Math.floor(v * f));
  if (sp === 'basketball') {
    hs = 0; as = 0;
    for (const x of sc.all) { const pts = out.get(x.p.id).v.points || 0; x.ti === g.h ? (hs += pts) : (as += pts); }
    hs += Math.floor(38 * f); as += Math.floor(36 * f);
    if (g.id === 'nba1') { hs = Math.floor(131 * f); as = Math.floor(127 * f); }
  }
  return { sc, out, hs, as, f };
}
function team(lg, ti) { const [abbr, name, color] = TEAMS[lg][ti]; return { id: lg + ti, abbreviation: abbr, displayName: name, shortDisplayName: name, color }; }
function competitors(lg, g) {
  const { hs, as } = tally(lg, g);
  return [{ homeAway: 'home', team: team(lg, g.h), score: String(hs), records: [{ summary: '9-4' }] },
          { homeAway: 'away', team: team(lg, g.a), score: String(as), records: [{ summary: '7-6' }] }];
}
function oddsFor(lg, g) {
  const r = rng(g.id + 'o'), sp = r() * 7 - 3.5, line = Math.round(sp * 2) / 2;
  const tot = { nfl: 46.5, ncaaf: 54.5, nba: 224.5, ncaab: 141.5, nhl: 6.5, mlb: 8.5 }[lg];
  const ml = Math.round((line < 0 ? -110 - Math.abs(line) * 25 : 100 + line * 22) / 5) * 5;
  const h = TEAMS[lg][g.h][0];
  return [{ details: `${h} ${line}`, overUnder: tot, homeTeamOdds: { moneyLine: ml }, awayTeamOdds: { moneyLine: ml < 0 ? -ml - 20 : -(ml + 20) } }];
}

const STAT_GROUPS = {
  football: [['passing', ['passingYards', 'passingTouchdowns'], ['YDS', 'TD']], ['rushing', ['rushingYards', 'rushingTouchdowns'], ['YDS', 'TD']],
             ['receiving', ['receptions', 'receivingYards', 'receivingTouchdowns'], ['REC', 'YDS', 'TD']]],
  basketball: [['', ['minutes', 'points', 'threePointFieldGoalsMade-threePointFieldGoalsAttempted', 'rebounds', 'assists'], ['MIN', 'PTS', '3PT', 'REB', 'AST']]],
  hockey: [['forwards', ['goals', 'assists', 'shotsTotal'], ['G', 'A', 'S']]],
  baseball: [['batting', ['hits', 'runs', 'RBIs', 'homeRuns'], ['H', 'R', 'RBI', 'HR']], ['pitching', ['strikeouts'], ['K']]],
};
const FIELD = { 'threePointFieldGoalsMade-threePointFieldGoalsAttempted': 'threes', RBIs: 'rbis', shotsTotal: 'shots' };

export async function mock(path) {
  await new Promise(r => setTimeout(r, MOCK_LAG));
  const [, , lgName, rest] = path.split('/');
  const lg = { nfl: 'nfl', 'college-football': 'ncaaf', nba: 'nba', 'mens-college-basketball': 'ncaab', nhl: 'nhl', mlb: 'mlb' }[lgName];
  const all = games(lg);
  if (rest.startsWith('scoreboard')) {
    const d = new URLSearchParams(rest.split('?')[1]).get('dates');
    return { events: all.filter(g => g.day === d).map(g => ({ id: g.id, date: new Date(g.start).toISOString(), shortName: `${TEAMS[lg][g.a][0]} @ ${TEAMS[lg][g.h][0]}`,
      competitions: [{ competitors: competitors(lg, g), status: status(lg, g), odds: oddsFor(lg, g) }] })) };
  }
  if (rest.startsWith('teams')) {
    const ti = +path.split('/teams/')[1].split('/')[0].replace(lg, '');
    return { athletes: players(lg, ti) };
  }
  const g = all.find(x => x.id === new URLSearchParams(rest.split('?')[1]).get('event'));
  const t = tally(lg, g), sp = sportOf(lg);
  const box = [g.h, g.a].map(ti => ({ team: { id: lg + ti }, statistics: STAT_GROUPS[sp].map(([name, keys, labels]) => ({
    name, keys, labels, athletes: t.sc.all.filter(x => x.ti === ti && !(sp === 'baseball' && (name === 'pitching') !== (x.p.position.abbreviation === 'SP')))
      .map(x => ({ athlete: { id: x.p.id, displayName: x.p.displayName }, stats: keys.map(k => { const v = t.out.get(x.p.id).v[FIELD[k] || k] || 0; return k.includes('-') ? `${v}-${v + 3}` : String(v); }) })),
  })) }));
  const out = { header: { competitions: [{ date: new Date(g.start).toISOString(), status: status(lg, g), competitors: competitors(lg, g) }] }, boxscore: { players: box } };
  if (sp === 'football' || sp === 'hockey') {
    let h = 0, a = 0;
    const sc = t.sc.ev.filter(e => e.t <= t.f && e.pts).sort((x, y) => x.t - y.t).map(e => {
      e.team === 'h' ? (h += e.pts) : (a += e.pts);
      return sp === 'hockey' ? { scoringPlay: true, type: { text: 'Goal' }, text: `${e.who.p.displayName} Goal (1) Wrist Shot`, participants: [{ athlete: { id: e.who.p.id, displayName: e.who.p.displayName } }], homeScore: h, awayScore: a }
        : { type: { text: e.who ? 'Passing Touchdown' : 'Field Goal Good' }, scoringType: { name: e.who ? 'touchdown' : 'field-goal' }, text: e.who ? `${e.who.p.displayName} 12 Yd pass from ${e.qb.p.displayName}` : 'Kicker 31 Yd Field Goal', homeScore: h, awayScore: a };
    });
    sp === 'hockey' ? (out.plays = sc) : (out.scoringPlays = sc);
  }
  if (sp === 'football' || sp === 'basketball') {
    const s = sp === 'football' ? 13.5 : 12, rem = Math.max(1 - t.f, 1e-3), z = (t.hs - t.as) / (s * Math.sqrt(rem));
    out.winprobability = [{ homeWinPercentage: 1 / (1 + Math.exp(-1.7 * z)) }];
  }
  return out;
}
