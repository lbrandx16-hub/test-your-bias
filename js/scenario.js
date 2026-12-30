/*
 * Test Your Biases - scenario generator
 *
 * buildScenario(seed, homeCode) creates everything the game needs from one
 * seed: the market returns of the five periods, which asset is "hot" in the
 * rally, the recovery-trade coin flips, the single-stock mandate, the
 * re-listing offer and 1,000 random-allocation managers for comparison.
 * The same seed and home market always give exactly the same scenario.
 *
 * IMPORTANT: the period returns below are stylized design parameters made
 * up for this game (inspired by the shape of past market episodes: a rally,
 * a crash, a partial recovery, a quiet year). They are not historical data
 * and not forecasts. The historical statistics shown to players are in data.js.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./rng.js'), require('./data.js'));
  } else {
    root.TYB = root.TYB || {};
    root.TYB.scenario = factory(root.TYB.rng, root.TYB.data);
  }
})(typeof self !== 'undefined' ? self : this, function (rng, DATA) {
  'use strict';

  var PERIODS = ['rally', 'crash', 'recovery', 'sideways', 'final'];

  var PERIOD_INFO = {
    rally: { label: 'Market rally', headline: 'Markets had a strong year. Risk appetite is high.' },
    crash: { label: 'Market crash', headline: 'A sharp market crash. Risky assets fell steeply and uncertainty is high.' },
    recovery: { label: 'Partial recovery', headline: 'Markets recovered part of their losses.' },
    sideways: { label: 'Sideways year', headline: 'A quiet year with mixed returns.' },
    final: { label: 'Final year', headline: 'The final year is over. This is what the markets did.' }
  };

  /* Stylized base returns per period (design parameters, see header). */
  var BASE = {
    rally:    { us: 0.24,  eu: 0.14,  em: 0.16,  bonds: -0.01, gold: 0.04,  btc: 0.85 },
    crash:    { us: -0.32, eu: -0.35, em: -0.38, bonds: 0.05,  gold: 0.06,  btc: -0.60 },
    recovery: { us: 0.18,  eu: 0.15,  em: 0.22,  bonds: 0.02,  gold: -0.03, btc: 0.40 },
    sideways: { us: 0.05,  eu: 0.03,  em: -0.02, bonds: 0.01,  gold: 0.07,  btc: -0.15 },
    final:    { us: 0.09,  eu: 0.08,  em: 0.07,  bonds: 0.03,  gold: 0.02,  btc: 0.25 }
  };

  /* Seeded noise on top of the base return: standard deviation = 15% of the
     asset's historical annual volatility (from data.js). */
  var NOISE_SCALE = 0.15;
  /* No asset can lose more than 90% in one period. */
  var RETURN_FLOOR = -0.90;

  var EQUITY_IDS = ['home', 'eu', 'us', 'em'];
  var OTHER_IDS = ['bonds', 'gold', 'btc'];
  /* Fixed draw order: random numbers are always drawn for all seven ids so
     that the sequence does not depend on the player's home market. */
  var DRAW_ORDER = ['home', 'eu', 'us', 'em', 'bonds', 'gold', 'btc'];

  /* Recovery trades (phase 3): 50/50 coin flips, gain 6, loss 2 to 7.
     Same structure as the lottery task of Gaechter, Johnson & Herrmann (2022),
     but amounts are in % of the current fund value. */
  var GAMBLE_GAIN_PCT = 6;
  var GAMBLE_LOSS_PCT = [2, 3, 4, 5, 6, 7];

  /* Single-stock mandate (phase 4). All companies are fictional. */
  var COMPANIES = [
    { id: 'brennholt', name: 'Brennholt Foods', sector: 'Food' },
    { id: 'calvessa', name: 'Calvessa Media', sector: 'Media' },
    { id: 'ferrinox', name: 'Ferrinox Tools', sector: 'Industrials' },
    { id: 'norvane', name: 'Norvane Energy', sector: 'Energy' },
    { id: 'quillon', name: 'Quillon Logistics', sector: 'Logistics' },
    { id: 'veltra', name: 'Veltra Pharma', sector: 'Health care' }
  ];
  var SAT_GAINS = [0.35, 0.27, 0.18, -0.16, -0.24, -0.31];
  var SAT_VALUE_EACH = 5;      // EUR M, current value of every position
  var SAT_CASH_NEEDED = 10;    // EUR M the client withdraws
  var SAT_NEXT_MEAN = 0.06;    // identical outlook for all six companies
  var SAT_NEXT_SD = 0.30;

  /* Re-listing offer (phase 5). Calyra Robotics is fictional. */
  var OPPORTUNITY = {
    name: 'Calyra Robotics',
    eps: 4.00,
    peLow: 12,
    peHigh: 18,
    highAnchor: 148.00,
    lowAnchor: 22.00,
    retMean: 0.08,
    retSd: 0.40
  };

  var MANAGER_COUNT = 1000;

  function homeBase(periodId, home) {
    var b = BASE[periodId];
    var A = DATA.assets;
    switch (home.region) {
      case 'US': return b.us;
      case 'NA': return b.us * home.vol / A.us.vol;
      case 'EU': return b.eu * home.vol / A.eu.vol;
      case 'EM': return b.em * home.vol / A.em.vol;
      case 'APAC': return ((b.us + b.eu) / 2) * home.vol / ((A.us.vol + A.eu.vol) / 2);
      default: throw new Error('Unknown region: ' + home.region);
    }
  }

  function periodReturns(seed, home) {
    var next = rng.stream(seed, 'returns');
    var out = {};
    PERIODS.forEach(function (p) {
      var r = {};
      DRAW_ORDER.forEach(function (id) {
        var z = rng.approxNormal(next);
        var base, vol;
        if (id === 'home') {
          base = homeBase(p, home);
          vol = home.vol;
        } else {
          base = BASE[p][id];
          vol = DATA.assets[id].vol;
        }
        r[id] = Math.max(RETURN_FLOOR, base + NOISE_SCALE * (vol / 100) * z);
      });
      out[p] = r;
    });
    return out;
  }

  function classList(seed, home) {
    var eq = EQUITY_IDS.filter(function (id) {
      return !(home.region === 'US' && id === 'us');
    });
    /* The order of the equity rows is shuffled per seed, so that no row
       (for example the home market) is always shown first. */
    var shuffled = rng.shuffle(eq, rng.stream(seed, 'order'));
    return shuffled.concat(OTHER_IDS);
  }

  function growthFactors(returns, classes) {
    var g = {};
    classes.forEach(function (id) {
      var f = 1;
      PERIODS.forEach(function (p) { f *= 1 + returns[p][id]; });
      g[id] = f;
    });
    return g;
  }

  /* Random managers: weights drawn uniformly from all possible allocations
     (sorted uniform cut points = Dirichlet(1,...,1)), bought and held. */
  function randomManagers(seed, classes, returns) {
    var next = rng.stream(seed, 'managers');
    var g = growthFactors(returns, classes);
    var K = classes.length;
    var finals = [];
    for (var m = 0; m < MANAGER_COUNT; m++) {
      var cuts = [];
      for (var j = 0; j < K - 1; j++) cuts.push(next());
      cuts.sort(function (a, b) { return a - b; });
      var prev = 0;
      var value = 0;
      for (var k = 0; k < K; k++) {
        var edge = k < K - 1 ? cuts[k] : 1;
        value += 100 * (edge - prev) * g[classes[k]];
        prev = edge;
      }
      finals.push(value);
    }
    finals.sort(function (a, b) { return a - b; });
    return finals;
  }

  function satellite(seed) {
    var next = rng.stream(seed, 'satellite');
    var assigned = rng.shuffle(COMPANIES, next);
    var positions = assigned.map(function (c, i) {
      var g = SAT_GAINS[i];
      return {
        id: c.id, name: c.name, sector: c.sector,
        gain: g,
        cost: SAT_VALUE_EACH / (1 + g),
        value: SAT_VALUE_EACH
      };
    });
    var display = rng.shuffle(positions, next);
    var nextReturn = {};
    COMPANIES.forEach(function (c) {
      nextReturn[c.id] = Math.max(RETURN_FLOOR, SAT_NEXT_MEAN + SAT_NEXT_SD * rng.approxNormal(next));
    });
    display.forEach(function (p) { p.nextReturn = nextReturn[p.id]; });
    return {
      positions: display,
      valueEach: SAT_VALUE_EACH,
      cashNeeded: SAT_CASH_NEEDED,
      nextMean: SAT_NEXT_MEAN,
      nextSd: SAT_NEXT_SD
    };
  }

  function opportunity(seed) {
    var next = rng.stream(seed, 'opportunity');
    var o = OPPORTUNITY;
    var fair = o.eps * (o.peLow + o.peHigh) / 2;
    var anchorType = next() < 0.5 ? 'high' : 'low';
    var offer = Math.round(fair * (0.9 + 0.2 * next()) * 100) / 100;
    var ret = Math.max(RETURN_FLOOR, o.retMean + o.retSd * rng.approxNormal(next));
    return {
      name: o.name,
      eps: o.eps,
      peLow: o.peLow,
      peHigh: o.peHigh,
      fairValue: fair,
      anchorType: anchorType,
      anchor: anchorType === 'high' ? o.highAnchor : o.lowAnchor,
      offerPrice: offer,
      ret: ret
    };
  }

  function buildScenario(seed, homeCode) {
    if (!rng.isValidSeed(seed)) throw new Error('Invalid seed: ' + seed);
    var home = DATA.homeMarket(homeCode);
    if (!home) throw new Error('Unknown home market: ' + homeCode);

    var classes = classList(seed, home);
    var returns = periodReturns(seed, home);

    var hotNext = rng.stream(seed, 'hot');
    var hotCandidates = home.region === 'US' ? ['btc', 'em'] : ['btc', 'us'];
    var hot = hotCandidates[Math.floor(hotNext() * hotCandidates.length)];

    var gambleNext = rng.stream(seed, 'gambles');
    var flips = GAMBLE_LOSS_PCT.map(function () { return gambleNext() < 0.5; });

    return {
      version: DATA.VERSION,
      seed: seed,
      homeCode: homeCode,
      home: home,
      classes: classes,
      equityClasses: classes.filter(function (id) { return EQUITY_IDS.indexOf(id) >= 0; }),
      periods: PERIODS.slice(),
      returns: returns,
      hot: hot,
      gambles: { gainPct: GAMBLE_GAIN_PCT, lossPct: GAMBLE_LOSS_PCT.slice(), flips: flips },
      satellite: satellite(seed),
      opportunity: opportunity(seed),
      managers: { count: MANAGER_COUNT, finals: randomManagers(seed, classes, returns) }
    };
  }

  /* Display information for one class of a scenario. */
  function classInfo(sc, id) {
    if (id === 'home') {
      var h = sc.home;
      return {
        id: 'home',
        name: 'Home market: ' + h.country,
        short: h.country + ' (home)',
        index: h.index,
        cagr: h.cagr, vol: h.vol, maxDD: h.maxDD, period: h.period,
        desc: 'Stocks from your home market (' + h.country + ').' + (h.note ? ' ' + h.note : ''),
        source: h.source
      };
    }
    return DATA.assets[id];
  }

  return {
    PERIODS: PERIODS,
    PERIOD_INFO: PERIOD_INFO,
    BASE: BASE,
    NOISE_SCALE: NOISE_SCALE,
    RETURN_FLOOR: RETURN_FLOOR,
    EQUITY_IDS: EQUITY_IDS,
    OPPORTUNITY: OPPORTUNITY,
    COMPANIES: COMPANIES,
    homeBase: homeBase,
    growthFactors: growthFactors,
    buildScenario: buildScenario,
    classInfo: classInfo
  };
});
