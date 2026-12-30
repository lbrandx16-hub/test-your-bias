#!/usr/bin/env node
/*
 * Test Your Biases - recompute return and risk from monthly values
 *
 *   node tests/stats-from-csv.js <file.csv> [--col N]
 *
 * An independent check of the historical figures in js/data.js: download the
 * monthly values of an index (for example with the "CSV" button on its Curvo
 * Backtest page, in EUR, for the same period), run this script and compare.
 *
 * The file needs one row per month, oldest or newest first: a date in the
 * first column and the value in column N (default 2). Header rows and empty
 * lines are skipped. Comma, semicolon or tab separators and decimal commas
 * are accepted.
 *
 *   CAGR         = (last value / first value)^(12 / number of monthly returns) - 1
 *   Volatility   = standard deviation of the monthly returns x sqrt(12)
 *                  (shown with the n-1 "sample" and the n "population" formula)
 *   Max drawdown = largest fall from a running peak, on the monthly values
 */
'use strict';

const fs = require('fs');

function parseNumber(raw) {
  if (raw === undefined) return NaN;
  let s = String(raw).trim().replace(/^"|"$/g, '').replace(/[\s\u00a0\u20ac$%]/g, '');
  if (s === '') return NaN;
  const hasComma = s.indexOf(',') >= 0;
  const hasDot = s.indexOf('.') >= 0;
  if (hasComma && hasDot) {
    // the separator that comes last is the decimal separator
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (hasComma) {
    s = s.replace(',', '.');
  }
  return /^[-+]?\d*\.?\d+(e[-+]?\d+)?$/i.test(s) ? Number(s) : NaN;
}

function splitLine(line) {
  const delim = line.indexOf(';') >= 0 ? ';' : (line.indexOf('\t') >= 0 ? '\t' : ',');
  return line.split(delim);
}

function readSeries(text, col) {
  const rows = [];
  text.split(/\r?\n/).forEach(function (line) {
    if (!line.trim()) return;
    const cells = splitLine(line);
    const v = parseNumber(cells[col - 1]);
    if (Number.isFinite(v) && v > 0) rows.push({ date: String(cells[0]).trim().replace(/^"|"$/g, ''), value: v });
  });
  const t0 = Date.parse(rows.length ? rows[0].date : '');
  const t1 = Date.parse(rows.length ? rows[rows.length - 1].date : '');
  if (Number.isFinite(t0) && Number.isFinite(t1) && t0 > t1) rows.reverse();
  return rows;
}

function computeStats(values) {
  if (values.length < 3) throw new Error('need at least 3 monthly values');
  const rets = [];
  for (let i = 1; i < values.length; i++) rets.push(values[i] / values[i - 1] - 1);
  const n = rets.length;
  const mean = rets.reduce(function (a, b) { return a + b; }, 0) / n;
  const ss = rets.reduce(function (a, r) { return a + (r - mean) * (r - mean); }, 0);
  let peak = values[0], peakIdx = 0, maxDD = 0, ddPeak = 0, ddLow = 0;
  values.forEach(function (v, i) {
    if (v > peak) { peak = v; peakIdx = i; }
    const dd = v / peak - 1;
    if (dd < maxDD) { maxDD = dd; ddPeak = peakIdx; ddLow = i; }
  });
  return {
    months: n,
    years: n / 12,
    cagr: Math.pow(values[values.length - 1] / values[0], 12 / n) - 1,
    volSample: Math.sqrt(ss / (n - 1)) * Math.sqrt(12),
    volPopulation: Math.sqrt(ss / n) * Math.sqrt(12),
    maxDrawdown: maxDD,
    drawdownPeakIndex: ddPeak,
    drawdownLowIndex: ddLow
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const file = args.find(function (a) { return !a.startsWith('--'); });
  const colArg = args.indexOf('--col');
  const col = colArg >= 0 ? parseInt(args[colArg + 1], 10) : 2;
  if (!file || !(col >= 2)) {
    console.error('Usage: node tests/stats-from-csv.js <file.csv> [--col N]   (N >= 2, default 2)');
    process.exit(2);
  }
  const rows = readSeries(fs.readFileSync(file, 'utf8'), col);
  const st = computeStats(rows.map(function (r) { return r.value; }));
  const pct = function (x) { return (x * 100).toFixed(2) + '%'; };
  console.log('File: ' + file + ' (column ' + col + ')');
  console.log('Values used: ' + rows.length + ', from ' + rows[0].date + ' to ' + rows[rows.length - 1].date +
    ' (' + st.months + ' monthly returns = ' + st.years.toFixed(2) + ' years)');
  console.log('CAGR:                      ' + pct(st.cagr));
  console.log('Volatility (sample, n-1):  ' + pct(st.volSample));
  console.log('Volatility (population):   ' + pct(st.volPopulation));
  console.log('Max drawdown:              ' + pct(st.maxDrawdown) + ' (peak ' + rows[st.drawdownPeakIndex].date + ', low ' + rows[st.drawdownLowIndex].date + ')');
  console.log('Compare with the figures in js/data.js and on the source page (same period, same currency).');
}

module.exports = { parseNumber: parseNumber, readSeries: readSeries, computeStats: computeStats };
