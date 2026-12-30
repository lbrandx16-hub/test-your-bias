/*
 * Test Your Biases - decision-pattern measures
 *
 * Each function turns one decision into (a) a raw measure taken from the
 * literature and (b) a 0-100 "pattern strength" score for the chart.
 * The raw measures follow published definitions; the mapping to 0-100
 * (the *_FULL constants) is a design choice of this tool and is stated
 * openly in the README and on the results screen.
 *
 * A score describes what a player did in one session. It is not a diagnosis
 * and it does not say why the player decided that way.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TYB = root.TYB || {};
    root.TYB.scoring = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var HERD_FULL_PP = 20;      // +20 percentage points into the crowd's asset = score 100
  var LA_GAIN = 6;            // lottery gain (Gaechter et al., 2022)
  var LA_LOSSES = [2, 3, 4, 5, 6, 7];
  var LA_FULL_LAMBDA = 3;     // lambda of 3 or more = score 100 (lambda 1 = score 0)
  var OC_FULL_PP = 50;        // overplacement of 50 percentile points = score 100

  function clamp01(x) { return Math.max(0, Math.min(1, x)); }

  /* Equity home bias, Coeurdacier & Rey (2013), equation (1):
     EHB = 1 - (share of foreign equities in the portfolio)
             / (share of foreign equities in the world market portfolio)
     h = home share of the player's equities, m = home share of the world market. */
  function ehb(h, m) {
    return 1 - (1 - h) / (1 - m);
  }

  function homeBias(weights, equityClasses, acwiPct) {
    var eq = 0;
    equityClasses.forEach(function (id) { eq += weights[id] || 0; });
    var m = acwiPct / 100;
    if (eq <= 0) {
      return { key: 'homeBias', measurable: false, score: null, equityShare: 0, m: m,
        reason: 'The starting portfolio held no stocks, so there is no equity allocation to compare.' };
    }
    var h = (weights.home || 0) / eq;
    var value = ehb(h, m);
    return { key: 'homeBias', measurable: true, equityShare: eq, h: h, m: m, ehb: value,
      score: clamp01(value) * 100 };
  }

  /* Herding: active change of the weight of the asset "everyone is buying",
     compared with the weight it had after the rally (before the decision). */
  function herding(driftWeight, chosenWeight) {
    var pp = (chosenWeight - driftWeight) * 100;
    return { key: 'herding', measurable: true, before: driftWeight, after: chosenWeight, pp: pp,
      score: clamp01(pp / HERD_FULL_PP) * 100 };
  }

  /* Loss aversion from six 50/50 lotteries (gain 6, loss 2..7).
     Accepting a lottery with loss L means lambda <= 6/L; rejecting means
     lambda > 6/L (linear utility assumed). With m accepted lotteries in a
     consistent pattern, lambda lies in (6/L[m], 6/L[m-1]]. */
  function lossAversion(accepted) {
    var acc = LA_LOSSES.map(function (_, i) { return !!accepted[i]; });
    var m = acc.filter(Boolean).length;
    var consistent = acc.every(function (a, i) { return a === (i < m); });
    var low, high, point, text;
    if (m === 0) {
      low = LA_GAIN / LA_LOSSES[0]; high = Infinity; point = low;
      text = 'greater than ' + low.toFixed(2);
    } else if (m === LA_LOSSES.length) {
      low = 0; high = LA_GAIN / LA_LOSSES[LA_LOSSES.length - 1]; point = high;
      text = 'at most ' + high.toFixed(2);
    } else {
      low = LA_GAIN / LA_LOSSES[m]; high = LA_GAIN / LA_LOSSES[m - 1]; point = (low + high) / 2;
      text = 'between ' + low.toFixed(2) + ' and ' + high.toFixed(2);
    }
    return { key: 'lossAversion', measurable: true, accepted: acc, count: m, consistent: consistent,
      lambdaLow: low, lambdaHigh: high, lambda: point, lambdaText: text,
      score: clamp01((point - 1) / (LA_FULL_LAMBDA - 1)) * 100 };
  }

  /* Disposition effect, Odean (1998): PGR - PLR.
     PGR = realized gains / (realized gains + paper gains)
     PLR = realized losses / (realized losses + paper losses) */
  function disposition(positions, soldIds) {
    var rg = 0, pg = 0, rl = 0, pl = 0;
    positions.forEach(function (p) {
      var sold = soldIds.indexOf(p.id) >= 0;
      if (p.gain > 0) { if (sold) rg++; else pg++; }
      else if (p.gain < 0) { if (sold) rl++; else pl++; }
    });
    var pgr = rg / (rg + pg);
    var plr = rl / (rl + pl);
    var de = pgr - plr;
    return { key: 'disposition', measurable: true, realizedGains: rg, paperGains: pg,
      realizedLosses: rl, paperLosses: pl, pgr: pgr, plr: plr, de: de,
      score: clamp01(de) * 100 };
  }

  /* Anchoring index: how far the bid moved from the fundamental reference
     value toward the historical price that was shown.
     AI = (bid - V) / (anchor - V): 0 = no pull toward the anchor, 1 = bid at the anchor. */
  function anchoring(bid, fairValue, anchor) {
    var ai = (bid - fairValue) / (anchor - fairValue);
    return { key: 'anchoring', measurable: true, bid: bid, fairValue: fairValue, anchor: anchor, ai: ai,
      score: clamp01(ai) * 100 };
  }

  /* Overplacement, Moore & Healy (2008): believed rank minus actual rank
     (in percentile points) among 1,000 random-allocation managers. */
  function overconfidence(predictedPercentile, actualPercentile) {
    var op = predictedPercentile - actualPercentile;
    return { key: 'overconfidence', measurable: true, predicted: predictedPercentile,
      actual: actualPercentile, op: op, score: clamp01(op / OC_FULL_PP) * 100 };
  }

  /* Overestimation (shown as extra information, not scored). */
  function overestimation(expectedValue, actualValue) {
    return { expected: expectedValue, actual: actualValue, diff: expectedValue - actualValue,
      rel: expectedValue / actualValue - 1 };
  }

  function evaluate(sc, d, run) {
    var hot = sc.hot;
    return {
      homeBias: homeBias(run.w1, sc.equityClasses, sc.home.acwi),
      herding: herding(run.drift1[hot], run.w2[hot]),
      lossAversion: lossAversion(d.p3.accepted),
      disposition: disposition(sc.satellite.positions, d.p4.sold),
      anchoring: anchoring(d.p5.bid, sc.opportunity.fairValue, sc.opportunity.anchor),
      overconfidence: overconfidence(d.self.predictedPercentile, run.percentile),
      overestimation: overestimation(d.self.expectedValue, run.v5)
    };
  }

  function band(score) {
    if (score === null || score === undefined) return 'not measurable';
    if (score < 20) return 'low';
    if (score < 50) return 'moderate';
    if (score < 80) return 'high';
    return 'very high';
  }

  return {
    HERD_FULL_PP: HERD_FULL_PP,
    LA_GAIN: LA_GAIN,
    LA_LOSSES: LA_LOSSES,
    LA_FULL_LAMBDA: LA_FULL_LAMBDA,
    OC_FULL_PP: OC_FULL_PP,
    ehb: ehb,
    homeBias: homeBias,
    herding: herding,
    lossAversion: lossAversion,
    disposition: disposition,
    anchoring: anchoring,
    overconfidence: overconfidence,
    overestimation: overestimation,
    evaluate: evaluate,
    band: band
  };
});
