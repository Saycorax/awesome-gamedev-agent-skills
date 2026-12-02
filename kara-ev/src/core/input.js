/**
 * Giriş: PC (klavye + fare kilidi) ve mobil (DOM joystick + dokunarak bakma + düğmeler).
 * Oyun kodu yalnızca bu sınıfın soyut API'sini kullanır.
 */

import { clamp } from './mathx.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.yaw = 0;
    this.pitch = 0;
    this.sensitivity = 0.0022;
    this.mobileSens = 0.0042;
    this.locked = false;
    this.enabled = false;
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

    this.moveX = 0;
    this.moveY = 0;
    this.joyActive = false;
    this.joyOrigin = { x: 0, y: 0 };
    this.joyPos = { x: 0, y: 0 };
    this.joyId = null;
    this.lookId = null;
    this.lookLast = { x: 0, y: 0 };

    this.buttons = new Map();   // id -> { el, held }
    this.pressed = new Set();
    this.dragLook = false;      // fare kilidi yoksa: basılı tutup sürükleyerek bak
    this.dragging = false;
    this.lastMouse = { x: 0, y: 0 };
    this._bind();
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (!this.enabled && e.code !== 'Escape') return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.buttons.forEach((b) => { b.held = false; }); });

    document.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.locked) {
        this.yaw -= e.movementX * this.sensitivity;
        this.pitch = clamp(this.pitch - e.movementY * this.sensitivity, -1.45, 1.45);
      } else if (this.dragLook && this.dragging) {
        // Yedek mod: sol tuş basılıyken sürükle
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.yaw -= dx * this.sensitivity * 1.6;
        this.pitch = clamp(this.pitch - dy * this.sensitivity * 1.6, -1.45, 1.45);
      }
    });
    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled || this.isTouch || this.locked) return;
      if (e.button === 0) {
        this.dragging = true;
        this.lastMouse = { x: e.clientX, y: e.clientY };
      }
    });
    document.addEventListener('mouseup', () => { this.dragging = false; });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (this.locked) this.dragLook = false;
    });
    // Kilit hatası → sürükle-bak
    document.addEventListener('pointerlockerror', () => {
      this.dragLook = true;
      this.onLockError?.();
    });

    this.canvas.addEventListener('click', () => {
      if (!this.enabled || this.isTouch) return;
      try {
        // iframe içinde pointer lock reddedilebilir; oyun yine de çalışsın.
        const p = this.canvas.requestPointerLock?.();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch { /* yok say */ }
    });

    // Mobil: sağ yarıda sürükleyerek bak
    this.canvas.addEventListener('touchstart', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (this.lookId === null && t.clientX > innerWidth * 0.35) {
          this.lookId = t.identifier;
          this.lookLast = { x: t.clientX, y: t.clientY };
        }
      }
    }, { passive: false });

    this.canvas.addEventListener('touchmove', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookId) {
          const dx = t.clientX - this.lookLast.x;
          const dy = t.clientY - this.lookLast.y;
          this.yaw -= dx * this.mobileSens;
          this.pitch = clamp(this.pitch - dy * this.mobileSens, -1.45, 1.45);
          this.lookLast = { x: t.clientX, y: t.clientY };
        }
      }
    }, { passive: false });

    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookId) this.lookId = null;
      }
    };
    this.canvas.addEventListener('touchend', endLook);
    this.canvas.addEventListener('touchcancel', endLook);
  }

  /** Mobil joystick DOM elemanına bağlanır. */
  bindJoystick(zone, knob) {
    this.joyZone = zone;
    this.joyKnob = knob;
    const active = (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      const t = e.changedTouches[0];
      const r = zone.getBoundingClientRect();
      this.joyActive = true;
      this.joyId = t.identifier;
      this.joyOrigin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      this.joyPos = { x: t.clientX, y: t.clientY };
    };
    const move = (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyId) this.joyPos = { x: t.clientX, y: t.clientY };
      }
    };
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyId) {
          this.joyActive = false;
          this.joyId = null;
          this.joyPos = { ...this.joyOrigin };
        }
      }
    };
    zone.addEventListener('touchstart', active, { passive: false });
    zone.addEventListener('touchmove', move, { passive: false });
    zone.addEventListener('touchend', end);
    zone.addEventListener('touchcancel', end);
  }

  /** Mobil düğme: basılı tutulabilir. */
  bindButton(el, id) {
    const b = { el, held: false };
    this.buttons.set(id, b);
    el.addEventListener('touchstart', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      e.stopPropagation();
      if (!b.held) this.pressed.add('BTN_' + id);
      b.held = true;
    }, { passive: false });
    const up = (e) => { e.preventDefault(); b.held = false; };
    el.addEventListener('touchend', up);
    el.addEventListener('touchcancel', up);
    // masaüstünde fare ile test
    el.addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (!b.held) this.pressed.add('BTN_' + id);
      b.held = true;
    });
    el.addEventListener('mouseup', () => { b.held = false; });
    el.addEventListener('mouseleave', () => { b.held = false; });
  }

  held(id) {
    return !!this.buttons.get(id)?.held;
  }

  /** Her karede: joystick → -1..1. */
  update() {
    if (this.isTouch || this.joyActive) {
      const maxR = 46;
      let dx = 0;
      let dy = 0;
      if (this.joyActive) {
        dx = (this.joyPos.x - this.joyOrigin.x) / maxR;
        dy = (this.joyPos.y - this.joyOrigin.y) / maxR;
        const len = Math.hypot(dx, dy);
        if (len > 1) { dx /= len; dy /= len; }
        if (len < 0.14) { dx = 0; dy = 0; }
      }
      this.moveX = dx;
      this.moveY = dy;
      if (this.joyKnob) {
        this.joyKnob.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`;
      }
    } else {
      let x = 0;
      let y = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
      const len = Math.hypot(x, y);
      if (len > 1) { x /= len; y /= len; }
      this.moveX = x;
      this.moveY = y;
    }
  }

  /**
   * Kamera yönüne göre dünya hareket vektörü.
   * three.js kamerası yaw=0 iken -Z yönüne bakar → ileri = (-sin, -cos).
   */
  moveVector() {
    const f = -this.moveY;   // W → +1 ileri
    const s = this.moveX;    // D → +1 sağ
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);
    return { x: s * cy - f * sy, z: -s * sy - f * cy };
  }

  sprintHeld() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.held('sprint');
  }

  crouchHeld() {
    return this.keys.has('ControlLeft') || this.keys.has('KeyC') || this.held('crouch');
  }

  consumePressed(code) {
    if (this.pressed.has(code)) { this.pressed.delete(code); return true; }
    return false;
  }

  consumeButton(id) {
    return this.consumePressed('BTN_' + id);
  }

  endFrame() {
    this.pressed.clear();
  }

  lockPointer() {
    if (this.isTouch) return;
    try {
      const p = this.canvas.requestPointerLock?.();
      if (p && typeof p.catch === 'function') {
        p.catch(() => { this.dragLook = true; this.onLockError?.(); });
      }
      // Kilit 300 ms içinde gelmezse yedek moda geç.
      clearTimeout(this._lockTimer);
      this._lockTimer = setTimeout(() => {
        if (!this.locked) { this.dragLook = true; this.onLockError?.(); }
      }, 350);
    } catch {
      this.dragLook = true;
      this.onLockError?.();
    }
  }

  unlockPointer() {
    if (document.pointerLockElement) document.exitPointerLock?.();
  }
}
