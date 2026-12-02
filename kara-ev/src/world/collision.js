/**
 * Çarpışma dünyası — kat destekli.
 *
 * Her kutu `floor` alanı taşır: -1 = tüm katlar (dış duvar), aksi hâlde kat no.
 * Kat geçişleri merdiven tetikleyicileriyle yapılır (plan.STAIR_TRIGGERS).
 */

import { FLOORS } from './plan.js';
import { resolveCircleBox, segmentHitsBox } from '../core/mathx.js';

export class CollisionWorld {
  constructor() {
    this.boxes = [];            // {floor, x0,x1,z0,z1}
    this.doors = new Map();     // id -> {floor, x0..z1, open}
  }

  addBox(b) {
    this.boxes.push({
      floor: b.floor ?? -1,
      x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1,
    });
  }

  registerDoor(id, b) {
    this.doors.set(id, { id, floor: b.floor ?? 0, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, open: false });
  }

  setDoorOpen(id, open) {
    const d = this.doors.get(id);
    if (d) d.open = open;
  }

  boxesFor(floor) {
    return this.boxes.filter((b) => b.floor === -1 || b.floor === floor);
  }

  _resolve(x, z, radius, boxes) {
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (const b of boxes) {
        const r = resolveCircleBox(x, z, radius, b);
        if (r) { x = r.x; z = r.z; moved = true; }
      }
      if (!moved) break;
    }
    return { x, z };
  }

  moveCircle(x, z, dx, dz, radius, floor = 0) {
    let nx = x + dx;
    let nz = z + dz;
    const boxes = this.boxesFor(floor);
    const a = this._resolve(nx, z, radius, boxes);
    nx = a.x;
    const b = this._resolve(nx, nz, radius, boxes);
    nx = b.x;
    nz = b.z;
    const closed = [];
    for (const d of this.doors.values()) {
      if (d.open || d.floor !== floor) continue;
      closed.push(d);
    }
    const c = this._resolve(nx, nz, radius, closed);
    return { x: c.x, z: c.z };
  }

  lineBlocked(ax, az, bx, bz, floor = 0, includeDoors = true) {
    for (const b of this.boxesFor(floor)) {
      if (segmentHitsBox(ax, az, bx, bz, b)) return true;
    }
    if (includeDoors) {
      for (const d of this.doors.values()) {
        if (d.open || d.floor !== floor) continue;
        if (segmentHitsBox(ax, az, bx, bz, d)) return true;
      }
    }
    return false;
  }

  isFree(x, z, radius = 0.35, floor = 0) {
    for (const b of this.boxesFor(floor)) {
      const cx = Math.max(b.x0, Math.min(x, b.x1));
      const cz = Math.max(b.z0, Math.min(z, b.z1));
      if ((x - cx) ** 2 + (z - cz) ** 2 < radius * radius) return false;
    }
    return true;
  }
}

/** Katın zemin yüksekliği. */
export function playerHeightAt(collision, x, z, floor) {
  return { y: FLOORS[floor].y, floor };
}
