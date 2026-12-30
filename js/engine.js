/*
 * Test Your Biases - portfolio engine
 *
 * Pure functions: given a scenario and the player's decisions, runGame()
 * computes every portfolio value of the game. No randomness happens here:
 * all random numbers were already fixed by the scenario seed.
 *
 * Mechanics (all amounts in EUR million):
 *   - The fund starts with 100.
 *   - After each decision, the returns of the following period are applied
 *     to every holding: value_new = value_old * (1 + return).
 *   - Changing the allocation costs nothing (no fees, no taxes, no spreads).
 *   - Recovery-trade profits and losses (phase 3) change the fund value
 *     before the new allocation is applied.
 *   - The re-listing investment (phase 5) is taken from the fund and its
 *     value after the final year is added back.
 *   - The single-stock mandate (phase 4) is a separate client account and
 *     is not part of the fund value.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./scenario.js'));
  } else {
    root.TYB = root.TYB || {};
    root.TYB.engine = factory(root.TYB.scenario);
  }
})(typeof self !== 'undefined' ? self : this, function (SCN) {
  'use strict';

  var START_VALUE = 100;

  function totalOf(h) {
    var t = 0;
    Object.keys(h).forEach(function (id) { t += h[id]; });
    return t;
  }

  function weightsOf(h) {
    var t = totalOf(h);
    var w = {};
    Object.keys(h).forEach(function (id) { w[id] = t > 0 ? h[id] / t : 0; });
    return w;
  }

  /* Checks a weight object (fractions) and returns a normalised copy. */
  function normalizeWeights(weights, classes) {
    var sum = 0;
    classes.forEach(function (id) {
      var x = weights[id] || 0;
      if (typeof x !== 'number' || !isFinite(x) || x < 0) {
        throw new Error('Invalid weight for ' + id + ': ' + x);
      }
      sum += x;
    });
    if (Math.abs(sum - 1) > 1e-6) throw new Error('Weights must sum to 100%, got ' + (sum * 100) + '%');
    var w = {};
    classes.forEach(function (id) { w[id] = (weights[id] || 0) / sum; });
    return w;
  }

  function fromWeights(total, weights, classes) {
    var h = {};
    classes.forEach(function (id) { h[id] = total * (weights[id] || 0); });
    return h;
  }

  function grow(h, returns) {
    var out = {};
    Object.keys(h).forEach(function (id) { out[id] = h[id] * (1 + returns[id]); });
    return out;
  }

  /* Phase 3: six coin-flip trades, amounts in % of the current fund value. */
  function gambleResult(sc, accepted, fundValue) {
    var g = sc.gambles;
    var unit = fundValue / 100;
    var pnl = 0;
    var trades = g.lossPct.map(function (lossPct, i) {
      var acc = !!accepted[i];
      var gain = g.gainPct * unit;
      var loss = lossPct * unit;
      var tradePnl = acc ? (g.flips[i] ? gain : -loss) : 0;
      pnl += tradePnl;
      return {
        label: 'ABCDEF'.charAt(i),
        gainPct: g.gainPct, lossPct: lossPct,
        gain: gain, loss: loss,
        accepted: acc, win: g.flips[i], pnl: tradePnl
      };
    });
    return { unit: unit, trades: trades, pnl: pnl };
  }

  /* Phase 4: selling whole positions of the single-stock mandate. */
  function satelliteResult(sc, soldIds) {
    var s = sc.satellite;
    var sold = s.positions.filter(function (p) { return soldIds.indexOf(p.id) >= 0; });
    var kept = s.positions.filter(function (p) { return soldIds.indexOf(p.id) < 0; });
    var raised = sold.length * s.valueEach;
    var keptEnd = 0;
    kept.forEach(function (p) { keptEnd += s.valueEach * (1 + p.nextReturn); });
    function mean(list) {
      if (!list.length) return null;
      var t = 0;
      list.forEach(function (p) { t += p.nextReturn; });
      return t / list.length;
    }
    return {
      soldIds: sold.map(function (p) { return p.id; }),
      raised: raised,
      valid: raised >= s.cashNeeded,
      cashLeft: raised - s.cashNeeded,
      keptStart: kept.length * s.valueEach,
      keptEnd: keptEnd,
      meanNextSold: mean(sold),
      meanNextKept: mean(kept)
    };
  }

  /* Phase 5: bid for shares in the re-listing. */
  function opportunityResult(sc, bid, investPct, fundValue) {
    var o = sc.opportunity;
    var wantsShares = investPct > 0;
    var allotted = wantsShares && bid >= o.offerPrice;
    var invested = allotted ? fundValue * investPct / 100 : 0;
    return {
      bid: bid,
      investPct: investPct,
      offerPrice: o.offerPrice,
      allotted: allotted,
      invested: invested,
      valueAfter: invested * (1 + o.ret),
      ret: o.ret
    };
  }

  /* Share of values strictly below `value` (ties count half), in %. */
  function percentileRank(value, sortedValues) {
    var below = 0;
    var equal = 0;
    for (var i = 0; i < sortedValues.length; i++) {
      if (sortedValues[i] < value) below++;
      else if (sortedValues[i] === value) equal++;
    }
    return 100 * (below + 0.5 * equal) / sortedValues.length;
  }

  /* Largest fall from a peak to a later point of the path (0 or negative). */
  function maxDrawdown(path) {
    var peak = path[0];
    var mdd = 0;
    path.forEach(function (v) {
      if (v > peak) peak = v;
      var dd = (v - peak) / peak;
      if (dd < mdd) mdd = dd;
    });
    return mdd;
  }

  /* Reference strategy: equal weights in all classes (1/N), bought and held. */
  function referencePath(sc) {
    var classes = sc.classes;
    var w = {};
    classes.forEach(function (id) { w[id] = 1 / classes.length; });
    var h = fromWeights(START_VALUE, w, classes);
    var path = [START_VALUE];
    sc.periods.forEach(function (p) {
      h = grow(h, sc.returns[p]);
      path.push(totalOf(h));
    });
    return path;
  }

  function chooseWeights(decision, drift, classes) {
    if (decision.keep) return drift;
    return normalizeWeights(decision.weights, classes);
  }

  /*
   * Runs the game as far as decisions exist.
   * d = { p1: {weights}, p2: {keep, weights}, p3: {accepted, keep, weights},
   *       p4: {sold, keep, weights}, p5: {bid, investPct, keep, weights},
   *       self: {predictedPercentile, expectedValue} }
   * Weights are fractions that sum to 1.
   */
  function runGame(sc, d) {
    var classes = sc.classes;
    var R = sc.returns;
    var out = { v0: START_VALUE, complete: false, reached: 1 };
    if (!d || !d.p1) return out;

    var w1 = normalizeWeights(d.p1.weights, classes);
    out.w1 = w1;
    var h = fromWeights(START_VALUE, w1, classes);
    out.h0 = h;

    h = grow(h, R.rally);
    out.hRally = h;
    out.v1 = totalOf(h);
    out.drift1 = weightsOf(h);
    out.reached = 2;
    if (!d.p2) return out;

    out.w2 = chooseWeights(d.p2, out.drift1, classes);
    h = grow(fromWeights(out.v1, out.w2, classes), R.crash);
    out.hCrash = h;
    out.v2 = totalOf(h);
    out.drift2 = weightsOf(h);
    out.reached = 3;
    if (!d.p3) return out;

    out.gamble = gambleResult(sc, d.p3.accepted || [], out.v2);
    out.v2g = out.v2 + out.gamble.pnl;
    out.w3 = chooseWeights(d.p3, out.drift2, classes);
    h = grow(fromWeights(out.v2g, out.w3, classes), R.recovery);
    out.hRecovery = h;
    out.v3 = totalOf(h);
    out.drift3 = weightsOf(h);
    out.reached = 4;
    if (!d.p4) return out;

    out.satellite = satelliteResult(sc, d.p4.sold || []);
    out.w4 = chooseWeights(d.p4, out.drift3, classes);
    h = grow(fromWeights(out.v3, out.w4, classes), R.sideways);
    out.hSideways = h;
    out.v4 = totalOf(h);
    out.drift4 = weightsOf(h);
    out.reached = 5;
    if (!d.p5) return out;

    out.opportunity = opportunityResult(sc, d.p5.bid, d.p5.investPct, out.v4);
    out.w5 = chooseWeights(d.p5, out.drift4, classes);
    h = grow(fromWeights(out.v4 - out.opportunity.invested, out.w5, classes), R.final);
    out.hFinal = h;
    out.fundEnd = totalOf(h);
    out.v5 = out.fundEnd + out.opportunity.valueAfter;
    out.reached = 6;

    out.path = [START_VALUE, out.v1, out.v2, out.v3, out.v4, out.v5];
    out.reference = referencePath(sc);
    out.totalReturn = out.v5 / START_VALUE - 1;
    out.referenceReturn = out.reference[5] / START_VALUE - 1;
    out.maxDrawdown = maxDrawdown(out.path);
    out.referenceMaxDrawdown = maxDrawdown(out.reference);
    out.percentile = percentileRank(out.v5, sc.managers.finals);
    out.complete = true;
    return out;
  }

  return {
    START_VALUE: START_VALUE,
    totalOf: totalOf,
    weightsOf: weightsOf,
    normalizeWeights: normalizeWeights,
    fromWeights: fromWeights,
    grow: grow,
    gambleResult: gambleResult,
    satelliteResult: satelliteResult,
    opportunityResult: opportunityResult,
    percentileRank: percentileRank,
    maxDrawdown: maxDrawdown,
    referencePath: referencePath,
    runGame: runGame
  };
});
