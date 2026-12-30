/*
 * Test Your Biases - seeded random numbers
 *
 * Everything random in the game comes from these functions. The same seed
 * always produces the same numbers, so a session can be reproduced exactly.
 *
 * - mulberry32: small 32-bit pseudo-random number generator (public domain,
 *   Tommy Ettinger). Returns numbers in [0, 1).
 * - hashString: FNV-1a 32-bit hash, used to derive independent "streams"
 *   (for example "returns" or "gambles") from one seed. Adding draws to one
 *   stream therefore never changes the numbers of another stream.
 * - approxNormal: sum of 12 uniform numbers minus 6 (Irwin-Hall). Mean 0,
 *   standard deviation 1, range [-6, 6]. It only uses additions, so the
 *   result is identical in every JavaScript engine (Math.log/Math.cos are
 *   not guaranteed to be bit-identical across browsers).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.TYB = root.TYB || {};
    root.TYB.rng = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAX_SEED = 2147483647;

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function next() {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashString(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  /* An independent random stream for one part of the scenario. */
  function stream(seed, label) {
    return mulberry32(hashString(String(seed) + ':' + label));
  }

  function approxNormal(next) {
    var s = 0;
    for (var i = 0; i < 12; i++) s += next();
    return s - 6;
  }

  /* Fisher-Yates shuffle on a copy of the array. */
  function shuffle(arr, next) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(next() * (i + 1));
      var tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function isValidSeed(s) {
    return typeof s === 'number' && Number.isInteger(s) && s >= 1 && s <= MAX_SEED;
  }

  /* The only non-deterministic step in the whole tool: picking a new seed.
     The seed is shown to the player and stored in the session file. */
  function randomSeed() {
    return 1 + Math.floor(Math.random() * MAX_SEED);
  }

  return {
    MAX_SEED: MAX_SEED,
    mulberry32: mulberry32,
    hashString: hashString,
    stream: stream,
    approxNormal: approxNormal,
    shuffle: shuffle,
    isValidSeed: isValidSeed,
    randomSeed: randomSeed
  };
});
