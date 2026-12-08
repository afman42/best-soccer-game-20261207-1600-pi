// Browser orchestration: menus, fixed-step simulation, accessibility announcements and sound.
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const rawSeed = params.get('seed');
  const seed = rawSeed !== null && Number.isFinite(Number(rawSeed)) ? Number(rawSeed) >>> 0 : 20261208;
  const world = root.LLWorld.createWorld(seed); const s = world.state;
  const renderer = root.LLRenderer($('game')); const audio = root.LLAudio();
  const options = { difficulty: 'Normal', local: false, mode: 'match' };
  let helpOpen = false; let returnPaused = false; let previousPhase = ''; let accumulator = 0;
  let last = performance.now(); const shot = params.get('shot');
  const announce = message => { $('status').textContent = message; };
  function click() { audio.unlock(); audio.play('click'); }
  function refresh() {
    $('title').hidden = s.phase !== 'title' || helpOpen;
    $('pause').hidden = !s.paused || helpOpen || s.phase === 'title' || s.phase === 'end';
    $('help').hidden = !helpOpen;
    $('end').hidden = s.phase !== 'end' || helpOpen;
    $('pause-button').textContent = s.paused ? '▶ RESUME' : 'Ⅱ PAUSE';
    if (s.phase === 'end') {
      const draw = s.score[0] === s.score[1]; const winner = s.score[0] > s.score[1] ? 'Tide' : 'Ember';
      $('winner').textContent = draw ? 'Honours shared tonight.' : `${winner} owns the night.`;
      $('result-description').textContent = s.mode === 'penalty' ? 'Nerves of steel. A shootout to remember.' : draw ? 'A level match. The lights will call you back.' : 'The whistle blows. The city keeps the memory.';
      $('final-score').textContent = `${s.score[0]} : ${s.score[1]}`;
      $('final-stats').replaceChildren();
      for (const [label, values] of [['SHOTS', s.stats.shots], ['SAVES', s.stats.saves], ['PASSES', s.stats.passes]]) {
        const div = document.createElement('div'); const b = document.createElement('b'); b.textContent = `${values[0]} / ${values[1]}`; div.append(b, label); $('final-stats').append(div);
      }
    }
  }
  function start(mode = options.mode) {
    click(); options.mode = mode; helpOpen = false; world.start(options); accumulator = 0;
    document.activeElement?.blur(); input?.clear(); previousPhase = ''; refresh();
    announce(`${mode === 'penalty' ? 'Penalty shootout' : 'Kick off'}. Tide versus Ember. ${options.local ? 'Two local players.' : options.difficulty + ' AI.'}`);
  }
  function menu() {
    click(); s.phase = 'title'; s.paused = false; helpOpen = false; document.activeElement?.blur(); input?.clear(); refresh(); announce('Title screen. Select your match.');
  }
  function pause() {
    if (s.phase === 'title' || s.phase === 'end' || helpOpen) return;
    click(); s.paused = !s.paused; accumulator = 0; document.activeElement?.blur(); input?.clear(); refresh(); announce(s.paused ? 'Paused.' : 'Match resumed.');
  }
  function help(open) {
    click();
    if (open) { returnPaused = s.paused; s.paused = true; helpOpen = true; }
    else { helpOpen = false; s.paused = returnPaused; }
    document.activeElement?.blur(); input?.clear(); refresh();
  }
  function mute() { audio.unlock(); const off = audio.toggle(); $('mute-button').textContent = off ? '♫ OFF' : '♫ ON'; announce(off ? 'Sound muted.' : 'Sound on.'); }
  function command(code) {
    if (shot) return;
    if (code === 'KeyM') mute();
    else if (code === 'F1') help(!helpOpen);
    else if (code === 'Escape' && helpOpen) help(false);
    else if (code === 'KeyP' || code === 'Escape') pause();
    else if (code === 'KeyR' && s.phase !== 'title') start();
    else if (code === 'Enter' || code === 'Space') {
      // Native focused buttons retain their own activation, avoiding duplicate starts.
      if (document.activeElement?.tagName === 'BUTTON') return;
      if (helpOpen) help(false);
      else if (s.phase === 'title') start('match');
      else if (s.phase === 'end') start();
      else if (s.paused) pause();
    } else if (code === 'blur' && s.phase !== 'title' && s.phase !== 'end' && !s.paused) { s.paused = true; accumulator = 0; refresh(); }
  }
  const input = root.LLInput($('game'), command, () => audio.unlock());
  $('start-button').onclick = () => start('match'); $('penalty-button').onclick = () => start('penalty');
  $('rematch-button').onclick = () => start(); $('restart-button').onclick = () => start();
  $('pause-menu').onclick = menu; $('end-menu').onclick = menu;
  $('resume-button').onclick = pause; $('pause-button').onclick = pause; $('mute-button').onclick = mute;
  $('help-button').onclick = () => help(!helpOpen); $('title-help').onclick = () => help(true); $('help-close').onclick = () => help(false);
  for (const group of ['players-options', 'difficulty-options']) {
    $(group).addEventListener('click', event => {
      const button = event.target.closest('button'); if (!button) return; click();
      if (button.dataset.local !== undefined) options.local = button.dataset.local === 'true';
      if (button.dataset.difficulty) options.difficulty = button.dataset.difficulty;
      for (const b of $(group).querySelectorAll('button')) { b.classList.toggle('active', b === button); b.setAttribute('aria-pressed', String(b === button)); }
      s.local = options.local; s.difficulty = options.difficulty;
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) command('blur');
  });
  function events() {
    for (const e of world.drainEvents()) {
      audio.play(e.type, e.power);
      if (e.type === 'goal') announce(`Goal! ${root.LLConfig.names[e.team]} scores. Tide ${s.score[0]}, Ember ${s.score[1]}.`);
      if (e.type === 'fulltime') announce(`Full time. Tide ${s.score[0]}, Ember ${s.score[1]}. Press Enter for a rematch.`);
    }
  }
  function frame(now) {
    const delta = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
    if (!s.paused && s.phase !== 'title' && s.phase !== 'end') {
      accumulator += delta;
      while (accumulator >= root.LLConfig.STEP) {
        world.step(root.LLConfig.STEP, input.sample(s.local)); accumulator -= root.LLConfig.STEP;
      }
      events();
    } else accumulator = 0;
    if (previousPhase !== s.phase) { refresh(); previousPhase = s.phase; }
    renderer.draw(s, audio.muted); requestAnimationFrame(frame);
  }
  // Exposed for repeatable, real UI smoke tests; gameplay itself never depends on this hook.
  root.__lantern = { world, options, renderer, start, menu, get helpOpen() { return helpOpen; } };
  if (shot) {
    root.LLShots(shot, world);
    if (shot === 'help') { helpOpen = true; s.paused = true; }
    refresh(); renderer.draw(s, audio.muted);
    // Headless Chrome can resize its viewport after the initial paint. Resizing a canvas
    // clears its pixels, so fixed scenes repaint on that event as interactive frames do.
    window.addEventListener('resize', () => renderer.draw(s, audio.muted));
    requestAnimationFrame(() => { renderer.draw(s, audio.muted); root.__shotReady = true; });
  } else { refresh(); requestAnimationFrame(frame); }
})(globalThis);
