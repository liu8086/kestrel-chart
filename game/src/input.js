// Keyboard and mouse, read as one input. Arrows or WASD thrust, E or Space
// holds the scan, P pauses, Enter confirms, R restarts. A mouse click sets a
// waypoint the ship steers to on her own; clicking a planet or the depot
// selects it instead, and the click also holds the scan while it is in range.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  KeyE: 'scan', Space: 'scan',
};

/** Bind listeners on `element` and return the live input state. */
export function createInput(element) {
  const keys = new Set();
  const input = {
    keys,
    /** Waypoint in world coordinates, or null. */
    waypoint: null,
    /** The world object the last click selected, or null. */
    selected: null,
    /** One-shot actions, consumed by the loop: confirm, pause, restart. */
    actions: [],
    /** Mouse position in canvas pixels, for hover text. */
    mouse: { x: 0, y: 0 },
  };

  function thrustVector() {
    let x = 0;
    let y = 0;
    if (keys.has('left')) x -= 1;
    if (keys.has('right')) x += 1;
    if (keys.has('up')) y -= 1;
    if (keys.has('down')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  window.addEventListener('keydown', (event) => {
    const action = KEYMAP[event.code];
    if (action) {
      keys.add(action);
      if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
      return;
    }
    if (event.code === 'Enter') input.actions.push(ACTION_CONFIRM);
    if (event.code === 'KeyP' || event.code === 'Escape') input.actions.push(ACTION_PAUSE);
    if (event.code === 'KeyR') input.actions.push(ACTION_RESTART);
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) keys.delete(action);
  });
  window.addEventListener('blur', () => keys.clear());

  element.addEventListener('mousemove', (event) => {
    const rect = element.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
  });
  element.addEventListener('click', (event) => {
    const rect = element.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    input.mouse.x = x;
    input.mouse.y = y;
    // main.js translates the click into world coordinates and sets the waypoint.
    input.actions.push({ type: 'click', x, y });
  });

  input.thrustVector = thrustVector;
  return input;
}
