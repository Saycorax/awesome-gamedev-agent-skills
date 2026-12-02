/**
 * HUD — etkileşim istemi, 5 kaçış takibi, envanter, kod defteri, cephane,
 * korku vinyeti, mesajlar, not/PIN panelleri, menü / duraklatma / sonuç.
 */

import { ITEMS } from '../world/plan.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor({ isTouch }) {
    this.isTouch = isTouch;
    this.el = {
      hud: $('hud'),
      prompt: $('prompt'),
      objective: $('objective'),
      objectiveText: $('objectiveText'),
      objectiveSub: $('objectiveSub'),
      objectiveArrow: $('objectiveArrow'),
      inventory: $('inventory'),
      escapes: $('escapeList'),
      codes: $('codeList'),
      toast: $('toast'),
      vignette: $('vignette'),
      fear: $('fear'),
      stamina: $('staminaFill'),
      staminaWrap: $('staminaWrap'),
      crosshair: $('crosshair'),
      room: $('roomName'),
      hideNote: $('hideNote'),
      hideBreath: $('hideBreath'),
      caught: $('caughtOverlay'),
      menu: $('menu'),
      menuBest: $('menuBest'),
      pause: $('pause'),
      end: $('endScreen'),
      endTitle: $('endTitle'),
      endText: $('endText'),
      note: $('noteOverlay'),
      noteTitle: $('noteTitle'),
      noteText: $('noteText'),
      pin: $('pinOverlay'),
      pinDots: $('pinDots'),
      pinLabel: $('pinLabel'),
      pinKeys: $('pinKeys'),
      pinClose: $('pinClose'),
      touch: $('touchControls'),
      joyZone: $('joyZone'),
      joyKnob: $('joyKnob'),
      lives: $('lives'),
      timer: $('timer'),
      flash: $('flash'),
      ammo: $('ammo'),
      weaponHint: $('weaponHint'),
      cinebar: $('cinebar'),
    };
    this.toastTimer = 0;
    this.noteOpen = false;
    this.pinOpen = false;
    this.fearSmooth = 0;
    this.escCache = '';
    this.codeCache = '';
    if (this.el.pinKeys) {
      this.el.pinKeys.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-k]');
        if (b) this.onPinKey?.(b.dataset.k);
      });
    }
    this.el.pinClose?.addEventListener('click', () => this.onPinClose?.());
  }

  show(name, on = true) {
    this.el[name]?.classList.toggle('hidden', !on);
  }

  setupTouch(input) {
    if (!this.isTouch) return;
    this.show('touch', true);
    input.bindJoystick(this.el.joyZone, this.el.joyKnob);
    const bind = (id, btnId) => {
      const el = $(id);
      if (el) input.bindButton(el, btnId);
    };
    bind('btnInteract', 'interact');
    bind('btnSprint', 'sprint');
    bind('btnCrouch', 'crouch');
    bind('btnLight', 'light');
    bind('btnPause', 'pause');
    bind('btnFire', 'fire');
    bind('btnReload', 'reload');
    bind('btnWeapon', 'weapon');
  }

  setPrompt(p) {
    const el = this.el.prompt;
    if (!p || !p.text) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    el.classList.toggle('golden', !!p.golden);
    el.classList.toggle('locked', !!p.locked && !p.action);
    el.innerHTML = p.text.replace(/^E — /, this.isTouch ? '' : 'E — ');
  }

  toast(text, ms = 2800) {
    this.el.toast.textContent = text;
    this.el.toast.classList.add('show');
    this.toastTimer = ms / 1000;
  }

  update(dt, game) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.el.toast.classList.remove('show');
    }
    const p = game.player;

    // ---- Envanter ----
    const parts = [];
    for (const [id, count] of Object.entries(p.inventory)) {
      const def = ITEMS[id];
      if (!def) continue;
      if (id === 'flashlight' || id === 'shells' || id === 'shotgun') continue;
      parts.push(`<span class="invItem" title="${def.name}">${def.icon}<b>${count > 1 ? count : ''}</b></span>`);
    }
    if (p.has('flashlight')) {
      const secs = Math.ceil(p.battery);
      parts.push(`<span class="invItem battery ${secs < 10 ? 'low' : ''}">🔦<b>${secs}s</b></span>`);
    }
    if (p.has('shotgun')) {
      parts.push(`<span class="invItem gun">🔫<b>${game.weapon?.shells ?? 0}</b></span>`);
    }
    this.el.inventory.innerHTML = parts.join('');

    // ---- Kaçış takibi (önbellekli) ----
    const prog = game.progressSummary();
    const escKey = prog.map((e) => e.done).join(',');
    if (escKey !== this.escCache) {
      this.escCache = escKey;
      this.el.escapes.innerHTML = prog.map((e) => {
        const done = e.done === e.total;
        const pct = (e.done / e.total) * 100;
        return `<div class="escRow ${done ? 'done' : ''} ${game.activeEscape === e.id ? 'active' : ''}">
          <span class="escIcon">${e.icon}</span>
          <span class="escName">${e.name}</span>
          <span class="escBar"><i style="width:${pct}%"></i></span>
          <span class="escNum">${e.done}/${e.total}</span>
        </div>`;
      }).join('');
    }

    // ---- Kod defteri ----
    const codeKey = [...game.knownCodes.entries()].map(([k, v]) => k + v).join(',');
    if (codeKey !== this.codeCache) {
      this.codeCache = codeKey;
      const entries = [...game.knownCodes.entries()];
      if (!entries.length) {
        this.el.codes.innerHTML = '<div class="codeEmpty">Kod: bilinmiyor — notları oku</div>';
      } else {
        this.el.codes.innerHTML = entries.map(([k, v]) =>
          `<div class="codeRow"><span>${k === 'door' ? '🚪 Ana kapı' : '🚗 Garaj'}</span><b>${v}</b></div>`).join('');
      }
    }

    // ---- Can ----
    let hearts = '';
    for (let i = 0; i < Math.max(game.lives, 0); i++) hearts += '<span class="heart"></span>';
    if (this.el.lives.innerHTML !== hearts) this.el.lives.innerHTML = hearts;

    // ---- Süre ----
    const t = Math.floor(game.time);
    this.el.timer.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;

    // ---- Hedef + ok ----
    const obj = game.objectiveInfo();
    this.el.objectiveText.textContent = obj.text;
    if (this.el.objectiveSub) this.el.objectiveSub.textContent = obj.sub ?? '';
    this.el.objective.classList.toggle('golden', !!obj.golden);
    this.el.objectiveArrow.style.transform = `rotate(${obj.dir}rad)`;

    // ---- Oda ----
    this.el.room.textContent = p.zone;

    // ---- Korku ----
    const fear = p.fear;
    this.fearSmooth += (fear - this.fearSmooth) * Math.min(1, dt * 3);
    this.el.vignette.style.opacity = String(0.35 + this.fearSmooth * 0.6);
    this.el.vignette.classList.toggle('danger', game.granny.isChasing);
    this.el.fear.style.opacity = String(this.fearSmooth * 0.85);

    // ---- Stamina ----
    this.el.stamina.style.width = `${p.stamina}%`;
    this.el.staminaWrap.classList.toggle('hidden', !p.sprinting && p.stamina >= 100);

    // ---- Cephane ----
    if (this.el.ammo) {
      const hasGun = p.has('shotgun');
      this.el.ammo.classList.toggle('hidden', !hasGun);
      if (hasGun) {
        const inGun = game.weapon?.shells ?? 0;
        const reserve = p.inventory.shells || 0;
        this.el.ammo.innerHTML = `<b>${inGun}</b> / ${reserve}`;
        this.el.ammo.classList.toggle('empty', inGun === 0);
      }
    }

    // ---- Saklanma ----
    if (game.phase === 'hidden') {
      this.show('hideNote', true);
      const breath = Math.min(1, game.hideBreath / 26);
      this.el.hideBreath.style.width = `${(1 - breath) * 100}%`;
      this.el.hideBreath.classList.toggle('low', breath > 0.7);
    } else {
      this.show('hideNote', false);
    }

    if (game.phase === 'hidden') this.setPrompt({ text: 'E — Çık (SHIFT: nefesini tut)' });
    else if (game.pinTarget) this.setPrompt(null);
    else this.setPrompt(game.lastPrompt);

    this.show('caught', game.phase === 'caught' && game.jumpscareTime > 1.4);
    this.el.flash.classList.toggle('on', game.phase === 'caught' && game.jumpscareTime > 1.3);
    this.show('cinebar', game.phase === 'caught');
  }

  /* ---- Not ---- */
  openNote(title, text) {
    if (this.el.noteTitle) this.el.noteTitle.textContent = title || 'Not';
    this.el.noteText.textContent = text;
    this.noteOpen = true;
    this.show('note', true);
    this.show('hud', true);
  }

  closeNote() {
    this.noteOpen = false;
    this.show('note', false);
  }

  /* ---- PIN paneli ---- */
  openPin(label) {
    this.pinOpen = true;
    if (this.el.pinLabel) this.el.pinLabel.textContent = label || 'ŞİFRE';
    this.updatePin('');
    this.show('pin', true);
  }

  updatePin(entry) {
    if (!this.el.pinDots) return;
    this.el.pinDots.innerHTML = Array.from({ length: 6 }, (_, i) =>
      `<span class="dot ${i < entry.length ? 'on' : ''}"></span>`).join('');
    this.el.pinDots.classList.toggle('bad', false);
  }

  closePin() {
    this.pinOpen = false;
    this.show('pin', false);
  }

  showEnd({ title, text, win, best }) {
    this.el.endTitle.textContent = title;
    this.el.endTitle.classList.toggle('win', win);
    this.el.endText.innerHTML = text + (best ? `<br><small>${best}</small>` : '');
    this.show('end', true);
  }
}
