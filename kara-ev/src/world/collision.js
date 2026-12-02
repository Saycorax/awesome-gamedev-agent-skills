/** 2B çarpışma dünyası: statik duvar/mobilya kutuları + kilitli kapılar. */

import { resolveCircleBox, segmentHitsBox } from '../core/mathx.js';
import { wallColliders, furnitureColliders } from './blueprint.js';

export class CollisionWorld {
  constructor() {
    this.statics = [...wallColliders(), ...furnitureColliders()];
    /** Kilitli/ kapalı kapılar {id, x0,x1,z0,z1, open:boolean} */
    this.doors = new Map();
  }

  registerDoor(id, box) {
    this.doors.set(id, { id, ...box, open: false });
  }

  setDoorOpen(id, open) {
    const d = this.doors.get(id);
    if (d) d.open = open;
  }

  /** Oyuncu/canavar için hareket çözümü. */
  moveCircle(x, z, dx, dz, radius) {
    let nx = x + dx;
    let nz = z + dz;
    const boxes = this.statics;
    // Eksen ayrı ayrı denenir; daha doğal "duvar boyunca kayma" verir.
    let res = this._resolve(nx, z, radius, boxes);
    nx = res.x;
    let res2 = this._resolve(nx, nz, radius, boxes);
    nx = res2.x;
    nz = res2.z;
    // Kapalı kapılar.
    for (const d of this.doors.values()) {
      if (d.open) continue;
      const r = this._resolve(nx, nz, radius, [d]);
      if (r) { nx = r.x; nz = r.z; }
    }
    return { x: nx, z: nz };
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

  /** Görüş hattı: iki nokta arasında duvar/kapalı kapı var mı? */
  lineBlocked(ax, az, bx, bz, includeDoors = true) {
    for (const b of this.statics) {
      if (segmentHitsBox(ax, az, bx, bz, b)) return true;
    }
    if (includeDoors) {
      for (const d of this.doors.values()) {
        if (d.open) continue;
        if (segmentHitsBox(ax, az, bx, bz, d)) return true;
      }
    }
    return false;
  }

  /** Canavarın yürüyebilmesi için: daire konumu geçerli mi? */
  isFree(x, z, radius = 0.4) {
    for (const b of this.statics) {
      const cx = Math.max(b.x0, Math.min(x, b.x1));
      const cz = Math.max(b.z0, Math.min(z, b.z1));
      if ((x - cx) ** 2 + (z - cz) ** 2 < radius * radius) return false;
    }
    return true;
  }

  /** Duvar kalınlığı + oyuncu yarıçapı için yakın mı? (etkileşim mesafesi) */
  distanceToWalls(x, z) {
    let best = Infinity;
    for (const b of this.statics) {
      const cx = Math.max(b.x0, Math.min(x, b.x1));
      const cz = Math.max(b.z0, Math.min(z, b.z1));
      best = Math.min(best, Math.hypot(x - cx, z - cz));
    }
    return best;
  }
}
