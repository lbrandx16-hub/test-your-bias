/*
 * Test Your Biases - small SVG charts (no external libraries)
 *   radar(items)               items = [{ label, value (0-100) or null }]
 *   lineChart(series, labels)  series = [{ name, values, color, dash }]
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TYB = root.TYB || {};
    root.TYB.charts = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var INK = '#1F2A1C';
  var MUTED = '#5B6654';
  var GRID = '#D6DDCD';

  function svgEl(tag, attrs, text) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function radar(items, opts) {
    opts = opts || {};
    var compact = !!opts.compact;
    var W = compact ? 440 : 560;
    var H = compact ? 370 : 450;
    var cx = W / 2;
    var cy = H / 2;
    var R = compact ? 100 : 145;
    var labelFont = compact ? 13 : 15;
    var valueFont = compact ? 12 : 13;
    var n = items.length;
    var desc = items.map(function (it) {
      return it.label + ': ' + (it.value === null ? 'not measurable' : Math.round(it.value));
    }).join(', ');
    var svg = svgEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img',
      'aria-label': (opts.title || 'Decision profile') + '. ' + desc
    });

    function point(i, r) {
      var a = -Math.PI / 2 + 2 * Math.PI * i / n;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    }
    function poly(r) {
      var pts = [];
      for (var i = 0; i < n; i++) pts.push(point(i, r).map(function (v) { return v.toFixed(1); }).join(','));
      return pts.join(' ');
    }

    [25, 50, 75, 100].forEach(function (lvl) {
      svg.appendChild(svgEl('polygon', { points: poly(R * lvl / 100), fill: lvl === 100 ? '#FBFCF8' : 'none', stroke: GRID, 'stroke-width': 1 }));
    });
    for (var i = 0; i < n; i++) {
      var p = point(i, R);
      svg.appendChild(svgEl('line', { x1: cx, y1: cy, x2: p[0].toFixed(1), y2: p[1].toFixed(1), stroke: GRID, 'stroke-width': 1 }));
    }
    [50, 100].forEach(function (lvl) {
      svg.appendChild(svgEl('text', { x: cx + 4, y: (cy - R * lvl / 100 + 12).toFixed(1), 'font-size': 10, fill: MUTED }, String(lvl)));
    });

    var pts = items.map(function (it, idx) {
      var v = it.value === null ? 0 : Math.max(0, Math.min(100, it.value));
      return point(idx, R * v / 100);
    });
    svg.appendChild(svgEl('polygon', {
      points: pts.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' '),
      fill: '#7D8F69', 'fill-opacity': 0.35, stroke: '#3E4B33', 'stroke-width': 2
    }));
    pts.forEach(function (q) {
      svg.appendChild(svgEl('circle', { cx: q[0].toFixed(1), cy: q[1].toFixed(1), r: 4, fill: '#3E4B33' }));
    });

    items.forEach(function (it, idx) {
      var lp = point(idx, R + (compact ? 22 : 28));
      var cos = Math.cos(-Math.PI / 2 + 2 * Math.PI * idx / n);
      var anchor = Math.abs(cos) < 0.2 ? 'middle' : (cos > 0 ? 'start' : 'end');
      var t = svgEl('text', { x: lp[0].toFixed(1), y: (lp[1] + 4).toFixed(1), 'text-anchor': anchor, 'font-size': labelFont, 'font-weight': 600, fill: INK });
      t.appendChild(svgEl('tspan', {}, it.label));
      var v = svgEl('tspan', { x: lp[0].toFixed(1), dy: valueFont + 4, 'font-size': valueFont, 'font-weight': 400, fill: MUTED },
        it.value === null ? 'n/a' : String(Math.round(it.value)));
      t.appendChild(v);
      svg.appendChild(t);
    });
    return svg;
  }

  function lineChart(series, labels, opts) {
    opts = opts || {};
    var compact = !!opts.compact;
    var W = compact ? 420 : 760, H = compact ? 300 : 320;
    var L = compact ? 54 : 64, Rp = compact ? 14 : 20, T = 34, B = 44;
    var all = [];
    series.forEach(function (s) { all = all.concat(s.values); });
    var min = Math.min.apply(null, all);
    var max = Math.max.apply(null, all);
    var step = 10;
    if (max - min > 120) step = 25;
    if (max - min > 300) step = 50;
    var yMin = Math.floor(min / step) * step;
    var yMax = Math.ceil(max / step) * step;
    if (yMax === yMin) yMax = yMin + step;
    var nX = labels.length;
    function x(i) { return L + (W - L - Rp) * i / (nX - 1); }
    function y(v) { return T + (H - T - B) * (1 - (v - yMin) / (yMax - yMin)); }

    var desc = series.map(function (s) {
      return s.name + ': ' + s.values.map(function (v, i) { return labels[i] + ' ' + v.toFixed(1); }).join(', ');
    }).join('. ');
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': (opts.title || 'Chart') + '. ' + desc });

    for (var g = yMin; g <= yMax + 1e-9; g += step) {
      svg.appendChild(svgEl('line', { x1: L, x2: W - Rp, y1: y(g).toFixed(1), y2: y(g).toFixed(1), stroke: GRID, 'stroke-width': 1 }));
      svg.appendChild(svgEl('text', { x: L - 10, y: (y(g) + 4).toFixed(1), 'text-anchor': 'end', 'font-size': 12, fill: MUTED }, (opts.unitPrefix || '') + g + (opts.unitSuffix || '')));
    }
    labels.forEach(function (lab, i) {
      svg.appendChild(svgEl('text', { x: x(i).toFixed(1), y: H - 16, 'text-anchor': 'middle', 'font-size': 12, fill: MUTED }, lab));
    });

    series.forEach(function (s) {
      var d = s.values.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join(' ');
      var attrs = { d: d, fill: 'none', stroke: s.color, 'stroke-width': s.width || 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
      if (s.dash) attrs['stroke-dasharray'] = s.dash;
      svg.appendChild(svgEl('path', attrs));
      s.values.forEach(function (v, i) {
        svg.appendChild(svgEl('circle', { cx: x(i).toFixed(1), cy: y(v).toFixed(1), r: s.dash ? 3 : 4.5, fill: s.color }));
      });
    });

    var lx = L;
    series.forEach(function (s) {
      var line = svgEl('line', { x1: lx, x2: lx + 26, y1: 14, y2: 14, stroke: s.color, 'stroke-width': 3 });
      if (s.dash) line.setAttribute('stroke-dasharray', s.dash);
      svg.appendChild(line);
      svg.appendChild(svgEl('text', { x: lx + 34, y: 18, 'font-size': 13, fill: INK, 'font-weight': 600 }, s.name));
      lx += 52 + s.name.length * 8;
    });
    return svg;
  }

  return { radar: radar, lineChart: lineChart };
});
