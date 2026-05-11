export class InputManager {
  constructor() {
    this.keys   = {};
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouse1 = false;   // left button held
    this.mouse1down = false; // single-frame press
    this.locked = false;

    window.addEventListener('keydown',   e => { this.keys[e.code] = true; });
    window.addEventListener('keyup',     e => { this.keys[e.code] = false; });
    window.addEventListener('mousedown', e => {
      if (e.button === 0) { this.mouse1 = true; this.mouse1down = true; }
    });
    window.addEventListener('mouseup',   e => {
      if (e.button === 0) this.mouse1 = false;
    });
    document.addEventListener('mousemove', e => {
      if (this.locked) {
        this.mouseX += e.movementX;
        this.mouseY += e.movementY;
      }
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = !!document.pointerLockElement;
    });
  }

  lock() {
    document.body.requestPointerLock();
  }
  unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  consumeMouseDelta() {
    const dx = this.mouseX, dy = this.mouseY;
    this.mouseX = 0; this.mouseY = 0;
    return { dx, dy };
  }

  consumeMouseDown() {
    const v = this.mouse1down;
    this.mouse1down = false;
    return v;
  }

  isDown(code) { return !!this.keys[code]; }
}
