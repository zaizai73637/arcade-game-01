// Keyboard + mouse input: WASD/arrows move, mouse aims, hold click (or J) to
// fire, Space dashes, P pauses, M mutes. Returns a fresh snapshot each frame.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DASH = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas) {
  const keys = new Set();
  let mouse = { x: 480, y: 200 };
  let firing = false;
  let queued = 0;
  let clicked = false;

  function key(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = key(e);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ' || k === 'enter') queued |= ACTION_CONFIRM;
    if (k === 'p' || k === 'escape') queued |= ACTION_PAUSE;
    if (k === 'shift') queued |= ACTION_DASH;
    if (k === 'm') queued |= ACTION_MUTE;
    if (k === 'j') firing = true;
  });
  window.addEventListener('keyup', (e) => {
    const k = key(e);
    keys.delete(k);
    if (k === 'j') firing = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse = { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      firing = true;
      clicked = true;
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) firing = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    axis() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.hypot(x, y);
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
    mouse() {
      return mouse;
    },
    firing() {
      return firing;
    },
    takeActions() {
      const a = queued;
      queued = 0;
      return a;
    },
    takeClicks() {
      const c = clicked;
      clicked = false;
      return c;
    },
  };
}
