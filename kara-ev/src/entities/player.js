/**
 * Birinci şahıs oyuncu: 3 kat, merdiven, eğilme, koşma, nefes,
 * el feneri, envanter.
 */

import { clamp, damp } from '../core/mathx.js';
import { FLOOR_H, FLOORS, roomAt } from '../world/plan.js';

export const PLAYER = {
  radius: 0.32,
  eyeHeight: 1.68,
  crouchHeight: 0.95,
  walkSpeed: 2.55,
  crouchSpeed: 1.25,
  sprintSpeed: 4.2,
  accel: 14,
  friction: 12,
};

export class Player {
  constructor(collision, spawn) {
    this.collision = collision;
    this.x = spawn.x;
    this.z = spawn.z;
    this.floor = spawn.floor ?? 0;
    this.baseY = FLOORS[this.floor]?.y ?? 0;
    this.y = this.baseY + PLAYER.eyeHeight;
    this.surfaceY = this.baseY;
    this.onStairs = false;
    this.yaw = spawn.yaw ?? 0;
    this.pitch = 0;
    this.vx = 0;
    this.vz = 0;
    this.crouching = false;
    this.sprinting = false;
    this.stamina = 100;
    this.exhausted = false;
    this.bob = 0;
    this.stepAccum = 0;
    this.noise = 0;
    this.noiseTimer = 0;
    this.hidden = null;
    this.lives = 1;
    this.alive = true;
    this.caught = false;
    this.caughtTimer = 0;
    this.inventory = {};
    this.flashlight = false;
    this.battery = 0;
    this.moving = false;
    this.zone = '';
    this.fear = 0;
    this.lastSafe = { x: spawn.x, z: spawn.z, floor: spawn.floor ?? 0 };
  }

  get eyeY() {
    return this.crouching ? PLAYER.crouchHeight : PLAYER.eyeHeight;
  }

  has(itemId) {
    return (this.inventory[itemId] || 0) > 0;
  }

  add(itemId) {
    this.inventory[itemId] = (this.inventory[itemId] || 0) + 1;
  }

  remove(itemId) {
    if (!this.has(itemId)) return false;
    this.inventory[itemId] -= 1;
    if (this.inventory[itemId] <= 0) delete this.inventory[itemId];
    return true;
  }

  itemCount() {
    return Object.values(this.inventory).reduce((a, b) => a + b, 0);
  }

  update(dt, input, audio, collision) {
    if (!this.alive) return;
    const col = collision || this.collision;
    if (this.hidden) {
      this.moving = false;
      this.noise = Math.max(0, this.noise - dt * 2);
      return;
    }
    const mv = input.moveVector();
    const wantCrouch = input.crouchHeld();
    this.crouching = wantCrouch;
    const moving = Math.hypot(mv.x, mv.z) > 0.05;
    this.moving = moving;

    const wantSprint = input.sprintHeld() && !this.crouching && moving && !this.exhausted;
    this.sprinting = wantSprint && this.stamina > 0;

    if (this.sprinting) {
      this.stamina = Math.max(0, this.stamina - dt * 22);
      if (this.stamina === 0) this.exhausted = true;
    } else {
      this.stamina = Math.min(100, this.stamina + dt * (moving ? 9 : 16));
      if (this.exhausted && this.stamina > 35) this.exhausted = false;
    }

    const speed = this.sprinting ? PLAYER.sprintSpeed
      : this.crouching ? PLAYER.crouchSpeed : PLAYER.walkSpeed;

    const targetVx = mv.x * speed;
    const targetVz = mv.z * speed;
    const k = moving ? PLAYER.accel : PLAYER.friction;
    this.vx = damp(this.vx, targetVx, k, dt);
    this.vz = damp(this.vz, targetVz, k, dt);

    const res = col.moveCircle(this.x, this.z, this.vx * dt, this.vz * dt, PLAYER.radius, this.floor);
    if (Math.hypot(res.x - this.x, res.z - this.z) < 0.0005 && moving) {
      this.vx *= 0.3;
      this.vz *= 0.3;
    }
    this.x = clamp(res.x, 0.4, 35.6);
    this.z = clamp(res.z, 0.4, 27.6);

    // --- Merdiven / kat takibi ---
    const sh = col.surfaceHeight?.(this.x, this.z, this.floor);
    if (sh != null) {
      this.surfaceY = sh;
      this.onStairs = true;
      // merdivenin tepesine ulaşınca katı değiştir
      const near = Math.round(sh / FLOOR_H);
      if (Math.abs(sh - FLOORS[this.floor].y) > FLOOR_H * 0.55 && near !== this.floor) {
        const target = clamp(near, 0, 2);
        if (col.isFree(this.x, this.z, PLAYER.radius, target)) this.floor = target;
      } else if (Math.abs(sh - FLOORS[this.floor].y) > FLOOR_H * 0.55) {
        // kat değişimi kilitliyse (duvar) geri dön
        this.floor = clamp(Math.round(sh / FLOOR_H), 0, 2);
      }
    } else {
      this.onStairs = false;
      this.surfaceY = FLOORS[this.floor].y;
    }
    // hedef katın zemini (merdiven dışı)
    const baseY = this.onStairs ? this.surfaceY : FLOORS[this.floor].y;
    this.y = damp(this.y, baseY + this.eyeY, 10, dt);
    this.baseY = baseY;

    // Adım sesi + baş sallanması
    const spd = Math.hypot(this.vx, this.vz);
    if (spd > 0.4) {
      this.bob += dt * (this.sprinting ? 11 : this.crouching ? 5 : 7.5);
      this.stepAccum += spd * dt;
      const stepLen = this.sprinting ? 0.9 : this.crouching ? 0.5 : 0.72;
      if (this.stepAccum > stepLen) {
        this.stepAccum = 0;
        if (audio) audio.step(this._onWood());
        const n = this.sprinting ? 1.5 : this.crouching ? 0.12 : 0.6;
        this.noise = Math.max(this.noise, n);
        this.noiseTimer = 0.35;
      }
    } else {
      this.bob = damp(this.bob, 0, 6, dt);
    }
    this.noiseTimer -= dt;
    if (this.noiseTimer <= 0) this.noise = Math.max(0, this.noise - dt * 2.5);

    if (this.flashlight && this.battery > 0) {
      this.battery = Math.max(0, this.battery - dt);
      if (this.battery === 0) this.flashlight = false;
    }

    const room = roomAt(FLOORS[this.floor], this.x, this.z);
    this.zone = room ? room.name : (this.floor > 0 ? FLOORS[this.floor].name : 'Dışarısı');
    if (spd < 0.1 && !this.crouching) {
      this.lastSafe = { x: this.x, z: this.z, floor: this.floor };
    }
  }

  _onWood() {
    const room = roomAt(FLOORS[this.floor], this.x, this.z);
    if (!room) return false;
    return !['kitchen', 'bathroom', 'storage', 'garage', 'attic', 'lab'].includes(room.type);
  }

  eyePosition() {
    const bobY = Math.sin(this.bob) * 0.035;
    const bobX = Math.cos(this.bob * 0.5) * 0.02;
    return {
      x: this.x + bobX * Math.cos(this.yaw),
      y: this.y + bobY,
      z: this.z + bobX * -Math.sin(this.yaw),
    };
  }

  hide(spot) {
    this.hidden = spot;
    this.vx = 0;
    this.vz = 0;
    this.flashlight = false;
  }

  unhide() {
    const spot = this.hidden;
    this.hidden = null;
    if (spot) {
      this.x = spot.x + Math.sin((spot.rot * Math.PI) / 180) * 0.1;
      this.z = spot.z + 0.9;
      this.floor = spot.floor ?? this.floor;
    }
    return spot;
  }
}
