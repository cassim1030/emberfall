// Keyboard + mouse. Movement is WASD or arrows; E gathers, Space swings the
// axe, F eats, B toggles build mode, 1/2/3 pick what to build, P pauses, R restarts.
export const ACTION_GATHER = 1;
export const ACTION_SWING = 2;
export const ACTION_EAT = 4;
export const ACTION_BUILD_MODE = 8;
export const ACTION_PAUSE = 16;
export const ACTION_CONFIRM = 32;
export const ACTION_RESTART = 64;

const KEY_ACTIONS = {
  KeyE: ACTION_GATHER,
  Space: ACTION_SWING,
  KeyF: ACTION_EAT,
  KeyB: ACTION_BUILD_MODE,
  KeyP: ACTION_PAUSE,
  Enter: ACTION_CONFIRM,
  KeyR: ACTION_RESTART,
};

export function createInput(canvas) {
  const keys = new Set();
  const queued = new Set();
  const mouse = { x: 0, y: 0, clicked: false, down: false };

  function toLocal(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 1280;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 720;
  }

  window.addEventListener('keydown', (event) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    if (!event.repeat) {
      keys.add(event.code);
      const action = KEY_ACTIONS[event.code];
      if (action) queued.add(action);
      if (event.code === 'Digit1') queued.add(101);
      if (event.code === 'Digit2') queued.add(102);
      if (event.code === 'Digit3') queued.add(103);
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  canvas.addEventListener('mousemove', toLocal);
  canvas.addEventListener('mousedown', (event) => {
    toLocal(event);
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });
  // A click anywhere also confirms on the title / game-over screens.
  canvas.addEventListener('click', () => queued.add(ACTION_CONFIRM));

  return {
    mouse,
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        const len = Math.hypot(x, y);
        x /= len;
        y /= len;
      }
      return { x, y };
    },
    takeActions() {
      const actions = new Set(queued);
      queued.clear();
      return actions;
    },
    takeClick() {
      const was = mouse.clicked;
      mouse.clicked = false;
      return was;
    },
  };
}
