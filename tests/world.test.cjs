// Run: node --test tests/world.test.cjs. No browser and no third-party packages.
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../game/src/config.js'); require('../game/src/random.js');
const { createWorld } = require('../game/src/world.js');
const DT = 1 / 120;
const neutral = () => [{ x: 0, y: 0 }, { x: 0, y: 0 }];
function fixture(seed = 5) { const w = createWorld(seed); w.start({ local: true }); w.state.phase = 'play'; return w; }
function ticks(w, n, input = neutral()) { for (let i = 0; i < n; i++) w.step(DT, input); }
function loose(w, x, y, vx, vy) {
  Object.assign(w.state.ball, { owner: null, lastTouch: 4, x, y, vx, vy, lock: 1 });
}

test('kickoff, pause and clock expiry have separate timing', () => {
  const w = createWorld(1); w.start(); ticks(w, 120); assert.equal(w.state.clock, 120);
  ticks(w, 31); assert.equal(w.state.phase, 'play');
  const time = w.state.clock; w.state.paused = true; ticks(w, 60); assert.equal(w.state.clock, time);
  w.state.paused = false; w.state.clock = 0.001; ticks(w, 1); assert.equal(w.state.phase, 'end');
});
test('movement has acceleration, coasting and finite sprint stamina', () => {
  const w = fixture(); const p = w.state.players[4];
  ticks(w, 10, [{ x: 1, y: 0, sprint: true }, null]);
  assert.ok(p.vx > 60 && p.vx < 270); assert.ok(p.stamina < 1);
  const old = p.x; const speed = p.vx; ticks(w, 1); assert.ok(p.x > old); assert.ok(p.vx < speed);
  ticks(w, 90); assert.ok(Math.abs(p.vx) < 5); assert.ok(p.stamina <= 1 && p.stamina > 0);
});
test('charged aim produces a fast shot and releases ownership', () => {
  const w = fixture(); const p = w.state.players[4];
  ticks(w, 110, [{ x: 0, y: 0, shootHeld: true }, null]); assert.ok(p.charge > 0.7);
  ticks(w, 1, [{ x: 1, y: -0.1, shoot: true }, null]);
  const b = w.state.ball; assert.equal(b.owner, null); assert.ok(b.vx > 800); assert.ok(b.vy < 0); assert.equal(w.state.stats.shots[0], 1);
});
test('directional pass transfers selection to a teammate', () => {
  const w = fixture(); w.pass(w.state.players[4], { x: -1, y: -1 });
  assert.equal(w.state.ball.owner, null); assert.ok(w.state.selected[0] < 4); assert.equal(w.state.stats.passes[0], 1); assert.ok(w.state.ball.vx < 0);
});
test('manual switch selects nearest outfielder, never the goalkeeper', () => {
  const w = fixture(); const p = w.state.players[2]; loose(w, p.x + 2, p.y + 2, 0, 0); w.select(0, true); assert.equal(w.state.selected[0], 2);
});
test('ball friction and solid touchlines preserve the field', () => {
  const w = fixture(); loose(w, 800, 194, 10, -600); ticks(w, 3);
  assert.ok(w.state.ball.vy > 0); assert.ok(w.state.ball.y >= 191);
  loose(w, 111, 250, -600, 0); ticks(w, 3); assert.ok(w.state.ball.vx > 0); assert.deepEqual(w.state.score, [0, 0]);
  loose(w, 800, 350, 300, 0); ticks(w, 2); assert.ok(Math.hypot(w.state.ball.vx, w.state.ball.vy) < 300);
});
test('goal mouth scores once, names scorer and restarts for conceding side', () => {
  const w = fixture(); loose(w, 1186, 400, 700, 0); ticks(w, 1);
  assert.equal(w.state.phase, 'goal'); assert.deepEqual(w.state.score, [1, 0]); assert.match(w.state.scorer, /SOL/);
  ticks(w, 330); assert.equal(w.state.phase, 'kickoff'); assert.equal(w.state.kickoffTeam, 1); assert.equal(w.state.ball.owner, 9);
});
test('third goal leads to full-time; an own goal credits the other team', () => {
  const w = fixture(); w.state.score = [2, 1]; loose(w, 1186, 400, 700, 0); w.state.ball.lastTouch = 9; ticks(w, 1);
  assert.match(w.state.scorer, /OWN GOAL/); ticks(w, 330); assert.equal(w.state.phase, 'end'); assert.deepEqual(w.state.score, [3, 1]);
});
test('sliding tackle knocks a carrier off the ball', () => {
  const w = fixture(); const a = w.state.players[4]; const b = w.state.players[9];
  Object.assign(a, { x: 650, y: 434, vx: 0, vy: 0 }); Object.assign(b, { x: 681, y: 434, ax: -1, ay: 0, cooldown: 0 });
  ticks(w, 1, [{ x: 0, y: 0 }, { x: -1, y: 0, slide: true }]);
  assert.ok(a.stun > 0); assert.notEqual(w.state.ball.owner, 4); assert.ok(b.slide > 0); assert.ok(b.stamina < 1);
});
test('keeper predicts a shot and initiates a dive', () => {
  const w = fixture(); const keeper = w.state.players[5]; loose(w, 1000, 380, 800, 0); ticks(w, 1);
  assert.ok(keeper.dive > 0); assert.ok(keeper.vy < 0);
});
test('penalty goal must cross the goal line, not merely enter the mouth', () => {
  const w = createWorld(4); w.start({ mode: 'penalty' }); const s = w.state;
  s.phase = 'penalty'; s.penalty.released = true; loose(w, 1178, 390, 800, 0); ticks(w, 1);
  assert.equal(s.phase, 'penalty'); ticks(w, 1); assert.equal(s.phase, 'penaltyResult'); assert.deepEqual(s.score, [1, 0]);
});
test('shootout clinches in regulation and sudden death allows an equal reply', () => {
  const w = createWorld(2); w.start({ mode: 'penalty' }); const s = w.state;
  s.penalty.attempts = [[true, true, true], [false, false, false]]; s.score = [3, 0]; assert.equal(w.penaltyOver(), true);
  s.penalty.attempts = [Array(6).fill(true), Array(5).fill(true)]; s.score = [6, 5]; assert.equal(w.penaltyOver(), false);
  s.penalty.attempts[1].push(false); assert.equal(w.penaltyOver(), true);
});
test('seeded matches replay byte-identically; every difficulty completes a shootout', () => {
  const snapshot = seed => { const w = createWorld(seed); w.start(); ticks(w, 6000, []); return JSON.stringify(w.state); };
  assert.equal(snapshot(123), snapshot(123)); assert.notEqual(snapshot(123), snapshot(124));
  for (const difficulty of ['Easy', 'Normal', 'Hard']) {
    const w = createWorld(31); w.start({ mode: 'penalty', difficulty });
    for (let i = 0; i < 120 * 180 && w.state.phase !== 'end'; i++) w.step(DT, []);
    assert.equal(w.state.phase, 'end', difficulty); assert.notEqual(w.state.score[0], w.state.score[1]);
  }
});
