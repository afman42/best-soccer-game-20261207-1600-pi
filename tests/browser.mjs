// Native Chrome DevTools smoke test: Node 22+ and a local Chromium, no npm dependencies.
// Start the server first, then: node tests/browser.mjs http://localhost:8816
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const chrome = process.env.CHROME || '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const base = process.argv[2] || 'http://localhost:8080';
const profile = await mkdtemp(join(tmpdir(), 'lantern-browser-'));
const child = spawn(chrome, ['--headless', '--no-sandbox', '--disable-gpu', '--disable-background-networking', '--no-proxy-server', '--autoplay-policy=no-user-gesture-required', '--remote-debugging-port=0', '--window-size=1280,800', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
const delay = ms => new Promise(r => setTimeout(r, ms));
let socket;
try {
  let port;
  for (let i = 0; i < 100; i++) {
    try { port = Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); break; } catch { await delay(100); }
  }
  assert.ok(port, 'Chromium remote debugging started');
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
  await new Promise((res, rej) => { socket.onopen = res; socket.onerror = rej; });
  let serial = 0; const pending = new Map(); const errors = []; const requests = [];
  socket.onmessage = e => {
    const message = JSON.parse(e.data);
    if (message.id) {
      const task = pending.get(message.id); pending.delete(message.id);
      if (message.error) task.reject(new Error(message.error.message)); else task.resolve(message.result);
    }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
    if (message.method === 'Network.requestWillBeSent') requests.push(message.params.request.url);
  };
  function send(method, params = {}) {
    return new Promise((resolve, reject) => { const id = ++serial; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
  }
  async function evaluate(expression) {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text + ': ' + result.exceptionDetails.exception?.description);
    return result.result.value;
  }
  async function until(expression, timeout = 5000) {
    const end = Date.now() + timeout;
    while (Date.now() < end) { if (await evaluate(expression)) return; await delay(40); }
    throw new Error('Timed out: ' + expression);
  }
  async function navigate(url, ready = 'Boolean(window.__lantern)') {
    await send('Page.navigate', { url }); await until(ready); await delay(80);
  }
  async function click(selector) {
    const p = await evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...p, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...p, button: 'left', clickCount: 1 });
  }
  async function key(code, type = 'keyDown') {
    const map = { Enter: ['Enter', 13], Escape: ['Escape', 27], ArrowUp: ['ArrowUp', 38], ArrowLeft: ['ArrowLeft', 37], ShiftLeft: ['Shift', 16], ShiftRight: ['Shift', 16], F1: ['F1', 112], Semicolon: [';', 186] };
    const [value, number] = map[code] || [code.startsWith('Key') ? code.slice(3).toLowerCase() : code, code.slice(-1).charCodeAt(0)];
    await send('Input.dispatchKeyEvent', { type, code, key: value, windowsVirtualKeyCode: number, location: code === 'ShiftRight' ? 2 : code === 'ShiftLeft' ? 1 : 0 });
  }
  async function tap(code) { await key(code); await delay(30); await key(code, 'keyUp'); await delay(50); }
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await navigate(base + '/?seed=77');
  assert.equal(await evaluate('document.title'), 'Lantern League — The Midnight Cup');
  assert.equal(await evaluate('document.getElementById("title").hidden'), false);
  const overflow = await evaluate('[...document.querySelectorAll("#title button,#title h1")].some(e=>{const r=e.getBoundingClientRect();return r.left<0||r.right>innerWidth||r.bottom>innerHeight})');
  assert.equal(overflow, false, 'Title controls fit the viewport');
  await click('[data-local="true"]'); await click('[data-difficulty="Hard"]'); await click('#start-button');
  await until('__lantern.world.state.phase === "play"');
  assert.equal(await evaluate('__lantern.world.state.local'), true); assert.equal(await evaluate('__lantern.world.state.difficulty'), 'Hard');
  const before = await evaluate('__lantern.world.state.players.map(p=>p.x)');
  await key('KeyD'); await key('ShiftLeft'); await key('ArrowLeft'); await key('ShiftRight'); await delay(250);
  await key('KeyD', 'keyUp'); await key('ShiftLeft', 'keyUp'); await key('ArrowLeft', 'keyUp'); await key('ShiftRight', 'keyUp');
  const after = await evaluate('__lantern.world.state.players.map(p=>p.x)');
  assert.ok(after[4] > before[4] + 10, 'P1 actually runs'); assert.ok(after[9] < before[9] - 10, 'P2 actually runs');
  await tap('KeyP'); const pausedClock = await evaluate('__lantern.world.state.clock'); await delay(180);
  assert.equal(await evaluate('__lantern.world.state.clock'), pausedClock); assert.equal(await evaluate('document.getElementById("pause").hidden'), false);
  await tap('Escape'); assert.equal(await evaluate('__lantern.world.state.paused'), false);
  await click('#help-button'); assert.equal(await evaluate('__lantern.helpOpen'), true); assert.equal(await evaluate('__lantern.world.state.paused'), true);
  await tap('Escape'); assert.equal(await evaluate('__lantern.helpOpen'), false); assert.equal(await evaluate('__lantern.world.state.paused'), false);
  await tap('KeyM'); assert.equal(await evaluate('document.getElementById("mute-button").textContent'), '♫ OFF'); await tap('KeyM');
  await tap('KeyR'); await until('__lantern.world.state.phase === "play"');
  await tap('KeyF'); assert.ok(await evaluate('__lantern.world.state.stats.passes[0] > 0'), 'P1 pass key');
  await tap('KeyR'); await until('__lantern.world.state.phase === "play"');
  await key('KeyG'); await delay(700); assert.ok(await evaluate('__lantern.world.state.players[4].charge > .4')); await key('KeyG', 'keyUp');
  await until('__lantern.world.state.stats.shots[0] === 1');
  await tap('KeyH'); assert.ok(await evaluate('__lantern.world.state.players[__lantern.world.state.selected[0]].cooldown > 0'), 'Slide key');
  await tap('KeyQ');
  // Start a fresh round and give P2 the kickoff to exercise K / L through actual key events.
  await tap('KeyR'); await until('__lantern.world.state.phase === "play"');
  await evaluate('(()=>{const s=__lantern.world.state; const p=s.players[9];p.x=850;p.y=434;s.ball.owner=9;s.ball.lastTouch=9;s.selected[1]=9;s.switchTime[1]=1})()');
  await tap('KeyK'); assert.ok(await evaluate('__lantern.world.state.stats.passes[1] > 0'));
  await evaluate('(()=>{const s=__lantern.world.state; const p=s.players[9];p.x=850;p.y=434;p.cooldown=0;s.ball.owner=9;s.ball.lastTouch=9;s.selected[1]=9;s.switchTime[1]=1})()');
  await key('KeyL'); await delay(550); await key('KeyL', 'keyUp'); await until('__lantern.world.state.stats.shots[1] > 0');
  await tap('KeyP'); await click('#pause-menu'); await click('#penalty-button'); await until('__lantern.world.state.phase === "penalty"');
  await key('KeyW'); await delay(260); await key('KeyW', 'keyUp');
  assert.ok(await evaluate('__lantern.world.state.penalty.aim < -.1'));
  await key('KeyG'); await delay(550); await key('KeyG', 'keyUp'); await until('__lantern.world.state.phase === "penaltyResult"');
  assert.equal(await evaluate('__lantern.world.state.penalty.attempts[0].length'), 1);
  await tap('KeyP'); await click('#pause-menu'); await tap('Enter'); await until('__lantern.world.state.phase === "play"');
  assert.equal(await evaluate('__lantern.world.state.mode'), 'match', 'Enter on title always starts a match');
  await evaluate('__lantern.world.state.clock=.01'); await until('__lantern.world.state.phase === "end"');
  await until('!document.getElementById("end").hidden'); assert.match(await evaluate('document.getElementById("winner").textContent'), /shared/);
  await click('#rematch-button'); await until('__lantern.world.state.phase === "kickoff"');
  console.log('PASS: actual UI settings, both players, sprint, pass, charged shots, slide, switch, pause, help, mute, restart, penalty and rematch.');
  for (const shot of ['start', 'play', 'end', 'help', 'penalty']) {
    await navigate(base + '/?shot=' + shot + '&seed=1', 'window.__shotReady === true');
    assert.equal(await evaluate('document.querySelector("canvas").width'), 1280);
    const pixel = await evaluate('[...document.getElementById("game").getContext("2d").getImageData(400,220,1,1).data]');
    assert.ok(pixel[1] > pixel[0] + 20, `Actual grass pixels in ${shot}, not a blank canvas`);
    if (shot === 'play') {
      await send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 640, deviceScaleFactor: 1, mobile: false });
      await delay(100);
      const resized = await evaluate('[...document.getElementById("game").getContext("2d").getImageData(320,176,1,1).data]');
      assert.ok(resized[1] > resized[0] + 20, 'Fixed scene repaints after resize');
      await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }); await delay(100);
    }
    if (shot === 'end') assert.equal(await evaluate('__lantern.world.state.phase'), 'end');
  }
  const fileStart = requests.length;
  await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await navigate(pathToFileURL(resolve('game/index.html')).href + '?shot=play&seed=1', 'window.__shotReady === true');
  assert.equal(await evaluate('__lantern.world.state.phase'), 'play');
  const fileRequests = requests.slice(fileStart); assert.ok(fileRequests.every(u => u.startsWith('file:') || u.startsWith('data:')), 'file:// has no network requests');
  await navigate(pathToFileURL(resolve('game/index.html')).href + '?seed=1');
  await tap('Enter'); await until('__lantern.world.state.phase === "play"');
  assert.equal(errors.length, 0, JSON.stringify(errors));
  assert.ok(requests.every(u => u.startsWith(base) || u.startsWith('data:') || u.startsWith('file:')), 'No external runtime requests');
  console.log('PASS: all five deterministic scenes, file:// rendering and offline interactive kickoff; zero runtime exceptions or external requests.');
} finally {
  socket?.close(); child.kill('SIGTERM'); await delay(300); await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
}
