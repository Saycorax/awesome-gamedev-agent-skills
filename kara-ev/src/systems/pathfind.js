/**
 * Çok katlı A* yol bulma.
 *
 * Her katın kendi ızgarası var (0.5 m). Katlar tek bir merdiven düğümünde
 * (NAV_STAIR) birbirine bağlanır; geçiş ek maliyetlidir, böylece canavar
 * gereksiz yere kat değiştirmez.
 *
 * Kapılar kapalıysa o hücre geçilmez; kapı hücresine adım atıldığında
 * Granny kapıyı açar (yol geçerli sayılır).
 */

import { HOUSE, DOORS, STAIR_TRIGGERS } from '../world/plan.js';

export const CELL = 0.5;

export class NavGrid {
  constructor(collision, diff) {
    this.collision = collision;
    this.diff = diff;
    this.cols = Math.round(HOUSE.x1 / CELL);
    this.rows = Math.round(HOUSE.z1 / CELL);
    this.floors = 3;
    this.size = this.cols * this.rows;
    this.blocked = new Uint8Array(this.size * this.floors);
    this.doorCell = new Map();
    this.doorCost = new Map();
    this.build();
  }

  key(cx, cz, f) { return f * this.size + cz * this.cols + cx; }
  cxOf(x) { return Math.floor(x / CELL); }
  czOf(z) { return Math.floor(z / CELL); }

  build() {
    // kapalı kapı hücreleri maliyetli geçiş (kilitliler ayrıca bloklanır)
    this.syncDoorsInit();
    for (let f = 0; f < this.floors; f++) {
      for (let cz = 0; cz < this.rows; cz++) {
        for (let cx = 0; cx < this.cols; cx++) {
          const x = (cx + 0.5) * CELL;
          const z = (cz + 0.5) * CELL;
          const k = this.key(cx, cz, f);
          this.blocked[k] = this.collision.isFree(x, z, 0.34, f) ? 0 : 1;
        }
      }
      for (const d of DOORS) {
        if (d.floor !== f) continue;
        const cells = [];
        if (d.axis === 'x') {
          for (let i = -2; i <= 2; i++) cells.push([this.cxOf(d.x + i * CELL * 0.6), this.czOf(d.z)]);
        } else {
          for (let i = -2; i <= 2; i++) cells.push([this.cxOf(d.x), this.czOf(d.z + i * CELL * 0.6)]);
        }
        // kapıdan iki tarafa 1 hücre daha (geçiş koridoru)
        if (d.axis === 'x') {
          cells.push([this.cxOf(d.x), this.czOf(d.z - 0.6)]);
          cells.push([this.cxOf(d.x), this.czOf(d.z + 0.6)]);
        } else {
          cells.push([this.cxOf(d.x - 0.6), this.czOf(d.z)]);
          cells.push([this.cxOf(d.x + 0.6), this.czOf(d.z)]);
        }
        for (const [cx, cz] of cells) {
          if (cx < 0 || cz < 0 || cx >= this.cols || cz >= this.rows) continue;
          const k = this.key(cx, cz, f);
          this.doorCell.set(k, d.id);
          if (d.lock) this.blocked[k] = 1;   // kilitli kapı: geçilmez
        }
      }
      // Merdiven tetik noktalarını yürünebilir yap
      for (const t of STAIR_TRIGGERS) {
        if (t.floor !== f) continue;
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            const cx = this.cxOf(t.x) + dx;
            const cz = this.czOf(t.z) + dz;
            if (cx < 0 || cz < 0 || cx >= this.cols || cz >= this.rows) continue;
            this.blocked[this.key(cx, cz, f)] = 0;
          }
        }
      }
    }
  }

  syncDoorsInit() {
    for (const d of DOORS) {
      d.__locked = !!d.lock;
    }
  }

  /** Kilitli olmayan kapalı kapılar geçilebilir sayılır; Granny kapıyı açar
   *  ama ek maliyet öder. */
  syncDoors(collision) {
    for (const [k, doorId] of this.doorCell) {
      const d = collision.doors.get(doorId);
      if (!d) continue;
      const def = DOORS.find((x) => x.id === doorId);
      if (def?.lock) { this.blocked[k] = 1; continue; }
      this.blocked[k] = 0;
      this.doorCost.set(k, d.open ? 0 : 3.0);
    }
  }

  walkable(cx, cz, f) {
    if (cx < 0 || cz < 0 || cx >= this.cols || cz >= this.rows) return false;
    return this.blocked[this.key(cx, cz, f)] === 0;
  }

  /** Merdiven düğümü hücreleri (katlar arası geçiş). */
  stairCells(f) {
    return STAIR_TRIGGERS.filter((t) => t.floor === f)
      .map((t) => ({ cx: this.cxOf(t.x), cz: this.czOf(t.z), to: t.to }));
  }

  neighbors(cx, cz, f, out) {
    out.length = 0;
    const dirs = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
    ];
    for (const [dx, dz, cost] of dirs) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (!this.walkable(nx, nz, f)) continue;
      if (dx && dz) {
        if (!this.walkable(cx + dx, cz, f) || !this.walkable(cx, cz + dz, f)) continue;
      }
      const extra = this.doorCost.get(this.key(nx, nz, f)) ?? 0;
      out.push({ cx: nx, cz: nz, f, cost: cost + extra });
    }
    // merdiven bağlantısı
    for (const sc of this.stairCells(f)) {
      if (Math.abs(cx - sc.cx) > 1 || Math.abs(cz - sc.cz) > 1) continue;
      if (!this.walkable(cx, cz, sc.to.floor)) continue;
      out.push({ cx, cz, f: sc.to.floor, cost: 4.5 });
    }
  }

  nearestWalkable(x, z, f) {
    let cx = this.cxOf(x);
    let cz = this.czOf(z);
    if (this.walkable(cx, cz, f)) return { cx, cz };
    for (let r = 1; r < 16; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          if (this.walkable(cx + dx, cz + dz, f)) return { cx: cx + dx, cz: cz + dz };
        }
      }
    }
    return null;
  }

  findPath(sx, sz, sFloor, tx, tz, tFloor, maxNodes = 30000) {
    const start = this.nearestWalkable(sx, sz, sFloor);
    const goal = this.nearestWalkable(tx, tz, tFloor);
    if (!start || !goal) return null;
    const sKey = this.key(start.cx, start.cz, sFloor);
    const gKey = this.key(goal.cx, goal.cz, tFloor);
    if (sKey === gKey) return [{ x: tx, z: tz, floor: tFloor }];

    const total = this.size * this.floors;
    const gScore = new Float32Array(total).fill(Infinity);
    const came = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const open = new BinaryHeap((a, b) => a.f - b.f);
    gScore[sKey] = 0;
    open.push({ key: sKey, f: this.fcost(start.cx, start.cz, sFloor, goal.cx, goal.cz, tFloor) });

    const nb = [];
    let expanded = 0;
    while (open.length && expanded < maxNodes) {
      const cur = open.pop();
      if (closed[cur.key]) continue;
      closed[cur.key] = 1;
      expanded++;
      if (cur.key === gKey) return this._reconstruct(came, cur.key, tx, tz, tFloor);

      const f = Math.floor(cur.key / this.size);
      const rem = cur.key - f * this.size;
      const cz = Math.floor(rem / this.cols);
      const cx = rem - cz * this.cols;

      this.neighbors(cx, cz, f, nb);
      for (const n of nb) {
        const nk = this.key(n.cx, n.cz, n.f);
        if (closed[nk]) continue;
        const ng = gScore[cur.key] + n.cost;
        if (ng < gScore[nk]) {
          gScore[nk] = ng;
          came[nk] = cur.key;
          open.push({ key: nk, f: ng + this.fcost(n.cx, n.cz, n.f, goal.cx, goal.cz, tFloor) });
        }
      }
    }
    return null;
  }

  fcost(ax, az, af, bx, bz, bf) {
    const dx = Math.abs(ax - bx);
    const dz = Math.abs(az - bz);
    const planar = (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz);
    return planar + Math.abs(af - bf) * 12;
  }

  _reconstruct(came, key, tx, tz, tFloor) {
    const path = [];
    let cur = key;
    while (cur !== -1) {
      const f = Math.floor(cur / this.size);
      const rem = cur - f * this.size;
      const cz = Math.floor(rem / this.cols);
      const cx = rem - cz * this.cols;
      path.push({ x: (cx + 0.5) * CELL, z: (cz + 0.5) * CELL, floor: f });
      cur = came[cur];
    }
    path.reverse();
    if (path.length) path[path.length - 1] = { x: tx, z: tz, floor: tFloor };
    return path;
  }
}

class BinaryHeap {
  constructor(cmp) { this.items = []; this.cmp = cmp; }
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
