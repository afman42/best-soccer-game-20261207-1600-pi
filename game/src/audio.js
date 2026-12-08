// Original procedural sound design: no samples, files, requests or background autoplay.
(function (root) {
  'use strict';
  root.LLAudio = function createAudio() {
    let context; let master; let muted = false;
    function unlock() {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        context = new Audio(); master = context.createGain(); master.gain.value = muted ? 0 : 0.35; master.connect(context.destination);
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
    }
    function tone(hz, endHz, duration, gain = 0.2, type = 'sine', delay = 0) {
      if (!context || muted) return;
      const now = context.currentTime + delay; const osc = context.createOscillator(); const amp = context.createGain();
      osc.type = type; osc.frequency.setValueAtTime(hz, now); osc.frequency.exponentialRampToValueAtTime(Math.max(1, endHz), now + duration);
      amp.gain.setValueAtTime(gain, now); amp.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(amp); amp.connect(master); osc.start(now); osc.stop(now + duration + 0.02);
    }
    function noise(duration, gain, frequency) {
      if (!context || muted) return;
      const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
      const data = buffer.getChannelData(0);
      let v = 9321;
      for (let i = 0; i < data.length; i++) { v = (Math.imul(v, 1664525) + 1013904223) | 0; data[i] = (v / 2147483648) * (1 - i / data.length); }
      const source = context.createBufferSource(); source.buffer = buffer;
      const filter = context.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = frequency; filter.Q.value = 0.7;
      const amp = context.createGain(); amp.gain.value = gain;
      source.connect(filter); filter.connect(amp); amp.connect(master); source.start();
    }
    function play(type, power = 0.6) {
      if (type === 'kick') { tone(125, 38, 0.14, 0.35 * power); noise(0.07, 0.16, 320); }
      else if (type === 'whistle' || type === 'fulltime') {
        tone(2300, 2500, 0.19, 0.12, 'sine'); tone(2450, 2280, type === 'fulltime' ? 0.65 : 0.24, 0.1, 'sine', 0.27);
      } else if (type === 'goal') {
        noise(2, 0.65, 950);
        [392, 494, 587, 784].forEach((n, i) => tone(n, n, 0.65, 0.1, 'triangle', i * 0.12));
      } else if (type === 'save' || type === 'tackle' || type === 'slide') { noise(0.16, 0.22, 600); tone(70, 35, 0.1, 0.15); }
      else if (type === 'click') tone(720, 1000, 0.065, 0.13, 'triangle');
    }
    return { unlock, play, get muted() { return muted; }, toggle() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.35; return muted; } };
  };
})(globalThis);
