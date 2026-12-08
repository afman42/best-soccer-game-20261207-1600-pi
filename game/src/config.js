// Shared dimensions and original Lantern League tuning. Classic scripts also work from file://.
(function (root) {
  'use strict';
  const C = {
    W: 1280, H: 800, STEP: 1 / 120,
    pitch: { left: 100, right: 1180, top: 184, bottom: 684, cy: 434, mouth: 76, depth: 34 },
    colors: ['#6ee7cd', '#ff896d'], names: ['TIDE', 'EMBER'],
    surnames: [['VALE', 'REED', 'FINCH', 'NORI', 'SOL'], ['ASH', 'ROOK', 'FLINT', 'LUX', 'KITE']],
    difficulty: { Easy: { speed: 0.79, think: 0.65, error: 54, keeper: 0.75 }, Normal: { speed: 0.94, think: 0.36, error: 28, keeper: 1 }, Hard: { speed: 1.08, think: 0.18, error: 12, keeper: 1.16 } },
    duration: 120, limit: 3, radius: 13, ballRadius: 7,
    keys: [
      { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', pass: 'KeyF', shoot: 'KeyG', sprint: 'ShiftLeft', slide: 'KeyH', switch: 'KeyQ' },
      { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', pass: 'KeyK', shoot: 'KeyL', sprint: 'ShiftRight', slide: 'Semicolon', switch: 'KeyO' }
    ]
  };
  root.LLConfig = C;
  if (typeof module !== 'undefined') module.exports = C;
})(globalThis);
