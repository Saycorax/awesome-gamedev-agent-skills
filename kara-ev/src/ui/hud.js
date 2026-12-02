/**
 * HUD: etkileşim istemi, envanter, kilometre taşı, korku vinyeti, mesajlar,
 * menü / duraklatma / sonuç ekranları, mobil kontroller.
 */

import { ITEMS } from '../world/blueprint.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor({ isTouch }) {
    this.isTouch = isTouch;
    this.el = {
      hud: $('hud'),
      prompt: $('prompt'),
      objective: $('objective'),
      objectiveText: $('objectiveText'),
      objectiveArrow: $('objectiveArrow'),
      inventory: $('inventory'),
      keys: $('keys'),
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
      noteText: $('noteText'),
      noteClose: $('noteClose'),
      touch: $('touchControls'),
      joyZone: $('joyZone'),
      joyKnob: $('joyKnob'),
      lockIcons: $('lockIcons'),
      lives: $('lives'),
      timer: $('timer'),
      flash: $('flash'),
    };
    this.toastTimer = 0;
    this.noteOpen = false;
    this.fearSmooth = 0;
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

  toast(text, ms = 2600) {
    this.el.toast.textContent = text;
    this.el.toast.classList.add('show');
    this.toastTimer = ms / 1000;
  }

  update(dt, game) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.el.toast.classList.remove('show');
    }
    // Envanter
    const inv = game.player.inventory;
    const parts = [];
    for (const [id, count] of Object.entries(inv)) {
      const def = ITEMS[id];
      if (!def) continue;
      parts.push(`<span class="invItem" title="${def.name}">${def.icon}<b>${count > 1 ? count : ''}</b></span>`);
    }
    if (game.player.has('flashlight')) {
      const secs = Math.ceil(game.player.battery);
      parts.push(`<span class="invItem battery ${secs < 10 ? 'low' : ''}">🔦<b>${secs}s</b></span>`);
    }
    this.el.inventory.innerHTML = parts.join('');

    // Kilit göstergesi
    const locks = ['lock_red', 'lock_blue', 'lock_gold'];
    this.el.lockIcons.innerHTML = locks.map((id) => {
      const open = game.unlockedLocks.has(id);
      const color = id === 'lock_red' ? 'red' : id === 'lock_blue' ? 'blue' : 'gold';
      return `<span class="lock ${color} ${open ? 'open' : ''}"></span>`;
    }).join('');

    // Can sayısı
    this.el.lives.innerHTML = '';
    for (let i = 0; i < Math.max(game.lives, 0); i++) {
      this.el.lives.innerHTML += '<span class="heart"></span>';
    }

    // Süre
    const t = Math.floor(game.time);
    this.el.timer.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;

    // Hedef + yön oku
    if (game.objectiveEnabled) {
      const obj = game.objectiveInfo();
      this.el.objectiveText.textContent = obj.text;
      this.el.objective.classList.toggle('golden', !!obj.golden);
      // Ok: ekrandaki hedef yönü (yaw ile signed açı)
      this.el.objectiveArrow.style.transform = `rotate(${obj.dir}rad)`;
      this.show('objective', true);
    } else {
      this.show('objective', false);
    }

    // Oda
    this.el.room.textContent = game.player.zone;

    // Korku vinyeti + nabız
    const fear = game.player.fear;
    this.fearSmooth += (fear - this.fearSmooth) * Math.min(1, dt * 3);
    this.el.vignette.style.opacity = String(0.35 + this.fearSmooth * 0.6);
    this.el.vignette.classList.toggle('danger', game.granny.isChasing);
    this.el.fear.style.opacity = String(this.fearSmooth * 0.85);

    // Stamina
    this.el.stamina.style.width = `${game.player.stamina}%`;
    this.el.staminaWrap.classList.toggle('hidden', !game.player.sprinting && game.player.stamina >= 100);

    // Saklanma notu
    if (game.phase === 'hidden') {
      this.show('hideNote', true);
      const breath = Math.min(1, game.hideBreath / 26);
      this.el.hideBreath.style.width = `${(1 - breath) * 100}%`;
      this.el.hideBreath.classList.toggle('low', breath > 0.7);
    } else {
      this.show('hideNote', false);
    }

    // Promt (saklanırken farklı)
    if (game.phase === 'hidden') {
      this.setPrompt({ text: 'E — Çık (SHIFT/SPRINT: nefesini tut)' });
    } else {
      this.setPrompt(game.lastPrompt);
    }

    // Yakalanma ekranı
    this.show('caught', game.phase === 'caught');
    if (game.phase === 'caught') {
      this.el.caught.style.setProperty('--flash', '1');
    }
    this.el.flash.classList.toggle('on', game.phase === 'caught');
  }

  _angleDiff(target, current) {
    let d = target - current;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  openNote(text) {
    this.el.noteText.textContent = text;
    this.noteOpen = true;
    this.show('note', true);
  }

  closeNote() {
    this.noteOpen = false;
    this.show('note', false);
  }

  showEnd({ title, text, win, best }) {
    this.el.endTitle.textContent = title;
    this.el.endTitle.classList.toggle('win', win);
    this.el.endText.innerHTML = text + (best ? `<br><small>${best}</small>` : '');
    this.show('end', true);
  }
}
