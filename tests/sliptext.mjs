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
// Real OCR output from BetMGM: parlay slip, same-game parlay slip, placed bet.
const short = b => [b.stake, b.odds, b.count, ...b.legs.map(l => [l.sel, l.odds, l.line, l.game?.a, l.game?.b, statFor('football', l)?.stat].join('|'))];
b = parseSlip(['Parlays AN\n2 Legs (i) +1149 $1.00\nView parlay “ Payout: $12.50\nStraights (2) A\nx Yes +155\nSaquon Barkley to score 1+\nTDs\nHouston Texans @ Philadelphia\nEagles\nStake\nx Yes +390\nCaleb Williams to score 1+\nTDs\nGreen Bay Packers @ Chicago\nBears\nStake\nXX) Clear All 5%\nTotal stake $1.00\nTotal payout $12.50\nPlace Bet $1.00'], now);
assert.deepEqual(short(b), [1, 1149, 2, 'Saquon Barkley to score 1+ TDs|155|0.5|Houston Texans|Philadelphia Eagles|td', 'Caleb Williams to score 1+ TDs|390|0.5|Green Bay Packers|Chicago Bears|td']);
b = parseSlip(['1m1:01 RRR 7:2\nAccount Balance\nDeposit $99.99 Close\nParlays A\n2 Legs (D +1150 $1.00\nGreen Bay Packers @ Chicago )\nBears\nPayout: $12.50\nHide selections ~ Add promo\nx Yes\nLuther Burden Ill to score 1+ TDs\nx Yes\nSam Roush to score 1+ TDs\nEdit picks\nStraights (2) A\nx Yes +145\nLuther Burden Ill to score\n1+ TDs\nGreen Bay Packers @ Chicago\nBears\nStake\nx Yes +300\nSam Roush to score 1+ TDs\nStake\nTotal stake $1.00\nTotal payout $12.50\nPlace Bet $1.00'], now);
assert.deepEqual(short(b), [1, 1150, 2, 'Luther Burden Ill to score 1+ TDs|145|0.5|Green Bay Packers|Chicago Bears|td', 'Sam Roush to score 1+ TDs|300|0.5|Green Bay Packers|Chicago Bears|td']);
assert.equal(b.nBets, 1);
const PLACED = 'My Bets Close\nLive Open (3) Settled\n2 Legs +1350\nDarnell Washington to score 1+ TDs - Yes | Jaylen Warren to score 1+\nTDs - Yes\n';
const FOOT = 'Stake: $0.25 Potential payout: $3.63\nPA - 12/23/26 - 11:02AM\n(} Bet slip ID: 2TEST00000';
b = parseSlip([PLACED + 'Hide legs ~\nO Darnell Washington to score 1+ TDs - Yes\n© Jaylen Warren to score 1+ TDs - Yes\nCarolina Panthers @ Pittsburgh Steelers\n12/27/26 - 1:00 PM\n' + FOOT], now);
assert.deepEqual(short(b), [0.25, 1350, 2, 'Darnell Washington to score 1+ TDs||0.5|Carolina Panthers|Pittsburgh Steelers|td', 'Jaylen Warren to score 1+ TDs||0.5|Carolina Panthers|Pittsburgh Steelers|td']);
assert.deepEqual([b.ref, b.legs[0].game.date.getDate(), b.legs[1].game.date.getDate()], ['2TEST00000', 27, 27]);
b = parseSlip([PLACED + 'Show legs ~\n' + FOOT], now); // legs closed: no teams on screen
assert.deepEqual([b.legs.length, b.legs[0].game, b.warn.length], [2, null, 1]);
// One of the straights has the money on it, not the parlay.
b = parseSlip(['Parlays\n2 Legs +1149 Stake\nView parlay\nStraights (2)\nx Yes +155 $5.00\nSaquon Barkley to score 1+\nTDs\nHouston Texans @ Philadelphia\nEagles\nPayout: $12.75\nx Philadelphia Eagles -3.5 -110 Stake\nSpread\nHouston Texans @ Philadelphia\nEagles\nTotal stake $5.00\nTotal payout $12.75'], now);
assert.deepEqual([b.legs.length, b.stake, b.odds, b.count], [1, 5, 155, null]);
b = parseSlip(['Parlays\n3 Legs +900 $1.00\nPayout: $10.00\nStraights (3)\nx Philadelphia Eagles -3.5 -110 Stake\nSpread\nHouston Texans @ Philadelphia\nEagles\nx Over 6.5 +100 Stake\nTotal Goals\nEdmonton Oilers @ Calgary Flames\nx Chicago Bears +120 Stake\nMoney Line\nGreen Bay Packers @ Chicago\nBears\nTotal stake $1.00\nTotal payout $10.00'], now);
assert.deepEqual(b.legs.map(l => [l.kind, l.team, l.side, l.line, l.game.b].join()), ['spread,Philadelphia Eagles,,-3.5,Philadelphia Eagles', 'total,,over,6.5,Calgary Flames', 'ml,Chicago Bears,,,Chicago Bears']);
// Real OCR output from a DraftKings placed future with a profit boost (icon read as "J", crossed-out odds misread).
b = parseSlip(["4:17 Y\nMy Activity\nBets Trades Pick'Em\nCash Out\nJ Pittsburgh | +45600 +56250\na $99.99 + Q\nHorse Bets Betting Groups\nLive Sett\nOpen\nACC Regular Season Conference Winner 2026-27\nMarket will be settled based on the team awarded the No. 1se... +\nWager: $0.20\n+25% Boost\nTo Pay: $112.70\nMen's CBB Regular Season Conference Champio...\nMar 06, 2027, 11:00 PM\n< Share\nBet Bet ID: DK000000000TEST", 'Pittsburgh | +45600 +56250'], now);
assert.deepEqual([b.stake, b.odds, b.legs.length, b.legs[0].sel, b.legs[0].odds, b.legs[0].future, b.boosted, b.legs[0].date.getMonth()], [0.2, 56250, 1, 'Pittsburgh: ACC Regular Season Conference Winner 2026-27', 45000, true, true, 2]);
// A market nobody has heard of still becomes a bet; a picture with no money on it does not.
b = parseSlip(['Coin toss heads +100\nSuper Fun Special\nWager: $5.00\nPayout: $10.00'], now);
assert.deepEqual([b.stake, b.odds, b.legs[0].sel, !!b.legs[0].why, !!b.legs[0].future], [5, 100, 'Coin toss heads: Super Fun Special', true, false]);
assert.equal(parseSlip(['Grocery list\nMilk\nEggs'], now).legs.length, 0);
console.log('ok');
