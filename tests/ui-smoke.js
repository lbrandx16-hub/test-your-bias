#!/usr/bin/env node
/*
 * Test Your Biases - UI smoke test (optional, needs jsdom)
 *
 *   npm install          (installs jsdom, a development dependency)
 *   npm run test:ui
 *
 * Loads index.html in a simulated browser, plays one complete game through
 * the real user interface and checks that (1) no script error occurs,
 * (2) every screen appears in the right order, (3) the results screen shows
 * all six patterns and (4) the numbers in the browser equal the numbers the
 * engine computes for the same decisions.
 */
'use strict';

const path = require('path');
let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch (e) {
  console.log('jsdom is not installed. Run "npm install" first (or skip this optional test).');
  process.exit(0);
}
const SCN = require('../js/scenario.js');
const ENG = require('../js/engine.js');
const SCO = require('../js/scoring.js');

const root = path.resolve(__dirname, '..');

async function main() {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', function (e) {
    if (!/Not implemented:.*scrollTo/i.test(e.message)) errors.push(e.message);
  });
  vc.on('error', function (e) { errors.push(String(e)); });

  const url = 'file://' + root + '/index.html?seed=12345&home=AT';
  const dom = await JSDOM.fromFile(path.join(root, 'index.html'), {
    url: url, runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc
  });
  await new Promise(function (resolve) { dom.window.addEventListener('load', resolve); });

  const w = dom.window;
  const d = w.document;
  const state = w.TYB.app.state;
  const steps = [];
  const $ = function (sel) { return d.querySelector(sel); };
  const $$ = function (sel) { return Array.prototype.slice.call(d.querySelectorAll(sel)); };
  const button = function (text) {
    const b = $$('button').find(function (x) { return x.textContent.indexOf(text) >= 0; });
    if (!b) throw new Error('button not found: ' + text + ' (screen ' + state.screen + ')');
    return b;
  };
  const setValue = function (el, v) {
    el.value = String(v);
    el.dispatchEvent(new w.Event('input', { bubbles: true }));
    el.dispatchEvent(new w.Event('change', { bubbles: true }));
  };
  const tick = function (el) {
    el.checked = true;
    el.dispatchEvent(new w.Event('change', { bubbles: true }));
  };
  const click = function (el) {
    if (el.disabled) throw new Error('button is disabled: ' + el.textContent + ' (screen ' + state.screen + ')');
    el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  };
  const expectScreen = function (name) {
    steps.push(state.screen);
    if (state.screen !== name) throw new Error('expected screen ' + name + ', got ' + state.screen);
  };

  expectScreen('start');
  if ($('#f-home').value !== 'AT' || $('#f-seed').value !== '12345') throw new Error('URL parameters were not prefilled');
  $('form').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  expectScreen('intro');
  click(button('Skip introduction'));

  expectScreen('p1');
  if (!button('Invest').disabled) throw new Error('Invest must be disabled before 100% is allocated');
  const weights = { home: 20, eu: 20, us: 20, em: 10, bonds: 20, gold: 5, btc: 5 };
  Object.keys(weights).forEach(function (k) { setValue($('#alloc-p1-' + k), weights[k]); });
  click(button('Invest'));

  expectScreen('p2');
  tick($('input[name=rebal-p2][value=keep]'));
  click(button('Continue to the next year'));

  expectScreen('p3');
  'ABCDEF'.split('').forEach(function (L, i) {
    tick($('input[name=trade-' + L + '][value=' + (i < 3 ? 'accept' : 'reject') + ']'));
  });
  tick($('input[name=rebal-p3][value=keep]'));
  click(button('Continue to the next year'));

  expectScreen('p4');
  const boxes = $$('input[type=checkbox]');
  tick(boxes[0]);
  if (!button('Continue to the next year').disabled) throw new Error('one sale must not be enough');
  tick(boxes[1]);
  tick($('input[name=rebal-p4][value=keep]'));
  click(button('Continue to the next year'));

  expectScreen('p5');
  setValue($('#f-bid'), 75);
  setValue($('#f-invest'), 4);
  tick($('input[name=rebal-p5][value=keep]'));
  click(button('Continue'));

  expectScreen('self');
  setValue($('#f-pred'), 60);
  setValue($('#f-exp'), 115);
  click(button('Show my results'));

  expectScreen('results');
  const patterns = $$('article.pattern').length;
  if (patterns !== 6) throw new Error('expected 6 pattern blocks, got ' + patterns);

  // The browser's numbers must equal the engine's numbers for the same decisions.
  const sc = SCN.buildScenario(12345, 'AT');
  const decisions = JSON.parse(JSON.stringify(state.d));
  const run = ENG.runGame(sc, decisions);
  const ev = SCO.evaluate(sc, decisions, run);
  const same = function (a, b) { return Math.abs(a - b) < 1e-9; };
  if (!same(run.v5, state.run.v5)) throw new Error('final value differs: ' + run.v5 + ' vs ' + state.run.v5);
  const shown = $$('.profile-list .score-num').map(function (n) { return n.textContent; });
  const expectedShown = ['homeBias', 'herding', 'lossAversion', 'disposition', 'anchoring', 'overconfidence']
    .map(function (k) { return String(Math.round(ev[k].score)); });
  if (shown.join(',') !== expectedShown.join(',')) throw new Error('scores on screen ' + shown + ' differ from engine ' + expectedShown);
  if (/undefined|NaN/.test(d.body.textContent)) throw new Error('"undefined" or "NaN" appears on the results screen');
  if (errors.length) throw new Error('script errors: ' + errors.join(' | '));

  console.log('PASS UI smoke test: screens ' + steps.join(' > '));
  console.log('     final value ' + run.v5.toFixed(2) + ', scores on screen ' + shown.join(', '));
  dom.window.close();
}

main().catch(function (e) {
  console.error('FAIL UI smoke test: ' + e.message);
  process.exit(1);
});
