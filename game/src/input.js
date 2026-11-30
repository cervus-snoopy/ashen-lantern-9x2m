// input.js — keyboard + mouse state, in one small module.
// The game reads this each frame; nothing here knows about the game.

export function createInput() {
  return {
    keys: new Set(),
    mouseX: 0, mouseY: 0, // screen space; main.js converts to world space
    mouseDown: false,
    clicked: false, // edge-triggered: a click shorter than one frame still swings
    pressed: new Set(), // edge-triggered keys, consumed each frame
  };
}

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) { input.mouseDown = true; input.clicked = true; }
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

/** WASD / arrows as a -1..1 movement vector. */
export function moveVector(input) {
  let mx = 0, my = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) mx -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) mx += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) my -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) my += 1;
  return { mx, my };
}

/** True once per physical press; main.js clears the set each frame. */
export function wasPressed(input, code) { return input.pressed.has(code); }
export function consumePresses(input) { input.pressed.clear(); input.clicked = false; }
