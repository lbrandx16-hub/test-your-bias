/*
 * Test Your Biases - user interface
 *
 * Everything stays in this browser tab: no cookies, no localStorage, no
 * server, no analytics. Reloading the page deletes the session.
 * All numbers shown come from engine.js / scoring.js (the code decides) or
 * from data.js (sourced historical figures).
 */
(function () {
  'use strict';

  var T = window.TYB;
  var DATA = T.data;
  var SCN = T.scenario;
  var ENG = T.engine;
  var SCO = T.scoring;
  var CH = T.charts;
  var RNG = T.rng;

  var app = document.getElementById('app');
  var MINUS = '\u2212';

  var S = {
    screen: 'start',
    name: '',
    homeCode: '',
    seedInput: '',
    seed: null,
    sc: null,
    d: {},
    run: null,
    introStep: 0
  };

  var HOT = {
    btc: {
      name: 'Bitcoin',
      title: 'Everyone is talking about Bitcoin',
      text: function (r) {
        return 'Bitcoin rose by ' + pct(r, 1) + ' in the past year. Financial media call it \u201cthe trade of the decade\u201d, and on this platform 81 of 100 fund managers increased their Bitcoin holdings in the last quarter.';
      }
    },
    us: {
      name: 'US stocks',
      title: 'Everyone is buying US stocks',
      text: function (r) {
        return 'US stocks rose by ' + pct(r, 1) + ' in the past year, led by large technology companies. Financial media call them \u201cthe trade of the decade\u201d, and on this platform 81 of 100 fund managers increased their US stock holdings in the last quarter.';
      }
    },
    em: {
      name: 'Emerging market stocks',
      title: 'Everyone is buying emerging markets',
      text: function (r) {
        return 'Emerging market stocks rose by ' + pct(r, 1) + ' in the past year. Financial media call them \u201cthe trade of the decade\u201d, and on this platform 81 of 100 fund managers increased their emerging-market holdings in the last quarter.';
      }
    }
  };

  var PHASE_TITLES = {
    1: 'Build your portfolio',
    2: 'The market rally',
    3: 'The market crash',
    4: 'Winners and losers',
    5: 'The final decision'
  };

  /* ------------------------------------------------------------------ */
  /* Helpers                                                              */
  /* ------------------------------------------------------------------ */

  function el(tag, props) {
    var node = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (k) {
        var v = props[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k === 'on') {
          Object.keys(v).forEach(function (ev) { node.addEventListener(ev, v[ev]); });
        } else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'open' || k === 'hidden') {
          node[k] = !!v;
        } else node.setAttribute(k, v === true ? '' : String(v));
      });
    }
    for (var i = 2; i < arguments.length; i++) add(node, arguments[i]);
    return node;
  }

  function add(node, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) {
      child.forEach(function (c) { add(node, c); });
      return;
    }
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
      return;
    }
    node.appendChild(child);
  }

  function signed(value, digits, plus) {
    var s = Math.abs(value).toFixed(digits);
    var zero = Number(s) === 0;
    var sign = (!zero && value < 0) ? MINUS : ((plus && !zero) ? '+' : '');
    return sign + s;
  }
  /* x in EUR million */
  function money(x, digits, plus) { return signed(x, digits === undefined ? 1 : digits, plus).replace(/^([+\u2212]?)/, '$1\u20ac') + 'M'; }
  /* frac: 0.123 -> "12.3%" */
  function pct(frac, digits, plus) { return signed(frac * 100, digits === undefined ? 1 : digits, plus) + '%'; }
  /* value already in percent */
  function pctv(v, digits, plus) { return signed(v, digits === undefined ? 1 : digits, plus) + '%'; }
  function ppts(v, digits) { return signed(v, digits === undefined ? 1 : digits, true) + ' pp'; }
  function numtxt(v, digits) { return signed(v, digits, false); }
  function price(x) { return '\u20ac' + x.toFixed(2); }

  function lead(text) {
    return S.name ? S.name + ', ' + text.charAt(0).toLowerCase() + text.slice(1) : text;
  }

  function info(id) { return SCN.classInfo(S.sc, id); }

  function isCompact() { return (app.clientWidth || window.innerWidth || 1024) < 600; }

  function retClass(r) { return r > 0 ? 'pos' : (r < 0 ? 'neg' : ''); }
  function arrow(r) { return el('span', { 'aria-hidden': 'true' }, r > 0 ? '\u25b2 ' : (r < 0 ? '\u25bc ' : '\u25cf ')); }

  function card(children, cls) {
    return el('section', { class: 'card' + (cls ? ' ' + cls : '') }, children);
  }

  function sourceLink(src) {
    if (!src) return null;
    return el('a', { href: src.url, target: '_blank', rel: 'noopener' }, 'Source');
  }

  function readParams() {
    var out = {};
    try {
      var p = new URLSearchParams(window.location.search);
      var seed = Number(p.get('seed'));
      if (RNG.isValidSeed(seed)) out.seed = seed;
      var home = (p.get('home') || '').toUpperCase();
      if (DATA.homeMarket(home)) out.home = home;
    } catch (e) { /* ignore */ }
    return out;
  }

  /* Rounds fractions to tenths of a percent that add up to exactly 100.0
     (largest-remainder method). */
  function tenthsFromWeights(w, classes) {
    var raw = classes.map(function (id) { return (w[id] || 0) * 1000; });
    var fl = raw.map(function (x) { return Math.floor(x + 1e-9); });
    var sum = fl.reduce(function (a, b) { return a + b; }, 0);
    var order = raw.map(function (x, i) { return { i: i, f: x - Math.floor(x + 1e-9) }; })
      .sort(function (a, b) { return (b.f - a.f) || (a.i - b.i); });
    for (var k = 0; k < 1000 - sum; k++) fl[order[k % order.length].i] += 1;
    var out = {};
    classes.forEach(function (id, i) { out[id] = fl[i]; });
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Rendering                                                            */
  /* ------------------------------------------------------------------ */

  var SCREENS = {};

  function render() {
    app.textContent = '';
    SCREENS[S.screen]();
    try { window.scrollTo(0, 0); } catch (e) { /* not available */ }
    var h = app.querySelector('h1');
    if (h) {
      h.setAttribute('tabindex', '-1');
      try { h.focus({ preventScroll: true }); } catch (e2) { /* ignore */ }
    }
  }

  function go(screen) {
    S.screen = screen;
    render();
  }

  function phaseHead(n) {
    var prog = el('div', { class: 'progress', 'aria-hidden': 'true' });
    for (var i = 1; i <= 5; i++) prog.appendChild(el('span', { class: i < n ? 'done' : (i === n ? 'now' : '') }));
    return el('div', { class: 'phase-head' },
      el('div', { class: 'eyebrow' }, 'Phase ' + n + ' of 5'),
      el('h1', null, PHASE_TITLES[n]),
      prog);
  }

  /* Market update: returns of one period and the effect on the fund. */
  function marketUpdate(periodId, before, after, extra) {
    var sc = S.sc;
    var pinfo = SCN.PERIOD_INFO[periodId];
    var r = sc.returns[periodId];
    var vb = ENG.totalOf(before);
    var va = ENG.totalOf(after);
    var maxAbs = 0.2;
    sc.classes.forEach(function (id) { maxAbs = Math.max(maxAbs, Math.abs(r[id])); });

    var rows = sc.classes.map(function (id) {
      var x = r[id];
      var w = Math.min(50, Math.abs(x) / maxAbs * 50);
      var bar = el('div', { class: 'minibar', 'aria-hidden': 'true' },
        el('span', { style: (x >= 0 ? 'left:50%;' : 'left:' + (50 - w).toFixed(2) + '%;') + 'width:' + w.toFixed(2) + '%;background:' + (x >= 0 ? '#2E6B3A' : '#A23B2A') }),
        el('span', { class: 'mid' }));
      return el('tr', null,
        el('td', null, info(id).short),
        el('td', { class: 'num' }, el('span', { class: 'ret ' + retClass(x) }, arrow(x), pct(x, 1, true))),
        el('td', { class: 'bar-cell' }, bar),
        el('td', { class: 'num mu-holding' }, money(before[id]) + ' \u2192 ' + money(after[id])));
    });
    var change = vb > 0 ? va / vb - 1 : 0;
    var headId = 'mu-' + periodId;
    return el('section', { class: 'card', 'aria-labelledby': headId },
      el('div', { class: 'eyebrow' }, 'Market update \u00b7 ' + pinfo.label),
      el('h2', { id: headId }, pinfo.headline),
      el('div', { class: 'fund-change' },
        el('span', { class: 'big' }, money(va)),
        el('span', { class: 'ret ' + retClass(change) }, arrow(change), pct(change, 1, true) + ' in this period'),
        el('span', { class: 'muted small' }, 'fund value before: ' + money(vb))),
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('thead', null, el('tr', null,
            el('th', { scope: 'col' }, 'Asset class'),
            el('th', { scope: 'col', class: 'num' }, 'Return'),
            el('th', { scope: 'col', class: 'bar-col' }, el('span', { class: 'visually-hidden' }, 'Chart')),
            el('th', { scope: 'col', class: 'num' }, 'Your holding'))),
          el('tbody', null, rows))),
      extra || null,
      el('p', { class: 'small muted', style: 'margin-top:12px' }, 'Scenario returns are stylized: made up for this game and shaped like past market episodes. They are not forecasts.'));
  }

  /* Allocation editor with a number field and a slider per asset class. */
  function allocationEditor(opts) {
    var sc = S.sc;
    var classes = sc.classes;
    var tenths = {};
    classes.forEach(function (id) { tenths[id] = opts.startTenths ? opts.startTenths[id] : 0; });
    var controls = {};
    var totalText = el('span', { class: 'num', style: 'font-weight:700' });
    var status = el('span', { class: 'status', 'aria-live': 'polite' });

    var rows = classes.map(function (id) {
      var ci = info(id);
      var inputId = 'alloc-' + opts.key + '-' + id;
      var number = el('input', {
        type: 'number', id: inputId, min: 0, max: 100, step: 0.1, inputmode: 'decimal',
        value: (tenths[id] / 10).toFixed(1), 'aria-describedby': inputId + '-amt'
      });
      var range = el('input', {
        type: 'range', min: 0, max: 100, step: 0.1, value: (tenths[id] / 10).toFixed(1),
        'aria-label': ci.name + ', share in percent'
      });
      var amount = el('div', { class: 'alloc-amount', id: inputId + '-amt' });
      controls[id] = { number: number, range: range, amount: amount };

      number.addEventListener('input', function () {
        var v = parseFloat(String(number.value).replace(',', '.'));
        if (!isFinite(v)) v = 0;
        v = Math.max(0, Math.min(100, v));
        tenths[id] = Math.round(v * 10);
        range.value = (tenths[id] / 10).toFixed(1);
        refresh();
      });
      number.addEventListener('change', function () { number.value = (tenths[id] / 10).toFixed(1); });
      range.addEventListener('input', function () {
        tenths[id] = Math.round(parseFloat(range.value) * 10);
        number.value = (tenths[id] / 10).toFixed(1);
        refresh();
      });

      var nameBlock = el('div', null,
        el('label', { for: inputId, class: 'alloc-name' }, ci.name),
        el('div', { class: 'alloc-meta' }, ci.index));
      if (opts.details) {
        nameBlock.appendChild(el('div', { class: 'alloc-desc' }, ci.desc));
        nameBlock.appendChild(el('div', { class: 'alloc-stats' },
          el('span', null, 'Return p.a. ', el('b', null, pctv(ci.cagr, 1))),
          el('span', null, 'Volatility ', el('b', null, pctv(ci.vol, 1))),
          el('span', null, 'Max. drawdown ', el('b', null, pctv(ci.maxDD, 1))),
          el('span', null, ci.period),
          el('span', null, sourceLink(ci.source)),
          ci.descSource ? el('span', null, el('a', { href: ci.descSource.url, target: '_blank', rel: 'noopener' }, 'Sector source')) : null));
      }
      return el('div', { class: 'alloc-row' },
        nameBlock,
        el('div', { class: 'alloc-slider' }, range),
        el('div', { class: 'alloc-input' }, number, el('span', { 'aria-hidden': 'true' }, '%')),
        amount);
    });

    function sum() {
      var s = 0;
      classes.forEach(function (id) { s += tenths[id]; });
      return s;
    }
    function refresh(initial) {
      classes.forEach(function (id) {
        controls[id].amount.textContent = money(opts.fundValue * tenths[id] / 1000);
      });
      var s = sum();
      totalText.textContent = 'Total ' + (s / 10).toFixed(1) + '% = ' + money(opts.fundValue * s / 1000);
      if (s === 1000) {
        status.textContent = '\u2713 Fully invested';
        status.className = 'status ok';
      } else if (s < 1000) {
        status.textContent = ((1000 - s) / 10).toFixed(1) + '% still to allocate';
        status.className = 'status bad';
      } else {
        status.textContent = ((s - 1000) / 10).toFixed(1) + '% too much';
        status.className = 'status bad';
      }
      if (opts.onChange && !initial) opts.onChange();
    }

    var node = el('div', null,
      el('div', { class: 'alloc' }, rows),
      el('div', { class: 'alloc-total' }, totalText, status));
    refresh(true);

    return {
      node: node,
      isValid: function () { return sum() === 1000; },
      getWeights: function () {
        var w = {};
        classes.forEach(function (id) { w[id] = tenths[id] / 1000; });
        return w;
      }
    };
  }

  /* Keep or change the allocation (phases 2 to 5). No option is preselected. */
  function rebalanceChooser(opts) {
    var classes = S.sc.classes;
    var groupName = 'rebal-' + opts.key;
    var choice = null;
    var editor = allocationEditor({
      key: opts.key, startTenths: tenthsFromWeights(opts.drift, classes),
      fundValue: opts.fundValue, details: false, onChange: notify
    });
    var editorWrap = el('div', { hidden: true, style: 'margin-top:16px' },
      el('p', { class: 'small muted' }, 'The fields start at your current allocation (rounded to 0.1%). Changes are free of costs and taxes.'),
      editor.node);

    var currentRows = classes.map(function (id) {
      return el('tr', null,
        el('td', null, info(id).short),
        el('td', { class: 'num' }, pct(opts.drift[id], 1)),
        el('td', { class: 'num' }, money(opts.fundValue * opts.drift[id])));
    });

    function radio(value, title, hint) {
      var input = el('input', { type: 'radio', name: groupName, value: value });
      input.addEventListener('change', function () {
        if (!input.checked) return;
        choice = value;
        editorWrap.hidden = value !== 'change';
        notify();
      });
      return el('label', { class: 'choice' }, input, el('span', null, title, el('small', null, hint)));
    }
    function notify() { if (opts.onChange) opts.onChange(); }

    var node = el('fieldset', null,
      el('legend', null, 'Your allocation for the next period'),
      opts.note ? el('p', { class: 'small muted' }, opts.note) : null,
      el('div', { class: 'table-wrap' }, el('table', { style: 'margin-bottom:16px' },
        el('thead', null, el('tr', null,
          el('th', { scope: 'col' }, 'Current allocation'),
          el('th', { scope: 'col', class: 'num' }, 'Share'),
          el('th', { scope: 'col', class: 'num' }, 'Value'))),
        el('tbody', null, currentRows))),
      radio('keep', 'Keep my current allocation', 'No trades. Your holdings stay as they are.'),
      radio('change', 'Change my allocation', 'Set new shares for the next period.'),
      editorWrap);

    return {
      node: node,
      isValid: function () { return choice === 'keep' || (choice === 'change' && editor.isValid()); },
      getDecision: function () {
        return choice === 'keep' ? { keep: true } : { keep: false, weights: editor.getWeights() };
      }
    };
  }

  function continueButton(label, onClick) {
    return el('button', { type: 'button', class: 'btn btn-primary', disabled: true, on: { click: onClick } }, label);
  }

  /* ------------------------------------------------------------------ */
  /* Screen: start                                                        */
  /* ------------------------------------------------------------------ */

  SCREENS.start = function () {
    var nameInput = el('input', { type: 'text', id: 'f-name', maxlength: 30, autocomplete: 'off', value: S.name, placeholder: 'e.g. Player 12' });
    var options = [el('option', { value: '' }, 'Choose your home market')].concat(DATA.homeMarkets.map(function (m) {
      return el('option', { value: m.code, selected: m.code === S.homeCode }, m.country);
    }));
    var select = el('select', { id: 'f-home', required: true, 'aria-describedby': 'f-home-hint' }, options);
    var seedInput = el('input', { type: 'number', id: 'f-seed', min: 1, max: RNG.MAX_SEED, step: 1, inputmode: 'numeric', value: S.seedInput, placeholder: 'random' });
    var err = el('p', { class: 'error', role: 'alert' });

    function start() {
      err.textContent = '';
      var home = select.value;
      if (!home) {
        err.textContent = 'Please choose your home market.';
        select.focus();
        return;
      }
      var seedText = String(seedInput.value || '').trim();
      var seed;
      if (seedText === '') {
        seed = RNG.randomSeed();
      } else {
        seed = Number(seedText);
        if (!RNG.isValidSeed(seed)) {
          err.textContent = 'The scenario seed must be a whole number from 1 to ' + RNG.MAX_SEED + '.';
          seedInput.focus();
          return;
        }
      }
      S.name = nameInput.value.trim().slice(0, 30);
      S.homeCode = home;
      S.seedInput = seedText;
      S.seed = seed;
      S.sc = SCN.buildScenario(seed, home);
      S.d = {};
      S.run = null;
      S.introStep = 0;
      go('intro');
    }

    var form = el('form', { class: 'card', novalidate: true, on: { submit: function (e) { e.preventDefault(); start(); } } },
      el('h2', null, 'Your setup'),
      el('div', { class: 'field' },
        el('label', { for: 'f-name' }, 'Player name ', el('span', { class: 'field-hint' }, '(optional, a pseudonym is enough)')),
        nameInput),
      el('div', { class: 'field' },
        el('label', { for: 'f-home' }, 'Home market'),
        select,
        el('span', { id: 'f-home-hint', class: 'field-hint' }, 'The country whose stocks count as your home market.')),
      el('details', { style: 'margin-bottom:18px', open: !!S.seedInput },
        el('summary', null, 'Advanced: scenario seed'),
        el('div', { class: 'field', style: 'margin:0' },
          el('label', { for: 'f-seed' }, 'Seed ', el('span', { class: 'field-hint' }, '(leave empty for a random scenario)')),
          seedInput,
          el('span', { class: 'field-hint' }, 'The same seed, home market and decisions always give the same results. Use it to replay a scenario.'))),
      el('div', { class: 'notice', style: 'margin-bottom:18px' }, 'Your inputs are not stored anywhere. Please do not enter your real name.'),
      el('button', { type: 'submit', class: 'btn btn-primary btn-block' }, 'Start simulation'),
      err);

    app.appendChild(el('div', { class: 'hero' },
      el('div', { class: 'hero-text' },
        el('div', { class: 'eyebrow' }, 'Behavioral investment game'),
        el('h1', null, 'Test Your Biases'),
        el('p', { class: 'lead' }, 'Manage a \u20ac100M portfolio through five market phases. Your decisions are the test.'),
        el('ul', { class: 'chips', 'aria-label': 'Steps' },
          el('li', { class: 'chip' }, '1 \u00b7 Build your portfolio'),
          el('li', { class: 'chip' }, '2 \u00b7 Face the markets'),
          el('li', { class: 'chip' }, '3 \u00b7 See your profile')),
        el('p', { class: 'small muted' }, 'Simulated money only. This is not investment advice. Takes about 10 minutes.')),
      el('div', { class: 'hero-form' }, form)));
  };

  /* ------------------------------------------------------------------ */
  /* Screen: introduction                                                 */
  /* ------------------------------------------------------------------ */

  SCREENS.intro = function () {
    var step = S.introStep;
    var slides = [
      function () {
        return [
          el('h1', null, 'Return and risk'),
          el('p', { class: 'lead' }, 'Every asset class in the game comes with three historical figures:'),
          el('dl', { class: 'def' },
            el('dt', null, 'Return p.a.'),
            el('dd', null, 'The average yearly growth rate over the period shown (compound annual growth rate).'),
            el('dt', null, 'Volatility'),
            el('dd', null, 'How strongly returns swing around their average, per year (annualised standard deviation of monthly returns). Higher volatility means a bumpier ride.'),
            el('dt', null, 'Maximum drawdown'),
            el('dd', null, 'The largest fall from a peak to a later low. It shows how much an investor could have lost before prices recovered.')),
          el('div', { class: 'notice' }, 'Higher returns have usually come with bigger swings. Past figures do not predict future returns.')
        ];
      },
      function () {
        return [
          el('h1', null, 'The asset classes'),
          el('p', { class: 'lead' }, 'Asset classes do not all move together. Spreading money across several of them can make the whole portfolio swing less than its parts.'),
          el('ul', { class: 'class-list' }, S.sc.classes.map(function (id) {
            var ci = info(id);
            return el('li', null, el('strong', null, ci.name), el('div', { class: 'small muted' }, ci.index), el('div', null, ci.desc));
          }))
        ];
      },
      function () {
        return [
          el('h1', null, 'How the game works'),
          el('ol', { class: 'stack', style: 'padding-left:22px' },
            el('li', null, 'You manage a fictional fund of \u20ac100M through five phases.'),
            el('li', null, 'In each phase you first see what happened in the markets, then you face a new situation and decide what to do.'),
            el('li', null, 'The market returns in the game are stylized: made up for this game and shaped like past market episodes. They are not forecasts.'),
            el('li', null, 'There are no trading costs and no taxes. All companies in the game are fictional.'),
            el('li', null, 'At the end you see your performance and a profile of your decisions.')),
          el('div', { class: 'notice', style: 'margin-top:16px' }, 'Simulated money only. Nothing here is investment advice.')
        ];
      }
    ];

    var dots = el('div', { class: 'dots', 'aria-hidden': 'true' });
    for (var i = 0; i < slides.length; i++) dots.appendChild(el('span', { class: i === step ? 'on' : '' }));
    var back = step > 0 ? el('button', { type: 'button', class: 'btn btn-secondary', on: { click: function () { S.introStep -= 1; render(); } } }, 'Back') : null;
    var next = step < slides.length - 1
      ? el('button', { type: 'button', class: 'btn btn-primary', on: { click: function () { S.introStep += 1; render(); } } }, 'Next')
      : el('button', { type: 'button', class: 'btn btn-primary', on: { click: function () { go('p1'); } } }, 'Start the game');

    app.appendChild(el('div', { class: 'notice row-between', style: 'margin-bottom:20px' },
      el('span', null, 'Already familiar with investing? You can skip this short introduction.'),
      el('button', { type: 'button', class: 'btn btn-secondary', on: { click: function () { go('p1'); } } }, 'Skip introduction')));
    app.appendChild(el('div', { class: 'eyebrow' }, 'Introduction \u00b7 ' + (step + 1) + ' of ' + slides.length));
    app.appendChild(card(slides[step]()));
    app.appendChild(el('div', { class: 'row-between' }, el('div', { class: 'actions' }, back, next), dots));
  };

  /* ------------------------------------------------------------------ */
  /* Phase 1: build the portfolio (home bias)                             */
  /* ------------------------------------------------------------------ */

  SCREENS.p1 = function () {
    var btn = continueButton('Invest \u20ac100.0M', confirm);
    var editor = allocationEditor({ key: 'p1', startTenths: null, fundValue: ENG.START_VALUE, details: true, onChange: update });
    function update() { btn.disabled = !editor.isValid(); }
    function confirm() {
      if (!editor.isValid()) return;
      S.d.p1 = { weights: editor.getWeights() };
      S.run = ENG.runGame(S.sc, S.d);
      go('p2');
    }
    app.appendChild(phaseHead(1));
    app.appendChild(card([
      el('p', { class: 'lead' }, lead('You manage a fund of \u20ac100.0M. Spread it across the asset classes below. You can change the allocation in every later phase.')),
      el('p', { class: 'small muted' }, 'The figures are historical, in EUR, and come from the source linked in each row. The periods differ between asset classes. Past returns do not predict future returns.')
    ]));
    app.appendChild(card([el('h2', null, 'Your starting allocation'), editor.node]));
    app.appendChild(el('div', { class: 'actions' }, btn));
    update();
  };

  /* ------------------------------------------------------------------ */
  /* Phase 2: the rally (herding)                                         */
  /* ------------------------------------------------------------------ */

  SCREENS.p2 = function () {
    var sc = S.sc;
    var run = S.run;
    var hot = HOT[sc.hot];
    var btn = continueButton('Continue to the next year', confirm);
    var chooser = rebalanceChooser({ key: 'p2', drift: run.drift1, fundValue: run.v1, onChange: update });
    function update() { btn.disabled = !chooser.isValid(); }
    function confirm() {
      if (!chooser.isValid()) return;
      S.d.p2 = chooser.getDecision();
      S.run = ENG.runGame(sc, S.d);
      go('p3');
    }
    app.appendChild(phaseHead(2));
    app.appendChild(marketUpdate('rally', run.h0, run.hRally));
    app.appendChild(card([
      el('div', { class: 'eyebrow' }, 'New situation'),
      el('h2', null, hot.title),
      el('p', null, hot.text(sc.returns.rally[sc.hot])),
      el('p', { class: 'small muted' }, 'The platform figures are part of the simulation.')
    ]));
    app.appendChild(card([el('p', { class: 'lead' }, lead('Your fund is now worth ' + money(run.v1) + '. Do you want to change your allocation?')), chooser.node]));
    app.appendChild(el('div', { class: 'actions' }, btn));
    update();
  };

  /* ------------------------------------------------------------------ */
  /* Phase 3: the crash (loss aversion)                                   */
  /* ------------------------------------------------------------------ */

  SCREENS.p3 = function () {
    var sc = S.sc;
    var run = S.run;
    var unit = run.v2 / 100;
    var choices = sc.gambles.lossPct.map(function () { return null; });
    var btn = continueButton('Continue to the next year', confirm);
    var chooser = rebalanceChooser({
      key: 'p3', drift: run.drift2, fundValue: run.v2, onChange: update,
      note: 'Profits and losses from the trades above are booked first. Your allocation is then applied to the new fund value.'
    });
    var answered = el('span', { class: 'status', 'aria-live': 'polite' });

    var rows = sc.gambles.lossPct.map(function (lossPct, i) {
      var label = 'ABCDEF'.charAt(i);
      var name = 'trade-' + label;
      function opt(value, text) {
        var input = el('input', { type: 'radio', name: name, value: value ? 'accept' : 'reject', 'aria-label': text + ' trade ' + label });
        input.addEventListener('change', function () {
          if (input.checked) { choices[i] = value; update(); }
        });
        return el('label', { class: 'row', style: 'gap:8px;font-weight:600;cursor:pointer' }, input, text);
      }
      return el('tr', null,
        el('th', { scope: 'row' }, 'Trade ' + label),
        el('td', { class: 'num pos', 'data-label': 'Heads: you win' }, '+' + money(sc.gambles.gainPct * unit, 2) + ' (' + sc.gambles.gainPct + '%)'),
        el('td', { class: 'num neg', 'data-label': 'Tails: you lose' }, MINUS + money(lossPct * unit, 2) + ' (' + lossPct + '%)'),
        el('td', null, el('div', { class: 'row', role: 'radiogroup', 'aria-label': 'Trade ' + label }, opt(true, 'Accept'), opt(false, 'Reject'))));
    });

    function update() {
      var n = choices.filter(function (c) { return c !== null; }).length;
      answered.textContent = n === 6 ? '\u2713 All six trades decided' : (6 - n) + ' of 6 trades still to decide';
      answered.className = 'status ' + (n === 6 ? 'ok' : 'bad');
      btn.disabled = !(n === 6 && chooser.isValid());
    }
    function confirm() {
      if (btn.disabled) return;
      S.d.p3 = Object.assign({ accepted: choices.slice() }, chooser.getDecision());
      S.run = ENG.runGame(sc, S.d);
      go('p4');
    }

    app.appendChild(phaseHead(3));
    app.appendChild(marketUpdate('crash', ENG.fromWeights(run.v1, run.w2, sc.classes), run.hCrash));
    app.appendChild(card([
      el('div', { class: 'eyebrow' }, 'New situation'),
      el('h2', null, 'Six recovery trades'),
      el('p', null, 'Your trading desk offers six short-term trades (A to F). Each one is decided by a fair coin flip: a 50% chance to win the first amount and a 50% chance to lose the second. The trades are independent of each other and of the markets. Amounts are a share of your current fund value (' + money(run.v2) + ').'),
      el('div', { class: 'table-wrap' }, el('table', { class: 'stack-sm' },
        el('thead', null, el('tr', null,
          el('th', { scope: 'col' }, 'Trade'),
          el('th', { scope: 'col', class: 'num' }, 'Heads: you win'),
          el('th', { scope: 'col', class: 'num' }, 'Tails: you lose'),
          el('th', { scope: 'col' }, 'Your decision'))),
        el('tbody', null, rows))),
      el('p', { style: 'margin-top:12px' }, answered)
    ]));
    app.appendChild(card([el('p', { class: 'lead' }, lead('Your fund is now worth ' + money(run.v2) + '. Do you want to change your allocation?')), chooser.node]));
    app.appendChild(el('div', { class: 'actions' }, btn));
    update();
  };

  /* ------------------------------------------------------------------ */
  /* Phase 4: winners and losers (disposition effect)                     */
  /* ------------------------------------------------------------------ */

  SCREENS.p4 = function () {
    var sc = S.sc;
    var run = S.run;
    var sat = sc.satellite;
    var sold = [];
    var g = run.gamble;
    var btn = continueButton('Continue to the next year', confirm);
    var chooser = rebalanceChooser({ key: 'p4', drift: run.drift3, fundValue: run.v3, onChange: update });
    var raisedText = el('span', { class: 'status', 'aria-live': 'polite' });

    var tradeRows = g.trades.map(function (t) {
      return el('tr', null,
        el('th', { scope: 'row' }, 'Trade ' + t.label),
        el('td', { 'data-label': 'Your decision' }, t.accepted ? 'Accepted' : 'Rejected'),
        el('td', { 'data-label': 'Coin' }, t.win ? 'Heads' : 'Tails'),
        el('td', { class: 'num ' + retClass(t.pnl), 'data-label': 'Result' }, t.accepted ? money(t.pnl, 2, true) : '\u2014'));
    });
    var anyAccepted = g.trades.some(function (t) { return t.accepted; });
    var tradeTitle = !anyAccepted ? 'You did not take any of the trades.'
      : (g.pnl >= 0 ? 'Your trades gained ' + money(g.pnl, 2) + ' in total.' : 'Your trades lost ' + money(-g.pnl, 2) + ' in total.');

    var satRows = sat.positions.map(function (p) {
      var id = 'sell-' + p.id;
      var box = el('input', { type: 'checkbox', id: id, 'aria-label': 'Sell ' + p.name });
      box.addEventListener('change', function () {
        var k = sold.indexOf(p.id);
        if (box.checked && k < 0) sold.push(p.id);
        if (!box.checked && k >= 0) sold.splice(k, 1);
        update();
      });
      return el('tr', null,
        el('td', null, el('strong', null, p.name), el('div', { class: 'small muted' }, p.sector)),
        el('td', { class: 'num', 'data-label': 'Bought for' }, money(p.cost, 2)),
        el('td', { class: 'num', 'data-label': 'Worth now' }, money(p.value, 2)),
        el('td', { class: 'num', 'data-label': 'Since purchase' }, el('span', { class: 'ret ' + retClass(p.gain) }, arrow(p.gain), pct(p.gain, 1, true))),
        el('td', null, el('label', { class: 'row', style: 'gap:8px;cursor:pointer' }, box, el('span', { 'aria-hidden': 'true' }, 'Sell'))));
    });

    function update() {
      var raised = sold.length * sat.valueEach;
      var ok = raised >= sat.cashNeeded;
      raisedText.textContent = 'Cash raised: ' + money(raised) + ' of ' + money(sat.cashNeeded) + ' needed' + (ok ? ' \u2713' : '');
      raisedText.className = 'status ' + (ok ? 'ok' : 'bad');
      btn.disabled = !(ok && chooser.isValid());
    }
    function confirm() {
      if (btn.disabled) return;
      S.d.p4 = Object.assign({ sold: sold.slice() }, chooser.getDecision());
      S.run = ENG.runGame(sc, S.d);
      go('p5');
    }

    app.appendChild(phaseHead(4));
    app.appendChild(card([
      el('div', { class: 'eyebrow' }, 'Result of your recovery trades'),
      el('h2', null, tradeTitle),
      el('div', { class: 'table-wrap' }, el('table', { class: 'stack-sm' },
        el('thead', null, el('tr', null,
          el('th', { scope: 'col' }, 'Trade'), el('th', { scope: 'col' }, 'Your decision'),
          el('th', { scope: 'col' }, 'Coin'), el('th', { scope: 'col', class: 'num' }, 'Result'))),
        el('tbody', null, tradeRows))),
      el('p', { style: 'margin-top:12px' }, 'Fund value after the trades: ', el('strong', null, money(run.v2g)), '.')
    ]));
    app.appendChild(marketUpdate('recovery', ENG.fromWeights(run.v2g, run.w3, sc.classes), run.hRecovery));
    app.appendChild(card([
      el('div', { class: 'eyebrow' }, 'New situation'),
      el('h2', null, 'A client needs cash'),
      el('p', null, 'Besides the fund, you manage a \u20ac30M single-stock account for a private client: six companies, each now worth \u20ac5.0M. The client withdraws \u20ac10M, so you must sell at least two positions (whole positions only).'),
      el('p', null, 'Our analysts expect the same return for all six companies over the next year. There are no taxes and no trading costs. All companies are fictional.'),
      el('div', { class: 'table-wrap' }, el('table', { class: 'stack-sm' },
        el('thead', null, el('tr', null,
          el('th', { scope: 'col' }, 'Company'),
          el('th', { scope: 'col', class: 'num' }, 'Bought for'),
          el('th', { scope: 'col', class: 'num' }, 'Worth now'),
          el('th', { scope: 'col', class: 'num' }, 'Since purchase'),
          el('th', { scope: 'col' }, 'Sell?'))),
        el('tbody', null, satRows))),
      el('p', { style: 'margin-top:12px' }, raisedText)
    ]));
    app.appendChild(card([el('p', { class: 'lead' }, lead('Your fund is now worth ' + money(run.v3) + '. Do you want to change its allocation?')), chooser.node]));
    app.appendChild(el('div', { class: 'actions' }, btn));
    update();
  };

  /* ------------------------------------------------------------------ */
  /* Phase 5: the final decision (anchoring)                              */
  /* ------------------------------------------------------------------ */

  function anchorSentence(o) {
    return o.anchorType === 'high'
      ? 'Before it was taken private, Calyra\u2019s share price reached an all-time high of ' + price(o.anchor) + '.'
      : 'When Calyra first listed on the exchange, its shares were sold at an IPO price of ' + price(o.anchor) + '.';
  }

  SCREENS.p5 = function () {
    var sc = S.sc;
    var run = S.run;
    var o = sc.opportunity;
    var btn = continueButton('Continue', confirm);
    var chooser = rebalanceChooser({
      key: 'p5', drift: run.drift4, fundValue: run.v4, onChange: update,
      note: 'If your bid is successful, the investment in Calyra is taken from this allocation in proportion to its shares.'
    });
    var bidInput = el('input', { type: 'number', id: 'f-bid', min: 0.01, max: 1000, step: 0.01, inputmode: 'decimal', placeholder: 'Price in \u20ac' });
    var investInput = el('input', { type: 'number', id: 'f-invest', min: 0, max: 10, step: 0.5, inputmode: 'decimal', 'aria-describedby': 'f-invest-hint' });
    var err = el('p', { class: 'error', 'aria-live': 'polite' });
    bidInput.addEventListener('input', update);
    investInput.addEventListener('input', update);

    function values() {
      var bid = parseFloat(String(bidInput.value).replace(',', '.'));
      var inv = parseFloat(String(investInput.value).replace(',', '.'));
      return { bid: bid, inv: inv };
    }
    function update() {
      var v = values();
      var msg = '';
      var bidOk = isFinite(v.bid) && v.bid > 0 && v.bid <= 1000;
      var invOk = isFinite(v.inv) && v.inv >= 0 && v.inv <= 10;
      if (bidInput.value !== '' && !bidOk) msg = 'Please enter a price between \u20ac0.01 and \u20ac1,000.';
      else if (investInput.value !== '' && !invOk) msg = 'Please enter a share between 0% and 10%.';
      err.textContent = msg;
      btn.disabled = !(bidOk && invOk && chooser.isValid());
    }
    function confirm() {
      if (btn.disabled) return;
      var v = values();
      S.d.p5 = Object.assign({ bid: Math.round(v.bid * 100) / 100, investPct: Math.round(v.inv * 2) / 2 }, chooser.getDecision());
      S.run = ENG.runGame(sc, S.d);
      go('self');
    }

    app.appendChild(phaseHead(5));
    app.appendChild(marketUpdate('sideways', ENG.fromWeights(run.v3, run.w4, sc.classes), run.hSideways));
    app.appendChild(card([
      el('div', { class: 'eyebrow' }, 'New situation'),
      el('h2', null, 'A re-listing: ' + o.name),
      el('p', null, o.name + ' (a fictional company) is returning to the stock exchange after several years as a private company. Funds like yours can bid for shares.'),
      el('ul', { class: 'stack', style: 'padding-left:22px' },
        el('li', null, anchorSentence(o)),
        el('li', null, 'Earnings per share over the last 12 months: ' + price(o.eps) + '.'),
        el('li', null, 'Comparable listed companies are valued at ' + o.peLow + ' to ' + o.peHigh + ' times their earnings per share.')),
      el('div', { class: 'grid-2', style: 'margin-top:18px' },
        el('div', { class: 'field' },
          el('label', { for: 'f-bid' }, 'Highest price per share you would pay (\u20ac)'),
          bidInput,
          el('span', { class: 'field-hint' }, 'Your maximum bid per share, in euros.')),
        el('div', { class: 'field' },
          el('label', { for: 'f-invest' }, 'Share of your fund to invest (%)'),
          investInput,
          el('span', { id: 'f-invest-hint', class: 'field-hint' }, 'Between 0% and 10%, in steps of 0.5%. Only invested if your bid is successful.'))),
      err,
      el('p', { class: 'small muted' }, 'All bids at or above the final offering price receive shares, at the offering price. Bids below it receive nothing.')
    ]));
    app.appendChild(card([el('p', { class: 'lead' }, lead('Your fund is now worth ' + money(run.v4) + '. Do you want to change your allocation for the final year?')), chooser.node]));
    app.appendChild(el('div', { class: 'actions' }, btn));
    update();
  };

  /* ------------------------------------------------------------------ */
  /* Self-assessment (overconfidence)                                     */
  /* ------------------------------------------------------------------ */

  SCREENS.self = function () {
    var predInput = el('input', { type: 'number', id: 'f-pred', min: 0, max: 100, step: 1, inputmode: 'numeric', 'aria-describedby': 'f-pred-hint' });
    var expInput = el('input', { type: 'number', id: 'f-exp', min: 0, max: 10000, step: 0.1, inputmode: 'decimal', 'aria-describedby': 'f-exp-hint' });
    var err = el('p', { class: 'error', 'aria-live': 'polite' });
    var btn = continueButton('Show my results', confirm);
    predInput.addEventListener('input', update);
    expInput.addEventListener('input', update);

    function values() {
      return {
        pred: parseFloat(String(predInput.value).replace(',', '.')),
        exp: parseFloat(String(expInput.value).replace(',', '.'))
      };
    }
    function update() {
      var v = values();
      var predOk = isFinite(v.pred) && v.pred >= 0 && v.pred <= 100;
      var expOk = isFinite(v.exp) && v.exp >= 0 && v.exp <= 10000;
      var msg = '';
      if (predInput.value !== '' && !predOk) msg = 'Please enter a share between 0 and 100.';
      else if (expInput.value !== '' && !expOk) msg = 'Please enter a value between \u20ac0M and \u20ac10,000M.';
      err.textContent = msg;
      btn.disabled = !(predOk && expOk);
    }
    function confirm() {
      if (btn.disabled) return;
      var v = values();
      S.d.self = { predictedPercentile: Math.round(v.pred), expectedValue: Math.round(v.exp * 10) / 10 };
      go('results');
    }

    app.appendChild(el('div', { class: 'phase-head' }, el('div', { class: 'eyebrow' }, 'Last step'), el('h1', null, 'Before your results')));
    app.appendChild(card([
      el('p', { class: 'lead' }, lead('Two quick questions before the final year is played and your results are shown.')),
      el('div', { class: 'field' },
        el('label', { for: 'f-pred' }, 'We also simulated 1,000 fund managers who started with the same \u20ac100M and faced exactly the same markets. Each one picked a random allocation and never changed it. What share of them (in %) do you think will end the game with less money than you?'),
        predInput,
        el('span', { id: 'f-pred-hint', class: 'field-hint' }, 'A whole number from 0 to 100.')),
      el('div', { class: 'field' },
        el('label', { for: 'f-exp' }, 'What do you expect your fund to be worth at the end of the final year (in \u20ac million)?'),
        expInput,
        el('span', { id: 'f-exp-hint', class: 'field-hint' }, 'In \u20ac million.')),
      err
    ]));
    app.appendChild(el('div', { class: 'actions' }, btn));
    update();
  };

  /* ------------------------------------------------------------------ */
  /* Results                                                              */
  /* ------------------------------------------------------------------ */

  var PATTERN_ORDER = ['homeBias', 'herding', 'lossAversion', 'disposition', 'anchoring', 'overconfidence'];
  var PATTERN_NAMES = {
    homeBias: 'Home bias',
    herding: 'Herding',
    lossAversion: 'Loss aversion',
    disposition: 'Disposition effect',
    anchoring: 'Anchoring',
    overconfidence: 'Overconfidence'
  };

  function refsList(list, extra) {
    var items = list.map(function (r) {
      return el('li', null, r.cite + ' ', el('a', { href: r.url, target: '_blank', rel: 'noopener' }, r.url.replace(/^https:\/\//, '')));
    });
    if (extra) items.push(el('li', null, extra.label + ' ', el('a', { href: extra.url, target: '_blank', rel: 'noopener' }, 'link')));
    return el('ul', { class: 'refs' }, items);
  }

  function scoreLine(score, label) {
    var v = score === null ? 0 : Math.max(0, Math.min(100, score));
    return el('div', { class: 'score-line' },
      label ? el('span', { class: 'small', style: 'font-weight:600' }, label) : null,
      el('div', { class: 'score-bar', role: 'img', 'aria-label': (label ? label + ': ' : '') + (score === null ? 'not measurable' : Math.round(score) + ' of 100') },
        el('span', { style: 'width:' + v.toFixed(1) + '%' })),
      el('span', { class: 'score-num' }, score === null ? 'n/a' : String(Math.round(score))));
  }

  function patternTexts(key, ev) {
    var sc = S.sc;
    var run = S.run;
    var d = S.d;
    var L = DATA.literature;
    var m = ev[key];
    var t = { did: '', formula: '', meaning: '', limits: '', refs: null };
    var country = sc.home.country;

    if (key === 'homeBias') {
      if (!m.measurable) {
        t.did = m.reason;
      } else {
        t.did = 'You put ' + pct(m.h, 1) + ' of your stock allocation into ' + country + ' (' + pct(run.w1.home, 1) + ' of the whole fund). ' +
          country + ' makes up ' + pctv(sc.home.acwi, 2) + ' of the world stock market (MSCI ACWI IMI, 30 Jun 2026).';
        t.formula = 'EHB = 1 \u2212 (1 \u2212 h) / (1 \u2212 m)\n    = 1 \u2212 (1 \u2212 ' + m.h.toFixed(4) + ') / (1 \u2212 ' + m.m.toFixed(4) + ') = ' + numtxt(m.ehb, 3) +
          '\nScore = EHB \u00d7 100, limited to 0\u2013100 = ' + m.score.toFixed(1);
      }
      t.meaning = 'EHB = 0: your home share equals the world-market weight. EHB = 1: all your stocks are from your home market. Below 0: you held less than the world-market weight.';
      t.limits = 'Only the home-market row counts. Your European or emerging-market holdings can contain further stocks from ' + country + ', so the measure can understate your real home share. Holding home stocks can also have good reasons, such as currency, costs or taxes.';
      t.refs = refsList(L.homeBias, DATA.ACWI_SOURCE);
    }

    if (key === 'herding') {
      var hotName = HOT[sc.hot].name;
      t.did = 'After the rally, ' + hotName + ' made up ' + pct(m.before, 1) + ' of your fund. After your decision it made up ' + pct(m.after, 1) + ': a change of ' + ppts(m.pp, 1) + '.' +
        (d.p2.keep ? ' You kept your allocation.' : '');
      t.formula = 'Score = change in percentage points / ' + SCO.HERD_FULL_PP + ' \u00d7 100, limited to 0\u2013100\n      = ' + numtxt(m.pp, 2) + ' / ' + SCO.HERD_FULL_PP + ' \u00d7 100 = ' + m.score.toFixed(1);
      t.meaning = 'The asset everyone was buying in the rally phase was ' + hotName + '. The score rises when you moved money into it after seeing the crowd buy it.';
      t.limits = 'Buying after a rally can also be a deliberate momentum strategy. One decision cannot separate following the crowd from following the trend. Selling into the hype gives a score of 0.';
      t.refs = refsList(L.herding);
    }

    if (key === 'lossAversion') {
      var labels = m.accepted.map(function (a, i) { return a ? 'ABCDEF'.charAt(i) : null; }).filter(Boolean);
      t.did = 'You accepted ' + m.count + ' of the six trades (' + (labels.length ? labels.join(', ') : 'none') + '). Each trade had a 50% chance to win 6% and a 50% chance to lose 2% to 7% of your fund. Trades A to D had a positive expected value, trade E was a fair bet and trade F had a negative expected value.' +
        (m.consistent ? '' : ' Your choices were not consistent (you accepted a trade with a larger possible loss after rejecting one with a smaller loss), so this estimate is less reliable.');
      t.formula = 'Accepting a trade with loss L means \u03bb \u2264 6 / L; rejecting it means \u03bb > 6 / L.\nYour choices imply \u03bb ' + m.lambdaText + '. Point estimate \u03bb = ' + m.lambda.toFixed(2) +
        '\nScore = (\u03bb \u2212 1) / (' + SCO.LA_FULL_LAMBDA + ' \u2212 1) \u00d7 100, limited to 0\u2013100 = ' + m.score.toFixed(1);
      t.meaning = '\u03bb (lambda) is the loss-aversion coefficient: how many times more a loss weighs than a gain of the same size. \u03bb = 1 means losses and gains weigh the same.';
      t.limits = 'The estimate assumes that you value money linearly over these amounts. General risk aversion and loss aversion cannot be fully separated with this task, and the stakes (2% to 7% of the fund) are larger than in the original lottery task.';
      t.refs = refsList(L.lossAversion);
    }

    if (key === 'disposition') {
      t.did = 'You sold ' + m.realizedGains + ' of the 3 companies trading above their purchase price and ' + m.realizedLosses + ' of the 3 companies trading below it.';
      t.formula = 'PGR = realized gains / (realized + paper gains) = ' + m.realizedGains + ' / ' + (m.realizedGains + m.paperGains) + ' = ' + m.pgr.toFixed(3) +
        '\nPLR = realized losses / (realized + paper losses) = ' + m.realizedLosses + ' / ' + (m.realizedLosses + m.paperLosses) + ' = ' + m.plr.toFixed(3) +
        '\nDE  = PGR \u2212 PLR = ' + numtxt(m.de, 3) +
        '\nScore = DE \u00d7 100, limited to 0\u2013100 = ' + m.score.toFixed(1);
      t.meaning = 'DE above 0: you sold winners more readily than losers. Below 0: the reverse.';
      t.limits = 'With six positions and one decision the measure is coarse: the score can only be 0, 33, 67 or 100. All six companies had the same outlook by design and taxes were switched off; in real portfolios both can be good reasons to sell one position rather than another.';
      t.refs = refsList(L.disposition);
    }

    if (key === 'anchoring') {
      var o = sc.opportunity;
      t.did = 'You were shown this historical price: ' + anchorSentence(o) + ' Earnings per share (' + price(o.eps) + ') and the valuation of comparable companies (' + o.peLow + ' to ' + o.peHigh + ' times earnings) give a reference value of ' + price(o.fairValue) + ' (' + o.eps.toFixed(2) + ' \u00d7 ' + ((o.peLow + o.peHigh) / 2) + ', the middle of the range). Your highest bid was ' + price(m.bid) + '.';
      t.formula = 'AI = (bid \u2212 V) / (anchor \u2212 V)\n   = (' + m.bid.toFixed(2) + ' \u2212 ' + m.fairValue.toFixed(2) + ') / (' + m.anchor.toFixed(2) + ' \u2212 ' + m.fairValue.toFixed(2) + ') = ' + numtxt(m.ai, 3) +
        '\nScore = AI \u00d7 100, limited to 0\u2013100 = ' + m.score.toFixed(1);
      t.meaning = 'AI = 0: your bid equals the reference value. AI = 1: your bid equals the historical price you were shown.';
      t.limits = 'A bid away from ' + price(o.fairValue) + ' can also express your own view of the company\u2019s growth. Anchoring shows most clearly when groups see different anchors: depending on the seed, players see either the former all-time high (' + price(SCN.OPPORTUNITY.highAnchor) + ') or the original IPO price (' + price(SCN.OPPORTUNITY.lowAnchor) + '). You saw the ' + (o.anchorType === 'high' ? 'all-time high' : 'IPO price') + '.';
      t.refs = refsList(L.anchoring);
    }

    if (key === 'overconfidence') {
      var oe = ev.overestimation;
      t.did = 'You expected to finish ahead of ' + m.predicted + '% of the 1,000 random-allocation managers. You actually finished ahead of ' + pctv(m.actual, 1) + '. You expected your fund to end at ' + money(oe.expected) + '; it ended at ' + money(oe.actual) + ' (your estimate was ' + pct(Math.abs(oe.rel), 1) + (oe.rel >= 0 ? ' too high' : ' too low') + ').';
      t.formula = 'Overplacement = expected rank \u2212 actual rank\n              = ' + m.predicted + ' \u2212 ' + m.actual.toFixed(1) + ' = ' + numtxt(m.op, 1) + ' percentile points' +
        '\nScore = overplacement / ' + SCO.OC_FULL_PP + ' \u00d7 100, limited to 0\u2013100 = ' + m.score.toFixed(1);
      t.meaning = 'Overplacement means believing you did better relative to others than you actually did.';
      t.limits = 'One forecast is a noisy measure. The random managers are a simple benchmark that never trades; finishing ahead of them is partly luck, because everyone faced the same market path. Underplacement (a negative value) gives a score of 0.';
      t.refs = refsList(L.overconfidence);
    }
    return t;
  }

  function sessionData(ev) {
    var scores = {};
    PATTERN_ORDER.forEach(function (k) { scores[k] = ev[k].score; });
    return {
      tool: 'Test Your Biases',
      version: DATA.VERSION,
      note: 'Contains the scenario seed, the home market and all decisions. No name or other personal data.',
      seed: S.seed,
      homeCode: S.homeCode,
      decisions: S.d,
      results: {
        path: S.run.path,
        reference: S.run.reference,
        finalValue: S.run.v5,
        percentile: S.run.percentile,
        maxDrawdown: S.run.maxDrawdown,
        scores: scores,
        measures: ev
      }
    };
  }

  function download(ev) {
    var data = sessionData(ev);
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = el('a', { href: url, download: 'test-your-biases-seed-' + S.seed + '-' + S.homeCode + '.json' });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  SCREENS.results = function () {
    var sc = S.sc;
    var d = S.d;
    var run = S.run = ENG.runGame(sc, d);
    var ev = SCO.evaluate(sc, d, run);
    var opp = run.opportunity;
    var sat = run.satellite;

    app.appendChild(el('div', { class: 'phase-head' },
      el('div', { class: 'eyebrow' }, 'Final evaluation'),
      el('h1', null, S.name ? 'Your results, ' + S.name : 'Your results')));

    app.appendChild(el('div', { class: 'notice notice-warn', style: 'margin-bottom:20px' },
      el('strong', null, 'Please read first: '),
      'A poor result is not automatically a sign of a bias, and a good result is not proof of rational decisions. Market outcomes in this game are partly luck, and every score below describes one decision in one session.'));

    var oppNote = opp.invested > 0
      ? el('p', { class: 'notice', style: 'margin-top:14px' }, 'Plus your ' + sc.opportunity.name + ' position: ' + money(opp.invested) + ' invested, now worth ' + money(opp.valueAfter) + '. Total fund value: ' + money(run.v5) + '.')
      : null;
    app.appendChild(marketUpdate('final', ENG.fromWeights(run.v4 - opp.invested, run.w5, sc.classes), run.hFinal, oppNote));

    /* Performance */
    var labels = ['Start', 'Rally', 'Crash', 'Recovery', 'Sideways', 'Final'];
    var chart = CH.lineChart([
      { name: 'Your fund', values: run.path, color: '#3E4B33' },
      { name: '1/N reference', values: run.reference, color: '#8E9A80', dash: '6 5', width: 2.5 }
    ], labels, { title: 'Fund value in EUR million after each phase', unitPrefix: '\u20ac', unitSuffix: 'M', compact: isCompact() });
    var tableRows = labels.map(function (lab, i) {
      return el('tr', null, el('td', null, lab), el('td', { class: 'num' }, money(run.path[i])), el('td', { class: 'num' }, money(run.reference[i])));
    });
    app.appendChild(card([
      el('h2', null, 'Investment performance'),
      el('div', { class: 'tiles' },
        tile('Final fund value', money(run.v5), 'started with ' + money(ENG.START_VALUE)),
        tile('Total return', pct(run.totalReturn, 1, true), 'over five periods'),
        tile('1/N reference', money(run.reference[5]), pct(run.referenceReturn, 1, true) + ', equal weights, never traded'),
        tile('Ahead of', pctv(run.percentile, 1), 'of 1,000 random-allocation managers'),
        tile('Largest drop', pct(run.maxDrawdown, 1), 'peak to low, measured after each phase')),
      chart,
      el('details', { style: 'margin-top:12px' },
        el('summary', null, 'Show the values as a table'),
        el('div', { class: 'table-wrap' }, el('table', null,
          el('thead', null, el('tr', null, el('th', { scope: 'col' }, 'After'), el('th', { scope: 'col', class: 'num' }, 'Your fund'), el('th', { scope: 'col', class: 'num' }, '1/N reference'))),
          el('tbody', null, tableRows)))),
      el('p', { class: 'small muted', style: 'margin-top:12px' }, 'Your fund includes the recovery trades and the ' + sc.opportunity.name + ' investment. The 1/N reference and the random managers bought once and never traded. The single-stock client account is not part of the fund.')
    ]));

    /* Decision profile */
    var radarItems = PATTERN_ORDER.map(function (k) {
      return { label: k === 'disposition' ? 'Disposition' : PATTERN_NAMES[k], value: ev[k].measurable ? ev[k].score : null };
    });
    var profileList = el('div', { class: 'profile-list' }, PATTERN_ORDER.map(function (k) {
      return scoreLine(ev[k].measurable ? ev[k].score : null, PATTERN_NAMES[k]);
    }));
    var details = PATTERN_ORDER.map(function (k) {
      var m = ev[k];
      var t = patternTexts(k, ev);
      return el('article', { class: 'pattern' },
        el('h3', null, PATTERN_NAMES[k], el('span', { class: 'badge' }, m.measurable ? SCO.band(m.score) + ' \u00b7 ' + Math.round(m.score) : 'not measurable')),
        el('p', null, el('strong', null, 'What you did: '), t.did),
        t.formula ? el('div', { class: 'formula' }, t.formula) : null,
        el('p', { class: 'small', style: 'margin-top:10px' }, el('strong', null, 'How to read it: '), t.meaning),
        el('p', { class: 'small' }, el('strong', null, 'Limits: '), t.limits),
        el('details', null, el('summary', { class: 'small' }, 'Research behind this measure'), t.refs));
    });
    app.appendChild(card([
      el('h2', null, 'Your decision profile'),
      el('p', { class: 'small muted' }, 'Each score runs from 0 (pattern not visible in this session) to 100 (very pronounced). The measures follow published definitions; how they are turned into 0\u2013100 scores is a choice of this game and is shown for every pattern below.'),
      el('div', { class: 'profile' },
        el('div', { class: 'profile-chart' }, CH.radar(radarItems, { title: 'Decision profile, scores from 0 to 100', compact: isCompact() })),
        profileList),
      details
    ]));

    /* What happened next */
    var keptLine = sat.meanNextKept === null ? 'You sold all six companies.'
      : 'The companies you kept returned ' + pct(sat.meanNextKept, 1, true) + ' on average over the next year; the ones you sold returned ' + pct(sat.meanNextSold, 1, true) + '.';
    var oppLine = opp.investPct === 0
      ? 'You chose not to invest in ' + sc.opportunity.name + '. The offering price was ' + price(opp.offerPrice) + ' and the share price then changed by ' + pct(opp.ret, 1, true) + ' over the final year.'
      : (opp.allotted
        ? 'Your bid (' + price(opp.bid) + ') was at or above the offering price of ' + price(opp.offerPrice) + ', so you invested ' + money(opp.invested) + '. Over the final year the shares changed by ' + pct(opp.ret, 1, true) + ', so the position ended at ' + money(opp.valueAfter) + '.'
        : 'Your bid (' + price(opp.bid) + ') was below the offering price of ' + price(opp.offerPrice) + ', so you received no shares. The share price then changed by ' + pct(opp.ret, 1, true) + ' over the final year.');
    app.appendChild(card([
      el('h2', null, 'What happened next'),
      el('h3', null, 'Recovery trades'),
      el('p', null, run.gamble.trades.some(function (x) { return x.accepted; })
        ? 'Your accepted trades produced ' + money(run.gamble.pnl, 2, true) + ' in total.'
        : 'You did not take any of the trades.'),
      el('h3', null, 'The client\u2019s single-stock account'),
      el('p', null, keptLine + ' In this simulation all six companies had the same expected return, whatever their past gains or losses, so any difference is luck.'),
      el('h3', null, sc.opportunity.name),
      el('p', null, oppLine)
    ]));

    /* Reproduce */
    var replayHref = '?seed=' + S.seed + '&home=' + encodeURIComponent(S.homeCode);
    app.appendChild(card([
      el('h2', null, 'Reproduce this session'),
      el('dl', { class: 'def' },
        el('dt', null, 'Scenario seed'), el('dd', { class: 'num' }, String(S.seed)),
        el('dt', null, 'Home market'), el('dd', null, sc.home.country + ' (' + sc.home.index + ')'),
        el('dt', null, 'Tool version'), el('dd', null, DATA.VERSION)),
      el('p', null, 'Anyone who starts the game with the same seed and home market and makes the same decisions gets exactly these numbers. The session file contains the seed, the home market, all your decisions and the results, but not your name.'),
      el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'btn btn-secondary', on: { click: function () { download(ev); } } }, 'Download session file (JSON)'),
        el('a', { class: 'btn btn-secondary', href: replayHref }, 'Replay this scenario'),
        el('a', { class: 'btn btn-primary', href: window.location.pathname }, 'Start a new game'))
    ]));
  };

  function tile(label, value, sub) {
    return el('div', { class: 'tile' },
      el('div', { class: 'label' }, label),
      el('div', { class: 'value' }, value),
      sub ? el('div', { class: 'sub' }, sub) : null);
  }

  /* ------------------------------------------------------------------ */
  /* Start                                                                */
  /* ------------------------------------------------------------------ */

  var params = readParams();
  if (params.home) S.homeCode = params.home;
  if (params.seed) S.seedInput = String(params.seed);

  /* Exposed for automated UI tests only. */
  window.TYB.app = { state: S, go: go, render: render };

  render();
})();
