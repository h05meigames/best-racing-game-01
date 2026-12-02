// DUSTLINE RUSH — input: keyboard driving plus mouse clicks on the menus.
// The game never reads the pointer position during a race; the mouse is for
// buttons (car cards, start, restart, mute), the keyboard is for driving.
// Space is a handbrake of its own: it never reverses the car, while S / Down
// brakes to a stop and then reverses, so a stuck car can back out.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;

  const KEY_ACTIONS = {
    Enter: ACTION_CONFIRM,
    ' ': ACTION_CONFIRM,
    p: ACTION_PAUSE,
    P: ACTION_PAUSE,
    Escape: ACTION_PAUSE,
    r: ACTION_RESTART,
    R: ACTION_RESTART,
    m: ACTION_MUTE,
    M: ACTION_MUTE,
  };

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    keys.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    const action = KEY_ACTIONS[event.key];
    if (action) actions |= action;
    // Number keys 1-3 pick a car on the title screen; main.js reads them.
    if (['1', '2', '3'].includes(event.key)) actions |= 16 << (Number(event.key) - 1);
  }

  function onKeyUp(event) {
    keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  }

  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);

  const down = (...names) => names.some((n) => keys.has(n));

  return {
    /** Current drive state, -1..1 per axis, from keys held right now. */
    drive() {
      const throttle = down('ArrowUp', 'w') ? 1 : 0;
      const brake = down('ArrowDown', 's') ? 1 : 0;
      const steer = (down('ArrowLeft', 'a') ? -1 : 0) + (down('ArrowRight', 'd') ? 1 : 0);
      const handbrake = down(' ') ? 1 : 0;
      return { throttle, brake, steer, handbrake };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
