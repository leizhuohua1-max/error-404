const KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

export class Controls {
  constructor(canvas, onInteract, onPointerFallback) {
    this.canvas = canvas;
    this.onInteract = onInteract;
    this.onPointerFallback = onPointerFallback;
    this.keys = new Set();
    this.yaw = 0;
    this.pitch = 0;
    this.locked = false;
    this.dragging = false;
    this.lastPointer = null;
    this.active = false;
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handlePointerLock = this.handlePointerLock.bind(this);
    this.handlePointerLockError = this.handlePointerLockError.bind(this);
    this.handleCanvasClick = this.handleCanvasClick.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
  }

  start() {
    this.active = true;
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    document.addEventListener("mousemove", this.handleMouseMove);
    document.addEventListener("pointerlockchange", this.handlePointerLock);
    document.addEventListener("pointerlockerror", this.handlePointerLockError);
    this.canvas.addEventListener("click", this.handleCanvasClick);
    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
    document.addEventListener("pointermove", this.handlePointerMove);
    window.addEventListener("pointerup", this.handlePointerUp);
  }

  requestPointerLock() {
    if (this.active && document.pointerLockElement !== this.canvas) {
      if (!this.canvas.requestPointerLock) {
        this.handlePointerLockError(new Error("This browser does not support pointer lock."));
        return;
      }
      try {
        const request = this.canvas.requestPointerLock();
        request?.catch((error) => this.handlePointerLockError(error));
      } catch (error) {
        this.handlePointerLockError(error);
      }
    }
  }

  handleCanvasClick() {
    this.requestPointerLock();
  }

  handlePointerLock() {
    this.locked = document.pointerLockElement === this.canvas;
    if (this.locked) this.lockFailureReported = false;
  }

  handlePointerLockError(error) {
    this.locked = false;
    this.onPointerFallback();
    if (this.lockFailureReported) return;
    this.lockFailureReported = true;
    console.warn("Could not lock the pointer; drag to look instead.", error);
  }

  handlePointerDown(event) {
    if (this.locked || event.button !== 0) return;
    this.dragging = true;
    this.lastPointer = { x: event.clientX, y: event.clientY };
  }

  handlePointerMove(event) {
    if (!this.active || this.locked || !this.dragging) return;
    if (this.lastPointer) {
      this.turn(event.clientX - this.lastPointer.x, event.clientY - this.lastPointer.y);
    }
    this.lastPointer = { x: event.clientX, y: event.clientY };
  }

  handlePointerUp() {
    this.dragging = false;
    this.lastPointer = null;
  }

  handleKeyDown(event) {
    if (event.target?.closest?.("input, textarea, select, [contenteditable]")) return;
    if (KEYS.has(event.code)) {
      event.preventDefault();
      this.keys.add(event.code);
    }
    if (event.repeat) return;
    if (event.code === "KeyE") this.onInteract();
    if (event.code === "Escape") this.keys.clear();
  }

  handleKeyUp(event) {
    this.keys.delete(event.code);
  }

  handleMouseMove(event) {
    if (this.active && this.locked) this.turn(event.movementX, event.movementY);
  }

  turn(deltaX, deltaY) {
    this.yaw += deltaX * 0.0024;
    this.pitch = Math.max(-0.45, Math.min(0.45, this.pitch - deltaY * 0.0016));
  }

  getMovement(delta) {
    if (!this.active) return { x: 0, z: 0 };
    const forward = Number(this.keys.has("KeyW") || this.keys.has("ArrowUp")) - Number(this.keys.has("KeyS") || this.keys.has("ArrowDown"));
    const sideways = Number(this.keys.has("KeyD") || this.keys.has("ArrowRight")) - Number(this.keys.has("KeyA") || this.keys.has("ArrowLeft"));
    const magnitude = Math.hypot(forward, sideways);
    if (!magnitude) return { x: 0, z: 0 };
    const speed = 3.2 * delta / magnitude;
    return {
      x: (Math.cos(this.yaw) * forward - Math.sin(this.yaw) * sideways) * speed,
      z: (Math.sin(this.yaw) * forward + Math.cos(this.yaw) * sideways) * speed
    };
  }

  dispose() {
    this.active = false;
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    document.removeEventListener("mousemove", this.handleMouseMove);
    document.removeEventListener("pointerlockchange", this.handlePointerLock);
    document.removeEventListener("pointerlockerror", this.handlePointerLockError);
    this.canvas.removeEventListener("click", this.handleCanvasClick);
    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
    document.removeEventListener("pointermove", this.handlePointerMove);
    window.removeEventListener("pointerup", this.handlePointerUp);
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.keys.clear();
  }
}
