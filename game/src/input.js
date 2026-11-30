// Emberfall's input: keyboard movement and actions, mouse position and
// clicks, all read once per frame into one plain state object.
export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    left: false, right: false, up: false, down: false,
    gather: false, attack: false,
    mouseX: 0, mouseY: 0, mouseDown: false,
    pressed: new Set(),   // keys pressed since the last frame was consumed
  };

  function sync() {
    input.left = keys.has('ArrowLeft') || keys.has('KeyA');
    input.right = keys.has('ArrowRight') || keys.has('KeyD');
    input.up = keys.has('ArrowUp') || keys.has('KeyW');
    input.down = keys.has('ArrowDown') || keys.has('KeyS');
    input.gather = keys.has('KeyE');
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    input.pressed.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    sync();
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); sync(); });
  window.addEventListener('blur', () => { keys.clear(); sync(); });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    input.mouseDown = true;
    input.attack = true;
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
    e.preventDefault();
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });

  // A key the game consumed this frame; the set clears after each update.
  input.consume = (code) => {
    const had = input.pressed.has(code);
    if (had) input.pressed.delete(code);
    return had;
  };
  input.endFrame = () => {
    input.pressed.clear();
    input.attack = false;
  };
  return input;
}
