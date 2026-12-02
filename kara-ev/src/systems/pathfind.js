/**
 * Izgara tabanlı A* yol bulma. 0.5 m hücreler; duvar + mobilya + kapalı kapılar engel.
 * Canavar evin içinde kapıları açarak oyuncuya yürür.
 */

export const CELL = 0.5;

export class NavGrid {
  constructor(collision, { x0 = 0, z0 = 0, x1 = 26, z1 = 20 } = {}) {
    this.x0 = x0;
    this.z0 = z0;
    this.w = Math.round((x1 - x0) / CELL);
    this.h = Math.round((z1 - z0) / CELL);
    this.blocked = new Uint8Array(this.w * this.h);
    this.doorCells = new Map(); // cellIndex -> doorId
    this.build(collision);
  }

  idx(cx, cz) { return cz * this.w + cx; }

  build(collision) {
    const r = 0.33;
    for (let cz = 0; cz < this.h; cz++) {
      for (let cx = 0; cx < this.w; cx++) {
        const x = this.x0 + (cx + 0.5) * CELL;
        const z = this.z0 + (cz + 0.5) * CELL;
        if (!collision.isFree(x, z, r)) this.blocked[this.idx(cx, cz)] = 1;
      }
    }
    // Kapı hücrelerini işaretle (kapalıysa engel, açıksa geç)
    for (const d of collision.doors.values()) {
      const middle = this.worldToCell(d.x, d.z);
      const cells = [];
      if (d.horizontal) {
        for (let i = -1; i <= 1; i++) cells.push({ cx: middle.cx + i, cz: middle.cz });
      } else {
        for (let i = -1; i <= 1; i++) cells.push({ cx: middle.cx, cz: middle.cz + i });
      }
      for (const c of cells) {
        if (c.cx < 0 || c.cz < 0 || c.cx >= this.w || c.cz >= this.h) continue;
        const id = this.idx(c.cx, c.cz);
        this.doorCells.set(id, d.id);
        if (!d.open) this.blocked[id] = 1;
      }
    }
  }

  syncDoors(collision) {
    for (const [id, doorId] of this.doorCells) {
      const d = collision.doors.get(doorId);
      if (!d) continue;
      // Kapı hücresi kapı açıkken serbest; ama duvar hücreleri engelli kalır.
      this.blocked[id] = d.open ? 0 : 1;
    }
  }

  worldToCell(x, z) {
    return {
      cx: Math.floor((x - this.x0) / CELL),
      cz: Math.floor((z - this.z0) / CELL),
    };
  }

  cellToWorld(cx, cz) {
    return { x: this.x0 + (cx + 0.5) * CELL, z: this.z0 + (cz + 0.5) * CELL };
  }

  walkable(cx, cz) {
    if (cx < 0 || cz < 0 || cx >= this.w || cz >= this.h) return false;
    return this.blocked[this.idx(cx, cz)] === 0;
  }

  /** En yakın yürünebilir hücre. */
  nearestWalkable(x, z) {
    let { cx, cz } = this.worldToCell(x, z);
    if (this.walkable(cx, cz)) return { cx, cz };
    for (let r = 1; r < 12; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          if (this.walkable(cx + dx, cz + dz)) return { cx: cx + dx, cz: cz + dz };
        }
      }
    }
    return null;
  }

  /**
   * A*: başlangıç/hedef hücreleri arasında yol (dünya koordinat listesi).
   * maxNodes ile sınırlı; bulunamazsa null.
   */
  findPath(sx, sz, tx, tz, maxNodes = 9000) {
    const start = this.nearestWalkable(sx, sz);
    const goal = this.nearestWalkable(tx, tz);
    if (!start || !goal) return null;
    const startId = this.idx(start.cx, start.cz);
    const goalId = this.idx(goal.cx, goal.cz);
    if (startId === goalId) return [{ x: tx, z: tz }];

    const open = new BinaryHeap((a, b) => a.f - b.f);
    const gScore = new Float32Array(this.w * this.h).fill(Infinity);
    const came = new Int32Array(this.w * this.h).fill(-1);
    const closed = new Uint8Array(this.w * this.h);
    gScore[startId] = 0;
    open.push({ id: startId, f: this.hEst(start.cx, start.cz, goal.cx, goal.cz) });

    const dirs = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
    ];

    let expanded = 0;
    while (open.length && expanded < maxNodes) {
      const cur = open.pop();
      if (closed[cur.id]) continue;
      closed[cur.id] = 1;
      expanded++;
      if (cur.id === goalId) return this._reconstruct(came, cur.id, tx, tz);
      const cx = cur.id % this.w;
      const cz = Math.floor(cur.id / this.w);
      for (const [dx, dz, cost] of dirs) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (!this.walkable(nx, nz)) continue;
        // köşe kesme yasak
        if (dx !== 0 && dz !== 0 && (!this.walkable(cx + dx, cz) || !this.walkable(cx, cz + dz))) continue;
        const nid = this.idx(nx, nz);
        if (closed[nid]) continue;
        const ng = gScore[cur.id] + cost;
        if (ng < gScore[nid]) {
          gScore[nid] = ng;
          came[nid] = cur.id;
          open.push({ id: nid, f: ng + this.hEst(nx, nz, goal.cx, goal.cz) });
        }
      }
    }
    return null;
  }

  hEst(ax, az, bx, bz) {
    const dx = Math.abs(ax - bx);
    const dz = Math.abs(az - bz);
    return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz);
  }

  _reconstruct(came, id, tx, tz) {
    const path = [];
    let cur = id;
    while (cur !== -1) {
      const cx = cur % this.w;
      const cz = Math.floor(cur / this.w);
      path.push(this.cellToWorld(cx, cz));
      cur = came[cur];
    }
    path.reverse();
    if (path.length) path[path.length - 1] = { x: tx, z: tz };
    return path;
  }
}

class BinaryHeap {
  constructor(cmp) {
    this.items = [];
    this.cmp = cmp;
  }
  get length() { return this.items.length; }
  push(v) {
    const a = this.items;
    a.push(v);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.cmp(a[i], a[p]) >= 0) break;
      [a[i], a[p]] = [a[p], a[i]];
      i = p;
    }
  }
  pop() {
    const a = this.items;
    if (!a.length) return null;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && this.cmp(a[l], a[m]) < 0) m = l;
        if (r < a.length && this.cmp(a[r], a[m]) < 0) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top;
  }
}
