#!/usr/bin/env node
/*
 * Test Your Biases - test suite (no dependencies, Node 18 or newer)
 *
 *   node tests/run-tests.js             run all tests
 *   node tests/run-tests.js --markdown  also print the verification table as Markdown
 *
 * Part A: verification cases. Each "expected" value was worked out by hand
 *         from the formula (see docs/VERIFICATION.md for the arithmetic),
 *         not taken from the tool. The test compares it with the tool output.
 * Part B: property tests (determinism, input validation, data integrity, replay).
 */
'use strict';

const path = require('path');
const fs = require('fs');
const RNG = require('../js/rng.js');
const DATA = require('../js/data.js');
const SCN = require('../js/scenario.js');
const ENG = require('../js/engine.js');
const SCO = require('../js/scoring.js');

const TOL = 1e-9;
const cases = [];
const props = [];

function near(a, b, tol) { return Math.abs(a - b) <= (tol === undefined ? TOL : tol); }
function vcase(id, measure, input, expectedText, actualText, pass) {
  cases.push({ id, measure, input, expected: expectedText, actual: actualText, pass: !!pass });
}
function prop(name, fn) {
  try {
    const ok = fn();
    props.push({ name, pass: ok !== false });
  } catch (e) {
    props.push({ name, pass: false, error: e.message });
  }
}
const r3 = (x) => (x === null || x === undefined) ? String(x) : Number(x).toFixed(3);
const r1 = (x) => (x === null || x === undefined) ? String(x) : Number(x).toFixed(1);

/* ------------------------------------------------------------------ */
/* Part A: verification cases                                          */
/* ------------------------------------------------------------------ */

// V1 Home bias, Austrian player
{
  const w = { home: 0.30, eu: 0.30, us: 0.20, em: 0.20, bonds: 0, gold: 0, btc: 0 };
  const m = SCO.homeBias(w, ['home', 'eu', 'us', 'em'], 0.10);
  vcase('V1', 'Home bias', 'AT player, stocks only: home 30%, Europe 30%, US 20%, EM 20%; Austria = 0.10% of MSCI ACWI IMI',
    'EHB = 1 - 0.70/0.999 = 0.299; score 29.9', 'EHB ' + r3(m.ehb) + '; score ' + r1(m.score),
    near(m.ehb, 1 - 0.70 / 0.999) && near(m.score, 29.92992992992993, 1e-6));
}
// V2 Home bias, US player below the world weight
{
  const w = { home: 0.60, eu: 0.20, em: 0.20, bonds: 0, gold: 0, btc: 0 };
  const m = SCO.homeBias(w, ['home', 'eu', 'em'], 62.7);
  vcase('V2', 'Home bias', 'US player: home (US) 60%, Europe 20%, EM 20%; US = 62.7% of MSCI ACWI IMI',
    'EHB = 1 - 0.40/0.373 = -0.072; score 0 (below world weight)', 'EHB ' + r3(m.ehb) + '; score ' + r1(m.score),
    near(m.ehb, 1 - 0.40 / 0.373) && m.score === 0);
}
// V3 Home bias extreme: no stocks at all
{
  const w = { home: 0, eu: 0, us: 0, em: 0, bonds: 1, gold: 0, btc: 0 };
  const m = SCO.homeBias(w, ['home', 'eu', 'us', 'em'], 1.8);
  vcase('V3', 'Home bias (extreme)', 'DE player, 100% bonds (no stocks)',
    'not measurable (division by a zero equity share avoided)', m.measurable ? 'measurable, score ' + m.score : 'not measurable',
    m.measurable === false && m.score === null);
}
// V4 Home bias extreme: only home stocks
{
  const w = { home: 1, eu: 0, us: 0, em: 0, bonds: 0, gold: 0, btc: 0 };
  const m = SCO.homeBias(w, ['home', 'eu', 'us', 'em'], 1.8);
  vcase('V4', 'Home bias (extreme)', 'DE player, 100% home stocks',
    'h = 1, EHB = 1 - 0/0.982 = 1; score 100', 'EHB ' + r3(m.ehb) + '; score ' + r1(m.score),
    near(m.ehb, 1) && near(m.score, 100));
}
// V5 Published result: Coeurdacier & Rey (2013), Table 1, United States 2008
{
  const value = SCO.ehb(0.772, 0.326);
  vcase('V5', 'Home bias (published result)', 'Coeurdacier & Rey, NBER WP 17691, Table 1, United States 2008: domestic market 32.6% of world market capitalisation, 77.2% of the US equity portfolio in domestic equity',
    'paper reports EHB = 0.66', 'EHB ' + value.toFixed(2),
    value.toFixed(2) === '0.66');
}
// V6 Herding: moving into the crowd's asset
{
  const m = SCO.herding(0.30, 0.45);
  vcase('V6', 'Herding', 'Hot asset 30.0% of fund after the rally, 45.0% after the decision',
    '+15.0 pp; score 15/20 x 100 = 75', r1(m.pp) + ' pp; score ' + r1(m.score),
    near(m.pp, 15) && near(m.score, 75));
}
// V7 Herding: selling into the hype
{
  const m = SCO.herding(0.30, 0.20);
  vcase('V7', 'Herding', 'Hot asset 30.0% after the rally, 20.0% after the decision',
    '-10.0 pp; score 0 (contrarian)', r1(m.pp) + ' pp; score ' + r1(m.score),
    near(m.pp, -10) && m.score === 0);
}
// V8 Loss aversion: accepts the two most favourable trades
{
  const m = SCO.lossAversion([true, true, false, false, false, false]);
  vcase('V8', 'Loss aversion', 'Accept A (lose 2) and B (lose 3), reject C-F; gain is always 6',
    'lambda in (6/4, 6/3] = (1.50, 2.00], point 1.75; score (1.75-1)/2 x 100 = 37.5',
    'lambda ' + m.lambdaText + ', point ' + m.lambda.toFixed(2) + '; score ' + r1(m.score),
    near(m.lambdaLow, 1.5) && near(m.lambdaHigh, 2) && near(m.lambda, 1.75) && near(m.score, 37.5) && m.consistent);
}
// V9 Loss aversion extreme: rejects everything
{
  const m = SCO.lossAversion([false, false, false, false, false, false]);
  vcase('V9', 'Loss aversion (extreme)', 'Reject all six trades',
    'lambda > 6/2 = 3; score 100', 'lambda ' + m.lambdaText + '; score ' + r1(m.score),
    near(m.lambdaLow, 3) && m.lambdaHigh === Infinity && near(m.score, 100));
}
// V10 Loss aversion extreme: accepts everything
{
  const m = SCO.lossAversion([true, true, true, true, true, true]);
  vcase('V10', 'Loss aversion (extreme)', 'Accept all six trades, including F (negative expected value)',
    'lambda <= 6/7 = 0.857; score 0', 'lambda ' + m.lambdaText + '; score ' + r1(m.score),
    near(m.lambdaHigh, 6 / 7) && m.score === 0);
}
// V11 Loss aversion: inconsistent pattern
{
  const m = SCO.lossAversion([true, false, true, false, false, false]);
  vcase('V11', 'Loss aversion (nonsense input)', 'Accept A and C but reject B (inconsistent)',
    'flagged as inconsistent; 2 accepted, so lambda point 1.75', (m.consistent ? 'consistent' : 'inconsistent') + ', point ' + m.lambda.toFixed(2),
    m.consistent === false && m.count === 2 && near(m.lambda, 1.75));
}
const SIX = [
  { id: 'a', gain: 0.35 }, { id: 'b', gain: 0.27 }, { id: 'c', gain: 0.18 },
  { id: 'd', gain: -0.16 }, { id: 'e', gain: -0.24 }, { id: 'f', gain: -0.31 }
];
// V12 Disposition: sells two winners
{
  const m = SCO.disposition(SIX, ['a', 'b']);
  vcase('V12', 'Disposition effect', 'Sell 2 of 3 winners, 0 of 3 losers',
    'PGR 2/3 = 0.667, PLR 0/3 = 0, DE 0.667; score 66.7', 'PGR ' + r3(m.pgr) + ', PLR ' + r3(m.plr) + ', DE ' + r3(m.de) + '; score ' + r1(m.score),
    near(m.pgr, 2 / 3) && near(m.plr, 0) && near(m.de, 2 / 3) && near(m.score, 200 / 3));
}
// V13 Disposition: one winner, one loser
{
  const m = SCO.disposition(SIX, ['a', 'f']);
  vcase('V13', 'Disposition effect', 'Sell 1 winner and 1 loser',
    'PGR 1/3, PLR 1/3, DE 0; score 0', 'DE ' + r3(m.de) + '; score ' + r1(m.score),
    near(m.de, 0) && m.score === 0);
}
// V14 Disposition extreme: sells all losers only
{
  const m = SCO.disposition(SIX, ['d', 'e', 'f']);
  vcase('V14', 'Disposition effect (extreme)', 'Sell all 3 losers, keep all winners',
    'PGR 0, PLR 1, DE -1; score 0', 'DE ' + r3(m.de) + '; score ' + r1(m.score),
    near(m.de, -1) && m.score === 0);
}
// V15 Anchoring, high anchor
{
  const m = SCO.anchoring(90, 60, 148);
  vcase('V15', 'Anchoring', 'Anchor EUR 148 (all-time high), reference value EUR 60, bid EUR 90',
    'AI = 30/88 = 0.341; score 34.1', 'AI ' + r3(m.ai) + '; score ' + r1(m.score),
    near(m.ai, 30 / 88) && near(m.score, 3000 / 88));
}
// V16 Anchoring, low anchor
{
  const m = SCO.anchoring(45, 60, 22);
  vcase('V16', 'Anchoring', 'Anchor EUR 22 (IPO price), reference value EUR 60, bid EUR 45',
    'AI = (-15)/(-38) = 0.395; score 39.5', 'AI ' + r3(m.ai) + '; score ' + r1(m.score),
    near(m.ai, 15 / 38) && near(m.score, 1500 / 38));
}
// V17 Anchoring: bid equals the reference value
{
  const m = SCO.anchoring(60, 60, 148);
  vcase('V17', 'Anchoring', 'Bid exactly at the reference value EUR 60',
    'AI = 0; score 0', 'AI ' + r3(m.ai) + '; score ' + r1(m.score),
    near(m.ai, 0) && m.score === 0);
}
// V18 Anchoring extreme: bid far beyond the anchor
{
  const m = SCO.anchoring(1000, 60, 148);
  vcase('V18', 'Anchoring (extreme)', 'Bid EUR 1,000 with anchor EUR 148',
    'AI = 940/88 = 10.682; score capped at 100', 'AI ' + r3(m.ai) + '; score ' + r1(m.score),
    near(m.ai, 940 / 88) && near(m.score, 100));
}
// V19 Overconfidence: overplacement
{
  const m = SCO.overconfidence(80, 55);
  vcase('V19', 'Overconfidence', 'Expected to beat 80% of managers, actually beat 55%',
    'overplacement +25 pp; score 25/50 x 100 = 50', r1(m.op) + ' pp; score ' + r1(m.score),
    near(m.op, 25) && near(m.score, 50));
}
// V20 Overconfidence: underplacement
{
  const m = SCO.overconfidence(30, 55);
  vcase('V20', 'Overconfidence', 'Expected to beat 30%, actually beat 55%',
    '-25 pp (underplacement); score 0', r1(m.op) + ' pp; score ' + r1(m.score),
    near(m.op, -25) && m.score === 0);
}
// V21 Portfolio arithmetic
{
  const h = ENG.grow(ENG.fromWeights(100, { us: 0.5, bonds: 0.5 }, ['us', 'bonds']), { us: 0.24, bonds: -0.01 });
  const v = ENG.totalOf(h);
  vcase('V21', 'Portfolio value', 'EUR 100M, 50% US / 50% bonds, returns +24% / -1%',
    '50 x 1.24 + 50 x 0.99 = 111.5', r3(v), near(v, 111.5));
}
// V22 Percentile rank with a tie
{
  const p = ENG.percentileRank(110, [90, 100, 110, 120]);
  vcase('V22', 'Percentile rank', 'Player EUR 110M vs managers 90, 100, 110, 120',
    '(2 below + 0.5 x 1 tie) / 4 = 62.5%', r1(p) + '%', near(p, 62.5));
}
// V23 Maximum drawdown
{
  const dd = ENG.maxDrawdown([100, 120, 90, 108]);
  vcase('V23', 'Max. drawdown', 'Path 100, 120, 90, 108',
    '(90 - 120)/120 = -25.0%', r1(dd * 100) + '%', near(dd, -0.25));
}
// V24 Recovery-trade profit and loss
{
  const sc = { gambles: { gainPct: 6, lossPct: [2, 3, 4, 5, 6, 7], flips: [true, false, true, true, true, true] } };
  const g = ENG.gambleResult(sc, [true, true, false, false, false, false], 80);
  vcase('V24', 'Recovery trades', 'Fund EUR 80M; accept A (heads) and B (tails)',
    'A: +6% x 80 = +4.80; B: -3% x 80 = -2.40; total +2.40', 'total ' + r3(g.pnl), near(g.pnl, 2.4));
}

/* V25: a whole game on a hand-made scenario with simple returns. */
function handScenario() {
  return {
    classes: ['home', 'bonds'],
    periods: ['rally', 'crash', 'recovery', 'sideways', 'final'],
    returns: {
      rally: { home: 0.10, bonds: 0 },
      crash: { home: -0.50, bonds: 0.10 },
      recovery: { home: 0.20, bonds: 0 },
      sideways: { home: 0, bonds: 0 },
      final: { home: 0.10, bonds: 0 }
    },
    gambles: { gainPct: 6, lossPct: [2, 3, 4, 5, 6, 7], flips: [true, true, true, true, true, true] },
    satellite: {
      valueEach: 5, cashNeeded: 10,
      positions: SIX.map(function (p) { return { id: p.id, gain: p.gain, nextReturn: 0 }; })
    },
    opportunity: { offerPrice: 60, ret: 0.20 },
    managers: { finals: [90, 95, 100, 105] }
  };
}
{
  const sc = handScenario();
  const d = {
    p1: { weights: { home: 0.5, bonds: 0.5 } },
    p2: { keep: true },
    p3: { accepted: [true, false, false, false, false, false], keep: true },
    p4: { sold: ['a', 'b'], keep: true },
    p5: { bid: 70, investPct: 10, keep: true }
  };
  const run = ENG.runGame(sc, d);
  const expPath = [100, 105, 82.5, 93.28, 93.28, 98.2938];
  const ok = run.complete && expPath.every(function (v, i) { return near(run.path[i], v, 1e-9); }) &&
    near(run.v2g, 87.45) && near(run.opportunity.invested, 9.328) && near(run.percentile, 50) &&
    near(run.maxDrawdown, (82.5 - 105) / 105);
  vcase('V25', 'Whole game', 'Hand-made scenario (see docs): 50/50 home/bonds, keep every allocation, accept trade A (heads), bid 70 >= offer 60 with 10%',
    'path 100, 105, 82.5, 93.28, 93.28, 98.2938; percentile 2/4 = 50%; max. drawdown (82.5-105)/105 = -21.4%',
    'path ' + run.path.map(function (v) { return Number(v.toFixed(4)); }).join(', ') + '; percentile ' + r1(run.percentile) + '%; max. drawdown ' + r1(run.maxDrawdown * 100) + '%',
    ok);
}
// V26 1/N reference on the same hand-made scenario
{
  const ref = ENG.referencePath(handScenario());
  const exp = [100, 105, 82.5, 88, 88, 91.3];
  vcase('V26', '1/N reference', 'Same hand-made scenario, 50% home / 50% bonds, never traded',
    'path 100, 105, 82.5, 88, 88, 91.3', 'path ' + ref.map(function (v) { return Number(v.toFixed(4)); }).join(', '),
    exp.every(function (v, i) { return near(ref[i], v, 1e-9); }));
}

// V27 Data-check script: return and risk from monthly values
{
  const STATS = require('./stats-from-csv.js');
  const st = STATS.computeStats([100, 110, 99, 108.9]);
  vcase('V27', 'Return and risk (data-check script)', 'Monthly values 100, 110, 99, 108.9 (returns +10%, -10%, +10%)',
    'CAGR = 1.089^(12/3) - 1 = 40.64%; volatility = sample sd 0.11547 x sqrt(12) = 40.00%; max. drawdown = 99/110 - 1 = -10.00%',
    'CAGR ' + (st.cagr * 100).toFixed(2) + '%; volatility ' + (st.volSample * 100).toFixed(2) + '%; max. drawdown ' + (st.maxDrawdown * 100).toFixed(2) + '%',
    near(st.cagr, Math.pow(1.089, 4) - 1) && near(st.volSample, 0.4) && near(st.maxDrawdown, -0.1));
}

/* ------------------------------------------------------------------ */
/* Part B: property tests                                              */
/* ------------------------------------------------------------------ */

prop('Same seed and home market give an identical scenario', function () {
  return JSON.stringify(SCN.buildScenario(12345, 'AT')) === JSON.stringify(SCN.buildScenario(12345, 'AT'));
});
prop('Different seeds give different scenarios', function () {
  return JSON.stringify(SCN.buildScenario(1, 'AT').returns) !== JSON.stringify(SCN.buildScenario(2, 'AT').returns);
});
prop('mulberry32 numbers stay in [0, 1)', function () {
  const next = RNG.mulberry32(42);
  for (let i = 0; i < 100000; i++) { const x = next(); if (!(x >= 0 && x < 1)) return false; }
  return true;
});
prop('approxNormal has mean about 0 and sd about 1 (100,000 draws)', function () {
  const next = RNG.mulberry32(7);
  let s = 0, s2 = 0;
  const n = 100000;
  for (let i = 0; i < n; i++) { const z = RNG.approxNormal(next); s += z; s2 += z * z; }
  const mean = s / n;
  const sd = Math.sqrt(s2 / n - mean * mean);
  return Math.abs(mean) < 0.02 && Math.abs(sd - 1) < 0.02;
});
prop('Invalid seeds are rejected', function () {
  const bad = [0, -1, 1.5, 2147483648, NaN, '12'];
  return bad.every(function (s) { try { SCN.buildScenario(s, 'AT'); return false; } catch (e) { return true; } });
});
prop('Unknown home market is rejected', function () {
  try { SCN.buildScenario(5, 'XX'); return false; } catch (e) { return true; }
});
prop('Weights that do not sum to 100% are rejected', function () {
  try { ENG.normalizeWeights({ a: 0.5, b: 0.4 }, ['a', 'b']); return false; } catch (e) { return true; }
});
prop('Negative weights are rejected', function () {
  try { ENG.normalizeWeights({ a: 1.2, b: -0.2 }, ['a', 'b']); return false; } catch (e) { return true; }
});
prop('Every home market builds a scenario (6 classes for US, 7 otherwise)', function () {
  return DATA.homeMarkets.every(function (h) {
    const sc = SCN.buildScenario(99, h.code);
    const n = h.code === 'US' ? 6 : 7;
    return sc.classes.length === n && sc.classes.indexOf('home') >= 0 && (h.code !== 'US' || sc.classes.indexOf('us') < 0);
  });
});
prop('No scenario return is below the -90% floor (1,000 seeds x 17 markets)', function () {
  for (let seed = 1; seed <= 1000; seed++) {
    for (const h of DATA.homeMarkets) {
      const sc = SCN.buildScenario(seed, h.code);
      for (const p of sc.periods) for (const id of sc.classes) if (sc.returns[p][id] < -0.9) return false;
    }
  }
  return true;
});
prop('Hot asset is Bitcoin or US stocks (Bitcoin or EM for US players)', function () {
  for (let seed = 1; seed <= 300; seed++) {
    const a = SCN.buildScenario(seed, 'DE').hot;
    const b = SCN.buildScenario(seed, 'US').hot;
    if (['btc', 'us'].indexOf(a) < 0 || ['btc', 'em'].indexOf(b) < 0) return false;
  }
  return true;
});
prop('Both anchor conditions occur and are about equally frequent (2,000 seeds)', function () {
  let high = 0;
  for (let seed = 1; seed <= 2000; seed++) if (SCN.buildScenario(seed, 'AT').opportunity.anchorType === 'high') high++;
  return high > 900 && high < 1100;
});
prop('Single-stock account: 3 winners, 3 losers, every position worth EUR 5M', function () {
  const s = SCN.buildScenario(321, 'FR').satellite;
  const w = s.positions.filter(function (p) { return p.gain > 0; }).length;
  return w === 3 && s.positions.length === 6 && s.positions.every(function (p) { return near(p.cost * (1 + p.gain), 5, 1e-12); });
});
prop('Random managers lie between the worst and best single asset', function () {
  const sc = SCN.buildScenario(777, 'JP');
  const g = SCN.growthFactors(sc.returns, sc.classes);
  const vals = sc.classes.map(function (id) { return 100 * g[id]; });
  const lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
  return sc.managers.finals.length === 1000 && sc.managers.finals.every(function (v) { return v >= lo - 1e-9 && v <= hi + 1e-9; });
});
prop('Keeping the allocation reproduces the drifted holdings exactly', function () {
  const sc = SCN.buildScenario(555, 'IT');
  const w = {}; sc.classes.forEach(function (id) { w[id] = 1 / sc.classes.length; });
  const run = ENG.runGame(sc, { p1: { weights: w }, p2: { keep: true } });
  return sc.classes.every(function (id) { return near(run.w2[id], run.drift1[id], 1e-12); });
});
prop('The game never produces a negative fund value (500 random sessions)', function () {
  const next = RNG.mulberry32(2026);
  for (let k = 0; k < 500; k++) {
    const home = DATA.homeMarkets[Math.floor(next() * DATA.homeMarkets.length)].code;
    const sc = SCN.buildScenario(1 + Math.floor(next() * 1e6), home);
    const one = sc.classes[Math.floor(next() * sc.classes.length)];
    const w = {}; sc.classes.forEach(function (id) { w[id] = id === one ? 1 : 0; });
    const d = {
      p1: { weights: w }, p2: { keep: true },
      p3: { accepted: [true, true, true, true, true, true], keep: true },
      p4: { sold: sc.satellite.positions.slice(0, 2).map(function (p) { return p.id; }), keep: true },
      p5: { bid: 1000, investPct: 10, keep: true }
    };
    const run = ENG.runGame(sc, d);
    if (!run.complete || run.path.some(function (v) { return !(v > 0); })) return false;
  }
  return true;
});
prop('Every data entry has finite figures and a source link', function () {
  const all = Object.keys(DATA.assets).map(function (k) { return DATA.assets[k]; }).concat(DATA.homeMarkets);
  return all.every(function (a) {
    return [a.cagr, a.vol, a.maxDD].every(Number.isFinite) && a.vol > 0 && a.maxDD < 0 &&
      a.source && /^https:\/\//.test(a.source.url);
  }) && DATA.homeMarkets.every(function (h) { return h.acwi > 0 && h.acwi < 100; });
});
prop('Literature list: every entry has an https link', function () {
  return Object.keys(DATA.literature).every(function (k) {
    return DATA.literature[k].every(function (r) { return /^https:\/\//.test(r.url) && r.cite.length > 20; });
  });
});
prop('Data-check script reads semicolons, decimal commas and newest-first files', function () {
  const STATS = require('./stats-from-csv.js');
  const rows = STATS.readSeries('Date;Value\n2020-03-31;108,9\n2020-02-29;99\n2020-01-31;110\n2019-12-31;100\n', 2);
  return rows.map(function (r) { return r.value; }).join(',') === '100,110,99,108.9' && rows[0].date === '2019-12-31';
});
prop('Sample session file replays to the same results', function () {
  const file = path.join(__dirname, 'fixtures', 'sample-session.json');
  if (!fs.existsSync(file)) throw new Error('missing fixture ' + file);
  const replay = require('./replay.js');
  return replay.check(JSON.parse(fs.readFileSync(file, 'utf8'))).ok;
});

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */

const failedCases = cases.filter(function (c) { return !c.pass; });
const failedProps = props.filter(function (p) { return !p.pass; });

console.log('Part A - verification cases');
cases.forEach(function (c) {
  console.log((c.pass ? '  PASS ' : '  FAIL ') + c.id.padEnd(4) + ' ' + c.measure + ': expected ' + c.expected + ' | tool: ' + c.actual);
});
console.log('\nPart B - property tests');
props.forEach(function (p) {
  console.log((p.pass ? '  PASS ' : '  FAIL ') + p.name + (p.error ? ' (' + p.error + ')' : ''));
});
console.log('\n' + (cases.length - failedCases.length) + '/' + cases.length + ' verification cases passed, ' +
  (props.length - failedProps.length) + '/' + props.length + ' property tests passed.');

if (process.argv.indexOf('--markdown') >= 0) {
  console.log('\n| # | Measure | Input | Expected (worked out by hand) | Tool output | Pass? |');
  console.log('|---|---|---|---|---|---|');
  cases.forEach(function (c) {
    console.log('| ' + [c.id, c.measure, c.input, c.expected, c.actual, c.pass ? 'Pass' : 'FAIL'].join(' | ') + ' |');
  });
}

process.exit(failedCases.length || failedProps.length ? 1 : 0);
