#!/usr/bin/env node
/*
 * Test Your Biases - replay a session file
 *
 *   node tests/replay.js path/to/test-your-biases-seed-....json
 *
 * Rebuilds the scenario from the seed and home market, re-runs all stored
 * decisions and checks that every stored result (fund path, final value,
 * percentile and all six scores) comes out exactly the same.
 */
'use strict';

const fs = require('fs');
const SCN = require('../js/scenario.js');
const ENG = require('../js/engine.js');
const SCO = require('../js/scoring.js');

const KEYS = ['homeBias', 'herding', 'lossAversion', 'disposition', 'anchoring', 'overconfidence'];

function same(a, b) {
  if (a === null || b === null || a === undefined || b === undefined) return a === b || (a == null && b == null);
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a));
}

function check(session) {
  const sc = SCN.buildScenario(session.seed, session.homeCode);
  const run = ENG.runGame(sc, session.decisions);
  const ev = SCO.evaluate(sc, session.decisions, run);
  const stored = session.results;
  const problems = [];
  if (!run.complete) problems.push('the decisions do not complete the game');
  run.path.forEach(function (v, i) {
    if (!same(v, stored.path[i])) problems.push('path[' + i + ']: stored ' + stored.path[i] + ', replay ' + v);
  });
  if (!same(run.v5, stored.finalValue)) problems.push('final value: stored ' + stored.finalValue + ', replay ' + run.v5);
  if (!same(run.percentile, stored.percentile)) problems.push('percentile: stored ' + stored.percentile + ', replay ' + run.percentile);
  const scores = {};
  KEYS.forEach(function (k) {
    scores[k] = ev[k].score;
    if (!same(ev[k].score, stored.scores[k])) problems.push(k + ': stored ' + stored.scores[k] + ', replay ' + ev[k].score);
  });
  return { ok: problems.length === 0, problems: problems, run: run, scores: scores };
}

if (require.main === module) {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: node tests/replay.js <session.json>');
    process.exit(2);
  }
  const session = JSON.parse(fs.readFileSync(file, 'utf8'));
  const res = check(session);
  console.log('Seed ' + session.seed + ', home market ' + session.homeCode);
  console.log('Final fund value: EUR ' + res.run.v5.toFixed(4) + 'M, ahead of ' + res.run.percentile.toFixed(1) + '% of random managers');
  KEYS.forEach(function (k) {
    console.log('  ' + k.padEnd(15) + ' ' + (res.scores[k] === null ? 'n/a' : res.scores[k].toFixed(4)));
  });
  if (res.ok) {
    console.log('OK: the replay reproduces every stored result.');
  } else {
    console.log('MISMATCH:');
    res.problems.forEach(function (p) { console.log('  - ' + p); });
    process.exit(1);
  }
}

module.exports = { check: check };
