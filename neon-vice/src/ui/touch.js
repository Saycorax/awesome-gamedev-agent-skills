// Minimal touch controls: virtual stick + action buttons.
// Only activates on touch-capable devices; keyboard/mouse path is untouched.
export class TouchControls {
  constructor(game) {
    this.game = game;
    this.enabled =
      matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints || 0) > 0;
    this.hasTouch = this.enabled; // can look around without pointer lock
    if (!this.enabled) return;
    // only release keys this layer pressed itself, so a keyboard that is also
    // in use is never clobbered (hybrid laptops / tablets with keyboards)
    this._owned = new Set();
    this.move = { x: 0, y: 0 };
    this.look = { dx: 0, dy: 0 };
    this.buttons = { gas: false, brake: false, handbrake: false, action: false, fire: false };
    this._build();
    document.body.classList.add('touch');
  }

  _build() {
    const root = document.createElement('div');
    root.id = 'touchUI';
    root.innerHTML = `
      <div id="tStick"><div id="tStickKnob"></div></div>
      <div id="tButtons">
        <button class="tbtn tfire" data-act="fire">FIRE</button>
        <button class="tbtn taction" data-act="action">USE</button>
        <button class="tbtn thand" data-act="handbrake">DRIFT</button>
        <button class="tbtn tgas" data-act="gas">GO</button>
        <button class="tbtn tbrake" data-act="brake">BRK</button>
      </div>`;
    document.getElementById('app').appendChild(root);
    this.root = root;
    this.stick = root.querySelector('#tStick');
    this.knob = root.querySelector('#tStickKnob');
    this._bindStick();
    this._bindLook();
    root.querySelectorAll('.tbtn').forEach((b) => {
      const act = b.dataset.act;
      const on = (e) => { e.preventDefault(); this.buttons[act] = true; b.classList.add('down'); };
      const off = (e) => { e.preventDefault(); this.buttons[act] = false; b.classList.remove('down'); };
      b.addEventListener('touchstart', on, { passive: false });
      b.addEventListener('touchend', off, { passive: false });
      b.addEventListener('touchcancel', off, { passive: false });
    });
    // nudge the camera to let the player counter-steer visually
    window.__touchLook = () => this.look;
  }

  _bindStick() {
    const rect = () => this.stick.getBoundingClientRect();
    let id = null;
    const update = (touch) => {
      const r = rect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let dx = touch.clientX - cx;
      let dy = touch.clientY - cy;
      const max = r.width * 0.42;
      const len = Math.hypot(dx, dy);
      if (len > max) {
        dx = (dx / len) * max;
        dy = (dy / len) * max;
      }
      this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.move.x = dx / max;
      this.move.y = dy / max;
    };
    this.stick.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      id = t.identifier;
      update(t);
      e.preventDefault();
    }, { passive: false });
    this.stick.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) if (t.identifier === id) update(t);
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === id) {
          id = null;
          this.move.x = 0;
          this.move.y = 0;
          this.knob.style.transform = '';
        }
      }
    };
    this.stick.addEventListener('touchend', end);
    this.stick.addEventListener('touchcancel', end);
  }

  _bindLook() {
    let last = null;
    this.game.canvas.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      if (e.target !== this.game.canvas) return;
      last = { x: t.clientX, y: t.clientY, id: t.identifier };
    }, { passive: true });
    this.game.canvas.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (last && t.identifier === last.id) {
          this.look.dx += t.clientX - last.x;
          this.look.dy += t.clientY - last.y;
          last.x = t.clientX;
          last.y = t.clientY;
        }
      }
    }, { passive: true });
    this.game.canvas.addEventListener('touchend', () => { last = null; }, { passive: true });
  }

  // called each frame by the main loop, before the normal input is read
  applyTo(input) {
    if (!this.enabled) return;
    const dead = 0.18;
    const mx = Math.abs(this.move.x) > dead ? this.move.x : 0;
    const my = Math.abs(this.move.y) > dead ? this.move.y : 0;
    input.touchAxis = { x: Math.round(mx), y: Math.round(my) };
    const setKey = (code, on) => {
      if (on) {
        if (!input.keys.has(code)) {
          input.keys.add(code);
          this._owned.add(code);
        }
      } else if (this._owned.has(code)) {
        input.keys.delete(code);
        this._owned.delete(code);
      }
    };
    // emulate movement keys
    setKey('KeyA', mx < -0.3);
    setKey('KeyD', mx > 0.3);
    setKey('KeyW', my < -0.3 || this.buttons.gas);
    setKey('KeyS', my > 0.3 || this.buttons.brake);
    setKey('Space', this.buttons.handbrake);
    input.mouse.right = this.buttons.fire;
    if (this.buttons.fire && !this._fireLatch) {
      input.leftClicked = true;
      this._fireLatch = true;
    }
    if (!this.buttons.fire) this._fireLatch = false;
    if (this.look.dx || this.look.dy) {
      input.mouse.dx += this.look.dx;
      input.mouse.dy += this.look.dy;
      if (!input.locked) this.touchLook = true; // per-frame look, no pointer lock
      this.look.dx = 0;
      this.look.dy = 0;
    }
    this._actionPrev = this._actionPrev || false;
    setTimeout(() => { this._actionPrev = this.buttons.action; }, 0);
  }
}

export const TOUCH_CSS = `
.touch #hudBottom #radioChip{font-size:9px;padding:5px 10px;}
.touch #crosshair{opacity:.5;}
#touchUI{display:none;}
body.touch #touchUI{display:block;position:absolute;inset:0;pointer-events:none;z-index:4;}
#tStick{position:absolute;left:20px;bottom:26px;width:132px;height:132px;border-radius:50%;
  background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18);pointer-events:auto;touch-action:none;}
#tStickKnob{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;
  background:rgba(255,45,149,.55);box-shadow:0 0 22px rgba(255,45,149,.7);}
#tButtons{position:absolute;right:16px;bottom:22px;display:grid;grid-template-columns:repeat(2,68px);gap:10px;
  grid-template-areas:"hand gas" "fire brake" "action action";pointer-events:auto;}
.tbtn{width:68px;height:52px;border-radius:10px;font-size:11px;letter-spacing:1.5px;font-weight:800;
  background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.22);color:#fff;backdrop-filter:blur(4px);}
.tbtn.down{background:rgba(255,45,149,.55);}
.tgas{grid-area:gas;} .tbrake{grid-area:brake;} .thand{grid-area:hand;height:36px;font-size:9px;}
.tfire{grid-area:fire;} .taction{grid-area:action;width:146px;height:40px;font-size:10px;}
`;
