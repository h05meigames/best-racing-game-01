// DUSTLINE RUSH — keyboard + mouse input, kept apart from the sim so the
// headless stager can drive the race with a synthetic input instead.

export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
  };
}

export function attachInput(input, canvas) {
  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.key.toLowerCase());
    input.keys.add(e.key.toLowerCase());
  };
  const up = (e) => {
    input.keys.delete(e.key.toLowerCase());
  };
  const move = (e) => {
    const r = canvas.getBoundingClientRect();
    const sx = canvas.width / r.width;
    const sy = canvas.height / r.height;
    input.mouse.x = (e.clientX - r.left) * sx;
    input.mouse.y = (e.clientY - r.top) * sy;
  };
  const click = (e) => {
    move(e);
    input.mouse.clicked = true;
    input.mouse.clickX = input.mouse.x;
    input.mouse.clickY = input.mouse.y;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('click', click);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    canvas.removeEventListener('mousemove', move);
    canvas.removeEventListener('click', click);
  };
}

// True on the single frame a key went down; main.js clears it each frame.
export function wasPressed(input, key) {
  return input.pressed.has(key.toLowerCase());
}

export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}

export function driveFromKeys(input) {
  const k = input.keys;
  const up = k.has('w') || k.has('arrowup');
  const down = k.has('s') || k.has('arrowdown');
  const left = k.has('a') || k.has('arrowleft');
  const right = k.has('d') || k.has('arrowright');
  return {
    throttle: up,
    brake: down,
    // S only reverses from a near standstill; the sim enforces the cap.
    reverse: down,
    handbrake: k.has(' '),
    steer: (left ? -1 : 0) + (right ? 1 : 0),
  };
}

export function inside(point, rect) {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.w &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.h
  );
}
