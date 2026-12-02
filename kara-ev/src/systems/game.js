/**
 * Oyun kuralları — Aşama 2.
 *
 * - 5 kaçış yolu (kapı / araba / bot / helikopter / rögar), her biri çok adımlı.
 * - Notlardan öğrenilen PIN kodları (kapı 739146, garaj 2846).
 * - Kilitli dolaplar, saklanma, yakalanma → sinematik jumpscare + ragdoll.
 * - Pompalı: kilitli dolaptan çıkar; Granny'yi yere serer, ragdoll ile düşer.
 */

import {
  ITEMS, NOTES, ESCAPES, ESCAPE_STATIONS, DIFFICULTY, FLOORS,
  roomAt, roomById, escapeProgress,
} from '../world/plan.js';
import { clamp, makeRng } from '../core/mathx.js';
import { ragdollImpulse } from './ragdoll.js';


/** Kamera yaw'ı verildiğinde hedefe olan yatay açı. (yaw=0 → -Z ileri) */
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
  JUMPSCARE: 'jumpscare',
  ESCAPED: 'escaped',
  DEAD: 'dead',
};

export class Game {
  constructor({ player, granny, mansion, audio, difficulty = 'normal', ragdoll = null, rng = null }) {
    this.player = player;
    this.granny = granny;
    this.mansion = mansion;
    this.house = mansion;         // eski testler için takma ad
    this.audio = audio;
    this.ragdoll = ragdoll;
    this.difficulty = difficulty;
    this.diff = DIFFICULTY[difficulty] || DIFFICULTY.normal;
    this.phase = PHASE.PLAYING;
    this.lives = this.diff.lives;
    this.time = 0;
    this.rng = rng ?? makeRng(20241207);

    // kaçış durumu
    this.escapes = ESCAPES.map((e) => ({ ...e, done: new Set() }));
    this.escapeDone = new Set();       // "door:chain"
    this.activeEscape = 'door';
    this.knownCodes = new Map();       // escapeId -> code
    this.pinTarget = null;             // PIN paneli açıkken: { escapeId, stationId }
    this.pinEntry = '';
    this.pinError = 0;
    this.wonBy = null;

    // eşya / envanter
    this.notesRead = 0;
    this.readNotes = new Set();
    this.gunUnlocked = false;
    this.weapon = null;               // main.js takar: Shotgun
    this.shellsInGun = 0;

    // durum
    this.hideSpot = null;
    this.hideBreath = 0;
    this.grannyNear = 0;
    this.events = [];
    this.hintTime = 0;
    this.lastPrompt = null;
    this.lastTarget = null;
    this.caughtCount = 0;
    this.jumpscareTime = 0;
    this.respawnPoint = { floor: 0, x: 19, z: 25.5 };
    this.ragdollActive = false;
    this.ragdollDone = false;
    this.recoverTimer = 0;
    this.shotCount = 0;
    this.hits = 0;
    this.tutorial = 0;
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  drainEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }

  /* --------------------------- etkileşim hedefi --------------------------- */

  findInteractable(maxDist = 2.9) {
    const p = this.player;
    let best = null;
    let bestScore = Infinity;
    for (const it of this.mansion.interactables) {
      if (it.floor !== p.floor) continue;
      const dx = it.x - p.x;
      const dz = it.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > Math.min(it.radius ?? 2.2, maxDist)) continue;
      const diff = angleToTarget(p.yaw, dx, dz);
      const fov = it.type === 'hide' ? 1.55 : it.type === 'item' || it.type === 'note' ? 1.3 : 1.2;
      if (Math.abs(diff) > fov) continue;
      let score = dist + Math.abs(diff) * 0.9;
      // Aynı noktadaki kaçış adımları: sıradaki uygun adım önce gelsin.
      if (it.type === 'escape') {
        const esc = this.escapes.find((e) => e.id === it.ref.escape);
        const idx = esc ? esc.steps.findIndex((st) => st.id === it.ref.step) : 0;
        const done = this.escapeDone.has(`${it.ref.escape}:${it.ref.step}`);
        if (done) score += 40;
        else {
          score += Math.max(0, idx) * 0.7;
          const st = esc?.steps[idx];
          if (st?.item && !p.has(st.item)) score += 6;
          if (st?.code && !this.knownCodes.has(it.ref.escape)) score += 4;
        }
      }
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
          if (p.has(d.lockItem)) return { text: `E — ${ITEMS[d.lockItem]?.name || 'Anahtar'} ile aç`, action: 'unlock_door' };
          return { text: `Kilitli — ${ITEMS[d.lockItem]?.name || 'anahtar'} gerekli`, action: null, locked: true };
        }
        return { text: d.open ? 'E — Kapat' : 'E — Aç', action: 'door' };
      }
      case 'item':
        return { text: `E — ${ITEMS[it.itemId]?.name || it.itemId} al`, action: 'pickup' };
      case 'note': {
        const read = this.readNotes.has(it.noteId);
        return { text: read ? `E — ${it.ref.note.title} (tekrar oku)` : `E — Notu oku`, action: 'note' };
      }
      case 'hide':
        return { text: `E — ${it.ref.name} içine saklan`, action: 'hide' };
      case 'stairs':
        return { text: `E — ${it.ref.label}`, action: 'stairs', golden: true };
      case 'gun_cabinet':
        if (this.gunUnlocked && !p.has('shotgun')) return { text: 'E — Pompalı tüfeği al', action: 'take_gun', golden: true };
        if (p.has('gun_key') && !this.gunUnlocked) return { text: 'E — Dolabı anahtarla aç', action: 'open_cabinet', golden: true };
        if (this.gunUnlocked) return { text: 'Dolap boş', action: null, locked: true };
        return { text: '🔒 Silah dolabı — anahtar gerek', action: null, locked: true };
      case 'escape':
        return this._escapePrompt(it);
      default:
        return null;
    }
  }

  _escapePrompt(it) {
    const esc = this.escapes.find((e) => e.id === it.ref.escape);
    if (!esc) return null;
    const step = esc.steps.find((s) => s.id === it.ref.step);
    if (!step) return null;
    if (this.escapeDone.has(`${esc.id}:${step.id}`)) {
      return { text: `${esc.icon} ${step.label} — tamam`, action: null, locked: true };
    }
    const p = this.player;
    if (step.code) {
      if (this.knownCodes.has(esc.id)) {
        return { text: `E — ${esc.icon} ${step.label} (kod: ${this.knownCodes.get(esc.id)})`, action: 'pin_panel', golden: true };
      }
      return { text: `${esc.icon} ${step.label} — kodu bilmiyorsun (notlara bak)`, action: null, locked: true };
    }
    if (step.item && !p.has(step.item)) {
      return { text: `${esc.icon} ${esc.name} — ${ITEMS[step.item]?.name || step.item} gerekli`, action: null, locked: true };
    }
    return { text: `E — ${esc.icon} ${step.label}`, action: 'escape_step', golden: true, step: step.id, escapeId: esc.id };
  }

  /* ------------------------------ etkileşim ------------------------------ */

  interact(it) {
    if (!it || this.phase !== PHASE.PLAYING) return;
    const p = this.player;
    switch (it.type) {
      case 'door': {
        const d = it.ref;
        if (d.locked) {
          if (p.has(d.lockItem)) {
            p.remove(d.lockItem);
            d.locked = false;
            this.audio?.lockClick();
            this.mansion.setDoorOpen(d, true);
            this.audio?.doorCreak();
            this.emit('toast', { text: 'Kilit açıldı.' });
            this._noise(0.6);
          } else {
            this.audio?.lockClick();
            this.emit('toast', { text: `Kilitli. ${ITEMS[d.lockItem]?.name || 'Anahtar'} gerekiyor.` });
          }
          return;
        }
        this.mansion.setDoorOpen(d, !d.open);
        this.audio?.doorCreak();
        this._noise(0.55);
        return;
      }
      case 'item': {
        const def = this.mansion.takeItem(it.itemId);
        if (!def) return;
        if (it.itemId === 'shells') {
          p.add('shells');
          this.emit('toast', { text: 'Fişek alındı. (R ile doldur)' });
        } else {
          p.add(it.itemId);
          if (it.itemId === 'flashlight') p.battery = Math.max(p.battery, 60);
          if (it.itemId === 'batteries') p.battery = Math.min(180, p.battery + 40);
          if (it.itemId === 'gun_key') {
            this.emit('toast', { text: 'Silah dolabı anahtarı! Oturma odasındaki dolabı aç.' });
          } else {
            this.emit('toast', { text: `${def.name} alındı.` });
          }
        }
        this.audio?.pickup(def.kind === 'key' || def.kind === 'smallkey' ? 'key' : 'item');
        this._noise(0.35);
        return;
      }
      case 'note': {
        const note = this.mansion.takeNote(it.noteId);
        if (!note) return;
        this.readNotes.add(it.noteId);
        this.notesRead++;
        this.audio?.pickup('note');
        // kodları nottan öğren
        if (it.noteId === 'note_pin3') this.knownCodes.set('door', '739146');
        if (it.noteId === 'note_pin1' || it.noteId === 'note_pin2') {
          this.emit('toast', { text: 'Şifrenin bir parçasını öğrendin. Diğer parçaları bul.' });
        }
        if (it.noteId === 'note_garage') this.knownCodes.set('car', '2846');
        this.emit('note', { title: note.title, text: note.text });
        // not alınınca raftan kaldırılır; ama tekrar okunabilsin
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
      case 'stairs': {
        const t = it.ref;
        p.floor = t.to.floor;
        p.x = t.to.x;
        p.z = t.to.z;
        p.y = FLOORS[t.to.floor].y + p.eyeY;
        p.baseY = FLOORS[t.to.floor].y;
        p.vx = 0; p.vz = 0;
        this.audio?.step(false);
        this.audio?.tone?.({ freq: t.sfx === 'up' ? 340 : 240, dur: 0.18, gain: 0.05 });
        this._noise(0.3);
        this.emit('toast', { text: `${FLOORS[t.to.floor].name} katındasın.` });
        return;
      }
      case 'gun_cabinet': {
        if (this.gunUnlocked) { this.takeShotgun(); return; }
        this.openGunCabinet();
        if (this.gunUnlocked) {
          this.mansion.gunCabinet.opened = true;
          const g = this.mansion.gunCabinet;
          // dolap camını kır / görseli güncelle
          if (g.group) g.group.traverse((o) => {
            if (o.material && o.geometry?.parameters?.depth === 0.03) o.visible = false;
          });
        }
        return;
      }
      case 'escape': {
        const pr = this.promptFor(it);
        if (!pr || !pr.action) { if (pr?.text) this.emit('toast', { text: pr.text }); return; }
        if (pr.action === 'pin_panel') {
          this.pinTarget = { escapeId: pr.escapeId ?? it.ref.escape, stationId: it.stationId };
          this.pinEntry = '';
          this.emit('pin_open', { label: it.ref.label });
          return;
        }
        this._doEscapeStep(it.ref.escape, it.ref.step);
        return;
      }
      default:
        break;
    }
  }

  _doEscapeStep(escapeId, stepId) {
    const esc = this.escapes.find((e) => e.id === escapeId);
    const step = esc?.steps.find((s) => s.id === stepId);
    if (!esc || !step) return;
    const key = `${esc.id}:${step.id}`;
    if (this.escapeDone.has(key)) return;
    const p = this.player;
    if (step.item) {
      if (!p.has(step.item)) {
        this.emit('toast', { text: `${ITEMS[step.item]?.name || step.item} gerekiyor.` });
        return;
      }
      p.remove(step.item);
    }
    this.escapeDone.add(key);
    esc.done.add(step.id);
    this.audio?.lockClick();
    this._noise(0.7);
    if (esc.id === 'heli' && step.id === 'key') this.mansion.heliSpinning = true;

    const prog = escapeProgress(esc, this.escapeDone);
    this.emit('escape_step', { escapeId, step: step.label, done: prog.done, total: prog.total });
    if (prog.done >= prog.total) this._win(esc);
  }

  /** PIN paneli girişi (main.js tuşlardan besler). */
  pinPress(digit) {
    if (!this.pinTarget) return;
    it: {
      if (digit === 'clear') { this.pinEntry = ''; break it; }
      if (digit === 'back') { this.pinEntry = this.pinEntry.slice(0, -1); break it; }
      const esc0 = this.escapes.find((e) => e.id === this.pinTarget.escapeId);
      const step0 = esc0?.steps.find((s) => s.code);
      const max = step0 ? step0.code.length : 6;
      if (this.pinEntry.length >= max) break it;
      this.pinEntry += digit;
      this.audio?.tone({ freq: 520, dur: 0.05, gain: 0.06 });
      if (!step0 || this.pinEntry.length !== step0.code.length) break it;
      if (this.pinEntry === step0.code) {
        this.knownCodes.set(esc0.id, step0.code);
        this.pinEntry = '';
        this.pinTarget = null;
        this.emit('pin_close', { ok: true });
        this._doEscapeStep(esc0.id, step0.id);
      } else {
        this.pinError = 1;
        this.pinEntry = '';
        this.audio?.lockClick();
        this.emit('toast', { text: 'Yanlış kod.' });
      }
    }
  }

  closePin() {
    this.pinTarget = null;
    this.pinEntry = '';
    this.emit('pin_close', { ok: false });
  }

  _win(esc) {
    if (this.phase === PHASE.ESCAPED) return;
    this.phase = PHASE.ESCAPED;
    this.wonBy = esc;
    this.audio?.win();
    this.emit('win', { escape: esc.name, time: this.time });
  }

  _noise(amount) {
    this.player.noise = Math.max(this.player.noise, amount);
    this.player.noiseTimer = 0.5;
  }

  /* ------------------------------ saklanma ------------------------------ */

  updateHidden(dt, input) {
    if (this.phase !== PHASE.HIDDEN) return;
    const p = this.player;
    const g = this.granny;
    const dist = Math.hypot(g.x - p.x, g.z - p.z);
    this.hideBreath += dt;
    const holding = input.sprintHeld?.() || input.held?.('sprint') || input.held?.('hide');
    if (dist < 5 && g.floor === p.floor) {
      this.hideBreath += holding ? dt * 0.35 : dt * 1.7;
      this.audio?.heartbeat(clamp(1.5 - dist / 6, 0.2, 1));
    }
    if (input.consumePressed('KeyE') || input.consumeButton('interact')) {
      this.leaveHide();
      return;
    }
  }

  leaveHide() {
    const spot = this.player.unhide();
    this.phase = PHASE.PLAYING;
    this.hideSpot = null;
    this.emit('unhide', { name: spot?.name });
    this.audio?.hiddenBreath();
  }

  /* --------------------------- yakalanma / ölüm --------------------------- */

  /** Cinematic jumpscare + ragdoll tetikler. main.js animasyonu yönetir. */
  startCaught() {
    if (this.phase === PHASE.CAUGHT || this.phase === PHASE.DEAD
      || this.phase === PHASE.ESCAPED || this.phase === PHASE.JUMPSCARE) return;
    this.phase = PHASE.CAUGHT;
    this.player.alive = false;
    this.jumpscareTime = 0;
    this.audio?.grannyScream();
    this.audio?.heartbeat(1.4);
    this.emit('caught', { livesLeft: Math.max(0, this.lives - 1) });
    if (this.hideSpot) { this.hideSpot = null; this.player.hidden = null; }
    this.caughtPlayer = false;
  }

  /** Jumpscare bitti → hayat düş / öl / respawn. */
  finishJumpscare() {
    if (this.phase !== PHASE.CAUGHT && this.phase !== PHASE.JUMPSCARE) return;
    this.lives--;
    this.caughtCount++;
    if (this.lives <= 0) {
      this.phase = PHASE.DEAD;
      this.audio?.lose();
      this.emit('dead', {});
    } else {
      this.respawn();
    }
  }

  respawn() {
    const p = this.player;
    const g = this.granny;
    p.alive = true;
    p.hidden = null;
    p.vx = 0; p.vz = 0;
    p.stamina = 100;
    p.exhausted = false;
    // en son güvenli noktaya ya da girişe dön
    const rp = this.respawnPoint;
    p.x = rp.x; p.z = rp.z; p.floor = rp.floor;
    p.yaw = 0;
    this.hideSpot = null;
    g.state = 'patrol';
    g.path = null;
    g.waitTime = 1.2;
    g.floor = 2;
    g.x = 30; g.z = 20;
    g.y = FLOORS[2].y;
    g.lastSeen = null;
    g.seeing = 0;
    g.attackAnnounced = false;
    this.phase = PHASE.PLAYING;
    p.noise = 0;
    this.emitsafe();
  }

  emitsafe() {
    this.emit('respawn', { lives: this.lives });
    this.audio?.heartbeat(0.8);
  }

  /* ------------------------------ silah ------------------------------ */

  /** Silah dolabını aç (gun_key ile). */
  openGunCabinet() {
    if (this.gunUnlocked) return;
    if (!this.player.has('gun_key')) {
      this.emit('toast', { text: 'Dolap kilitli. Silah dolabı anahtarı gerek.' });
      return;
    }
    this.player.remove('gun_key');
    this.gunUnlocked = true;
    this.audio?.lockClick();
    this.emit('toast', { text: 'Dolap açıldı — pompalı tüfeği al.' });
    this._noise(0.5);
  }

  takeShotgun() {
    if (!this.gunUnlocked) return false;
    if (this.player.has('shotgun')) return false;
    this.player.add('shotgun');
    this.shellsInGun = 6;
    this.weapon?.equip();
    this.weapon?.addShells(6);
    this.emit('toast', { text: 'Pompalı alındı! SOL TIK ateş, R doldurmak için.' });
    this.audio?.lockClick();
    return true;
  }

  fireWeapon() {
    if (!this.weapon || this.phase !== PHASE.PLAYING) return;
    if (!this.player.has('shotgun')) return;
    const res = this.weapon.fire();
    if (res.empty) {
      this.emit('toast', { text: 'Tüfek boş — R ile doldur.' });
      this.audio?.lockClick();
      return;
    }
    if (!res.fired) return;
    this.shotCount++;
    this.audio?.shotgun?.() ?? this.audio?.noise?.({ dur: 0.35, gain: 0.5, freq: 300, type: 'lowpass' });
    this.audio?.tone?.({ freq: 90, dur: 0.25, type: 'square', gain: 0.25 });
    this._noise(1.6);
    this.emit('shot', {});
    // hitscan: ekran merkezine yakın Granny mi?
    const g = this.granny;
    if (g.stunned) return;
    const p = this.player;
    const dx = g.x - p.x;
    const dz = g.z - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 11 || g.floor !== p.floor) return;
    const ang = angleToTarget(p.yaw, dx, dz);
    const spread = 0.12 + dist / 60;
    if (Math.abs(ang) > spread) return;
    if (this.mansion.collision?.lineBlocked(p.x, p.z, g.x, g.z, p.floor)) return;
    this.hits++;
    const result = g.hit({ x: dx / dist, z: dz / dist });
    if (result.downed) {
      this._dropGranny(dx / dist, dz / dist);
    } else {
      this.emit('toast', { text: 'İsabet! Bir daha vur.' });
    }
  }

  reload() {
    if (!this.weapon || !this.player.has('shotgun')) return;
    if (this.weapon.shells >= this.weapon.maxShells) return;
    let n = 0;
    while (this.player.has('shells') && this.weapon.shells < this.weapon.maxShells) {
      this.player.remove('shells');
      this.weapon.addShells(1);
      n++;
    }
    if (n > 0) {
      this.emit('toast', { text: `${n} fişek dolduruldu.` });
      this.audio?.lockClick();
    } else {
      this.emit('toast', { text: 'Yedek fişek yok.' });
    }
  }

  _dropGranny(dirX, dirZ) {
    const g = this.granny;
    this.ragdollActive = true;
    this.ragdollDone = false;
    this.recoverTimer = this.diff.stunTime;
    this.emit('granny_down', {});
    this.audio?.grannyScream();
    this.audio?.doorSlam();
    if (this.ragdoll) {
      this.ragdoll.start(
        { x: g.x, y: g.y + 1.0, z: g.z },
        g.yaw,
        { x: dirX, z: dirZ },
        7.5,
      );
      this.ragdollImpulseDir = { x: dirX, z: dirZ };
    }
    g.stunTimer = this.diff.stunTime;
  }

  /* ------------------------------ canavar ------------------------------ */

  updateGranny(dt) {
    const p = this.player;
    const g = this.granny;
    if (g.stunned) {
      g.stunTimer -= dt;
      this.recoverTimer = Math.max(0, g.stunTimer);
      if (g.stunTimer <= 0) {
        g.recover();
        this.ragdollActive = false;
        this.ragdollDone = true;
        this.ragdoll?.stop();
        this.audio?.grannyScream();
        this.emit('toast', { text: 'Granny homurdanarak ayağa kalktı!' });
      }
      this.grannyNear = 0;
      return;
    }
    if (this.phase === PHASE.CAUGHT || this.phase === PHASE.DEAD || this.phase === PHASE.ESCAPED) {
      g.caughtPlayer = false;
      return;
    }
    if (this.phase === PHASE.HIDDEN) {
      const ghost = { x: p.x, z: p.z, floor: p.floor, hidden: true, noise: 0, flashlight: false };
      g.update(dt, ghost, this.audio, this.mansion);
      g.caughtPlayer = false;
      return;
    }
    g.update(dt, p, this.audio, this.mansion);
    if (g.caughtPlayer || g.state === 'attack') {
      g.caughtPlayer = false;
      this.startCaught();
      return;
    }
    const dist = Math.hypot(g.x - p.x, g.z - p.z);
    const floorBias = g.floor === p.floor ? 1 : 0.55;
    this.grannyNear = clamp(1 - dist / 13, 0, 1) * floorBias;
    if (g.floor === p.floor && dist < 8) {
      this.respawnPoint = { floor: p.floor, x: p.x, z: p.z };
    }
  }

  /* ------------------------------ hedef ------------------------------ */

  /** HUD için sıradaki hedef: bitmemiş bir kaçışın eksik adımı. */
  objectiveInfo() {
    const p = this.player;
    // sıradaki kaçışı seç (en az adımı kalan)
    let best = null;
    let bestProg = -1;
    for (const esc of this.escapes) {
      const prog = escapeProgress(esc, this.escapeDone);
      if (prog.done >= prog.total) continue;
      const score = prog.done / prog.total;
      if (score > bestProg) { bestProg = score; best = { esc, prog }; }
    }
    if (!best) return { text: 'Kaç!', dir: 0 };
    const { esc, prog } = best;
    this.activeEscape = esc.id;
    // sıradaki eksik adım
    const step = esc.steps.find((s) => !this.escapeDone.has(`${esc.id}:${s.id}`));
    if (!step) return { text: `${esc.icon} ${esc.name} — hazır!`, dir: 0 };

    // hedef konumu: adımın istasyonu varsa orası, yoksa kaçış noktası
    let at = esc.at;
    for (const st of Object.values(ESCAPE_STATIONS)) {
      if (st.escape === esc.id && st.step === step.id) { at = st; break; }
    }
    const dir = angleToTarget(p.yaw ?? 0, at.x - p.x, at.z - p.z);
    const dist = Math.round(Math.hypot(at.x - p.x, at.z - p.z));
    let need = '';
    if (step.item && !p.has(step.item)) {
      const spot = this._itemSpot(step.item);
      if (spot) {
        const sdir = angleToTarget(p.yaw ?? 0, spot.x - p.x, spot.z - p.z);
        const room = roomById(spot.floor, roomAt(FLOORS[spot.floor], spot.x, spot.z)?.id) ?? null;
        return {
          text: `${ITEMS[step.item]?.name}: ${room?.name ?? 'evde'} (${Math.round(Math.hypot(spot.x - p.x, spot.z - p.z))} m)`,
          dir: sdir, sub: `${esc.icon} ${esc.name} ${prog.done}/${prog.total}`,
        };
      }
      need = ` · ${ITEMS[step.item]?.name} gerek`;
    }
    if (step.code && !this.knownCodes.has(esc.id)) need = ' · kodu notlardan bul';
    return {
      text: `${esc.icon} ${step.label} — ${dist} m${need}`,
      dir,
      sub: `${esc.name} ${prog.done}/${prog.total}`,
      golden: true,
    };
  }

  _itemSpot(itemId) {
    // mansion item listesi (alınmamış) veya plan verisi
    const live = this.mansion.items.find((i) => i.id === itemId && !i.taken);
    if (live) return { x: live.x, z: live.z, floor: live.floor };
    return null;
  }

  summaryText() {
    const t = Math.floor(this.time);
    const m = Math.floor(t / 60);
    const s = String(t % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  progressSummary() {
    return this.escapes.map((e) => {
      const pr = escapeProgress(e, this.escapeDone);
      return { id: e.id, name: e.name, icon: e.icon, done: pr.done, total: pr.total };
    });
  }

  /* ------------------------------ döngü ------------------------------ */

  update(dt, input) {
    if (this.phase === PHASE.PLAYING) {
      this.time += dt;
      this.player.update(dt, input, this.audio, this.mansion?.collision);
      this.updateGranny(dt);
      if (this.phase !== PHASE.PLAYING) return;

      const it = this.findInteractable();
      this.lastTarget = it;
      this.lastPrompt = this.promptFor(it);

      if (this.pinTarget) {
        // PIN paneli: sayı tuşları main.js'ten gelir; burada sadece E/ESC kapatır
        if (input.consumePressed('Escape') || input.consumePressed('KeyE')) this.closePin();
        return;
      }
      if (input.consumePressed('KeyE') || input.consumeButton('interact')) {
        const target = this.findInteractable();
        if (target) this.interact(target);
      }
      if (input.consumePressed('KeyF') || input.consumeButton('light')) this.toggleFlashlight();
      if (input.consumePressed('KeyR') || input.consumeButton('reload')) this.reload();
      if (input.consumePressed('Digit1') || input.consumeButton('weapon')) this.toggleWeapon();
      if (this.player.flashlight && this.player.battery <= 0) {
        this.player.flashlight = false;
        this.emit('toast', { text: 'Fenerin pili bitti.' });
      }
    } else if (this.phase === PHASE.HIDDEN) {
      this.updateHidden(dt, input);
      this.updateGranny(dt);
      this.time += dt;
      const g = this.granny;
      const dist = Math.hypot(g.x - this.player.x, g.z - this.player.z);
      this.grannyNear = clamp(1 - dist / 12, 0, 1);
      if (this.hideBreath > 26) {
        this.hideBreath = 12;
        this.audio?.breathPanic();
        this.player.noise = 1.6;
        this.emit('toast', { text: 'Nefesin yetmedi!' });
      }
    } else if (this.phase === PHASE.CAUGHT) {
      this.jumpscareTime += dt;
      this._faceGranny(dt);
    } else if (this.phase === PHASE.ESCAPED || this.phase === PHASE.DEAD) {
      this.updateGranny(dt);
    }

    if (this.phase === PHASE.PLAYING || this.phase === PHASE.HIDDEN) {
      this.heartTimer = (this.heartTimer ?? 0) - dt;
      const g = this.granny;
      const dist = Math.hypot(g.x - this.player.x, g.z - this.player.z);
      const panic = g.stunned ? 0 : g.isChasing ? 1 : clamp(1 - dist / 14, 0, 1) * 0.7;
      this.player.fear = panic;
      if (this.heartTimer <= 0 && panic > 0.08) {
        this.heartTimer = panic > 0.6 ? 0.55 : 1.1;
        this.audio?.heartbeat(0.35 + panic * 0.9);
      }
    }
  }

  _faceGranny(dt) {
    const g = this.granny;
    const p = this.player;
    g.yaw = Math.atan2(p.x - g.x, p.z - g.z);
    g.targetYaw = g.yaw;
    g.mesh.rotation.y = g.yaw;
    g.mesh.position.set(g.x, g.y, g.z);
    g._animateAttack?.(dt);
  }

  toggleWeapon() {
    if (!this.player.has('shotgun')) {
      this.emit('toast', { text: 'Pompalı tüfeğin yok. Oturma odasındaki dolaba bak.' });
      return;
    }
    if (this.weapon?.equipped) this.weapon.unequip();
    else this.weapon?.equip();
  }

  toggleFlashlight() {
    const p = this.player;
    if (!p.has('flashlight')) {
      this.emit('toast', { text: 'El fenerin yok.' });
      return;
    }
    if (p.battery <= 0) {
      this.emit('toast', { text: 'Pili bitti. Pil bul.' });
      return;
    }
    p.flashlight = !p.flashlight;
    this.audio?.tone?.({ freq: 420, dur: 0.05, gain: 0.06 });
    this.granny.flashlightOn = p.flashlight;
  }
}

/* ------------------------------------------------------------------ */
/*  Test/simülasyon yardımcıları                                       */
/* ------------------------------------------------------------------ */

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

export { ragdollImpulse };
