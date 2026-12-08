// Pure soccer simulation. No DOM, audio, clock or rendering dependencies.
(function (root) {
  'use strict';
  const C = root.LLConfig;
  const F = C.pitch;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const length = (x, y) => Math.hypot(x, y);
  const distance = (a, b) => length(a.x - b.x, a.y - b.y);
  const direction = (team) => team === 0 ? 1 : -1;
  function createWorld(seed = 1) {
    const random = root.LLRandom(seed);
    const state = {
      seed, phase: 'title', paused: false, mode: 'match', local: false, difficulty: 'Normal',
      players: [], ball: {}, score: [0, 0], clock: C.duration, elapsed: 0, phaseTime: 0,
      selected: [4, 9], switchTime: [0, 0], events: [], particles: [], trail: [],
      scorer: '', scoringTeam: 0, kickoffTeam: 0, stats: { shots: [0, 0], saves: [0, 0], passes: [0, 0] },
      penalty: { team: 0, attempts: [[], []], number: 0, timer: 0, aim: 0, released: false },
      cameraShake: 0, banner: ''
    };
    function emit(type, data = {}) { state.events.push({ type, ...data }); }
    function makePlayers() {
      state.players = [];
      for (let team = 0; team < 2; team++) {
        for (let slot = 0; slot < 5; slot++) {
          state.players.push({ id: team * 5 + slot, team, slot, number: [1, 4, 7, 8, 9][slot],
            name: C.surnames[team][slot], x: 0, y: 0, vx: 0, vy: 0,
            ax: direction(team), ay: 0, aimX: direction(team), aimY: 0, stamina: 1, charge: 0, slide: 0,
            cooldown: 0, stun: 0, think: random() * 0.4, dive: 0, gait: random() * 6.28 });
        }
      }
    }
    function ballAt(x, y, owner = null) {
      state.ball = { x, y, vx: 0, vy: 0, spin: 0, owner, lastTouch: owner, lock: 0, height: 0 };
      state.trail = [];
    }
    function formation(kickoffTeam) {
      const spots = [[36, 250], [255, 250], [370, 125], [370, 375], [485, 250]];
      for (const p of state.players) {
        const [x, y] = spots[p.slot];
        p.x = p.team === 0 ? F.left + x : F.right - x;
        p.y = F.top + y; p.vx = 0; p.vy = 0; p.charge = 0;
        p.slide = 0; p.stun = 0; p.cooldown = 0; p.ax = direction(p.team); p.ay = 0;
      }
      const p = state.players[kickoffTeam * 5 + 4];
      p.x = 640 - direction(kickoffTeam) * 17; p.y = F.cy;
      const rival = state.players[(1 - kickoffTeam) * 5 + 4];
      rival.x = 640 + direction(kickoffTeam) * 140;
      ballAt(640, F.cy, p.id);
      state.selected = [4, 9]; state.switchTime = [0, 0];
      state.kickoffTeam = kickoffTeam;
    }
    function start(options = {}) {
      state.mode = options.mode || 'match'; state.local = Boolean(options.local);
      state.difficulty = C.difficulty[options.difficulty] ? options.difficulty : 'Normal';
      state.score = [0, 0]; state.clock = C.duration; state.elapsed = 0; state.paused = false;
      state.stats = { shots: [0, 0], saves: [0, 0], passes: [0, 0] };
      state.events = []; state.particles = []; state.scorer = ''; state.cameraShake = 0;
      makePlayers();
      if (state.mode === 'penalty') {
        state.penalty = { team: 0, attempts: [[], []], number: 0, timer: 7, aim: 0, released: false };
        preparePenalty();
      } else {
        formation(0); state.phase = 'kickoff'; state.phaseTime = 1.25;
        emit('whistle');
      }
    }
    function nearest(team) {
      let best = null; let score = Infinity;
      for (const p of state.players) {
        if (p.team !== team || p.slot === 0) continue;
        const d = distance(p, state.ball) + (p.stun > 0 ? 200 : 0);
        if (d < score) { best = p; score = d; }
      }
      return best;
    }
    function select(team, force = false) {
      const b = state.ball;
      const owned = b.owner === null ? null : state.players[b.owner];
      const next = !force && owned?.team === team && owned.slot !== 0 ? owned : nearest(team);
      if (next) state.selected[team] = next.id;
      state.switchTime[team] = force ? 0.9 : 0.4;
    }
    function takeBall(p) {
      state.ball.owner = p.id; state.ball.lastTouch = p.id;
      state.ball.vx = p.vx; state.ball.vy = p.vy; state.ball.lock = 0;
      if (p.slot !== 0) { state.selected[p.team] = p.id; state.switchTime[p.team] = 0.6; }
    }
    function kick(p, ux, uy, speed, kind) {
      const b = state.ball;
      const norm = length(ux, uy) || 1; ux /= norm; uy /= norm;
      b.owner = null; b.x = p.x + ux * 23; b.y = p.y + uy * 23;
      b.vx = ux * speed + p.vx * 0.18; b.vy = uy * speed + p.vy * 0.18;
      b.lastTouch = p.id; b.lock = 0.17; b.height = kind === 'shot' ? 4 : 0;
      p.charge = 0; p.cooldown = 0.28;
      emit('kick', { power: speed / 850 });
      if (kind === 'shot') state.stats.shots[p.team]++;
      if (kind === 'pass') state.stats.passes[p.team]++;
    }
    function shotDirection(p, input) {
      let dx = input.x || 0; let dy = input.y || 0;
      if (length(dx, dy) < 0.1) {
        dx = direction(p.team); dy = (F.cy - p.y) / Math.max(120, Math.abs((p.team === 0 ? F.right : F.left) - p.x));
      }
      const n = length(dx, dy) || 1;
      return { x: dx / n, y: dy / n };
    }
    function shoot(p, input, power) {
      const aim = shotDirection(p, input);
      // Direction keys steer the shot; stationary shots point toward the goal centre.
      kick(p, aim.x, aim.y, 460 + clamp(power, 0, 1) * 470, 'shot');
    }
    function pass(p, input) {
      let best = null; let bestScore = -Infinity;
      const dx = input.x || direction(p.team); const dy = input.y || 0;
      for (const q of state.players) {
        if (q.team !== p.team || q.id === p.id || q.slot === 0) continue;
        const d = distance(p, q); const alignment = ((q.x - p.x) * dx + (q.y - p.y) * dy) / Math.max(d, 1);
        const score = alignment * 160 - d * 0.22;
        if (score > bestScore) { bestScore = score; best = q; }
      }
      if (best) {
        kick(p, best.x + best.vx * 0.28 - p.x, best.y + best.vy * 0.28 - p.y, clamp(distance(p, best) * 1.6, 330, 600), 'pass');
        state.selected[p.team] = best.id; state.switchTime[p.team] = 0.95;
      }
    }
    function slide(p) {
      if (p.cooldown > 0 || p.stamina < 0.18) return;
      p.slide = 0.32; p.cooldown = 1.05; p.stamina -= 0.18;
      p.vx = p.ax * 440; p.vy = p.ay * 440;
      emit('slide');
    }
    function move(p, input, dt, speedScale = 1) {
      p.cooldown = Math.max(0, p.cooldown - dt); p.stun = Math.max(0, p.stun - dt);
      p.slide = Math.max(0, p.slide - dt); p.dive = Math.max(0, p.dive - dt);
      let dx = input.x || 0; let dy = input.y || 0;
      const n = length(dx, dy); if (n > 1) { dx /= n; dy /= n; }
      if (p.stun > 0) { dx = 0; dy = 0; }
      if (n > 0.1 && p.stun === 0 && p.slide === 0) { p.ax = dx / Math.max(length(dx, dy), 0.001); p.ay = dy / Math.max(length(dx, dy), 0.001); }
      const sprint = input.sprint && p.stamina > 0.06 && n > 0 && p.stun === 0;
      p.stamina = clamp(p.stamina + dt * (sprint ? -0.25 : 0.17), 0, 1);
      if (p.slide <= 0) {
        const top = (sprint ? 270 : 191) * speedScale * (p.stun > 0 ? 0.2 : 1);
        const response = 1 - Math.exp(-dt * (n > 0 ? 8 : 6));
        p.vx += (dx * top - p.vx) * response;
        p.vy += (dy * top - p.vy) * response;
      } else { p.vx *= Math.exp(-dt * 1.8); p.vy *= Math.exp(-dt * 1.8); }
      p.x = clamp(p.x + p.vx * dt, F.left + 15, F.right - 15);
      p.y = clamp(p.y + p.vy * dt, F.top + 15, F.bottom - 15);
      p.gait += length(p.vx, p.vy) * dt * 0.075;
    }
    function ai(p, dt) {
      const b = state.ball; const diff = C.difficulty[state.difficulty];
      const owner = b.owner === null ? null : state.players[b.owner];
      const enemy = owner && owner.team !== p.team;
      const goalX = p.team === 0 ? F.right : F.left;
      let tx; let ty; let sprint = false;
      p.think -= dt;
      if (owner === p) {
        tx = goalX; ty = F.cy + Math.sin(state.elapsed * 1.3 + p.id) * 34;
        sprint = Math.abs(p.x - goalX) > 220;
        if (p.think <= 0 && p.cooldown <= 0) {
          p.think = diff.think;
          if (Math.abs(p.x - goalX) < 330) {
            const error = (random() - 0.5) * diff.error * 2;
            kick(p, goalX - p.x, F.cy + error - p.y, 650 + random() * 170, 'shot');
          } else {
            const threat = state.players.some(q => q.team !== p.team && distance(q, p) < 65);
            if (threat && random() > 0.38) pass(p, { x: direction(p.team), y: 0 });
          }
        }
      } else if (nearest(p.team)?.id === p.id && (!owner || enemy)) {
        tx = b.x + b.vx * 0.12; ty = b.y + b.vy * 0.12; sprint = distance(p, b) > 100;
        if (enemy && distance(p, owner) < 48 && p.cooldown <= 0 && p.think <= 0) {
          p.think = diff.think;
          if (random() < 0.45) slide(p);
        }
      } else {
        const progress = (b.x - 640) * 0.32;
        const homeX = [0, 280, 440, 440, 600][p.slot];
        tx = (p.team === 0 ? F.left + homeX : F.right - homeX) + progress;
        ty = F.top + [250, 250, 115, 385, 250][p.slot] + (b.y - F.cy) * 0.25;
        if (owner?.team === p.team && p.slot >= 2) tx += direction(p.team) * 85;
      }
      const dx = tx - p.x; const dy = ty - p.y; const d = length(dx, dy);
      return { x: d > 12 ? dx / d : 0, y: d > 12 ? dy / d : 0, sprint };
    }
    function keeper(p, dt, manual = null) {
      const b = state.ball; const diff = C.difficulty[state.difficulty];
      const defendingX = p.team === 0 ? F.left + 27 : F.right - 27;
      const toward = p.team === 0 ? b.vx < -100 : b.vx > 100;
      let target = clamp(b.y, F.cy - F.mouth + 14, F.cy + F.mouth - 14);
      const arrival = Math.abs((defendingX - b.x) / (b.vx || 1));
      if (toward && arrival < 0.65) target = clamp(b.y + b.vy * arrival, F.cy - F.mouth + 4, F.cy + F.mouth - 4);
      if (manual && Math.abs(manual.y) > 0) target = p.y + manual.y * 100;
      if (state.mode === 'penalty' && state.penalty.released) {
        p.reaction = Math.max(0, (p.reaction || 0) - dt);
        if (p.reaction > 0) target = p.y;
      }
      const cap = (p.dive > 0 ? (state.mode === 'penalty' ? 320 : 460) : 182) * (p.team === 1 ? diff.keeper : 1);
      if (toward && arrival < 0.38 && p.cooldown <= 0 && Math.abs(target - p.y) > 15) {
        p.dive = 0.4; p.cooldown = 1.1; emit('dive');
      }
      p.cooldown = Math.max(0, p.cooldown - dt); p.dive = Math.max(0, p.dive - dt);
      p.vy = clamp((target - p.y) * 7, -cap, cap); p.y += p.vy * dt;
      p.x += (defendingX - p.x) * Math.min(1, dt * 8); p.gait += Math.abs(p.vy) * dt * 0.05;
      if (b.owner === p.id) {
        p.think -= dt;
        if (p.think <= 0) {
          p.think = 0.6; pass(p, { x: direction(p.team), y: (random() - 0.5) * 0.6 });
        }
      }
    }
    function celebrate(team) {
      if (state.mode === 'penalty') { penaltyResult(true); return; }
      state.score[team]++; state.scoringTeam = team;
      const scorer = state.players[state.ball.lastTouch];
      state.scorer = scorer ? `${scorer.name}  ${scorer.number}${scorer.team !== team ? ' · OWN GOAL' : ''}` : C.names[team];
      state.phase = 'goal'; state.phaseTime = 2.7; state.cameraShake = 9;
      state.ball.owner = null; state.ball.vx *= 0.12; state.ball.vy *= 0.12;
      for (let i = 0; i < 110; i++) state.particles.push({ x: 640, y: 350, vx: (random() - 0.5) * 650, vy: -random() * 370, life: 2 + random(), color: i % 3 === 0 ? '#f8d77a' : C.colors[team], angle: random() * 7 });
      emit('goal', { team });
    }
    function finish() {
      state.phase = 'end'; state.phaseTime = 0;
      state.ball.owner = null; emit('fulltime');
    }
    function updateBall(dt) {
      const b = state.ball;
      b.lock = Math.max(0, b.lock - dt);
      if (b.owner !== null) {
        const p = state.players[b.owner];
        b.x = p.x + p.ax * 19; b.y = p.y + p.ay * 19;
        b.vx = p.vx; b.vy = p.vy; b.spin += length(p.vx, p.vy) * dt * 0.065;
        b.height = Math.abs(Math.sin(p.gait)) * 2;
        return;
      }
      const steps = Math.max(1, Math.ceil(length(b.vx, b.vy) * dt / 5));
      const sub = dt / steps;
      for (let step = 0; step < steps; step++) {
        const oldX = b.x; const oldY = b.y;
        b.x += b.vx * sub; b.y += b.vy * sub;
        const goalMin = F.cy - F.mouth + C.ballRadius;
        const goalMax = F.cy + F.mouth - C.ballRadius;
        if (b.y < F.top + 7 || b.y > F.bottom - 7) {
          b.y = clamp(b.y, F.top + 7, F.bottom - 7); b.vy *= -0.78; emit('bounce');
        }
        const crossesLeft = b.x < F.left + 7; const crossesRight = b.x > F.right - 7;
        if (crossesLeft || crossesRight) {
          // Interpolate at the goal line, so a fast diagonal shot cannot teleport past a post.
          const edge = crossesLeft ? F.left : F.right;
          const t = clamp((edge - oldX) / (b.x - oldX || 1), 0, 1);
          const crossingY = oldY + (b.y - oldY) * t;
          if (crossingY > goalMin && crossingY < goalMax) {
            if (b.x < F.left - 7 || b.x > F.right + 7) { celebrate(crossesLeft ? 1 : 0); return; }
          } else {
            b.x = clamp(b.x, F.left + 7, F.right - 7); b.vx *= -0.8; emit('bounce');
          }
        }
        for (const p of state.players) {
          if (p.stun > 0 || b.lock > 0 || (state.mode === 'penalty' && p.slot !== 0)) continue;
          const reach = p.slot === 0 ? (p.dive > 0 ? (state.mode === 'penalty' ? 26 : 33) : 22) : C.radius + 7;
          if (distance(p, b) >= reach) continue;
          const speed = length(b.vx, b.vy);
          if (p.slot === 0) {
            state.stats.saves[p.team]++; emit('save', { team: p.team });
            if (state.mode === 'penalty') { penaltyResult(false); return; }
            if (speed > 690) {
              b.vx = direction(p.team) * speed * 0.45; b.vy = (b.y - p.y) * 12;
              b.lastTouch = p.id; b.lock = 0.18;
            } else { p.think = 0.48; takeBall(p); return; }
          } else if (speed < 330 || state.players[b.lastTouch]?.team === p.team) {
            takeBall(p); return;
          } else {
            let nx = b.x - p.x; let ny = b.y - p.y; const n = length(nx, ny) || 1; nx /= n; ny /= n;
            const impact = b.vx * nx + b.vy * ny;
            if (impact < 0) { b.vx -= 1.4 * impact * nx; b.vy -= 1.4 * impact * ny; }
            b.x = p.x + nx * (reach + 1); b.y = p.y + ny * (reach + 1);
            b.lastTouch = p.id; b.lock = 0.07; emit('bounce');
          }
        }
      }
      const drag = Math.exp(-dt * 0.62); b.vx *= drag; b.vy *= drag;
      b.spin += length(b.vx, b.vy) * dt * 0.055;
      b.height *= Math.exp(-dt * 5);
      if (length(b.vx, b.vy) < 4) { b.vx = 0; b.vy = 0; }
    }
    function contacts() {
      const b = state.ball;
      for (let i = 0; i < state.players.length; i++) {
        const p = state.players[i];
        if (p.slot === 0) continue;
        for (let j = i + 1; j < state.players.length; j++) {
          const q = state.players[j]; if (q.slot === 0) continue;
          let dx = q.x - p.x; let dy = q.y - p.y; const d = length(dx, dy) || 0.01;
          if (d < 27) {
            dx /= d; dy /= d;
            const overlap = (27 - d) * 0.5;
            p.x -= dx * overlap; p.y -= dy * overlap; q.x += dx * overlap; q.y += dy * overlap;
          }
          if (p.team !== q.team && d < 40) {
            const tackler = p.slide > 0 ? p : q.slide > 0 ? q : null;
            const victim = tackler === p ? q : p;
            if (tackler && victim.stun <= 0) {
              victim.stun = 0.52; victim.vx *= 0.25; victim.vy *= 0.25;
              if (b.owner === victim.id) {
                b.owner = null; b.vx = tackler.ax * 330; b.vy = tackler.ay * 330;
                b.lastTouch = tackler.id; b.lock = 0.12; emit('tackle');
              }
            }
          }
        }
        // Gentle shoulder pressure wins possession only after a sustained close approach.
        if (b.owner !== null && p.team !== state.players[b.owner].team && p.slide <= 0 && p.stun <= 0 && distance(p, state.players[b.owner]) < 30) {
          p.pressure = (p.pressure || 0) + C.STEP;
          if (p.pressure > 0.35) { takeBall(p); p.pressure = 0; emit('tackle'); }
        } else p.pressure = 0;
        p.x = clamp(p.x, F.left + 15, F.right - 15); p.y = clamp(p.y, F.top + 15, F.bottom - 15);
      }
    }
    function preparePenalty() {
      const pen = state.penalty; const team = pen.team;
      formation(team);
      for (const p of state.players) {
        if (p.slot !== 0) { p.x = 340 + p.id * 51; p.y = F.bottom - 22; }
      }
      const shooter = state.players[team * 5 + 4];
      shooter.x = team === 0 ? 1000 : 280; shooter.y = F.cy; shooter.charge = 0;
      shooter.ax = direction(team); shooter.ay = 0;
      const gk = state.players[(1 - team) * 5]; gk.y = F.cy; gk.dive = 0; gk.cooldown = 0;
      gk.reaction = team === 1 ? 0.17 : state.difficulty === 'Hard' ? 0.13 : state.difficulty === 'Easy' ? 0.21 : 0.17;
      ballAt(shooter.x + direction(team) * 19, F.cy, shooter.id);
      pen.timer = 7; pen.aim = 0; pen.released = false;
      state.phase = 'penaltyReady'; state.phaseTime = 1; emit('whistle');
    }
    function penaltyResult(scored) {
      if (state.phase !== 'penalty') return;
      const pen = state.penalty; pen.attempts[pen.team].push(scored);
      if (scored) { state.score[pen.team]++; emit('goal', { team: pen.team }); }
      else emit('save');
      state.scoringTeam = pen.team; state.banner = scored ? 'IN THE NET' : 'DENIED';
      state.phase = 'penaltyResult'; state.phaseTime = 1.5;
    }
    function penaltyOver() {
      const a = state.penalty.attempts;
      const remain = a.map(t => Math.max(0, 5 - t.length));
      if (a[0].length >= 5 && a[1].length >= 5) return a[0].length === a[1].length && state.score[0] !== state.score[1];
      return state.score[0] > state.score[1] + remain[1] || state.score[1] > state.score[0] + remain[0];
    }
    function penaltyStep(dt, controls) {
      const pen = state.penalty; pen.timer -= dt;
      const p = state.players[pen.team * 5 + 4];
      const input = controls[pen.team];
      const human = Boolean(input);
      const defending = 1 - pen.team;
      if (!pen.released) {
        if (human) {
          pen.aim = clamp(pen.aim + (input.y || 0) * dt * 1.1, -0.42, 0.42);
          if (input.shootHeld) p.charge = clamp(p.charge + dt * 0.8, 0, 1);
          if (input.shoot) {
            kick(p, direction(pen.team), pen.aim, 540 + p.charge * 390, 'shot'); pen.released = true;
          }
        } else if (pen.timer < 5.3) {
          const corner = (random() < 0.5 ? -1 : 1) * (0.20 + random() * 0.23);
          kick(p, direction(pen.team), corner, 730 + random() * 180, 'shot'); pen.released = true;
        }
      }
      keeper(state.players[defending * 5], dt, controls[defending]);
      updateBall(dt);
      if (state.phase === 'penalty' && (pen.timer <= 0 || (pen.released && length(state.ball.vx, state.ball.vy) < 20))) penaltyResult(false);
    }
    function step(dt, controls = []) {
      if (state.paused || state.phase === 'title' || state.phase === 'end') return;
      state.elapsed += dt; state.cameraShake *= Math.exp(-dt * 10);
      for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt; p.angle += dt * 4; }
      state.particles = state.particles.filter(p => p.life > 0);
      if (state.phase === 'goal') {
        state.phaseTime -= dt;
        if (state.phaseTime <= 0) {
          if (Math.max(...state.score) >= C.limit || state.clock <= 0) finish();
          else { formation(1 - state.scoringTeam); state.phase = 'kickoff'; state.phaseTime = 1.2; emit('whistle'); }
        }
        return;
      }
      if (state.phase === 'kickoff' || state.phase === 'penaltyReady') {
        state.phaseTime -= dt;
        if (state.phaseTime <= 0) state.phase = state.phase === 'kickoff' ? 'play' : 'penalty';
        return;
      }
      if (state.phase === 'penaltyResult') {
        state.phaseTime -= dt;
        if (state.phaseTime <= 0) {
          if (penaltyOver()) finish();
          else { state.penalty.team = 1 - state.penalty.team; state.penalty.number++; preparePenalty(); }
        }
        return;
      }
      if (state.phase === 'penalty') { penaltyStep(dt, controls); return; }
      state.clock = Math.max(0, state.clock - dt);
      if (state.clock <= 0) { finish(); return; }
      for (let team = 0; team < 2; team++) {
        state.switchTime[team] -= dt;
        if (controls[team]?.switch) select(team, true);
        else if (state.switchTime[team] <= 0) select(team);
      }
      for (const p of state.players) {
        if (p.slot === 0) { keeper(p, dt); continue; }
        const human = p.id === state.selected[p.team] && controls[p.team];
        const input = human || ai(p, dt);
        if (human) {
          if (input.slide) slide(p);
          if (input.shootHeld && state.ball.owner === p.id) {
            p.charge = clamp(p.charge + dt * 0.85, 0, 1);
            const aim = shotDirection(p, input); p.aimX = aim.x; p.aimY = aim.y;
          }
          if (state.ball.owner === p.id && p.cooldown <= 0) {
            if (input.pass) pass(p, input);
            else if (input.shoot) shoot(p, input, Math.max(0.1, p.charge));
          }
          if (!input.shootHeld && !input.shoot) p.charge = 0;
        }
        move(p, input, dt, p.team === 1 && !state.local ? C.difficulty[state.difficulty].speed : 1);
      }
      contacts(); updateBall(dt);
      if (state.ball.owner === null && length(state.ball.vx, state.ball.vy) > 220) {
        state.trail.unshift({ x: state.ball.x, y: state.ball.y }); if (state.trail.length > 12) state.trail.pop();
      } else if (state.trail.length) state.trail.pop();
    }
    makePlayers(); formation(0);
    return { state, start, step, select, shoot, pass, kick, celebrate, finish, preparePenalty, penaltyResult, penaltyOver,
      drainEvents() { return state.events.splice(0); } };
  }
  const api = { createWorld, clamp, distance };
  root.LLWorld = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
