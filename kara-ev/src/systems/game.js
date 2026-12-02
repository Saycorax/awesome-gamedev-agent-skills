/**
 * Oyun kuralları ve durum: etkileşim, anahtarlar, kilitler, saklanma, yakalanma,
 * kaçış, canavar güncellemesi, ses olayları. Sahne ve arayüzden bağımsız tutuldu;
 * testler bu sınıfı doğrudan çalıştırabilir.
 */

import { ITEMS, LOCKS, DIFFICULTY, roomAt } from '../world/blueprint.js';
import { clamp } from '../core/mathx.js';

/**
 * Kamera yaw'ı verildiğinde hedefe olan yatay açı.
 * Pozitif = sağ, negatif = sol. (yaw=0 → -Z ileri)
 */
export function angleToTarget(yaw, dx, dz) {
  const len = Math.hypot(dx, dz) || 1;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const tx = dx / len;
  const tz = dz / len;
  const dot = fx * tx + fz * tz;
  const cross = fx * tz - fz * tx;
  return Math.atan2(cross, dot);
}

export const PHASE = {
  MENU: 'menu',
  PLAYING: 'playing',
  HIDDEN: 'hidden',
  CAUGHT: 'caught',
  ESCAPED: 'escaped',
  DEAD: 'dead',
};

export class Game {
  constructor({ player, granny, house, audio, difficulty = 'normal', objective = true }) {
    this.player = player;
    this.granny = granny;
    this.house = house;
    this.audio = audio;
    this.difficulty = difficulty;
    this.objectiveEnabled = objective;
    this.phase = PHASE.PLAYING;
    this.lives = DIFFICULTY[difficulty].lives;
    this.time = 0;
    this.flashlightBattery = 0;
    this.unlockedLocks = new Set();
    this.keysFound = new Set();
    this.hideSpot = null;
    this.hideBreath = 0;
    this.grannyNear = 0;
    this.events = [];          // {type, ...} — UI ve ses bunu okur
    this.notesRead = 0;
    this.hint = null;
    this.hintTime = 0;
    this.lastPrompt = null;
    this.tutorialStage = 0;
    this.caughtCooldown = 0;
    this.lookAtGranny = 0;
    this.finalLocked = false;
    this.initialItems = {};
    this.lastItem = null;
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  drainEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }

  /* ------------------------------ etkileşim ------------------------------ */

  /** Oyuncunun bakış doğrultusunda en yakın etkileşimli nesne. */
  findInteractable(maxDist = 2.6) {
    const p = this.player;
    let best = null;
    let bestScore = Infinity;
    for (const it of this.house.interactables) {
      const dx = it.x - p.x;
      const dz = it.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > Math.min(it.radius ?? 2.2, maxDist)) continue;
      // Bakış yönü kontrolü (kamera konvansiyonu): nesne görüş alanında mı?
      const diff = angleToTarget(p.yaw, dx, dz);
      const fov = it.type === 'hide' ? 1.45 : 1.1;
      if (Math.abs(diff) > fov) continue;
      const score = dist + Math.abs(diff) * 0.9;
      if (score < bestScore) { bestScore = score; best = it; }
    }
    return best;
  }

  promptFor(it) {
    if (!it) return null;
    const p = this.player;
    switch (it.type) {
      case 'door': {
        const d = it.ref;
        if (d.locked) {
          if (p.has(d.lockKey)) return { text: `E — ${ITEMS[d.lockKey]?.name || 'Anahtar'} ile kilidi aç`, action: 'unlock_door' };
          return { text: `Kilitli — ${ITEMS[d.lockKey]?.name || 'anahtar'} gerekli`, action: null, locked: true };
        }
        return { text: d.open ? 'E — Kapıyı kapat' : 'E — Kapıyı aç', action: 'door' };
      }
      case 'item': {
        const def = ITEMS[it.itemId];
        return { text: `E — ${def.name} al`, action: 'pickup' };
      }
      case 'hide':
        return { text: `E — ${it.ref.name} içine saklan`, action: 'hide' };
      case 'maindoor': {
        const locksLeft = this.objectiveEnabled ? LOCKS.filter((l) => !this.unlockedLocks.has(l.id)) : [];
        if (locksLeft.length === 0) {
          return this.allLocksOpen()
            ? { text: 'E — EVİ TERK ET', action: 'escape', golden: true }
            : { text: `Ana kapı — ${3 - this.unlockedLocks.size} kilit kaldı`, action: null, locked: true };
        }
        return { text: `Ana kapı — ${locksLeft.length} kilit kaldı`, action: null, locked: true };
      }
      default:
        return null;
    }
  }

  interact(it) {
    if (!it || this.phase !== PHASE.PLAYING) return;
    const p = this.player;
    switch (it.type) {
      case 'door': {
        const d = it.ref;
        if (d.locked) {
          if (p.has(d.lockKey)) {
            p.remove(d.lockKey);
            d.locked = false;
            this.audio?.lockClick();
            this.emit('toast', { text: 'Kilit açıldı. Kapı artık açılabilir.' });
            this.house.openDoor(d);
            this.house.collision.setDoorOpen(d.id, true);
            this.audio?.doorCreak();
          } else {
            this.audio?.lockClick();
            this.emit('toast', { text: `Kilitli. ${ITEMS[d.lockKey]?.name || 'Anahtar'} gerekiyor.` });
          }
          return;
        }
        if (this.house.toggleDoor(d)) {
          this.house.collision.setDoorOpen(d.id, d.open);
          this.audio?.doorCreak();
          // Kapı sesi canavarı çeker
          p.noise = Math.max(p.noise, 0.7);
          p.noiseTimer = 0.5;
        }
        return;
      }
      case 'item': {
        const def = this.house.removeItem(it.itemId);
        if (!def) return;
        if (def.kind === 'note') {
          this.notesRead++;
          this.emit('note', { text: def.text, name: def.name });
          this.audio?.pickup('note');
        } else {
          p.add(it.itemId);
          this.keysFound.add(it.itemId);
          this.audio?.pickup(def.kind === 'key' || def.kind === 'smallkey' ? 'key' : 'item');
          if (it.itemId === 'flashlight') {
            p.battery = Math.max(p.battery, 60);
            this.emit('toast', { text: 'El feneri alındı. F ile aç/kapa.' });
          } else if (it.itemId === 'batteries') {
            p.battery = Math.min(180, p.battery + 40);
            this.emit('toast', { text: 'Pil alındı. (+40 sn fener)' });
          } else {
            this.emit('toast', { text: `${def.name} alındı.` });
          }
        }
        p.noise = Math.max(p.noise, 0.35);
        p.noiseTimer = 0.3;
        return;
      }
      case 'hide': {
        p.hide(it.ref);
        this.phase = PHASE.HIDDEN;
        this.hideSpot = it.ref;
        this.hideBreath = 0;
        this.audio?.hiddenBreath();
        this.emit('hide', { name: it.ref.name });
        return;
      }
      case 'maindoor': {
        this.tryEscape();
        return;
      }
      default:
        break;
    }
  }

  /** Ana kapıdaki kilitleri uygun anahtarla tek tek aç. */
  tryEscape() {
    const p = this.player;
    if (!this.objectiveEnabled) {
      this.escape();
      return;
    }
    for (const lock of LOCKS) {
      if (this.unlockedLocks.has(lock.id)) continue;
      if (!p.has(lock.key)) {
        const missing = LOCKS.filter((l) => !this.unlockedLocks.has(l.id) && !p.has(l.key));
        this.audio?.lockClick();
        this.emit('toast', {
          text: missing.length === 1
            ? `Ana kapı kilitli. Eksik anahtar: ${ITEMS[missing[0].key].name}`
            : `Ana kapı kilitli. ${missing.length} anahtar daha gerekiyor.`,
        });
        return;
      }
      // anahtarı kullan
      p.remove(lock.key);
      this.unlockedLocks.add(lock.id);
      this.house.unlockLock(lock.id);
      this.audio?.lockClick();
      this.emit('toast', { text: `${ITEMS[lock.key].name} kilide takıldı.` });
      p.noise = Math.max(p.noise, 0.5);
    }
    if (this.unlockedLocks.size >= LOCKS.length) {
      this.house.mainDoor.open = true;
      this.house.mainDoor.target = Math.PI / 2;
      this.audio?.doorCreak();
      this.escape();
    }
  }

  allLocksOpen() {
    return this.unlockedLocks.size >= 3;
  }

  escape() {
    if (this.phase === PHASE.ESCAPED) return;
    this.phase = PHASE.ESCAPED;
    this.audio?.win();
    this.emit('win', { time: this.time, lives: this.lives });
  }

  /* ------------------------------ saklanma ------------------------------ */

  updateHidden(dt, input) {
    if (this.phase !== PHASE.HIDDEN) return;
    const p = this.player;
    const g = this.granny;
    const dist = Math.hypot(g.x - p.x, g.z - p.z);
    this.hideBreath += dt;
    // Canavar çok yakınsa nefesini tut: fare basılı veya SHIFT basılı
    const holding = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight') || input.held('sprint') || input.held('hide');
    if (dist < 4.5) {
      this.hideBreath += holding ? dt * 0.4 : dt * 1.6;
      this.audio?.heartbeat(clamp(1.4 - dist / 6, 0.2, 1));
    }
    // Çık: E / etkileşim düğmesi
    if (input.consumePressed('KeyE') || input.consumeButton('interact')) {
      this.leaveHide();
      return;
    }
    // Canavar çok yakın ve çıkarsan görür — oyuncuya kalmış.
  }

  leaveHide() {
    const spot = this.player.unhide();
    this.phase = PHASE.PLAYING;
    this.hideSpot = null;
    this.emit('unhide', { name: spot?.name });
    this.audio?.hiddenBreath();
  }

  /* ------------------------------ yakalanma ------------------------------ */

  updateCaught(dt) {
    if (this.phase !== PHASE.CAUGHT) return;
    const p = this.player;
    p.caughtTimer -= dt;
    const g = this.granny;
    // Canavar doğrudan oyuncuya bakar (mesh konvansiyonu: +Z ön)
    g.yaw = Math.atan2(p.x - g.x, p.z - g.z);
    g.targetYaw = g.yaw;
    g.mesh.rotation.y = g.yaw;
    if (p.caughtTimer <= 0) {
      this.lives--;
      if (this.lives <= 0) {
        this.phase = PHASE.DEAD;
        this.audio?.lose();
        this.emit('dead', {});
      } else {
        this.respawn();
      }
    }
  }

  startCaught() {
    if (this.phase === PHASE.CAUGHT || this.phase === PHASE.DEAD || this.phase === PHASE.ESCAPED) return;
    this.phase = PHASE.CAUGHT;
    this.player.alive = false;
    this.player.caughtTimer = 2.4;
    this.audio?.grannyScream();
    this.emit('caught', { livesLeft: this.lives - 1 });
    if (this.hideSpot) { this.hideSpot = null; this.player.hidden = null; }
  }

  respawn() {
    const p = this.player;
    this.granny.flashlightOn = false;
    p.alive = true;
    // Giriş salonunda yeniden doğ, canavarı uzağa koy
    p.x = 13.5;
    p.z = 18.2;
    p.yaw = 0;
    p.vx = 0;
    p.vz = 0;
    p.stamina = 100;
    p.exhausted = false;
    p.hidden = null;
    this.hideSpot = null;
    const g = this.granny;
    g.state = 'patrol';
    g.path = null;
    g.waitTime = 1;
    g.x = 22;
    g.z = 4.4;
    g.lastSeen = null;
    g.seeing = 0;
    this.phase = PHASE.PLAYING;
    p.noise = 0;
    this.emit('respawn', { lives: this.lives });
    this.audio?.heartbeat(0.8);
  }

  /* ------------------------------ canavar ------------------------------ */

  updateGranny(dt) {
    const p = this.player;
    const g = this.granny;
    if (this.phase === PHASE.CAUGHT || this.phase === PHASE.DEAD || this.phase === PHASE.ESCAPED) {
      g.update(dt, p, this.audio, this.house);
      g.caughtPlayer = false;
      return;
    }
    if (this.phase === PHASE.HIDDEN) {
      // Saklanırken canavar güncellenir ama oyuncuyu göremez.
      const ghost = { ...p, hidden: true };
      g.update(dt, ghost, this.audio, this.house);
      g.caughtPlayer = false;
      return;
    }
    g.update(dt, p, this.audio, this.house);
    if (g.caughtPlayer || g.state === 'attack') {
      g.caughtPlayer = false;
      this.startCaught();
    }
    const dist = Math.hypot(g.x - p.x, g.z - p.z);
    this.grannyNear = clamp(1 - dist / 12, 0, 1);
  }

  /* ------------------------------ hedef yardımı ------------------------------ */

  /** Oyuncuya yol tarifi: sıradaki hedefe göre mesafe ve yön. */
  objectiveInfo() {
    const p = this.player;
    const doorDir = angleToTarget(p.yaw, 13.5 - p.x, 20 - p.z);
    if (!this.objectiveEnabled) return { text: 'Kaç! Ana kapıyı bul.', dir: doorDir };
    if (this.allLocksOpen()) return { text: 'Ana kapı açık — KAÇ!', dir: doorDir, golden: true };

    const next = LOCKS.find((l) => !this.unlockedLocks.has(l.id));
    if (!next) return { text: 'Ana kapıya git', dir: doorDir };

    if (p.has(next.key)) {
      return {
        text: `${ITEMS[next.key].name} sende — ana kapıya git`,
        dir: doorDir, golden: true,
      };
    }
    // Anahtarın konumunu bul (bulunmuş/sahipsiz)
    const owner = ITEMS[next.key];
    const pos = this.itemPosition(next.key);
    if (!pos) return { text: `${owner.name} gerekli`, dir: doorDir };
    const room = roomAt(pos.x, pos.z);
    const dir = angleToTarget(p.yaw, pos.x - p.x, pos.z - p.z);
    const dist = Math.round(Math.hypot(pos.x - p.x, pos.z - p.z));
    return {
      text: `${owner.name}: ${room?.name ?? '?'} (${dist} m)`,
      dir,
    };
  }

  itemPosition(itemId) {
    // House, kaldırılmış item'lar için konum bilgisini saklar.
    return this.initialItems?.[itemId] ?? null;
  }

  registerInitialItemPositions(positions) {
    this.initialItems = positions;
  }

  /* ------------------------------ ana güncelleme ------------------------------ */

  update(dt, input) {
    if (this.phase === PHASE.PLAYING) {
      this.time += dt;
      this.player.update(dt, input, this.audio);
      this.updateGranny(dt);

      // Etkileşim
      const it = this.findInteractable();
      this.lastPrompt = this.promptFor(it);
      this.lastItem = it;
      if (this.lastPrompt?.action) this.lastPrompt.key = true;

      if (input.consumePressed('KeyE') || input.consumeButton('interact')) {
        const target = this.findInteractable();
        if (target) this.interact(target);
      }
      // Fener
      if (input.consumePressed('KeyF') || input.consumeButton('light')) {
        this.toggleFlashlight();
      }
      if (this.player.flashlight && this.player.battery <= 0) {
        this.player.flashlight = false;
        this.emit('toast', { text: 'El fenerinin pili bitti.' });
      }
    } else if (this.phase === PHASE.HIDDEN) {
      this.updateHidden(dt, input);
      this.updateGranny(dt);
      this.time += dt;
      const g = this.granny;
      const dist = Math.hypot(g.x - this.player.x, g.z - this.player.z);
      this.grannyNear = clamp(1 - dist / 12, 0, 1);
      if (this.hideBreath > 26) {
        // Nefes yetmedi: panik nefesi, canavar duyar
        this.hideBreath = 12;
        this.audio?.breathPanic();
        this.player.noise = 1.6;
        this.emit('toast', { text: 'Nefesin yetmedi! Sakin ol...' });
      }
    } else if (this.phase === PHASE.CAUGHT) {
      this.updateCaught(dt);
      this.updateGranny(dt);
    } else if (this.phase === PHASE.ESCAPED) {
      this.updateGranny(dt);
    }

    // Kalp atışı: canavar yakınken daha hızlı
    if (this.phase === PHASE.PLAYING || this.phase === PHASE.HIDDEN) {
      this.heartTimer = (this.heartTimer ?? 0) - dt;
      const g = this.granny;
      const dist = Math.hypot(g.x - this.player.x, g.z - this.player.z);
      const panic = g.isChasing ? 1 : clamp(1 - dist / 14, 0, 1) * 0.7;
      this.player.fear = panic;
      if (this.heartTimer <= 0 && panic > 0.08) {
        this.heartTimer = panic > 0.6 ? 0.55 : 1.1;
        this.audio?.heartbeat(0.35 + panic * 0.9);
      }
    }
  }

  toggleFlashlight() {
    const p = this.player;
    if (!p.has('flashlight')) {
      this.emit('toast', { text: 'El fenerin yok.' });
      return;
    }
    if (p.battery <= 0) {
      this.emit('toast', { text: 'Fenerin pili bitti. Pil bul.' });
      return;
    }
    p.flashlight = !p.flashlight;
    this.audio?.tone?.({ freq: 420, dur: 0.05, gain: 0.06 });
    // Fener açıkken canavar daha kolay görür (canSee içinde kullanılır)
    this.granny.flashlightOn = p.flashlight;
  }

  /* ------------------------------ sonuç metni ------------------------------ */

  summaryText() {
    const t = Math.floor(this.time);
    const m = Math.floor(t / 60);
    const s = String(t % 60).padStart(2, '0');
    return `${m}:${s}`;
  }
}

/* ------------------------------------------------------------------ */
/*  Test/simülasyon yardımcıları                                       */
/* ------------------------------------------------------------------ */

/** Sahte giriş: testler ve botlar için. */
export function makeBotInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    moveX: 0,
    moveY: 0,
    held: () => false,
    sprintHeld() { return this.keys.has('ShiftLeft'); },
    crouchHeld() { return this.keys.has('ControlLeft'); },
    moveVector() { const { x, z } = this._vec; return { x, z }; },
    _vec: { x: 0, z: 0 },
    consumePressed(c) { if (this.pressed.has(c)) { this.pressed.delete(c); return true; } return false; },
    consumeButton(b) { return this.consumePressed('BTN_' + b); },
    endFrame() { this.pressed.clear(); },
  };
}
