// Canvas art for Lantern League. All stadium, figures, nets and effects are drawn here.
(function (root) {
  'use strict';
  const C = root.LLConfig; const F = C.pitch;
  root.LLRenderer = function createRenderer(canvas) {
    const ctx = canvas.getContext('2d', { alpha: false });
    const view = { scale: 1, x: 0, y: 0 };
    const turf = document.createElement('canvas'); turf.width = 1080; turf.height = 500;
    const grass = turf.getContext('2d'); const random = root.LLRandom(9184);
    for (let i = 0; i < 12; i++) {
      grass.fillStyle = i % 2 ? '#226b4d' : '#287755'; grass.fillRect(i * 90, 0, 90, 500);
    }
    for (let i = 0; i < 16000; i++) {
      grass.fillStyle = i % 2 ? 'rgba(203,243,171,.045)' : 'rgba(0,30,20,.07)';
      grass.fillRect(random() * 1080, random() * 500, 1, 2 + random() * 3);
    }
    const shade = grass.createRadialGradient(540, 250, 30, 540, 250, 650);
    shade.addColorStop(0, 'rgba(150,232,164,.04)'); shade.addColorStop(1, 'rgba(0,23,22,.32)'); grass.fillStyle = shade; grass.fillRect(0, 0, 1080, 500);
    function resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
      view.scale = Math.min(canvas.width / C.W, canvas.height / C.H);
      view.x = (canvas.width - C.W * view.scale) / 2; view.y = (canvas.height - C.H * view.scale) / 2;
    }
    function box(x, y, w, h, r, fill, stroke) {
      ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
    }
    function text(value, x, y, size = 16, color = '#edf5e8', align = 'left', weight = 500) {
      ctx.font = `${weight} ${size}px "Trebuchet MS", Arial, sans-serif`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(value, x, y);
    }
    function line(x1, y1, x2, y2, color = '#bbd9ba', width = 2) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
    }
    function circle(x, y, radius, fill, stroke, width = 2) {
      ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
    }
    function stadium(state) {
      ctx.fillStyle = '#0b1c22'; ctx.fillRect(0, 0, 1280, 800);
      const glow = ctx.createRadialGradient(640, 400, 50, 640, 400, 740);
      glow.addColorStop(0, '#254236'); glow.addColorStop(1, '#0b1920'); ctx.fillStyle = glow; ctx.fillRect(0, 110, 1280, 606);
      // Rows of compact, original crowd marks; no texture or font assets.
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 89; col++) {
          const color = (col * 13 + row * 5) % 11;
          ctx.fillStyle = color < 3 ? '#367d71' : color < 5 ? '#98644e' : '#263e40';
          const x = 27 + col * 14; const dy = (col % 3) * 2;
          ctx.fillRect(x, 112 + row * 12 + dy, 5, 6); ctx.fillRect(x, 699 + row * 6, 5, 3);
        }
      }
      box(72, 155, 1136, 22, 3, '#142b2c', '#345246');
      ['LANTERN LEAGUE', 'PLAY UNDER THE LIGHTS', 'TIDE / EMBER', 'THE MIDNIGHT CUP'].forEach((s, i) => text(s, 217 + i * 280, 167, 10, i % 2 ? '#ccbb84' : '#83bca7', 'center', 700));
      // Warm floodlights and their beams.
      for (const x of [52, 1228]) {
        ctx.save(); const beam = ctx.createLinearGradient(x, 120, x === 52 ? 400 : 880, 530);
        beam.addColorStop(0, 'rgba(255,224,144,.075)'); beam.addColorStop(1, 'rgba(255,224,144,0)');
        ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(x - 17, 124); ctx.lineTo(x + 17, 124); ctx.lineTo(x === 52 ? 700 : 580, 675); ctx.lineTo(x === 52 ? 95 : 1185, 675); ctx.fill();
        box(x - 21, 105, 42, 17, 3, '#dfce99');
        for (let i = 0; i < 4; i++) circle(x - 14 + i * 9, 113, 2, '#fff6cf');
        ctx.restore();
      }
      box(92, 176, 1096, 516, 5, '#153d30', '#5c8570');
      ctx.drawImage(turf, 100, 184);
      ctx.lineWidth = 2; ctx.strokeStyle = '#c3d9b7'; ctx.strokeRect(100, 184, 1080, 500);
      line(640, 184, 640, 684); circle(640, F.cy, 72, null, '#bbd9ba'); circle(640, F.cy, 3, '#dce8c5');
      for (const side of [0, 1]) {
        const edge = side === 0 ? 100 : 1180; const d = side === 0 ? 1 : -1;
        ctx.strokeStyle = '#b7d2af'; ctx.lineWidth = 2;
        ctx.strokeRect(side === 0 ? 100 : 1010, 284, 170, 300);
        ctx.strokeRect(side === 0 ? 100 : 1114, 355, 66, 158);
        circle(edge + d * 126, F.cy, 3, '#dce8c5');
        ctx.beginPath(); ctx.arc(edge + d * 126, F.cy, 74, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93); ctx.stroke();
        // Goal net sits outside the live rectangle, with perspective cross-wires.
        const gx = side === 0 ? 64 : 1180;
        box(gx, F.cy - 79, 36, 158, 2, '#142d30');
        for (let y = F.cy - 75; y <= F.cy + 75; y += 10) line(gx + 2, y, gx + 34, y, '#42615e', 1);
        for (let x = gx + 3; x < gx + 36; x += 8) line(x, F.cy - 76, x, F.cy + 76, '#42615e', 1);
        line(edge, F.cy - 78, edge, F.cy + 78, '#faf0cf', 4);
        line(gx, F.cy - 79, gx + 36, F.cy - 79, '#d5dfc3', 3); line(gx, F.cy + 79, gx + 36, F.cy + 79, '#d5dfc3', 3);
        // Corner flags.
        for (const y of [184, 684]) { line(edge, y, edge, y - 18, '#e1dfbb', 2); ctx.fillStyle = side ? '#ff896d' : '#6ee7cd'; ctx.beginPath(); ctx.moveTo(edge, y - 18); ctx.lineTo(edge + d * 13, y - 14); ctx.lineTo(edge, y - 10); ctx.fill(); }
      }
    }
    function player(p, state) {
      const selected = state.selected[p.team] === p.id && p.slot !== 0;
      const held = state.ball.owner === p.id;
      ctx.save(); ctx.translate(p.x, p.y);
      if (p.stun > 0) ctx.globalAlpha = 0.55;
      ctx.fillStyle = 'rgba(0,17,20,.3)'; ctx.beginPath(); ctx.ellipse(3, 8, 17, 9, 0, 0, Math.PI * 2); ctx.fill();
      if (selected) {
        circle(0, 0, 21, 'rgba(245,226,150,.05)', C.colors[p.team], 1.7);
        ctx.fillStyle = C.colors[p.team]; ctx.beginPath(); ctx.moveTo(-5, -29); ctx.lineTo(5, -29); ctx.lineTo(0, -23); ctx.fill();
      }
      if (p.dive > 0 || p.slide > 0) ctx.rotate(Math.atan2(p.vy, p.vx || 0.01) - Math.PI / 2);
      const stride = Math.sin(p.gait) * Math.min(4, Math.hypot(p.vx, p.vy) / 50);
      box(-9, 4 + stride, 7, 12, 3, '#101e27'); box(2, 4 - stride, 7, 12, 3, '#101e27');
      box(-15, -9, 30, 17, 6, p.slot === 0 ? '#f3cd69' : C.colors[p.team]);
      box(-11, -11, 22, 27, 6, p.slot === 0 ? '#e7ba51' : C.colors[p.team], 'rgba(255,255,220,.2)');
      box(-11, 7, 22, 6, 1, p.team === 0 ? '#193b3e' : '#5b342e');
      line(-4, -10, -4, 6, 'rgba(255,255,234,.4)', 2);
      text(p.number, 2, 0, 12, '#173235', 'center', 900);
      circle(0, -13, 7, ['#bd805c', '#e4b388', '#88583e', '#e1af7b', '#b77e54'][p.slot]);
      ctx.fillStyle = '#222b2a'; ctx.beginPath(); ctx.arc(0, -15, 7, Math.PI, Math.PI * 2); ctx.fill();
      if (p.slot === 0) { circle(-16, -1, 4, '#eef0ce'); circle(16, -1, 4, '#eef0ce'); }
      ctx.restore();
      if (selected) {
        box(p.x - 20, p.y + 26, 40, 4, 2, '#173f36'); box(p.x - 20, p.y + 26, 40 * p.stamina, 4, 2, p.stamina < 0.2 ? '#f5bf64' : C.colors[p.team]);
        text(`${p.team === 0 ? 'P1' : state.local ? 'P2' : 'AI'} / ${p.name}`, p.x, p.y + 41, 10, '#e7edd4', 'center', 700);
      }
      if (held && p.charge > 0) {
        const dx = p.aimX; const dy = p.aimY;
        ctx.save(); ctx.setLineDash([7, 6]); line(p.x + dx * 25, p.y + dy * 25, p.x + dx * (85 + p.charge * 70), p.y + dy * (85 + p.charge * 70), '#f9df89', 2); ctx.restore();
        box(p.x - 27, p.y - 43, 54, 5, 2, '#172d2c'); box(p.x - 27, p.y - 43, 54 * p.charge, 5, 2, '#f5d57d');
      }
    }
    function ball(b, state) {
      state.trail.forEach((p, i) => circle(p.x, p.y, 6 * (1 - i / 14), `rgba(245,234,184,${0.14 * (1 - i / 12)})`));
      ctx.save(); ctx.translate(b.x, b.y);
      ctx.fillStyle = 'rgba(0,20,18,.4)'; ctx.beginPath(); ctx.ellipse(3, 5, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.translate(0, -b.height); ctx.rotate(b.spin);
      circle(0, 0, 7.5, '#fcf3d2', '#12382f', 1.5);
      ctx.fillStyle = '#263d3b';
      ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4; ctx.lineTo(Math.cos(a) * 3.4, Math.sin(a) * 3.4); } ctx.closePath(); ctx.fill();
      for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; line(Math.cos(a) * 4, Math.sin(a) * 4, Math.cos(a) * 7, Math.sin(a) * 7, '#41564c', 1.5); }
      ctx.restore();
    }
    function hud(s, muted) {
      box(28, 23, 43, 43, 12, '#6ee7cd'); text('LL', 49, 45, 20, '#11302f', 'center', 900);
      text('LANTERN LEAGUE', 84, 37, 17, '#e9eddc', 'left', 900); text('THE MIDNIGHT CUP', 85, 59, 10, '#8ba69c', 'left', 600);
      box(399, 17, 482, 76, 14, '#11292e', '#35534e');
      box(412, 29, 7, 48, 3, C.colors[0]); box(861, 29, 7, 48, 3, C.colors[1]);
      text('TIDE', 483, 46, 24, C.colors[0], 'center', 900); text('EMBER', 796, 46, 24, C.colors[1], 'center', 900);
      text(`${s.score[0]}  :  ${s.score[1]}`, 640, 43, 35, '#f3eed6', 'center', 900);
      const sec = Math.ceil(s.clock); const clock = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      text(s.mode === 'penalty' ? 'PENALTY SHOOTOUT' : `${clock}  /  FIRST TO 3`, 640, 76, 11, s.clock < 20 ? '#ffc785' : '#a5b5a3', 'center', 700);
      text(s.local ? '2 PLAYERS / LOCAL' : `${s.difficulty.toUpperCase()} / VS AI`, 1244, 34, 12, '#d8deca', 'right', 700);
      text(`${muted ? 'SOUND OFF' : 'SOUND ON'}  [M]     HELP  [F1]`, 1244, 58, 10, '#91a79b', 'right', 500);
      text('ATTACK →', 137, 208, 10, 'rgba(220,239,192,.45)', 'left', 700); text('← ATTACK', 1143, 660, 10, 'rgba(220,239,192,.45)', 'right', 700);
      box(27, 734, 1226, 48, 12, '#10282b', '#2a4542');
      text('P1', 48, 756, 12, C.colors[0], 'left', 900);
      text('WASD move   F pass   G hold / release shoot   Shift sprint   H slide   Q switch', 79, 756, 11, '#c6d1bb', 'left', 500);
      text('P2', 672, 756, 12, C.colors[1], 'left', 900);
      text('Arrows   K pass   L shoot   R-Shift sprint   ; slide   O switch', 703, 756, 11, '#c6d1bb', 'left', 500);
      text('P / ESC  pause     R  restart     M  mute', 640, 719, 10, '#9eafa0', 'center', 500);
    }
    function banners(s) {
      if (s.phase === 'kickoff') {
        box(465, 323, 350, 137, 18, '#102b2cf0', '#658a72');
        text('UNDER THE LIGHTS', 640, 348, 11, '#99beaa', 'center', 700);
        text('KICK OFF', 640, 392, 42, '#f5df9f', 'center', 900);
        text(`${C.names[s.kickoffTeam]} BALL  /  GET READY`, 640, 431, 12, C.colors[s.kickoffTeam], 'center', 700);
      }
      if (s.phase === 'goal') {
        box(376, 283, 528, 225, 20, '#102a2bf5', '#b7ad72');
        text(`${C.names[s.scoringTeam]} LIGHT IT UP`, 640, 318, 14, C.colors[s.scoringTeam], 'center', 800);
        text('GOOOAL!', 640, 382, 70, '#f4df9d', 'center', 900);
        text(s.scorer, 640, 441, 21, '#e9edda', 'center', 800);
        text('THE CROWD COMES ALIVE', 640, 479, 11, '#9aae9a', 'center', 600);
      }
      if (s.mode === 'penalty' && s.phase !== 'end') {
        const pen = s.penalty;
        box(422, 113, 436, 53, 12, '#10282bf2', '#42594f');
        text(`${C.names[pen.team]} TO SHOOT  /  ${pen.number < 10 ? 'BEST OF FIVE' : 'SUDDEN DEATH'}`, 640, 129, 11, '#d8d9be', 'center', 700);
        for (let team = 0; team < 2; team++) {
          const arr = pen.attempts[team];
          for (let i = 0; i < Math.max(5, arr.length); i++) circle(459 + team * 213 + i * 25, 149, 5, arr[i] === undefined ? '#3f5850' : arr[i] ? C.colors[team] : '#182a2d', arr[i] === false ? '#e5ac81' : null, 1);
        }
        if (s.phase === 'penalty' || s.phase === 'penaltyReady') {
          const p = s.players[pen.team * 5 + 4];
          ctx.save(); ctx.setLineDash([6, 5]); line(p.x + (pen.team === 0 ? 24 : -24), p.y, p.x + (pen.team === 0 ? 175 : -175), p.y + pen.aim * 175, '#ffe3a6', 2); ctx.restore();
          text(`AIM UP / DOWN  •  HOLD ${pen.team === 0 ? 'G' : 'L'} & RELEASE  •  ${Math.ceil(pen.timer)}s`, 640, 662, 15, '#f7e6b5', 'center', 800);
          text('DEFENDER: UP / DOWN TO GUIDE YOUR KEEPER', 640, 641, 10, '#b6cbb0', 'center', 600);
        } else if (s.phase === 'penaltyResult') {
          box(430, 330, 420, 138, 18, '#112b2cf2', '#6b8265');
          text(s.banner, 640, 382, 45, '#f5df9f', 'center', 900);
          text('NEXT KICK COMING UP', 640, 435, 13, '#a6c3af', 'center', 600);
        }
      }
      for (const p of s.particles) {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle); ctx.globalAlpha = Math.min(1, p.life); ctx.fillStyle = p.color; ctx.fillRect(-3, -2, 7, 4); ctx.restore();
      }
    }
    function draw(state, muted = false) {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#08171d'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
      ctx.save();
      if (state.cameraShake > 0.2) ctx.translate(Math.sin(state.elapsed * 83) * state.cameraShake, Math.cos(state.elapsed * 61) * state.cameraShake * 0.5);
      stadium(state);
      [...state.players].sort((a, b) => a.y - b.y).forEach(p => player(p, state)); ball(state.ball, state);
      ctx.restore(); hud(state, muted); banners(state);
    }
    resize(); window.addEventListener('resize', resize);
    return { draw, resize };
  };
})(globalThis);
