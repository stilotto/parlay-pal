// First touchdown / first goal. Run: node tests/first.mjs
import assert from 'node:assert/strict';
globalThis.location = { search: '' };
const { firstScore } = await import('../js/espn.js');
const { evalLeg, priors } = await import('../js/model.js');
const fg = { type: { text: 'Field Goal Good' }, scoringType: { name: 'field-goal' }, text: 'Jake Elliott 40 Yd Field Goal', homeScore: 3, awayScore: 0 };
const td = (text, h, a) => ({ type: { text: 'Passing Touchdown', abbreviation: 'TD' }, scoringType: { name: 'touchdown' }, text, homeScore: h, awayScore: a });
const f = firstScore('football', { scoringPlays: [fg, td("Nico Collins 14 Yd pass from C.J. Stroud (Ka'imi Fairbairn Kick)", 3, 7), td('Tank Bigsby 2 Yd Run (Jake Elliott Kick)', 10, 7)] });
assert.equal(f.name, 'Nico Collins');
assert.equal(firstScore('football', { scoringPlays: [fg] }), null);
assert.equal(firstScore('football', { scoringPlays: [td('Cooper DeJean 38 Yd Interception Return (Jake Elliott Kick)', 7, 0)] }).name, 'Cooper DeJean');
assert.deepEqual(firstScore('hockey', { plays: [{ type: { text: 'Shot' } }, { scoringPlay: true, type: { text: 'Goal' }, text: 'Jake Guentzel Goal (12) Wrist Shot', participants: [{ athlete: { id: 7, displayName: 'Jake Guentzel' } }], homeScore: 0, awayScore: 1 }] }), { id: '7', name: 'Jake Guentzel' });
const leg = (name, id = '1') => ({ kind: 'prop', lg: 'nfl', stat: 'firsttd', side: 'over', line: 0.5, player: { id, name } });
const ev = o => ({ lg: 'nfl', state: 'in', period: 1, clock: 600, box: {}, home: { score: 0 }, away: { score: 0 }, ...o });
const st = (l, e) => { const r = evalLeg(l, ev(e), 0.1); return r.ask ? 'ask' : r.status; };
const box = (id, name, n) => ({ [id]: { name, s: { 'rushing.rushingtouchdowns': n } } });
assert.equal(st(leg('Nico Collins'), { first: f }), 'won');
assert.equal(st(leg('Tank Bigsby'), { first: f }), 'lost');
assert.equal(st(leg('Tyreek Collins'), { first: f }), 'lost');
assert.equal(st(leg('Nicolas Collins'), { first: f }), 'ask'); // maybe the same player
assert.equal(st(leg('Tank Bigsby'), {}), 'live');
assert.equal(st(leg('Tank Bigsby'), { box: box('2', 'Nico Collins', 1) }), 'lost');
assert.equal(st(leg('Tank Bigsby'), { box: box('1', 'Tank Bigsby', 1) }), 'ask'); // a defensive score may have come first
assert.equal(st(leg('Tank Bigsby'), { state: 'pre' }), 'pending');
const early = evalLeg(leg('A B'), ev({}), 0.1).p, late = evalLeg(leg('A B'), ev({ period: 4, clock: 300 }), 0.1).p;
assert.ok(late < early && early <= 0.1);
const pr = priors({ odds: 1200, legs: [{ stat: 'passyds', eventId: '9' }, { stat: 'firsttd', eventId: '9' }] });
assert.ok(pr[1] === 0.1 && Math.abs(pr[0] * pr[1] - 0.0704) < 0.001); // the pair still matches the parlay price
console.log('ok');
