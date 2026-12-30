/*
 * Test Your Biases - data
 *
 * Every number in this file comes from the source named next to it.
 * Nothing here is an estimate. Statistics are in EUR.
 *
 * Curvo Backtest computes, from monthly data in EUR:
 *   cagr   = compound annual growth rate over the period shown (%)
 *   vol    = annualised standard deviation of monthly returns (%)
 *   maxDD  = largest fall from a peak to a later low (%)
 *
 * Accessed: 30 December 2026. Re-check the pages before you rely on them:
 * the values change every month as new data arrives.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.TYB = root.TYB || {};
    root.TYB.data = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ACCESSED = '2026-12-30';
  var CURVO = 'https://curvo.eu/backtest/en/market-index/';
  var ACWI_SOURCE = {
    label: 'MSCI (2026): A Complete Geographic Breakdown of the MSCI ACWI IMI, market weights as of 30 Jun 2026',
    url: 'https://www.msci.com/downloads/web/msci-com/research-and-insights/video/acwi-imi-complete-geographic-breakdown/february-2026/a-complete-geographic-breakdown-of-the-msci-acwi-imi.pdf',
    accessed: ACCESSED
  };

  function curvo(slug, label) {
    return { label: 'Curvo Backtest: ' + label + ' (EUR)', url: CURVO + slug, accessed: ACCESSED };
  }

  /* Asset classes that every player can choose (the home market is added per player). */
  var assets = {
    eu: {
      id: 'eu', name: 'European stocks', short: 'Europe',
      index: 'MSCI Europe', cagr: 8.08, vol: 15.70, maxDD: -53.9,
      period: 'Dec 1969 – Nov 2026', years: 56,
      desc: 'Large and mid-sized companies from developed European countries.',
      source: curvo('msci-europe', 'MSCI Europe')
    },
    us: {
      id: 'us', name: 'US stocks', short: 'USA',
      index: 'MSCI USA', cagr: 9.06, vol: 16.32, maxDD: -62.2,
      period: 'Dec 1969 – Nov 2026', years: 56,
      desc: 'Large and mid-sized US companies. Information technology is by far the largest sector: 34.74% of the index on 30 Nov 2026.',
      descSource: { label: 'MSCI USA Index (USD) factsheet, 30 Nov 2026, sector weights', url: 'https://www.msci.com/documents/10199/67a768a1-71d0-4bd0-8d7e-f7b53e8d0d9f', accessed: '2026-12-30' },
      source: curvo('msci-usa', 'MSCI USA')
    },
    em: {
      id: 'em', name: 'Emerging market stocks', short: 'Emerging markets',
      index: 'MSCI Emerging Markets', cagr: 8.01, vol: 18.24, maxDD: -56.3,
      period: 'Dec 2000 – Nov 2026', years: 25,
      desc: 'Companies from emerging economies such as China, India and Brazil. Higher country, currency and political risks.',
      source: curvo('msci-emerging-markets', 'MSCI Emerging Markets')
    },
    bonds: {
      id: 'bonds', name: 'Bonds', short: 'Bonds',
      index: 'FTSE World Government Bond - Developed Markets (Hedged EUR)', cagr: 5.39, vol: 3.94, maxDD: -17.5,
      period: 'Jan 1985 – Nov 2026', years: 41,
      desc: 'Government bonds of developed countries, hedged to EUR. Usually far less volatile than stocks, but prices fall when interest rates rise: the largest fall in this index began in November 2021.',
      source: curvo('ftse-world-government-bond-developed-markets-hedged-eur', 'FTSE World Government Bond - Developed Markets (Hedged EUR)')
    },
    gold: {
      id: 'gold', name: 'Gold', short: 'Gold',
      index: 'Gold bullion (in EUR)', cagr: 7.87, vol: 16.68, maxDD: -53.9,
      period: 'Dec 1969 – Oct 2026', years: 56,
      desc: 'A physical asset without interest or dividends. It has sometimes held up in crises, but its largest drawdown lasted more than 23 years (February 1983 to May 2006).',
      source: curvo('gold-bullion', 'Gold bullion')
    },
    btc: {
      id: 'btc', name: 'Bitcoin', short: 'Bitcoin',
      index: 'Bitcoin (BTC in EUR)', cagr: 83.39, vol: 144.85, maxDD: -76.7,
      period: 'Aug 2011 – Nov 2026', years: 15,
      desc: 'A cryptocurrency. Extremely volatile and speculative. Its price history is much shorter than that of the other asset classes, and most of its growth happened in the early years.',
      source: curvo('bitcoin', 'Bitcoin')
    }
  };

  /*
   * Home markets. region decides which stylized scenario path the home
   * market follows (see scenario.js):
   *   US   = the home market is the US class itself
   *   NA   = follows the US path (Canada)
   *   EU   = follows the European path
   *   EM   = follows the emerging-markets path (MSCI classifies Poland as EM)
   *   APAC = follows the average of the US and European paths (Japan, Australia)
   * acwi = the country's weight in the MSCI ACWI IMI in % (benchmark for home bias).
   */
  var homeMarkets = [
    { code: 'AU', country: 'Australia', index: 'MSCI Australia', cagr: 8.04, vol: 17.66, maxDD: -32.7,
      period: 'Jan 2010 – Nov 2026', region: 'APAC', acwi: 1.5, source: curvo('msci-australia', 'MSCI Australia') },
    { code: 'AT', country: 'Austria', index: 'MSCI Austria IMI (gross)', cagr: 8.65, vol: 20.24, maxDD: -75.01,
      period: 'Dec 1998 – Nov 2026', region: 'EU', acwi: 0.10,
      note: 'Volatility is the 10-year figure and the drawdown is based on daily data (MSCI factsheet); the other markets use Curvo figures based on monthly data.',
      source: { label: 'MSCI Austria IMI Index (EUR) factsheet, 30 Nov 2026', url: 'https://www.msci.com/documents/10199/f9134ce5-fc08-4774-bd1e-19234cb99a5b', accessed: ACCESSED } },
    { code: 'BR', country: 'Brazil', index: 'MSCI Brazil', cagr: 7.25, vol: 31.52, maxDD: -66.4,
      period: 'Dec 2000 – Nov 2026', region: 'EM', acwi: 0.25, source: curvo('msci-brazil', 'MSCI Brazil') },
    { code: 'CA', country: 'Canada', index: 'MSCI Canada', cagr: 8.10, vol: 19.08, maxDD: -56.0,
      period: 'Dec 1969 – Nov 2026', region: 'NA', acwi: 3.0, source: curvo('msci-canada', 'MSCI Canada') },
    { code: 'CN', country: 'China', index: 'MSCI China', cagr: 6.13, vol: 23.46, maxDD: -59.9,
      period: 'Dec 2000 – Nov 2026', region: 'EM', acwi: 2.2, source: curvo('msci-china', 'MSCI China') },
    { code: 'FR', country: 'France', index: 'MSCI France', cagr: 9.44, vol: 19.31, maxDD: -58.4,
      period: 'Dec 1978 – Nov 2026', region: 'EU', acwi: 2.0, source: curvo('msci-france', 'MSCI France') },
    { code: 'DE', country: 'Germany', index: 'DAX', cagr: 6.88, vol: 19.11, maxDD: -68.3,
      period: 'Jan 1970 – Nov 2026', region: 'EU', acwi: 1.8, source: curvo('dax', 'DAX') },
    { code: 'IN', country: 'India', index: 'MSCI India', cagr: 9.71, vol: 24.17, maxDD: -64.2,
      period: 'Dec 2000 – Nov 2026', region: 'EM', acwi: 1.5, source: curvo('msci-india', 'MSCI India') },
    { code: 'IT', country: 'Italy', index: 'FTSE MIB', cagr: 6.02, vol: 21.05, maxDD: -63.0,
      period: 'Dec 1997 – Feb 2026', region: 'EU', acwi: 0.71, source: curvo('ftse-mib', 'FTSE MIB') },
    { code: 'JP', country: 'Japan', index: 'MSCI Japan', cagr: 7.27, vol: 19.75, maxDD: -65.1,
      period: 'Dec 1978 – Nov 2026', region: 'APAC', acwi: 5.6, source: curvo('msci-japan', 'MSCI Japan') },
    { code: 'MX', country: 'Mexico', index: 'MSCI Mexico Capped', cagr: 8.08, vol: 21.15, maxDD: -57.4,
      period: 'Jan 2001 – Nov 2026', region: 'EM', acwi: 0.20, source: curvo('msci-mexico-capped', 'MSCI Mexico Capped') },
    { code: 'NL', country: 'Netherlands', index: 'AEX', cagr: 5.15, vol: 17.74, maxDD: -62.1,
      period: 'Nov 1999 – Nov 2026', region: 'EU', acwi: 1.3, source: curvo('aex', 'AEX') },
    { code: 'PL', country: 'Poland', index: 'MSCI Poland', cagr: 6.38, vol: 28.39, maxDD: -72.1,
      period: 'Dec 1998 – Nov 2026', region: 'EM', acwi: 0.13, source: curvo('msci-poland', 'MSCI Poland') },
    { code: 'ES', country: 'Spain', index: 'IBEX 35', cagr: 7.33, vol: 19.19, maxDD: -52.2,
      period: 'Feb 2002 – Nov 2026', region: 'EU', acwi: 0.80, source: curvo('ibex-35', 'IBEX 35') },
    { code: 'CH', country: 'Switzerland', index: 'MSCI Switzerland', cagr: 6.46, vol: 12.81, maxDD: -44.8,
      period: 'Dec 2000 – Nov 2026', region: 'EU', acwi: 1.9, source: curvo('msci-switzerland', 'MSCI Switzerland') },
    { code: 'UK', country: 'United Kingdom', index: 'MSCI United Kingdom', cagr: 4.72, vol: 13.89, maxDD: -54.1,
      period: 'Dec 2000 – Nov 2026', region: 'EU', acwi: 3.1, source: curvo('msci-united-kingdom', 'MSCI United Kingdom') },
    { code: 'US', country: 'United States', index: 'MSCI USA', cagr: 9.06, vol: 16.32, maxDD: -62.2,
      period: 'Dec 1969 – Nov 2026', region: 'US', acwi: 62.7, source: curvo('msci-usa', 'MSCI USA') }
  ];

  function homeMarket(code) {
    for (var i = 0; i < homeMarkets.length; i++) {
      if (homeMarkets[i].code === code) return homeMarkets[i];
    }
    return null;
  }

  /* Literature behind each measure (opened and checked: DOI or stable link). */
  var literature = {
    homeBias: [
      { cite: 'French, K. R., & Poterba, J. M. (1991). Investor diversification and international equity markets. American Economic Review, 81(2), 222-226.', url: 'https://www.jstor.org/stable/2006858' },
      { cite: 'Coeurdacier, N., & Rey, H. (2013). Home bias in open economy financial macroeconomics. Journal of Economic Literature, 51(1), 63-115.', url: 'https://doi.org/10.1257/jel.51.1.63' }
    ],
    herding: [
      { cite: 'Bikhchandani, S., Hirshleifer, D., & Welch, I. (1992). A theory of fads, fashion, custom, and cultural change as informational cascades. Journal of Political Economy, 100(5), 992-1026.', url: 'https://doi.org/10.1086/261849' }
    ],
    lossAversion: [
      { cite: 'Kahneman, D., & Tversky, A. (1979). Prospect theory: An analysis of decision under risk. Econometrica, 47(2), 263-291.', url: 'https://www.jstor.org/stable/1914185' },
      { cite: 'Gaechter, S., Johnson, E. J., & Herrmann, A. (2022). Individual-level loss aversion in riskless and risky choices. Theory and Decision, 92, 599-624.', url: 'https://doi.org/10.1007/s11238-021-09839-8' },
      { cite: 'Benartzi, S., & Thaler, R. H. (1995). Myopic loss aversion and the equity premium puzzle. Quarterly Journal of Economics, 110(1), 73-92.', url: 'https://ideas.repec.org/a/oup/qjecon/v110y1995i1p73-92..html' }
    ],
    disposition: [
      { cite: 'Shefrin, H., & Statman, M. (1985). The disposition to sell winners too early and ride losers too long: Theory and evidence. Journal of Finance, 40(3), 777-790.', url: 'https://doi.org/10.1111/j.1540-6261.1985.tb05002.x' },
      { cite: 'Odean, T. (1998). Are investors reluctant to realize their losses? Journal of Finance, 53(5), 1775-1798.', url: 'https://doi.org/10.1111/0022-1082.00072' }
    ],
    anchoring: [
      { cite: 'Tversky, A., & Kahneman, D. (1974). Judgment under uncertainty: Heuristics and biases. Science, 185(4157), 1124-1131.', url: 'https://doi.org/10.1126/science.185.4157.1124' },
      { cite: 'George, T. J., & Hwang, C.-Y. (2004). The 52-week high and momentum investing. Journal of Finance, 59(5), 2145-2176.', url: 'https://doi.org/10.1111/j.1540-6261.2004.00695.x' }
    ],
    overconfidence: [
      { cite: 'Moore, D. A., & Healy, P. J. (2008). The trouble with overconfidence. Psychological Review, 115(2), 502-517.', url: 'https://doi.org/10.1037/0033-295X.115.2.502' },
      { cite: 'Fama, E. F., & French, K. R. (2010). Luck versus skill in the cross-section of mutual fund returns. Journal of Finance, 65(5), 1915-1947.', url: 'https://doi.org/10.1111/j.1540-6261.2010.01598.x' }
    ],
    reference: [
      { cite: 'DeMiguel, V., Garlappi, L., & Uppal, R. (2009). Optimal versus naive diversification: How inefficient is the 1/N portfolio strategy? Review of Financial Studies, 22(5), 1915-1953.', url: 'https://doi.org/10.1093/rfs/hhm075' }
    ]
  };

  return {
    VERSION: '1.0.0',
    ACCESSED: ACCESSED,
    ACWI_SOURCE: ACWI_SOURCE,
    assets: assets,
    homeMarkets: homeMarkets,
    homeMarket: homeMarket,
    literature: literature
  };
});
