// Fixed, seeded moments rendered by exactly the same canvas and UI as interactive play.
(function (root) {
  'use strict';
  root.LLShots = function stageShot(name, world) {
    const s = world.state;
    world.start({ difficulty: 'Normal', local: false });
    s.phase = 'play';
    if (name === 'start') { s.phase = 'title'; return; }
    if (name === 'help') { s.phase = 'title'; return; }
    if (name === 'penalty') { world.start({ mode: 'penalty', local: true }); s.phase = 'penalty'; s.players[4].charge = 0.6; s.penalty.aim = -0.25; return; }
    const spots = [[136, 420], [338, 430], [615, 310], [642, 568], [843, 438], [1153, 444], [944, 355], [880, 515], [735, 390], [534, 479]];
    s.players.forEach((p, i) => { p.x = spots[i][0]; p.y = spots[i][1]; p.vx = i % 2 ? -70 : 100; p.vy = i % 2 ? -25 : 35; p.gait = i * 0.8; });
    s.score = [2, 1]; s.clock = 47; s.elapsed = 76;
    s.selected = [4, 7]; s.ball.owner = 4; s.ball.lastTouch = 4;
    s.players[4].ax = 0.99; s.players[4].ay = -0.12; s.players[4].aimX = 0.99; s.players[4].aimY = -0.12; s.players[4].charge = 0.68;
    s.players[4].stamina = 0.63; s.players[7].stamina = 0.49;
    s.ball.x = 865; s.ball.y = 435; s.ball.spin = 0.72; s.ball.height = 2;
    s.stats = { shots: [8, 6], saves: [5, 4], passes: [18, 12] };
    if (name === 'end') {
      s.score = [2, 2]; s.clock = 18;
      // Run a genuine final goal through collision and match rules, then the full-time whistle.
      const striker = s.players[4]; striker.x = 1110; striker.y = 396;
      s.players[5].y = 493; s.players[5].cooldown = 2;
      world.kick(striker, 1, -0.03, 900, 'shot');
      for (let i = 0; i < 480 && s.phase !== 'end'; i++) world.step(1 / 120, [{ x: 0, y: 0 }, null]);
    }
    if (name === 'goal') { s.score = [1, 1]; world.celebrate(0); for (let i = 0; i < 30; i++) world.step(1 / 120); }
  };
})(globalThis);
