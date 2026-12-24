// node tests/sliptext.mjs
import assert from 'node:assert/strict';
import { parseSlip, statFor, findPlayer, teamScore, parseFd } from '../js/sliptext.js';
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
assert.equal(statFor('football', { sel: 'Josh Allen', market: 'First Touchdown Scorer', line: null })?.stat, 'firsttd');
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
// Real OCR output from bet365: a US list of settled bets, and a European one with decimal odds.
b = parseSlip(['My Bets\nTotal Cards 3-Way\nWager\n$2.00 $0.00\nReturned $0.00\n$3.00 Straight Share Lost\n% SAME GAME PARLAY +2000\nBenfica\nBarcelona\n¥ Match Result: Barcelona\nMoney Line 3-way\n+ Under 2 Goals\nTotal Goals\n¥ Over 7 Corners\nCorners 3-Way\n® Under 7 Cards\nTotal Cards 3-Way\nWager\n$3.00 $0.00\nReturned $0.00\n$2.00 Straight Benfica v Barcelona Lost'], now);
assert.deepEqual([b.bets.length, b.stake, b.odds, b.settled, b.legs.map(l => `${l.kind}|${l.sel}|${l.market}`), b.legs[0].game.a, b.legs[0].game.b],
  [1, 3, 2000, 'lost', ['ml|Barcelona to win|', 'total|Under 2 Goals|Total Goals', 'prop|Over 7 Corners|Corners 3-Way', 'prop|Under 7 Cards|Total Cards 3-Way'], 'Benfica', 'Barcelona']);
b = parseSlip(['# bet365.com\nbet\n365\nAll Sports In-Play My Bets\nBet Builder\nMIN Wild @ TB Lightning\nAnthony Cirelli: 1+ Points\nMarco Rossi: 1+ Points\nPoir\nBet Builder\nCAR Hurricanes @ CAL Flames\nSebastian Antero Aho: 1+ Points\nMartin Necas: 1+ Points\nPoints',
  'bet\n365\nMy Bets\nBet Builder\n11.00\nMIN Wild @ TB Lightning\nAnthony Cirelli: 1+ Points\nf\nMarco Rossi: 1+ Points\nPo\nWon\nBet Builder\n2.25\nCAR Hurricanes @ CAL Flames\nSebastian Antero Aho: 1+ Points\nMartin Necas: 1+ Points\nWon'], now);
assert.deepEqual(b.bets.map(x => [x.odds, x.settled, x.legs.length, x.legs[0].game.b]), [[1000, 'won', 2, 'TB Lightning'], [125, 'won', 2, 'CAL Flames']]);
assert.deepEqual(statFor('hockey', b.bets[1].legs[0]), { stat: 'pts', side: 'over', line: 0.5 });
assert.equal(findPlayer(b.bets[1].legs[0].sel, [{ name: 'Martin Necas' }, { name: 'Sebastian Aho' }])?.name, 'Sebastian Aho');
// bet365 layouts written from memory: an open US parlay across games.
b = parseSlip(['My Bets\n$10.00 Parlay Share Cash Out $9.10\nPittsburgh Penguins +120\nMoney Line\nPittsburgh Penguins @ Boston Bruins\nOver 6.5 -110\nTotal Goals\nEdmonton Oilers @ Calgary Flames\nWager\n$10.00 $42.00'], now);
assert.deepEqual([b.stake, b.odds, b.settled, b.legs.map(l => [l.kind, l.odds, l.line, l.game?.b].join())], [10, 320, null, ['ml,120,,Boston Bruins', 'total,-110,6.5,Calgary Flames']]);
// Real OCR output from FanDuel My Bets: a same-game parlay with DETAILS open, then two bets with the parlay closed.
b = parseSlip(["4:29\nOpen Settled Saved\nPA ol SD Live Cash Out\n2 Leg Same Game Parlay™ +899\n7 v\nC.STROUD HOU\nATD 7.0\n@® Cash out $1.00\nWager: $1.00 Payout: $9.99\n=) (™ Share & Reuse DETAILS A\n@D Follow bet on Lock Screen\nLPARAM 4 PTS PENDING\nSame Game Parlay” +899\nC.J. STROUD ANY TIME TOUCHDOWN SCORER, HOUSTON TEXANS -7.0\nSPREAD\nHouston Texans @ Philadelphia Eagles THU 8:15PM ET\nC.J. Stroud\nANY TIME TOUCHDOWN SCORER\n>) Houston Texans -7.0\nId SPREAD\nBET ID: US-PA:01TESTTESTTEST PLACED: 4:34PM ET\nHome Rewards My Bets Casino All Sports"], now);
assert.deepEqual([b.stake, b.odds, b.count, b.nBets, b.legs.map(l => [l.kind, l.sel, l.team, l.line, l.game.a, l.game.date.getDate()].join('|'))],
  [1, 899, 2, 1, ['prop|C.J. Stroud|||Houston Texans|24', 'spread|Houston Texans -7.0|Houston Texans|-7|Houston Texans|24']]);
assert.equal(statFor('football', b.legs[0]).stat, 'td');
b = parseSlip(["4:59\nOpen Settled Saved\ni Rewards Points awarded once bet settles.\nPA vv op oO Live Cash Out\n2 Leg Same Game Parlay™ +899\n2\nC.STROUD HOU\nATD 7.0\n@® Cash out $1.00\nWager: $1.00 Payout: $9.99\n=) (™ Share & Reuse DETAILS vv\nPittsburgh Steelers +440 +660\n2) TO MAKE AFC DIVISIONAL ROUND 20...\n@® Cash out $1.01\nWager: $1.00 Payout: $7.60\n=) (™ Share & Reuse DETAILS A\nLPARAM 4 PTS PENDING ® PROFIT BOOST 50%\nHome Rewards My Bets Casino All Sports"], now);
assert.deepEqual(b.bets.map(x => [!!x.hidden, x.count, x.odds, x.legs[0]?.sel, x.legs[0]?.odds]), [[true, 2, 899, undefined, undefined], [false, null, 660, 'Pittsburgh Steelers to make AFC Divisional Round', 440]]);
// Real OCR output from DraftKings: one parlay as a bet slip, a receipt and in My Activity (both readings of each).
const dkLegs = x => x.legs.map(l => [l.kind, l.sel, l.odds, l.game?.a, l.game?.b, l.game?.date?.getDate()].join('|'));
b = parseSlip(['& NFL v w jol\nGame Lines TD Scorers Player Props Player Stack\nBet Slip\nClear All\nWw $0.00 °\nParlay Singles\n2 Pick Parlay cashout ) +551\nIND Colts | Moneyline\nCLE Browns @ BAL Ravens * Sun 1:00 PM\nBAL Ravens | Moneyline\n5H View Rewards\n1 2 3\n4 5 6\n0 XJ\nEnter Wager Amount\n$20.00 pays $130.29',
  '& NFL v\nGame Lines TD Scorers Player Props Player Stack\nBet Slip\nClear All\n1 e\nww $0.00\nParlay Singles\n2 Pick Parlay\n+551\nCash out ®\npo AAR EAR\nCIN Bengals @ IND Colts * Sat 4:30 PM\nSER te wes TY LN\nIND Colts | Moneyline\nSom SUI hp fa AE Nile eS UL\nCLE Browns @ BAL Ravens * Sun 1:00 PM\nBAL Ravens | Moneyline\n+$1\n+$5\n0\nEnter Wager Amount\n$20.00 pays $130.29'], now);
assert.deepEqual([b.stake, b.odds, b.count, b.nBets, dkLegs(b)], [null, 551, 2, 1, ['ml|IND Colts||CIN Bengals|IND Colts|26', 'ml|BAL Ravens||CLE Browns|BAL Ravens|27']]);
b = parseSlip(['& Receipt 1 of 1 Bets Placed\nBet Placed\n2 Pick Parlay cashout 0) +551\nIND Colts\nMoneyline\nBAL Ravens\nMoneyline\nCLE Browns @ BAL Ravens ¢ Sun 1:00 PM\nWager Amount: $0.25\nTotal Payout: $1.62\nDec 24, 2026, 7:55:15 AM DK111111111111111111\nKeep Picks\nin Betslip',
  '& Receipt\n1 of 1 Bets Placed\nBet Placed\n2 Pick Parlay\nCash out ®\n+551\nIND Colts\nMoneyline\nALA ad\nCIN Bengals @ IND Colts » Sat 4:30 PM\nLeigh gill) 1g A ALS A noha Ath\nBAL Ravens\nMoneyline\npod Sh ALARA Gl sap ER in AACA LJ 4 SLES ES AER)\nCLE Browns @ BAL Ravens ¢ Sun 1:00 PM\nWager Amount:\n$0.25\nTotal Payout:\n$1.62\nDec 24, 2026, 7:55:15 AM DK111111111111111111\nKeep Picks\nin Betslip'], now);
assert.deepEqual([b.stake, b.odds, b.count, b.ref, dkLegs(b)], [0.25, 551, 2, 'DK111111111111111111', ['ml|IND Colts||CIN Bengals|IND Colts|26', 'ml|BAL Ravens||CLE Browns|BAL Ravens|27']]);
const act = 'My Activity\nBets Trades Pick\'Em Horse Bets Betting Groups\n> Cash Out Live Settl\n2 Pick Parlay | +551 Open\nIND Colts, BAL Ravens\nWager: $0.25 | To Pay: $1.62\nCash Out $0.25 (\nov IND Colts 220\nMoneyline\n{@ CIN Sat 4:30 PM IND ©\n-155\nBAL Ravens\nO )\nMoneyline\n@ CLE Sun 1:00 PM BAL ==\n< Share @ Track on Lock... Hide Legs ~\nBet Bet ID: DK111111111111111111 Placed: Dec 24, 2026, 7:55:15 AM\nJ Pittsburgh | +45600 +56250 Open\nACC Regular Season Conference Winner 2026-27\nHome Live My Activity Casino Rewards';
const act2 = 'My Activity\nBets Trades Pick\'Em Horse Bets\nBetting Groups\n2 Pick Parlay | +551\nOpen\nIND Colts, BAL Ravens\nWager: $0.25 | To Pay: $1.62\nIND Colts\n+296\nco U\nMoneyline\n3\nCIN\nSat 4:30 PM\nIND ©\nBAL Ravens\nS155)\nOo =\nMoneyline\n& CLE\nSun 1:00 PM\nBAL ==\n< Share\nHide Legs ~\nBet\nBet ID: DK111111111111111111\nPlaced: Dec 24, 2026, 7:55:15 AM\nPittsburgh | +45600 +56250\nOpen\nACC Regular Season Conference Winner 2026-27';
const open = ['ml|IND Colts|296|CIN|IND Colts|26', 'ml|BAL Ravens|-155|CLE|BAL Ravens|27'];
b = parseSlip([act, act2], now);
assert.deepEqual([b.stake, b.odds, b.count, b.nBets, b.warn, dkLegs(b)], [0.25, 551, 2, 1, [], open]);
assert.deepEqual(dkLegs(parseSlip([act], now)), open); // the Colts price worked out from the other two
assert.ok(teamScore('WAS', { full: 'Washington Commanders', name: 'Commanders', abbr: 'WSH' }) && !teamScore('WAS', { full: 'Dallas Cowboys', name: 'Cowboys', abbr: 'DAL' }));
// Real OCR output from FanDuel: a hockey goal scorer, slip open and then closed over the odds board. The boost isn't used.
b = parseSlip(['1Th36m @&\nBetsli\n(1] P Close\nBALANCE: $10.00\n© £1 Jake Guentzel +155\n=D ANYTIME GOAL SCORER CASH OUT\nTampa Bay Lightning @ Florida Panthers SAT 6:10PM ET\n@ 25% Profit Boost 2 available ®\n7 VALID ON ANY SPORT/EVEN... 12/29/26\nWAGER TO WIN\nlll Remove all selections\nALWAYS ACCEPT ODDS MOVEMENTS (7) A'], now);
assert.deepEqual([b.odds, b.boosted, b.stake, dkLegs(b)], [155, undefined, null, ['prop|Jake Guentzel|155|Tampa Bay Lightning|Florida Panthers|26']]);
assert.equal(statFor('hockey', b.legs[0]).stat, 'goal');
b = parseSlip(['1h 36m\nPlayer Goals Close\nFIRST ANYTIME\n[PN Sam Reinhart +1000 +1100\n[550 Jake Guentzel +1000 +155 +1000\n=D\n[357 Brandon Hagel +1100 +180 +1300\n© Betsiip $10 wins $1550\n£3 Jake Guentzel +155\n=D ANYTIME GOAL SCORER CASH OUT\n@ 25% Profit Boost 2 available ®\n7 VALID ON ANY SPORT/EVENT, -2... 12/29/26\nWAGER\n$\nALWAYS ACCEPT ODDS MOVEMENTS (7) 1]',
  '1h 36m\nPlayer Goals\nClose\nFIRST\nANYTIME\n$10 wins $15.50\n4\n(1] Betslip\nJake Guentzel\n+155\n7) ANYTIME GOAL SCORER\nCASH OUT'], now);
assert.deepEqual([b.odds, b.boosted, b.stake, dkLegs(b)], [155, undefined, null, ['prop|Jake Guentzel|155|||']]);
// Real OCR output from FanDuel: an 8-leg slip over overlapping screenshots, given out of order.
const foot = '8 leg Parlay CASH OUT v +141886\n@ 25% Profit Boost 2 available ©\n7 VALID ON ANY SPORT/EVENT, -2... 12/29/26\nFull Game Bet Protection ®\n3% PREMIUM APPLIES\nWAGER TO WIN\n$10 $14,188.67\nRound Robins >\nALWAYS ACCEPT ODDS MOVEMENTS (7) A\nAccept and place bet\nTO WIN: $14,188.67';
const shot1 = ['(5) Betslip\nBALANCE: $10.00\nJake Guentzel\neG a ANYTIME GOAL SCORER\nTampa Bay Lightning @ Florida Pant...\nTank Bigsby\n©)  ) 1ST TOUCHDOWN SCORER\nHouston Texans @ Philadelphia Eagles\nSimon Holmstrom\n(© ANYTIME GOAL SCORER\nNew York Islanders @ Boston Bruins\nTage Thompson\n(© ANYTIME GOAL SCORER\nNew Jersey Devils @ Buffalo Sabres\n8 leg Parlay CASH OUT\nClose\n+155\nCASH OUT\nSAT 6:10PM ET\n+650\nCASH OUT\n8:15PM ET\n+230\nCASH OUT\nSAT 7:07PM ET\n+120\nCASH OUT\nSAT 7:08PM ET\nv +141886\nWAGER TO WIN\n$10 $14,188.67',
  'J\n9:28\n12m\nBetslip\nClose\n0\nBALANCE: $10.00\nJake Guentzel\n+155\nANYTIME GOAL SCORER\nCASH OUT\n¥\nTampa Bay Lightning @ Florida Pant...\nSAT 6:10PM ET\n+650\nTank Bigsby\n1ST TOUCHDOWN SCORER\nCASH OUT\nS)\nHouston Texans @ Philadelphia Eagles\n8:15PM ET\n+230\nSimon Holmstrom\nCASH OUT\n(© ANYTIME GOAL SCORER\nNew York Islanders @ Boston Bruins\nSAT 7:07PM ET\nTage Thompson\n+120\nCASH OUT\n(© ANYTIME GOAL SCORER\nSAT 7:08PM ET\nNew Jersey Devils @ Buffalo Sabres\nv +141886\n8 leg Parlay CASH OUT\nWAGER\nTO WIN\n$10\n$14,188.67'];
const shot2 = ['Betsli\n8] P Close\nBALANCE: $10.00\nTage Thompson +120\n©) ANYTIME GOAL SCORER CASH OUT\nNew Jersey Devils @ Buffalo Sabres SAT 7:08PM ET\nCole Caufield +125\n© = ANYTIME GOAL SCORER CASH OUT\nToronto Maple Leafs @ Montreal Ca... SAT 7:09PM ET\nJalen Brunson © +140\n© Q | 3+ THREES CASH OUT\n‘ San Antonio Spurs @ New York Kni... FRI 12:00PM ET\nJayson Tatum @ -180\ne . 3+ THREES CASH OUT\n4 Miami Heat @ Boston Celtics FRI 2:30PM ET\n' + foot];
const shot3 = ['Betsli\n8] P Close\nBALANCE: $10.00\nSan Antonio Spurs @ New York Knit... FRI 1Z:0UFNM EI\nJayson Tatum @ -180\ne , 3+ THREES CASH OUT\nNy Miami Heat @ Boston Celtics FRI 2:30PM ET\nJaylen Brown @ -460\n©) 8 1+ THREES CASH OUT\n76 Philadelphia 76ers @ Los Angeles L... FRI 5:00PM ET\nStraight Bets (i) v\n' + foot];
b = parseFd([shot2, shot3, shot1], now);
assert.deepEqual([b.stake, b.odds, b.count], [10, 141886, 8]);
assert.deepEqual(b.legs.map(l => [l.sel, l.odds, l.game.b, l.game.date?.getDate()].join('|')).sort(), ['Cole Caufield|125|Montreal Ca|26', 'Jake Guentzel|155|Florida Pant|26',
  'Jalen Brunson|140|New York Kni|25', 'Jaylen Brown|-460|Los Angeles L|25', 'Jayson Tatum|-180|Boston Celtics|25', 'Simon Holmstrom|230|Boston Bruins|26', 'Tage Thompson|120|Buffalo Sabres|26', 'Tank Bigsby|650|Philadelphia Eagles|']);
assert.equal(statFor('football', b.legs.find(l => /Tank/.test(l.sel))).stat, 'firsttd'); // not the same as anytime
assert.equal(statFor('hockey', { sel: 'Jake Guentzel', market: 'First Goal Scorer' }).stat, 'firstgoal');
for (const m of ['Last TD Scorer', '1st Team TD Scorer', '1st Half First TD Scorer']) assert.equal(statFor('football', { sel: 'A B', market: m }), null);
assert.ok(teamScore('Los Angeles L', { full: 'Los Angeles Lakers', name: 'Lakers', abbr: 'LAL' }) && !teamScore('Los Angeles L', { full: 'LA Clippers', name: 'Clippers', abbr: 'LAC' }));
// Real OCR output from DraftKings: a same-game slip over the betting page, with a leftover payout on the button.
b = parseSlip(["2h 55m | EE»\n& NFL v w jol\n(eens) ® Feed Christmas Specials 4\nGame Lines TD Scorers Player Props Player S\nTD Exotics Either Anytime TD\n2)? HOU Texans PHI Eagles /Z&/\nBet Slip\nClear All\nWw $0.00 o\nSame Game Parlay Singles\n2 Pick Parlay +1200\nHQU Texans @ PHI Eagles_» Today 8:15 PM Cash out (©\n220+ | C.J. Stroud Passing Yards\nNico Collins | First TD Scorer\n+ Add Picks Turn to SGPx\n5H View Rewards\n©) Upgrade to Full Game Bet Protection © aR\n3% fee added to your wager\nPlace Bet $1.00\nTotal Payout: $1.94",
  "9:50\nGy ore\nGame Lines TD Scorers Player Props Player S\nEither Anytime TD\nTD Exotics\nHOU Texans\nPHI Eagles #&\nBet Slip\nClear All\nSame Game Parlay Singles\n2 Pick Parlay\n+1200\nsare LatliS A LLC =\nHOU Texans @ PHI Eagles_e Today 8:15 PM\neR. SMS) Pele TINE\nCash out ®\n220+ | C.J. Stroud Passing Yards\nNico Collins | First TD Scorer\n+ Add Picks\nTurn to SGPx\nPlace Bet $1.00\nTotal Payout: $1.94"], now);
assert.deepEqual([b.stake, b.odds, b.count, b.legs.map(l => [l.sel, l.market, l.line, statFor('football', l).stat, l.game.date.getDate()].join('|'))],
  [null, 1200, 2, ['C.J. Stroud 220+|Passing Yards|219.5|passyds|23', 'Nico Collins|First TD Scorer||firsttd|23']]);
console.log('ok');
