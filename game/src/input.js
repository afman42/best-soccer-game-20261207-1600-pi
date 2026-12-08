// Keyboard edges survive between animation frames and are consumed by one simulation tick.
(function (root) {
  'use strict';
  root.LLInput = function createInput(canvas, onCommand, onPoint) {
    const held = new Set(); const pressed = new Set(); const released = new Set();
    const controls = root.LLConfig.keys;
    const valid = new Set(controls.flatMap(k => Object.values(k)).concat(['KeyP', 'Escape', 'KeyM', 'KeyR', 'Enter', 'Space', 'F1']));
    window.addEventListener('keydown', event => {
      if (!valid.has(event.code)) return;
      if (event.target instanceof HTMLButtonElement && ['Enter', 'Space'].includes(event.code)) return;
      event.preventDefault();
      if (!held.has(event.code)) {
        pressed.add(event.code);
        if (['KeyP', 'Escape', 'KeyM', 'KeyR', 'Enter', 'Space', 'F1'].includes(event.code)) onCommand(event.code);
      }
      held.add(event.code);
    });
    window.addEventListener('keyup', event => {
      if (!valid.has(event.code)) return;
      if (event.target instanceof HTMLButtonElement && ['Enter', 'Space'].includes(event.code)) return;
      event.preventDefault(); held.delete(event.code); released.add(event.code);
    });
    const clear = () => { held.clear(); pressed.clear(); released.clear(); };
    window.addEventListener('blur', () => { clear(); onCommand('blur'); });
    canvas.addEventListener('pointerdown', event => {
      const rect = canvas.getBoundingClientRect();
      const scale = Math.min(rect.width / 1280, rect.height / 800);
      onPoint((event.clientX - rect.left - (rect.width - 1280 * scale) / 2) / scale,
        (event.clientY - rect.top - (rect.height - 800 * scale) / 2) / scale);
    });
    return {
      clear,
      sample(local) {
        const result = controls.map(k => ({
          x: Number(held.has(k.right)) - Number(held.has(k.left)),
          y: Number(held.has(k.down)) - Number(held.has(k.up)),
          sprint: held.has(k.sprint), pass: pressed.has(k.pass),
          shootHeld: held.has(k.shoot), shoot: released.has(k.shoot),
          slide: pressed.has(k.slide), switch: pressed.has(k.switch)
        }));
        pressed.clear(); released.clear();
        if (!local) result[1] = null;
        return result;
      }
    };
  };
})(globalThis);
