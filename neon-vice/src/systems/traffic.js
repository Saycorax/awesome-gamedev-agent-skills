import * as THREE from 'three';
import { Vehicle } from '../entities/vehicles.js';
import { pick, clamp, rand } from '../core/utils.js';

const TRAFFIC_TYPES = ['sedan', 'sedan', 'sports', 'muscle', 'suv', 'taxi', 'van', 'supercar'];
const TRAFFIC_COLORS = [0xff2d95, 0x22e6ff, 0xf5f0ff, 0x1b1b26, 0xffcf5c, 0x6a2cff, 0x24c98a, 0xff6f3d, 0x8f9bb3, 0xb21f4f];

/**
 * Ambient traffic on the road grid + parked cars along the kerb.
 */
export class Traffic {
  constructor(game, max = 22) {
    this.game = game;
    this.max = max;
    this.cars = [];
    this.spawnTimer = 0;
  }

  seed(parkedCount = 16) {
    const g = this.game;
    for (let i = 0; i < parkedCount; i++) {
      const p = g.city.randomRoadPoint(() => Math.random());
      // place just inside the block edge, on the kerb
      const x = p.x + (Math.random() < 0.5 ? -1 : 1) * (Math.random() * 3 + 4);
      const z = p.z;
      if (g.city.colliderAt(x, z, 2.4)) continue;
      this.spawnParked(x, z);
    }
    for (let i = 0; i < 8; i++) this.spawnMoving(g.player.pos, 90);
  }

  spawnParked(x, z) {
    const g = this.game;
    const v = new Vehicle(g, pick(TRAFFIC_TYPES), pick(TRAFFIC_COLORS), {
      x,
      z,
      yaw: Math.random() < 0.5 ? 0 : Math.PI / 2,
    });
    v.parked = true;
    g.vehicles.push(v);
    return v;
  }

  spawnMoving(focus, radius) {
    const g = this.game;
    if (this.cars.length >= this.max) return;
    const ang = Math.random() * Math.PI * 2;
    const r = 70 + Math.random() * radius;
    let x = focus.x + Math.cos(ang) * r;
    let z = focus.z + Math.sin(ang) * r;
    if (Math.abs(x) > 560 || Math.abs(z) > 560) return;
    const road = g.city.nearestRoadPoint(x, z);
    const axis = road.axis;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const yaw = axis === 'x' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    const v = new Vehicle(g, pick(TRAFFIC_TYPES), pick(TRAFFIC_COLORS), { x: road.x, z: road.z, yaw });
    v.setAI('commute');
    v.ai.axis = axis;
    v.ai.dir = dir;
    g.vehicles.push(v);
    this.cars.push(v);
  }

  update(dt) {
    const g = this.game;
    const p = g.player.position;

    // maintain density
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 1.6;
      this.cars = this.cars.filter((v) => !v.dead);
      if (this.cars.length < this.max * 0.6) this.spawnMoving(p, 110);
    }

    // despawn far away commuters
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const v = this.cars[i];
      if (v.dead) {
        this.cars.splice(i, 1);
        continue;
      }
      const d = Math.hypot(v.pos.x - p.x, v.pos.z - p.z);
      if (d > 230) {
        g.scene.remove(v.mesh);
        const idx = g.vehicles.indexOf(v);
        if (idx >= 0) g.vehicles.splice(idx, 1);
        v.dead = true;
        this.cars.splice(i, 1);
        continue;
      }
      if (v.driver === g.player || !v.ai) {
        this.cars.splice(i, 1);
        continue;
      }
      // AI steering is stepped by the main loop (Vehicle.updateAI)
    }
    void clamp;
  }
}
