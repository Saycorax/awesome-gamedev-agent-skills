import * as THREE from 'three';
import { Vehicle } from '../entities/vehicles.js';
import { clamp, dist2, rand } from '../core/utils.js';

/**
 * Wanted level + police response.
 * Stars rise as the player commits crimes, cool down when unseen.
 * Police cruisers spawn off-screen and pursue; on foot they ram & the
 * player gets "busted" if they stand still once surrounded.
 */
export class PoliceSystem {
  constructor(game) {
    this.game = game;
    this.stars = 0;
    this.cooldown = 0;
    this.units = [];         // police vehicles
    this.spawnTimer = 0;
    this.sirenTimer = 0;
    this.bustTimer = 0;
    this.maxUnits = 0;
    this.lastCrimeTime = -999;
  }

  crime(severity = 1, label = '') {
    const before = this.stars;
    this.stars = Math.min(5, this.stars + severity);
    this.cooldown = 22 + this.stars * 5;
    this.lastCrimeTime = performance.now() / 1000;
    if (this.stars !== before) {
      this.game.onWantedChange(this.stars, true);
      if (label) this.game.notify(label, 'danger');
    }
    this._syncUnits();
  }

  clear() {
    this.stars = 0;
    this.cooldown = 0;
    this.game.onWantedChange(0, false);
    for (const u of this.units) this._despawn(u);
    this.units = [];
  }

  get active() {
    return this.stars > 0;
  }

  _syncUnits() {
    const want = this.stars === 0 ? 0 : Math.min(6, 1 + this.stars);
    this.maxUnits = want;
    // despawn extra
    while (this.units.length > want) {
      const u = this.units.pop();
      this._despawn(u);
    }
  }

  _spawnUnit() {
    const g = this.game;
    const p = g.player.position;
    const ang = rand(0, Math.PI * 2);
    const dist = 110 + rand(0, 60);
    let x = p.x + Math.cos(ang) * dist;
    let z = p.z + Math.sin(ang) * dist;
    x = clamp(x, -560, 560);
    z = clamp(z, -560, 600);
    const road = g.city.nearestRoadPoint(x, z);
    const v = new Vehicle(g, 'police', 0x14141c, { x: road.x, z: road.z, yaw: rand(0, Math.PI * 2) });
    v.setAI('chase');
    v.isCop = true;
    g.vehicles.push(v);
    this.units.push(v);
  }

  _despawn(v) {
    const g = this.game;
    g.scene.remove(v.mesh);
    const idx = g.vehicles.indexOf(v);
    if (idx >= 0) g.vehicles.splice(idx, 1);
    v.dead = true;
  }

  update(dt) {
    const g = this.game;
    const p = g.player;

    // --- cooldown when the player is unseen
    if (this.stars > 0) {
      this.cooldown -= dt;
      const nearCop = this.units.some(
        (u) => dist2(u.pos.x, u.pos.z, p.position.x, p.position.z) < 60 * 60 && !u.dead
      );
      const visible = nearCop && g.camCanSee(p.position);
      if (!visible && this.cooldown < 12) {
        this.cooldown -= dt * 1.6;
      }
      if (this.cooldown <= 0) {
        this.stars -= 1;
        this.cooldown = this.stars > 0 ? 14 : 0;
        g.onWantedChange(this.stars, true);
        if (this.stars === 0) {
          g.notify('You lost the cops', 'good');
          for (const u of this.units) this._despawn(u);
          this.units = [];
        } else {
          this._syncUnits();
        }
      }
    }

    // --- spawn / maintain units
    this._syncUnits();
    this.spawnTimer -= dt;
    if (this.units.length < this.maxUnits && this.spawnTimer <= 0) {
      this.spawnTimer = 2.5;
      this._spawnUnit();
    }

    // --- drive + siren + ramming damage
    let anyNear = false;
    for (const u of this.units.slice()) {
      if (u.dead) {
        this.units.splice(this.units.indexOf(u), 1);
        continue;
      }
      if (!p.inVehicle) {
        const d = Math.hypot(u.pos.x - p.position.x, u.pos.z - p.position.z);
        if (d < 3.2) {
          p.takeDamage(34 * dt, 'police car');
          p.vel.x += (p.position.x - u.pos.x) * 3;
          p.vel.y += (p.position.z - u.pos.z) * 3;
        }
        if (d < 14) anyNear = true;
      }
    }

    // --- siren blip
    this.sirenTimer -= dt;
    if (this.units.length > 0 && this.sirenTimer <= 0) {
      this.sirenTimer = 1.6;
      g.audio.siren();
    }

    // --- on-foot busted check
    if (!p.inVehicle && this.stars > 0) {
      const closest = this.units.reduce((m, u) => Math.min(m, Math.hypot(u.pos.x - p.position.x, u.pos.z - p.position.z)), 999);
      if (closest < 9 && anyNear && Math.hypot(p.vel.x, p.vel.y) < 1.2) {
        this.bustTimer += dt;
        if (this.bustTimer > 2.2) {
          this.bustTimer = 0;
          g.onBusted();
        }
      } else {
        this.bustTimer = Math.max(0, this.bustTimer - dt * 2);
      }
    }
  }

  // nearest police unit within radius (for minimap blips)
  nearest(x, z) {
    let best = null;
    let bd = Infinity;
    for (const u of this.units) {
      const d = dist2(u.pos.x, u.pos.z, x, z);
      if (d < bd) {
        bd = d;
        best = u;
      }
    }
    return best;
  }
}
