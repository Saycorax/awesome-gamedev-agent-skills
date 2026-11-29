import * as THREE from 'three';
import { buildCharacterMesh } from './player.js';
import { rand, pick, clamp, damp, shortestAngle, resolveCircleAABB } from '../core/utils.js';

const SKINS = [0xe8b98f, 0xc98f6a, 0x8d5a3c, 0x5c3826, 0xf1c9a5];
const SHIRTS = [0x22e6ff, 0xff2d95, 0xffd166, 0xf3f0ff, 0x9d7bff, 0x35ffb0, 0xff7a4d];
const PANTS = [0x2a3f66, 0x1c1c26, 0x4b3a5e, 0xd8d2e8, 0x2c4a3a];
const HAIR = [0x241a12, 0x4d2f1a, 0x0f0f14, 0xd9c07a, 0x6b2740];

// A wandering pedestrian. They react with panic to guns, crashes and sirens.
export class Ped {
  constructor(game, x, z) {
    this.game = game;
    this.mesh = buildCharacterMesh({
      skin: pick(SKINS),
      shirt: pick(SHIRTS),
      jacket: pick(SHIRTS),
      pants: pick(PANTS),
      hair: pick(HAIR),
    });
    game.scene.add(this.mesh);
    this.pos = new THREE.Vector3(x, 0, z);
    this.yaw = rand(0, Math.PI * 2);
    this.vel = new THREE.Vector2();
    this.state = 'wander'; // wander | flee | dead | down
    this.timer = rand(1, 6);
    this.walkPhase = rand(0, 6);
    this.health = 30;
    this.radius = 0.4;
    this.speed = rand(1.4, 2.4);
    this.dead = false;
    this.alive = true;
    this.panicTimer = 0;
    this.mesh.position.copy(this.pos);
  }

  scare(seconds = 7) {
    if (this.dead) return;
    this.state = 'flee';
    this.panicTimer = seconds;
    this.game.onPedPanic && this.game.onPedPanic();
  }

  hit(dmg = 40) {
    if (this.dead) return;
    this.health -= dmg;
    this.game.onPedHit(this);
    if (this.health <= 0) {
      this.kill();
    } else {
      this.scare(9);
    }
  }

  kill() {
    if (this.dead) return;
    this.dead = true;
    this.state = 'dead';
    this.mesh.rotation.z = Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1);
    this.mesh.rotation.x = rand(-0.3, 0.3);
    this.mesh.position.y = 0.35;
    this.game.onPedKilled(this);
    // fade & clean up later
    this.cleanupTimer = 22;
  }

  update(dt, playerPos, playerArmed) {
    if (this.dead) {
      if (this.cleanupTimer !== undefined) {
        this.cleanupTimer -= dt;
        if (this.cleanupTimer < 3) {
          this.mesh.position.y = Math.max(0, 0.35 - (3 - this.cleanupTimer) * 0.12);
          this.mesh.position.y -= 0.02; // sink away
        }
      }
      return;
    }
    this.timer -= dt;
    if (this.panicTimer > 0) {
      this.panicTimer -= dt;
      if (this.panicTimer <= 0) this.state = 'wander';
    }

    let tx = 0, tz = 0, speed = this.speed;

    if (this.state === 'flee' && playerPos) {
      const dx = this.pos.x - playerPos.x;
      const dz = this.pos.z - playerPos.z;
      const d = Math.hypot(dx, dz) || 1;
      tx = dx / d;
      tz = dz / d;
      speed = 6.2;
    } else {
      // wander with occasional pauses
      if (this.timer <= 0) {
        this.timer = rand(2.5, 7);
        this.wanderYaw = this.yaw + rand(-1.6, 1.6);
        this.paused = Math.random() < 0.3;
      }
      if (!this.paused) {
        const wy = this.wanderYaw !== undefined ? this.wanderYaw : this.yaw;
        tx = Math.sin(wy);
        tz = Math.cos(wy);
        speed = this.speed;
      }
    }

    // panic if a gun is drawn nearby or a car is coming at them fast
    if (playerArmed && playerPos) {
      const d = Math.hypot(this.pos.x - playerPos.x, this.pos.z - playerPos.z);
      if (d < 16 && this.state !== 'flee') this.scare(5);
    }
    if (this.game.player.inVehicle) {
      const v = this.game.player.inVehicle;
      const d = Math.hypot(this.pos.x - v.pos.x, this.pos.z - v.pos.z);
      if (d < 12 && Math.abs(v.speed) > 10 && this.state !== 'flee') this.scare(4);
    }

    this.vel.x = damp(this.vel.x, tx * speed, 8, dt);
    this.vel.y = damp(this.vel.y, tz * speed, 8, dt);
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.y * dt;
    this.pos.x = clamp(this.pos.x, -590, 590);
    this.pos.z = clamp(this.pos.z, -590, 600);

    const spd = Math.hypot(this.vel.x, this.vel.y);
    if (spd > 0.2) {
      const want = Math.atan2(this.vel.x, this.vel.y);
      this.yaw = damp(this.yaw, this.yaw + shortestAngle(this.yaw, want), 10, dt);
    }

    // avoid buildings
    for (const c of this.game.city.colliders) {
      if (this.pos.x + this.radius > c.minX && this.pos.x - this.radius < c.maxX &&
          this.pos.z + this.radius > c.minZ && this.pos.z - this.radius < c.maxZ) {
        const fixed = resolveCircleAABB(this.pos.x, this.pos.z, this.radius, c);
        if (fixed) {
          this.pos.x = fixed.x;
          this.pos.z = fixed.z;
          this.wanderYaw = this.yaw + Math.PI + rand(-0.6, 0.6);
        }
      }
    }

    this.walkPhase += spd * dt * 2.6;
    const swing = Math.sin(this.walkPhase) * Math.min(spd / 4, 1.3) * 0.8;
    const ud = this.mesh.userData;
    ud.legL.rotation.x = swing;
    ud.legR.rotation.x = -swing;
    ud.armL.rotation.x = -swing * 0.9;
    ud.armR.rotation.x = swing * 0.9;
    if (this.state === 'flee') {
      ud.armL.rotation.x = -2.2 + Math.sin(this.walkPhase * 2) * 0.3;
      ud.armR.rotation.x = -2.2 - Math.sin(this.walkPhase * 2) * 0.3;
    }

    this.mesh.position.set(this.pos.x, Math.abs(Math.sin(this.walkPhase)) * Math.min(spd / 5, 1) * 0.05, this.pos.z);
    this.mesh.rotation.y = this.yaw;
  }

  dispose() {
    this.game.scene.remove(this.mesh);
    this.mesh.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
  }
}

// Pooled crowd manager that keeps the population near the player.
export class Crowd {
  constructor(game, max = 34) {
    this.game = game;
    this.max = max;
    this.peds = [];
    this.spawnTimer = 0;
  }

  seed(count) {
    for (let i = 0; i < count; i++) this.spawnNear(this.game.player.pos, 90);
  }

  spawnNear(pos, radius = 80) {
    if (this.peds.length >= this.max) return;
    const ang = Math.random() * Math.PI * 2;
    const r = 25 + Math.random() * radius;
    let x = pos.x + Math.cos(ang) * r;
    let z = pos.z + Math.sin(ang) * r;
    x = clamp(x, -580, 580);
    z = clamp(z, -580, 596);
    // don't spawn inside a building
    if (this.game.city.colliderAt(x, z, 1.2)) return;
    const ped = new Ped(this.game, x, z);
    this.peds.push(ped);
  }

  update(dt) {
    const p = this.game.player;
    const focus = p.position;

    // spawn / cull
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 0.35;
      const alive = this.peds.filter((x) => !x.dead);
      if (alive.length < this.max) this.spawnNear(focus, 95);
    }
    for (let i = this.peds.length - 1; i >= 0; i--) {
      const ped = this.peds[i];
      const d2 = (ped.pos.x - focus.x) ** 2 + (ped.pos.z - focus.z) ** 2;
      if (d2 > 260 * 260 && !ped.dead) {
        ped.dispose();
        this.peds.splice(i, 1);
        continue;
      }
      if (ped.dead && ped.cleanupTimer !== undefined && ped.cleanupTimer <= 0) {
        ped.dispose();
        this.peds.splice(i, 1);
        continue;
      }
      ped.update(dt, focus, p.armed);
    }
  }

  nearestTo(x, z, maxDist = 3, exclude = new Set()) {
    let best = null;
    let bd = maxDist * maxDist;
    for (const p of this.peds) {
      if (p.dead || exclude.has(p)) continue;
      const d = (p.pos.x - x) ** 2 + (p.pos.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  alertAll(radius, seconds = 7) {
    const focus = this.game.player.position;
    for (const p of this.peds) {
      const d = Math.hypot(p.pos.x - focus.x, p.pos.z - focus.z);
      if (d < radius) p.scare(seconds);
    }
  }
}
