const KEYS = { KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0], KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1] };
const WINCH = ['KeyF', 'ShiftLeft', 'ShiftRight'], TAP = 170, STICK = 42;

/**
 * Turns keyboard, mouse, touch and gamepad into actions. Mouse: hold left to swim toward the pointer, click to push off, hold right to winch.
 * Touch: drag to swim, tap (or tap with a second finger) to push off. `screenKey` sees every key first and returns true if it used it.
 */
export function createInput(canvas, screenKey) {
  const held = new Set(), pressed = { push: false, drop: false }, pads = {};
  let pointer = null, aimed = null, winchButton = false, winchMouse = false;

  addEventListener('keydown', e => {
    if (e.repeat ? held.has(e.code) : screenKey(e)) { e.preventDefault(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('button, input')) return;
    if (e.code === 'Space') pressed.push = true;
    else if (e.code === 'KeyQ') pressed.drop = true;
    else if (!(e.code in KEYS) && !WINCH.includes(e.code)) return;
    held.add(e.code);
    e.preventDefault();
  });
  addEventListener('keyup', e => held.delete(e.code));

  const at = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  canvas.addEventListener('pointerdown', e => {
    if (e.button === 2) { winchMouse = true; canvas.setPointerCapture(e.pointerId); return; }
    if (pointer?.touch && e.pointerType === 'touch') { pressed.push = true; return; }
    if (e.button || pointer) return;
    canvas.setPointerCapture(e.pointerId);
    pointer = { id: e.pointerId, touch: e.pointerType === 'touch', from: at(e), now: at(e), t: performance.now(), far: false };
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { winchMouse = !!(e.buttons & 2); if (!(e.buttons & 1) && pointer && !pointer.touch) pointer = null; }
    if (e.pointerId !== pointer?.id) return;
    pointer.now = at(e);
    const dx = pointer.now.x - pointer.from.x, dy = pointer.now.y - pointer.from.y, d = Math.hypot(dx, dy);
    if (d > 10) pointer.far = true;
    // The stick follows the thumb, so turning back answers at once.
    if (pointer.touch && d > STICK * 1.3) { const k = 1 - STICK * 1.3 / d; pointer.from.x += dx * k; pointer.from.y += dy * k; }
  });
  const up = e => {
    if (e.button === 2) { winchMouse = false; return; }
    if (e.type === 'pointercancel' && e.pointerType === 'mouse') winchMouse = false;
    if (e.pointerId !== pointer?.id) return;
    if (e.type === 'pointerup' && performance.now() - pointer.t < TAP && !(pointer.touch && pointer.far)) { pressed.push = true; aimed = pointer.now; }
    pointer = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  function gamepad() {
    const pad = navigator.getGamepads?.().find(p => p?.connected); if (!pad) return null;
    const once = (name, on) => { const fresh = on && !pads[name]; pads[name] = on; return fresh; }, dead = v => (Math.abs(v) < 0.18 ? 0 : v);
    return { x: dead(pad.axes[0]), y: -dead(pad.axes[1]), push: once('a', pad.buttons[0]?.pressed), drop: once('b', pad.buttons[1]?.pressed), winch: !!(pad.buttons[7]?.value > 0.3 || pad.buttons[2]?.pressed) };
  }

  return {
    /** Fresh presses of a gamepad's Start and A while a screen is open, or Start alone in play. Call every frame. */
    menu(playing) {
      const pad = navigator.getGamepads?.().find(p => p?.connected), was = { start: pads.start, a: pads.a };
      pads.start = !!pad?.buttons[9]?.pressed; if (!playing) pads.a = !!pad?.buttons[0]?.pressed;
      return { start: pads.start && !was.start, choose: !playing && pads.a && !was.a };
    },
    /** Actions since the last call. `toward(point)` gives the direction from the diver to a screen point. */
    sample(toward) {
      const pad = gamepad();
      let x = pad?.x ?? 0, y = pad?.y ?? 0;
      for (const code of held) if (KEYS[code]) { x += KEYS[code][0]; y += KEYS[code][1]; }
      if (!x && !y) {
        if (pointer?.touch) { if (pointer.far) { x = (pointer.now.x - pointer.from.x) / STICK; y = (pointer.from.y - pointer.now.y) / STICK; } }
        else if (pointer) ({ x, y } = toward(pointer.now));
        else if (pressed.push && aimed) ({ x, y } = toward(aimed));
      }
      const out = { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)), push: pressed.push || !!pad?.push, drop: pressed.drop || !!pad?.drop, winch: winchButton || winchMouse || !!pad?.winch || WINCH.some(k => held.has(k)) };
      pressed.push = pressed.drop = false; aimed = null;
      return out;
    },
    /** The touch stick's start and thumb, to draw it. */
    get stick() { return pointer?.touch && pointer.far ? pointer : null; },
    press(name) { pressed[name] = true; },
    holdWinch(on) { winchButton = on; },
    clear() { held.clear(); pointer = aimed = null; winchButton = winchMouse = false; pressed.push = pressed.drop = false; },
  };
}
