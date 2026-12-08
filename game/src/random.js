// A seeded xorshift stream, used for AI choices, turf and celebration particles.
(function (root) {
  'use strict';
  function randomFrom(seed) {
    let state = (Number(seed) >>> 0) || 0x7f4a7c15;
    return () => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) / 4294967296;
    };
  }
  root.LLRandom = randomFrom;
  if (typeof module !== 'undefined') module.exports = randomFrom;
})(globalThis);
