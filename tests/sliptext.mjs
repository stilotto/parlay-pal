// node tests/sliptext.mjs
import assert from 'node:assert/strict';
import { parseSlip, statFor } from '../js/sliptext.js';
const now = new Date(2026, 11, 23, 9);
// Real OCR output from a FanDuel placed bet and a DraftKings bet slip.
let b = parseSlip(["Pittsburgh Steelers +1160\n&) TO MAKE AFC CHAMPIONSHIP GAME...\n@® Cash out $0.62\nWager: $1.00 Payout: $17.60\nNFL Futures 2026-27 FEB 14, 2027, 6:35PM ET\nBET ID: US-PA:01TEST\nPLACED: AUG 29, 7:56AM ET", '+1100'], now);
assert.deepEqual([b.stake, b.odds, b.legs[0].odds, b.legs[0].sel, b.legs[0].future], [1, 1660, 1100, 'Pittsburgh Steelers to make AFC Championship Game', true]);
b = parseSlip(['Bet Slip\n+ Add More\n©) Over 48.5 -115\nTotal Cash out ®\nLouisiana @ Jacksonville State _» Today.\n2:00 PM\nNew Orleans Bowl @ New Orleans, LA\nPY Add 1 or more picks from the same game to build\nan SGP\n+$1 +$5  +$20\nPlace Bet $5.00\nTotal Payout: $9.34'], now);
assert.deepEqual([b.stake, b.odds, b.legs.length, b.legs[0].kind, b.legs[0].side, b.legs[0].line, b.legs[0].game.b], [5, -115, 1, 'total', 'over', 48.5, 'Jacksonville State']);
// Parlay layouts written from memory: replace with real ones when we get them.
b = parseSlip(['4 Leg Parlay +2450\nJosh Allen +120\nANYTIME TOUCHDOWN SCORER\nBuffalo Bills @ Miami Dolphins\nDEC 27, 1:00PM ET\nTravis Kelce Over 4.5 -130\nTRAVIS KELCE - TOTAL RECEPTIONS\nKansas City Chiefs @ Denver Broncos\nDEC 25, 8:15PM ET\nConnor McDavid 1+ Points -200\nPLAYER TO RECORD 1+ POINTS\nEdmonton Oilers @ Calgary Flames\nDEC 23, 9:00PM ET\nBuffalo Bills -3.5 -110\nSPREAD BETTING\nBuffalo Bills @ Miami Dolphins\nDEC 27, 1:00PM ET\n$10.00 $255.00\nTOTAL WAGER PAYOUT'], now);
assert.deepEqual([b.stake, b.odds, b.count, b.legs.map(l => l.kind).join()], [10, 2450, 4, 'prop,prop,prop,spread']);
assert.equal(statFor('football', b.legs[0]).stat, 'td');
assert.deepEqual(statFor('hockey', b.legs[2]), { stat: 'pts', side: 'over', line: 0.5 });
assert.match(b.legs[2].sel, /McDavid/);
assert.equal(statFor('football', { sel: 'Josh Allen', market: 'First Touchdown Scorer', line: null }), null);
console.log('ok');
