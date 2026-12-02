/**
 * 3 katlı malikane: katlar, duvarlar, kapılar, merdivenler, pencereler,
 * kaçış istasyonları (araba, bot, helikopter, rögar), ışıklar, dış dünya.
 */

import * as THREE from 'three';
import {
  FLOORS, FLOOR_H, WALL_T, DOORS, MAIN_DOOR, WINDOWS, WINDOW, HOUSE,
  STAIRS, ESCAPE_STATIONS, ESCAPES, ITEMS, ITEM_SPOTS, NOTE_SPOTS, NOTES,
  PATROL, STAIR_TRIGGERS, roomAt,
} from './plan.js';
import * as TX from './textures.js';

const DOOR_THICK = 0.07;

function box(w, h, d, mat, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  return m;
}
const mat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.02, ...o });

export class Mansion {
  constructor(scene) {
    this.scene = scene;
    this.doors = [];
    this.interactables = [];
    this.hideSpots = [];
    this.items = [];
    this.lights = [];
    this.escapeMeshes = {};
    this.collision = null;
    this.mats = {};
    this._wallBoxes = [];
    this.build();
  }

  build() {
    this._materials();
    this._exterior();
    for (const f of FLOORS) {
      this._floorSlabs(f);
      this._walls(f);
      this._ceilings(f);
    }
    this._doors();
    this._stairs();
    this._windows();
    this._furnitureAll();
    this._escapeStations();
    this._features();
    this._lights();
    this._items();
    this._roof();
  }

  /* ------------------------------------------------------------ malzeme */
  _materials() {
    this.mats.wall = [0, 1, 2].map((i) => mat({ map: TX.wallpaper(10 + i, ['#4a3e34', '#3e3a42', '#44382c'][i]) }));
    this.mats.wallOuter = mat({ map: TX.wallpaper(20, '#332c26', '#3a332c'), color: 0x9a9088 });
    this.mats.wood = mat({ map: TX.woodGrain(6, '#5e4128') });
    this.mats.dark = mat({ map: TX.woodGrain(7, '#3e2b1a') });
    this.mats.fabric = mat({ map: TX.fabric(8, '#3e4550'), roughness: 0.95 });
    this.mats.metal = new THREE.MeshStandardMaterial({ color: 0x7d8084, roughness: 0.4, metalness: 0.8 });
    this.mats.rust = mat({ color: 0x6a4a34, roughness: 0.95, metalness: 0.2 });
    this.mats.black = mat({ color: 0x101012, roughness: 0.7 });
    this.mats.glass = new THREE.MeshStandardMaterial({
      color: 0x0e1620, roughness: 0.05, metalness: 0.85, transparent: true, opacity: 0.5,
    });
    this.mats.porcelain = mat({ color: 0xc8ccc4, roughness: 0.25 });
    this.mats.brick = mat({ color: 0x5a4034, roughness: 0.95 });
    this.mats.rug = [mat({ map: TX.carpet(11, '#4a2828'), roughness: 1 }), mat({ map: TX.carpet(12, '#2c3434'), roughness: 1 })];
    this.mats.books = [0x4a2418, 0x26303e, 0x2e3a26, 0x3e3226, 0x22222a, 0x4a3e2a].map((c) => mat({ color: c, roughness: 0.9 }));
    this.mats.green = mat({ color: 0x28381f, roughness: 0.95 });
    this.mats.earth = mat({ color: 0x241f19, roughness: 1 });
    this.mats.floorTex = {
      wood: TX.woodFloor(2, '#5a3f28'),
      tile: TX.tileFloor(3, '#4a524e'),
      stone: TX.stoneFloor(4),
      carpet: TX.carpet(5, '#3e2626'),
    };
    this.mats.concrete = mat({ color: 0x4a4a46, roughness: 0.95 });
    this.mats.roofTile = mat({ color: 0x1e1512, roughness: 1 });
    this.mats.carBody = mat({ color: 0x5a2a26, roughness: 0.35, metalness: 0.45 });
    this.mats.boatBody = mat({ color: 0x2a3a44, roughness: 0.5, metalness: 0.2 });
    this.mats.heliBody = mat({ color: 0x3a404a, roughness: 0.4, metalness: 0.5 });
    this.mats.gunMetal = new THREE.MeshStandardMaterial({ color: 0x2c2c30, roughness: 0.35, metalness: 0.85 });
    this.mats.gunWood = mat({ map: TX.woodGrain(44, '#5a3a1e'), roughness: 0.6 });
    // kaçış istasyonları için özel malzemeler
    this.mats.chain = new THREE.MeshStandardMaterial({ color: 0x6a6a70, roughness: 0.35, metalness: 0.9 });
  }

  /* -------------------------------------------------------------- dışarı */
  _exterior() {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), mat({ color: 0x181611, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Evin dış kabuğu: taş duvar
    const shell = new THREE.Mesh(
      new THREE.BoxGeometry(HOUSE.x1 - HOUSE.x0 + 0.6, FLOOR_H * 2.2, HOUSE.z1 - HOUSE.z0 + 0.6),
      mat({ map: TX.stoneFloor(41), color: 0x6a625a, roughness: 1 }),
    );
    shell.position.set((HOUSE.x0 + HOUSE.x1) / 2, FLOOR_H, (HOUSE.z0 + HOUSE.z1) / 2);
    shell.castShadow = true;
    shell.visible = false; // iç mekân görünsün; dıştan bakmıyoruz
    this.scene.add(shell);
    this.shell = shell;

    // Çit
    const postMat = mat({ color: 0x2a2018 });
    const post = new THREE.BoxGeometry(0.1, 1.4, 0.1);
    for (let x = -6; x <= 42; x += 1.2) {
      for (const z of [-8, 36]) {
        const m = new THREE.Mesh(post, postMat);
        m.position.set(x, 0.7, z);
        this.scene.add(m);
      }
    }
    for (let z = -8; z <= 36; z += 1.2) {
      for (const x of [-6, 42]) {
        const m = new THREE.Mesh(post, postMat);
        m.position.set(x, 0.7, z);
        this.scene.add(m);
      }
    }

    // Ağaçlar
    const treeMat = mat({ color: 0x0a0d08, roughness: 1 });
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2;
      const rad = 44 + ((i * 37) % 23);
      const x = 18 + Math.cos(a) * rad;
      const z = 14 + Math.sin(a) * rad * 0.8;
      const h = 6 + ((i * 13) % 7);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.35, h * 0.5, 5), treeMat);
      trunk.position.set(x, h * 0.25, z);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(1.6 + ((i * 7) % 5) * 0.3, h * 0.7, 6), treeMat);
      crown.position.set(x, h * 0.65, z);
      this.scene.add(trunk, crown);
    }

    // Göl / iskele (bot kaçışı) — evin doğusunda
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 40),
      new THREE.MeshStandardMaterial({ color: 0x0a1418, roughness: 0.12, metalness: 0.7 }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(58, -0.05, 15);
    this.scene.add(water);

    // Gökyüzü
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(150, 32, 16),
      new THREE.MeshBasicMaterial({ map: TX.skyTexture(), side: THREE.BackSide, fog: false }),
    );
    this.scene.add(sky);
  }

  /* -------------------------------------------------------------- zemin */
  _floorSlabs(f) {
    for (const r of f.rooms) {
      const w = r.x1 - r.x0;
      const d = r.z1 - r.z0;
      const base = this.mats.floorTex[
        r.type === 'kitchen' || r.type === 'bathroom' ? 'tile'
          : r.type === 'storage' || r.type === 'garage' || r.type === 'attic' ? 'stone'
            : r.type === 'living' || r.type === 'dining' ? 'carpet' : 'wood'
      ].clone();
      base.needsUpdate = true;
      base.repeat.set(w / 2.4, d / 2.4);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat({ map: base, roughness: 0.9 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(r.x0 + w / 2, f.y + 0.006, r.z0 + d / 2);
      m.receiveShadow = true;
      this.scene.add(m);
    }
    // merdiven boşluğu zemini
    const s = STAIRS;
    const slab = new THREE.Mesh(new THREE.PlaneGeometry(s.x1 - s.x0, s.z1 - s.z0), mat({ map: TX.stoneFloor(9), roughness: 0.9 }));
    slab.rotation.x = -Math.PI / 2;
    slab.position.set((s.x0 + s.x1) / 2, f.y + 0.006, (s.z0 + s.z1) / 2);
    slab.receiveShadow = true;
    this.scene.add(slab);
  }

  _ceilings(f) {
    if (f.level === 2) return;
    for (const r of f.rooms) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0),
        mat({ map: TX.wallpaper(30, '#2a2620'), color: 0x9a948a }),
      );
      m.rotation.x = Math.PI / 2;
      m.position.set((r.x0 + r.x1) / 2, f.y + FLOOR_H, (r.z0 + r.z1) / 2);
      this.scene.add(m);
    }
  }

  /* -------------------------------------------------------------- duvarlar */
  _walls(f) {
    const doors = DOORS.filter((d) => d.floor === f.level);
    const extra = f.level === 0 ? [{ ...MAIN_DOOR, id: 'main', type: 'door' }] : [];
    const openings = [...doors, ...extra];

    // Her oda için 4 duvar; komşu odalarla aynı çizgiyse bir kez çizilir.
    const drawn = new Set();
    const addWall = (x0, z0, x1, z1, isOuter) => {
      const key = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)].map((n) => n.toFixed(2)).join(':');
      if (drawn.has(key)) return;
      drawn.add(key);
      this._wallRun(f, x0, z0, x1, z1, openings, isOuter);
    };

    for (const r of f.rooms) {
      addWall(r.x0, r.z0, r.x1, r.z0, r.z0 === HOUSE.z0);
      addWall(r.x0, r.z1, r.x1, r.z1, r.z1 === HOUSE.z1);
      addWall(r.x0, r.z0, r.x0, r.z1, r.x0 === HOUSE.x0);
      addWall(r.x1, r.z0, r.x1, r.z1, r.x1 === HOUSE.x1);
    }
    // Dış kabuk (bodrum/çatı dışı)
    addWall(HOUSE.x0, HOUSE.z0, HOUSE.x1, HOUSE.z0, true);
    addWall(HOUSE.x0, HOUSE.z1, HOUSE.x1, HOUSE.z1, true);
    addWall(HOUSE.x0, HOUSE.z0, HOUSE.x0, HOUSE.z1, true);
    addWall(HOUSE.x1, HOUSE.z0, HOUSE.x1, HOUSE.z1, true);
  }

  /** Tek bir duvar hattını kapı boşluklarıyla birlikte çizer. */
  _wallRun(f, x0, z0, x1, z1, openings, isOuter) {
    const horizontal = Math.abs(z1 - z0) < 1e-6;
    const len = horizontal ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
    if (len < 0.01) return;
    const dir = horizontal ? Math.sign(x1 - x0) || 1 : Math.sign(z1 - z0) || 1;
    const ax = horizontal ? Math.min(x0, x1) : x0;
    const az = horizontal ? z0 : Math.min(z0, z1);

    // Bu hat üzerindeki kapılar
    const lo = horizontal ? Math.min(x0, x1) : Math.min(z0, z1);
    const hi = horizontal ? Math.max(x0, x1) : Math.max(z0, z1);
    const hits = openings.filter((d) => {
      if (horizontal && Math.abs(d.z - z0) > 0.25) return false;
      if (!horizontal && Math.abs(d.x - x0) > 0.25) return false;
      const along = horizontal ? d.x : d.z;
      return along > lo - 0.05 && along < hi + 0.05;
    }).sort((a, b) => (horizontal ? a.x - b.x : a.z - b.z));

    const wallMat = isOuter ? this.mats.wallOuter : this.mats.wall[f.level];
    const segs = [];
    let cursor = 0;
    for (const d of hits) {
      const c = (horizontal ? d.x : d.z) - (horizontal ? ax : az);
      const s = c - d.w / 2;
      const e = c + d.w / 2;
      if (s > cursor + 0.01) segs.push([cursor, s]);
      cursor = Math.max(cursor, e);
      // kapı üstü lento
      const lintelLen = d.w;
      const lh = FLOOR_H - 2.25;
      const lintel = horizontal
        ? box(lintelLen, lh, WALL_T, wallMat)
        : box(WALL_T, lh, lintelLen, wallMat);
      lintel.position.set(
        horizontal ? ax + dir * c : x0,
        f.y + 2.25 + lh / 2,
        horizontal ? z0 : az + dir * c,
      );
      this.scene.add(lintel);
    }
    if (cursor < len - 0.01) segs.push([cursor, len]);

    for (const [s, e] of segs) {
      const sl = e - s;
      if (sl < 0.02) continue;
      const cx = horizontal ? ax + dir * (s + sl / 2) : x0;
      const cz = horizontal ? z0 : az + dir * (s + sl / 2);
      const mesh = horizontal ? box(sl, FLOOR_H, WALL_T, wallMat) : box(WALL_T, FLOOR_H, sl, wallMat);
      mesh.position.set(cx, f.y + FLOOR_H / 2, cz);
      this.scene.add(mesh);
      // çarpışma: dış duvarlar tüm katlarda (–1), iç duvarlar kendi katında
      const pad = WALL_T / 2 + 0.02;
      this._wallBoxes.push({
        floor: isOuter ? -1 : f.level,
        x0: horizontal ? cx - sl / 2 : cx - pad,
        x1: horizontal ? cx + sl / 2 : cx + pad,
        z0: horizontal ? cz - pad : cz - sl / 2,
        z1: horizontal ? cz + pad : cz + sl / 2,
      });
    }
  }

  /* ---------------------------------------------------------------- kapılar */
  _doors() {
    for (const d of DOORS) {
      if (d.type !== 'door') continue;
      // aynı konumda iki kapı tanımı varsa (d_lab/d_ritual) tek kez çiz
      if (this.doors.some((x) => x.floor === d.floor && x.x === d.x && x.z === d.z)) continue;
      const f = FLOORS[d.floor];
      const g = new THREE.Group();
      const leaf = box(d.w - 0.05, 2.2, DOOR_THICK, mat({ map: TX.doorTexture(10 + d.floor), color: d.lock ? 0x8a7a68 : 0x9a8a76 }));
      leaf.position.set((d.w - 0.05) / 2, 1.1, 0);
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), this.mats.metal);
      handle.position.set(d.w - 0.18, 1.02, DOOR_THICK / 2 + 0.03);
      g.add(leaf, handle);
      if (d.lock) {
        const lockPlate = box(0.16, 0.22, 0.03, this.mats.metal);
        lockPlate.position.set(d.w * 0.5, 1.35, DOOR_THICK / 2 + 0.02);
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 8),
          new THREE.MeshStandardMaterial({ color: 0xd0a040, emissive: 0x6a4a10, emissiveIntensity: 0.5 }));
        hole.rotation.x = Math.PI / 2;
        hole.position.set(d.w * 0.5, 1.35, DOOR_THICK / 2 + 0.04);
        g.add(lockPlate, hole);
      }
      const half = d.w / 2;
      if (d.axis === 'x') {
        g.position.set(d.x - half, f.y, d.z);
      } else {
        g.position.set(d.x, f.y, d.z - half);
        g.rotation.y = Math.PI / 2;
      }
      const closedRot = g.rotation.y;
      this.scene.add(g);
      const door = {
        id: d.id, floor: d.floor, group: g, closedRot,
        x: d.x, z: d.z, w: d.w, axis: d.axis,
        open: false, angle: 0, target: 0,
        locked: !!d.lock, lockItem: d.lock || null,
      };
      this.doors.push(door);
      this.interactables.push({
        type: 'door', ref: door, floor: d.floor, x: d.x, z: d.z, radius: 2.0,
        label: () => (door.locked ? 'Kilitli kapı' : door.open ? 'Kapıyı kapat' : 'Kapıyı aç'),
      });
    }
  }

  registerCollisions(collision) {
    this.collision = collision;
    for (const b of this._wallBoxes) collision.addBox(b);
    // ANA KAPI boşluğu: kaçış tamamlanana kadar katı engel
    collision.registerDoor('main_exit', {
      floor: 0,
      x0: MAIN_DOOR.x - MAIN_DOOR.w / 2, x1: MAIN_DOOR.x + MAIN_DOOR.w / 2,
      z0: MAIN_DOOR.z - 0.12, z1: MAIN_DOOR.z + 0.12,
    });
    // merdiven şeritleri arası duvar (kat 1 ve 2 seviyesinde)
    const s = STAIRS;
    collision.addBox({ x0: 18.9, x1: 19.1, z0: s.z0, z1: s.z1, floor: 1 });
    collision.addBox({ x0: 18.9, x1: 19.1, z0: s.z0, z1: s.z1, floor: 2 });
    for (const d of this.doors) {
      const half = d.w / 2;
      collision.registerDoor(d.id, {
        floor: d.floor,
        x0: d.axis === 'x' ? d.x - half : d.x - 0.09,
        x1: d.axis === 'x' ? d.x + half : d.x + 0.09,
        z0: d.axis === 'x' ? d.z - 0.09 : d.z - half,
        z1: d.axis === 'x' ? d.z + 0.09 : d.z + half,
      });
    }
  }

  setDoorOpen(door, open) {
    door.open = open;
    door.target = open ? Math.PI / 2 : 0;
    this.collision?.setDoorOpen(door.id, open);
  }

  /* -------------------------------------------------------------- merdiven */
  _stairs() {
    const s = STAIRS;
    for (const lane of s.lanes) {
      const steps = 16;
      const runZ = (s.bottomZ - s.topZ) / steps;
      const rise = FLOOR_H / steps;
      for (let i = 0; i < steps; i++) {
        const z = s.bottomZ - i * runZ;
        const yTop = lane.low * FLOOR_H + (i + 1) * rise;
        const w = lane.x1 - lane.x0 - 0.3;
        const step = box(w, yTop - lane.low * FLOOR_H, Math.abs(runZ) + 0.04, this.mats.dark);
        step.position.set((lane.x0 + lane.x1) / 2, (lane.low * FLOOR_H + yTop) / 2, z - runZ / 2);
        this.scene.add(step);
      }
      // korkuluk
      const railMat = this.mats.rust;
      const rail = box(0.06, 0.06, s.bottomZ - s.topZ, railMat);
      rail.position.set(lane.x0 + 0.15, lane.low * FLOOR_H + FLOOR_H + 0.9, (s.bottomZ + s.topZ) / 2);
      rail.rotation.x = Math.atan2(FLOOR_H, s.bottomZ - s.topZ);
      // korkuluk dikmeleri
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const post = box(0.05, 0.95, 0.05, railMat);
        post.position.set(lane.x0 + 0.15, lane.low * FLOOR_H + t * FLOOR_H + 0.5, s.bottomZ - t * (s.bottomZ - s.topZ));
        this.scene.add(post);
      }
      this.scene.add(rail);
    }
    // merdiven boşluğu duvarları (şerit arası)
    const mid = box(0.16, FLOOR_H * 2, s.z1 - s.z0, this.mats.wall[1]);
    mid.position.set(19, FLOOR_H, (s.z0 + s.z1) / 2);
    this.scene.add(mid);

  }

  /* ------------------------------------------------------------- pencereler */
  _windows() {
    for (const w of WINDOWS) {
      const f = FLOORS[w.floor];
      const { w: ww, h, sill } = WINDOW;
      let x = 0;
      let z = 0;
      let rotY = 0;
      switch (w.side) {
        case 'n': x = w.t; z = HOUSE.z0; rotY = 0; break;
        case 's': x = w.t; z = HOUSE.z1; rotY = Math.PI; break;
        case 'w': x = HOUSE.x0; z = w.t; rotY = Math.PI / 2; break;
        default: x = HOUSE.x1; z = w.t; rotY = -Math.PI / 2; break;
      }
      const g = new THREE.Group();
      g.position.set(x, f.y, z);
      g.rotation.y = rotY;
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww, h), this.mats.glass);
      glass.position.set(0, sill + h / 2, 0);
      const fw = this.mats.dark;
      for (const [gw, gh, gx, gy] of [
        [ww + 0.12, 0.08, 0, sill + h], [ww + 0.12, 0.08, 0, sill],
        [0.08, h, -ww / 2, sill + h / 2], [0.08, h, ww / 2, sill + h / 2],
        [0.05, h, 0, sill + h / 2],
      ]) g.add(box(gw, gh, 0.1, fw));
      g.add(glass);
      this.scene.add(g);
    }
  }

  /* --------------------------------------------------------------- mobilya */
  _furnitureAll() {
    // Oda tipine göre deterministik mobilya üret.
    for (const f of FLOORS) {
      for (const r of f.rooms) this._roomFurniture(f, r);
    }
  }

  _roomFurniture(f, r) {
    const W = r.x1 - r.x0;
    const D = r.z1 - r.z0;
    const cx = (r.x0 + r.x1) / 2;
    const cz = (r.z0 + r.z1) / 2;
    const add = (mesh, x, z, collide = false, h = 1) => {
      mesh.position.set(x, f.y, z);
      this.scene.add(mesh);
      if (collide) {
        const bb = new THREE.Box3().setFromObject(mesh);
        this.collision?.addBox({ floor: f.level, x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z });
      }
      return mesh;
    };
    const g = (fn) => { const grp = new THREE.Group(); fn(grp); return grp; };

    switch (r.type) {
      case 'bedroom': {
        const bed = g((grp) => {
          const frame = box(2.0, 0.35, 2.4, this.mats.dark); frame.position.y = 0.22; grp.add(frame);
          const mattress = box(1.85, 0.26, 2.2, mat({ color: 0x8a8378, roughness: 1 })); mattress.position.y = 0.52; grp.add(mattress);
          const blanket = box(1.9, 0.09, 1.4, mat({ map: TX.fabric(70, '#3a3446'), roughness: 1 })); blanket.position.set(0, 0.63, 0.35); grp.add(blanket);
          const pillow = box(1.4, 0.14, 0.45, mat({ color: 0xa8a294 })); pillow.position.set(0, 0.68, -0.85); grp.add(pillow);
          const head = box(2.0, 0.9, 0.1, this.mats.dark); head.position.set(0, 0.6, -1.2); grp.add(head);
        });
        add(bed, r.x0 + 2.4, r.z0 + 2.6, true);
        const wardrobe = g((grp) => {
          const b = box(1.5, 2.1, 0.7, this.mats.dark); b.position.y = 1.05; grp.add(b);
          const line = box(0.02, 2, 0.02, this.mats.black); line.position.set(0, 1.05, 0.36); grp.add(line);
        });
        add(wardrobe, r.x1 - 1.0, cz, true);
        this._hideSpot({ id: 'wardrobe_' + r.id, name: 'Gardırop', floor: f.level, x: r.x1 - 1.0, z: cz, rot: 90 });
        add(this._table(1.2, 0.7, this.mats.wood), cx, r.z1 - 1.4, true);
        add(this._rug(Math.min(W - 2, 3.2), Math.min(D - 2, 2.4)), cx + 0.6, cz - 0.4);
        add(this._lampStand(), r.x0 + 1.0, r.z1 - 1.0, true);
        break;
      }
      case 'nursery': {
        const crib = g((grp) => {
          const base = box(1.3, 0.5, 0.8, this.mats.wood); base.position.y = 0.35; grp.add(base);
          for (let i = 0; i < 5; i++) {
            const bar = box(0.05, 0.6, 0.05, this.mats.dark);
            bar.position.set(-0.55 + i * 0.27, 0.85, -0.36);
            grp.add(bar);
          }
          const mat2 = box(1.2, 0.1, 0.7, mat({ color: 0xb0a894 })); mat2.position.y = 0.62; grp.add(mat2);
        });
        add(crib, r.x0 + 2.2, r.z0 + 2.0, true);
        const toybox = g((grp) => {
          const b = box(1.0, 0.7, 0.65, this.mats.wood); b.position.y = 0.35; grp.add(b);
          for (let i = 0; i < 3; i++) {
            const toy = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6),
              mat({ color: [0x8a3a3a, 0x3a5a8a, 0x8a8a3a][i], roughness: 0.7 }));
            toy.position.set(-0.28 + i * 0.28, 0.78, 0);
            grp.add(toy);
          }
        });
        add(toybox, r.x1 - 1.4, cz, true);
        this._hideSpot({ id: 'toybox_' + r.id, name: 'Oyuncak Sandığı', floor: f.level, x: r.x1 - 1.4, z: cz, rot: 90 });
        add(this._rug(2.4, 2.0), cx, cz);
        add(this._chair(), cx - 1.2, r.z1 - 1.0);
        break;
      }
      case 'bathroom': {
        const tub = g((grp) => {
          const outer = box(1.7, 0.6, 0.8, this.mats.porcelain); outer.position.y = 0.3; grp.add(outer);
          const inner = box(1.5, 0.45, 0.6, this.mats.black); inner.position.y = 0.4; grp.add(inner);
        });
        add(tub, r.x0 + 1.3, r.z0 + 1.1, true);
        this._hideSpot({ id: 'tub_' + r.id, name: 'Küvet', floor: f.level, x: r.x0 + 1.3, z: r.z0 + 1.1, rot: 0 });
        const sink = g((grp) => {
          const b = box(0.9, 0.8, 0.5, this.mats.porcelain); b.position.y = 0.4; grp.add(b);
          const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 6), this.mats.metal);
          tap.position.set(0, 0.9, -0.15); grp.add(tap);
        });
        add(sink, r.x1 - 1.0, r.z0 + 1.0, true);
        add(g((grp) => {
          const b = box(0.5, 0.42, 0.65, this.mats.porcelain); b.position.y = 0.21; grp.add(b);
          const tank = box(0.45, 0.45, 0.2, this.mats.porcelain); tank.position.set(0, 0.6, -0.22); grp.add(tank);
        }), r.x1 - 1.0, r.z1 - 1.2, true);
        break;
      }
      case 'kitchen': {
        const counter = g((grp) => {
          const body = box(W - 3, 0.86, 0.62, this.mats.dark); body.position.y = 0.43; grp.add(body);
          const top = box(W - 2.9, 0.06, 0.66, mat({ color: 0x6a6c66, roughness: 0.5 })); top.position.y = 0.89; grp.add(top);
          // lavabo
          const sink = box(0.6, 0.08, 0.45, this.mats.metal); sink.position.set(0.5, 0.9, 0); grp.add(sink);
        });
        add(counter, cx, r.z0 + 0.55, true);
        add(g((grp) => {
          const b = box(0.9, 1.9, 0.75, mat({ color: 0xa8aca4, roughness: 0.4, metalness: 0.3 })); b.position.y = 0.95; grp.add(b);
        }), r.x1 - 0.9, r.z0 + 0.6, true);
        add(this._table(1.8, 1.0, this.mats.wood), cx, cz + 1.4, true);
        for (const dx of [-0.6, 0.6]) add(this._chair(), cx + dx, cz + 0.6);
        break;
      }
      case 'living': {
        const sofa = g((grp) => {
          const base = box(2.6, 0.35, 0.9, this.mats.fabric); base.position.y = 0.28; grp.add(base);
          const seat = box(2.4, 0.2, 0.75, mat({ map: TX.fabric(81, '#4a5260') })); seat.position.set(0, 0.55, 0.05); grp.add(seat);
          const back = box(2.6, 0.6, 0.2, this.mats.fabric); back.position.set(0, 0.7, -0.36); grp.add(back);
          for (const sx of [-1, 1]) {
            const arm = box(0.18, 0.5, 0.9, this.mats.fabric); arm.position.set(sx * 1.2, 0.5, 0); grp.add(arm);
          }
        });
        add(sofa, cx, r.z0 + 2.2, true);
        add(this._rug(3.6, 2.6), cx, cz + 0.6);
        add(this._table(1.4, 0.7, this.mats.wood, 0.45), cx, cz + 0.6, true);
        const fireplace = g((grp) => {
          const surround = box(1.8, 1.5, 0.5, this.mats.brick); surround.position.y = 0.75; grp.add(surround);
          const hole = box(1.1, 0.8, 0.55, this.mats.black); hole.position.set(0, 0.5, 0.02); grp.add(hole);
          const ember = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.35), new THREE.MeshBasicMaterial({ color: 0xff5a18 }));
          ember.position.set(0, 0.3, 0.3); grp.add(ember);
          const light = new THREE.PointLight(0xff7a30, 9, 8, 1.6);
          light.position.set(0, 0.8, 0.6);
          grp.add(light);
        });
        add(fireplace, r.x0 + 1.4, r.z1 - 2.0, true);
        // silah dolabı
        const cab = g((grp) => {
          const b = box(1.0, 1.9, 0.5, this.mats.dark); b.position.y = 0.95; grp.add(b);
          const glass = box(0.8, 1.1, 0.03, this.mats.glass); glass.position.set(0, 1.2, 0.26); grp.add(glass);
          const lock = box(0.12, 0.16, 0.03, this.mats.metal); lock.position.set(0.3, 1.0, 0.27); grp.add(lock);
        });
        add(cab, r.x1 - 0.8, r.z0 + 2.0, true);
        this._gunCabinet = { floor: f.level, x: r.x1 - 0.8, z: r.z0 + 2.0, group: cab };
        break;
      }
      case 'dining': {
        add(this._table(3.0, 1.4, this.mats.wood), cx, cz, true);
        for (const dx of [-1.0, 0, 1.0]) {
          add(this._chair(), cx + dx, cz - 1.1);
          add(this._chair(), cx + dx, cz + 1.1);
        }
        const shelf = g((grp) => {
          const b = box(2.2, 1.8, 0.4, this.mats.dark); b.position.y = 0.9; grp.add(b);
          for (let i = 0; i < 4; i++) {
            const s = box(2.0, 0.05, 0.36, this.mats.wood); s.position.set(0, 0.4 + i * 0.4, 0); grp.add(s);
          }
        });
        add(shelf, r.x0 + 1.4, r.z0 + 0.5, true);
        break;
      }
      case 'library':
      case 'office':
      case 'lab': {
        for (let i = 0; i < 3; i++) {
          const shelfH = 2.2;
          const shelf = g((grp) => {
            const back = box(1.8, shelfH, 0.06, this.mats.dark);
            back.position.set(0, shelfH / 2, -0.2);
            grp.add(back);
            for (let s = 0; s < 4; s++) {
              const plank = box(1.8, 0.05, 0.42, this.mats.wood);
              plank.position.set(0, 0.35 + s * 0.6, 0);
              grp.add(plank);
              let x = -0.85;
              let k = s + i;
              while (x < 0.8) {
                const bw = 0.09 + ((k * 7) % 5) * 0.012;
                const bh = 0.24 + ((k * 13) % 6) * 0.02;
                const bk = box(bw, bh, 0.34, this.mats.books[k % this.mats.books.length]);
                bk.position.set(x + bw / 2, 0.35 + s * 0.6 + bh / 2 + 0.03, 0);
                grp.add(bk);
                x += bw + 0.055;
                k++;
              }
            }
          });
          add(shelf, r.x0 + 1.5 + i * 2.0, r.z0 + 0.45, true);
        }
        add(this._table(1.8, 0.9, this.mats.wood), cx, cz + 0.5, true);
        add(this._chair(), cx, cz - 0.5);
        add(this._lampStand(), r.x1 - 1.2, r.z1 - 1.2, true);
        break;
      }
      case 'storage':
      case 'attic':
      case 'garage': {
        // sandıklar
        for (let i = 0; i < 4; i++) {
          const s = 0.8 + (i % 3) * 0.18;
          const crate = g((grp) => {
            const b = box(s, s * 0.85, s, this.mats.wood); b.position.y = s * 0.42; grp.add(b);
            const top = box(s + 0.05, 0.05, s + 0.05, this.mats.dark); top.position.y = s * 0.86; grp.add(top);
          });
          add(crate, r.x0 + 1.5 + (i % 2) * 1.6, r.z0 + 1.4 + Math.floor(i / 2) * 1.7, true);
        }
        this._hideSpot({ id: 'crate_' + r.id, name: 'Sandık', floor: f.level, x: r.x0 + 1.5, z: r.z0 + 1.4, rot: 0 });
        add(g((grp) => {
          const b = box(2.2, 0.9, 0.7, this.mats.wood); b.position.y = 0.45; grp.add(b);
          const top = box(2.3, 0.08, 0.8, this.mats.dark); top.position.y = 0.92; grp.add(top);
        }), r.x1 - 1.4, r.z1 - 1.0, true);
        break;
      }
      case 'entrance': {
        add(this._rug(3.2, 2.2), cx, cz);
        add(g((grp) => {
          const b = box(1.2, 0.55, 0.4, this.mats.dark); b.position.y = 0.28; grp.add(b);
          for (let i = 0; i < 3; i++) {
            const shoe = box(0.16, 0.1, 0.28, mat({ color: 0x1e1612 })); shoe.position.set(-0.35 + i * 0.35, 0.06, 0.1); grp.add(shoe);
          }
        }), r.x0 + 1.6, r.z1 - 0.8, true);
        add(g((grp) => {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.8, 6), this.mats.dark); pole.position.y = 0.9; grp.add(pole);
          const coat = box(0.4, 0.9, 0.18, mat({ color: 0x22242c, roughness: 1 })); coat.position.set(0.2, 1.15, 0); grp.add(coat);
        }), r.x1 - 1.4, r.z0 + 1.2, true);
        break;
      }
      case 'pantry': {
        for (let i = 0; i < 3; i++) {
          add(g((grp) => {
            const b = box(1.6, 1.7, 0.4, this.mats.dark); b.position.y = 0.85; grp.add(b);
            for (let s = 0; s < 3; s++) {
              const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 8),
                mat({ color: [0x4a5a3a, 0x6a4a2a, 0x5a3a3a][s], roughness: 0.35 }));
              jar.position.set(-0.5 + s * 0.45, 0.5 + (i % 2) * 0.4, 0.2);
              grp.add(jar);
            }
          }), r.x0 + 0.6, r.z0 + 1.2 + i * 1.6, true);
        }
        break;
      }
      case 'stairs':
        break;
      case 'closet': {
        for (let i = 0; i < 4; i++) {
          add(g((grp) => {
            const b = box(0.5, 1.8, 0.5, mat({ map: TX.fabric(90 + i, ['#3a3030', '#2c3038', '#38302a', '#2a2a30'][i]) }));
            b.position.y = 0.9; grp.add(b);
          }), r.x0 + 1.2 + i * 1.3, r.z0 + 1.2, true);
        }
        add(g((grp) => {
          const m = box(1.4, 2.0, 0.06, this.mats.glass); m.position.y = 1.2; grp.add(m);
          const fr = box(1.5, 2.1, 0.04, this.mats.dark); fr.position.set(0, 1.2, -0.04); grp.add(fr);
        }), r.x0 + 3.0, r.z1 - 0.4, true);
        break;
      }
      case 'hall': {
        add(this._rug(Math.min(W - 4, 5), 2.0), cx, cz);
        for (const dx of [-6, 6]) {
          if (cx + dx > r.x0 + 1 && cx + dx < r.x1 - 1) {
            add(g((grp) => {
              const t = box(1.2, 0.85, 0.35, this.mats.wood); t.position.y = 0.78; grp.add(t);
              for (const lx of [-0.5, 0.5]) {
                const leg = box(0.06, 0.78, 0.06, this.mats.dark); leg.position.set(lx, 0.39, 0); grp.add(leg);
              }
              const frame = box(0.9, 0.7, 0.05, this.mats.dark); frame.position.set(0, 1.9, -0.16); grp.add(frame);
              const art = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.58),
                new THREE.MeshStandardMaterial({ map: TX.painting(13 + dx), roughness: 0.9 }));
              art.position.set(0, 1.9, -0.12); grp.add(art);
            }), cx + dx, cz, false);
          }
        }
        break;
      }
      case 'oldroom':
      case 'ritual': {
        for (let i = 0; i < 5; i++) {
          const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.22, 6), mat({ color: 0xc8c0a8 }));
          candle.position.set(r.x0 + 1.5 + i * 0.7, f.y + 0.11, r.z1 - 1.2);
          this.scene.add(candle);
          const flame = new THREE.PointLight(0xffb050, 2.2, 3.2, 2);
          flame.position.set(candle.position.x, f.y + 0.3, candle.position.z);
          this.scene.add(flame);
        }
        // mihrap
        const altar = g((grp) => {
          const b = box(2.0, 1.0, 0.8, mat({ color: 0x3a2e28, roughness: 1 })); b.position.y = 0.5; grp.add(b);
          const symbol = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.04, 8, 24), mat({ color: 0x8a3020, roughness: 0.6 }));
          symbol.rotation.x = Math.PI / 2; symbol.position.set(0, 1.05, 0); grp.add(symbol);
        });
        add(altar, cx, cz, true);
        break;
      }
      default: {
        // boş odalara bir masa + sandalye
        add(this._table(1.2, 0.8, this.mats.wood), cx, cz, true);
        add(this._chair(), cx, cz - 0.9);
      }
    }
  }

  _table(w, d, m, h = 0.76) {
    return (() => {
      const grp = new THREE.Group();
      const top = box(w, 0.07, d, m); top.position.y = h; grp.add(top);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const leg = box(0.07, h, 0.07, this.mats.dark);
        leg.position.set(sx * (w / 2 - 0.09), h / 2, sz * (d / 2 - 0.09));
        grp.add(leg);
      }
      return grp;
    })();
  }

  _chair() {
    const grp = new THREE.Group();
    const seat = box(0.5, 0.06, 0.5, this.mats.dark); seat.position.y = 0.45; grp.add(seat);
    const back = box(0.5, 0.5, 0.05, this.mats.dark); back.position.set(0, 0.7, -0.22); grp.add(back);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const leg = box(0.04, 0.45, 0.04, this.mats.wood);
      leg.position.set(sx * 0.2, 0.22, sz * 0.2);
      grp.add(leg);
    }
    return grp;
  }

  _lampStand() {
    const grp = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.06, 10), this.mats.metal); base.position.y = 0.03; grp.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 6), this.mats.metal); pole.position.y = 0.72; grp.add(pole);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.32, 10, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xd8c8a8, emissive: 0xffa050, emissiveIntensity: 0.8, side: THREE.DoubleSide }));
    shade.position.y = 1.5; grp.add(shade);
    const l = new THREE.PointLight(0xffb870, 7, 6, 1.8);
    l.position.y = 1.45;
    grp.add(l);
    return grp;
  }

  _rug(w, d) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), this.mats.rug[0]);
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.012;
    m.receiveShadow = true;
    return m;
  }

  _hideSpot(def) {
    this.hideSpots.push(def);
    this.interactables.push({
      type: 'hide', ref: def, floor: def.floor, x: def.x, z: def.z, radius: 1.7,
      label: () => `${def.name} içine saklan`,
    });
  }

  /* -------------------------------------------------------- kaçış istasyonları */
  /** Kaçış ilerledikçe sahneyi güncelle (zincir kesilir, tahtalar sökülür...). */
  updateEscapeVisuals(escapeDone) {
    const has = (k) => escapeDone.has(k);
    if (this.escapeMeshes.doorChain) this.escapeMeshes.doorChain.visible = !has('door:chain');
    if (this.escapeMeshes.doorPlanks) this.escapeMeshes.doorPlanks.visible = !has('door:planks');
    if (this.sewerCover) this.sewerCover.visible = !has('sewer:cover');
    // ana kapı: tüm adımlar bitince fiziksel olarak aç
    const esc = ESCAPES.find((e) => e.id === 'door');
    const allDone = esc && esc.steps.every((st) => has(`door:${st.id}`));
    this.collision?.setDoorOpen('main_exit', !!allDone);
    if (this.escapeMeshes.doorLeaf) {
      const leaf = this.escapeMeshes.doorLeaf;
      const target = allDone ? Math.PI / 2 : 0;
      leaf.rotation.y += (target - leaf.rotation.y) * 0.08;
    }
  }

  _escapeStations() {
    // GARAJ: araba + kapı
    {
      const y = 0;
      const car = new THREE.Group();
      const bodyM = this.mats.carBody;
      const base = box(2.0, 0.55, 4.3, bodyM); base.position.y = 0.75; car.add(base);
      const cabin = box(1.8, 0.65, 2.1, bodyM); cabin.position.set(0, 1.32, -0.2); car.add(cabin);
      const glassF = box(1.6, 0.5, 0.06, this.mats.glass); glassF.position.set(0, 1.3, 0.86); car.add(glassF);
      const glassB = glassF.clone(); glassB.position.z = -1.26; car.add(glassB);
      for (const [sx, sz] of [[-1, 1.3], [1, 1.3], [-1, -1.3], [1, -1.3]]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12), this.mats.black);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(sx * 0.95, 0.36, sz);
        car.add(wheel);
      }
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 0.06), new THREE.MeshBasicMaterial({ color: 0xc8c090 }));
      hl.position.set(-0.6, 0.85, 2.16); car.add(hl);
      const hl2 = hl.clone(); hl2.position.x = 0.6; car.add(hl2);
      car.position.set(30, y, 6.0);
      car.rotation.y = 0.15;
      this.scene.add(car);
      this.carGroup = car;
      // Kepenk kapısı (garaj)
      const shutter = gShutter(this.mats.metal);
      shutter.position.set(30, y, 11.5);
      this.scene.add(shutter);
      this.escapeMeshes.car = shutter;
    }

    // İSKELE: bot
    {
      const boat = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.55, 3.4, 8, 1, false, 0, Math.PI), this.mats.boatBody);
      hull.rotation.z = Math.PI / 2;
      hull.rotation.y = Math.PI / 2;
      hull.position.y = 0.35;
      boat.add(hull);
      const deck = box(1.6, 0.08, 3.0, this.mats.wood); deck.position.y = 0.45; boat.add(deck);
      const console_ = box(0.6, 0.5, 0.5, this.mats.dark); console_.position.set(0, 0.7, 0.9); boat.add(console_);
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 6, 14), this.mats.metal);
      wheel.position.set(0, 0.85, 1.12); boat.add(wheel);
      boat.position.set(39.5, 0.1, 15);
      boat.rotation.y = Math.PI / 2;
      this.scene.add(boat);
      this.boatGroup = boat;
      // iskele tahtaları
      for (let i = 0; i < 6; i++) {
        const plank = box(1.4, 0.08, 1.2, this.mats.wood);
        plank.position.set(38.2 - i * 0.9, 0.05, 15);
        this.scene.add(plank);
      }
    }

    // ÇATI: helikopter (çatı katının üstünde, dış teras)
    {
      const y = FLOOR_H * 3 + 0.1;
      // teras
      const terrace = box(13, 0.25, 12, this.mats.concrete);
      terrace.position.set(19, y - 0.12, 33);
      this.scene.add(terrace);
      for (const [x, z] of [[13.5, 28], [24.5, 28], [13.5, 38], [24.5, 38]]) {
        const post = box(0.2, 1.1, 0.2, this.mats.rust);
        post.position.set(x, y + 0.5, z);
        this.scene.add(post);
      }
      const heli = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 2.6, 8, 12), this.mats.heliBody);
      body.rotation.x = Math.PI / 2;
      body.position.y = 1.3;
      heli.add(body);
      const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), this.mats.glass);
      cockpit.rotation.x = -Math.PI / 2;
      cockpit.position.set(0, 1.35, 1.9);
      heli.add(cockpit);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.6, 8), this.mats.metal);
      mast.position.y = 2.3; heli.add(mast);
      this.heliRotor = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const blade = box(4.6, 0.05, 0.28, this.mats.black);
        blade.rotation.y = (i * Math.PI) / 2;
        this.heliRotor.add(blade);
      }
      this.heliRotor.position.y = 2.65;
      heli.add(this.heliRotor);
      const tail = box(0.28, 0.28, 2.6, this.mats.heliBody);
      tail.position.set(0, 1.4, -2.4); heli.add(tail);
      this.heliTailRotor = new THREE.Group();
      for (let i = 0; i < 2; i++) {
        const b = box(0.06, 1.5, 0.18, this.mats.black);
        b.rotation.z = (i * Math.PI) / 2;
        this.heliTailRotor.add(b);
      }
      this.heliTailRotor.position.set(0.2, 1.7, -3.6);
      heli.add(this.heliTailRotor);
      for (const sx of [-1, 1]) {
        const skid = box(0.08, 0.08, 3.0, this.mats.metal);
        skid.position.set(sx * 0.8, 0.25, 0);
        heli.add(skid);
      }
      heli.position.set(19, y, 33);
      this.scene.add(heli);
      this.heliGroup = heli;
    }

    // RÖGAR: depo dışında, ev kuzeyinde
    {
      const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 16), this.mats.rust);
      cover.position.set(5, 0.07, 2.2);
      this.scene.add(cover);
      this.sewerCover = cover;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.06, 6, 20), this.mats.metal);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(5, 0.1, 2.2);
      this.scene.add(ring);
      // vana + pompa panosu görselleri
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 6, 14), this.mats.rust);
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(6.78, 0.85, 2.2);
      this.scene.add(wheel);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.6, 8), this.mats.rust);
      pipe.position.set(6.95, 0.8, 2.2);
      this.scene.add(pipe);
      const boxPanel = box(0.32, 0.5, 0.12, this.mats.metal);
      boxPanel.position.set(8.94, 1.4, 2.2);
      this.scene.add(boxPanel);
      const led = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.05),
        new THREE.MeshBasicMaterial({ color: 0x30d060 }));
      led.position.set(8.9, 1.55, 2.27);
      this.scene.add(led);
    }

    // Etkileşim noktaları
    for (const [id, s] of Object.entries(ESCAPE_STATIONS)) {
      this.interactables.push({
        type: 'escape', stationId: id, ref: s, floor: s.floor,
        x: s.x, z: s.z, radius: 2.6,
        label: () => s.label,
      });
    }
  }

  /* ------------------------------------------------- özellik / etkileşimler */
  _features() {
    // --- merdiven tetikleyicileri ---
    for (const t of STAIR_TRIGGERS) {
      const y = FLOORS[t.floor].y;
      const plat = box(1.6, 0.06, 1.1, this.mats.metal);
      plat.position.set(t.x, y + 0.04, t.z);
      this.scene.add(plat);
      // ok işareti
      const arrowMat = new THREE.MeshBasicMaterial({ color: 0xd8b050 });
      const arrow = new THREE.Group();
      const stem = box(0.07, 0.02, 0.5, arrowMat);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 4), arrowMat);
      tip.rotation.x = t.sfx === 'up' ? 0 : Math.PI;
      tip.position.z = 0.38;
      arrow.add(stem, tip);
      arrow.position.set(t.x, y + 0.1, t.z);
      this.scene.add(arrow);
      const glow = new THREE.PointLight(0xd8b050, 2.2, 4.5, 2);
      glow.position.set(t.x, y + 0.7, t.z);
      this.scene.add(glow);
      this.interactables.push({
        type: 'stairs', ref: t, floor: t.floor, x: t.x, z: t.z, radius: 1.8,
        label: () => t.label,
      });
    }

    // --- ANA KAPI: zincir + tahtalar + PIN paneli ---
    {
      const md = MAIN_DOOR;
      const y = 0;
      // zincir: iki kelepçe + zincir halkaları
      const chainMat = this.mats.chain;
      const chain = new THREE.Group();
      for (let i = 0; i < 14; i++) {
        const link = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 5, 10), chainMat);
        link.position.set(-0.75 + i * 0.115, 1.15 + Math.sin(i * 1.6) * 0.03, 0);
        link.rotation.y = i % 2 ? Math.PI / 2 : 0;
        chain.add(link);
      }
      const plateL = box(0.26, 0.3, 0.05, chainMat); plateL.position.set(-0.82, 1.15, 0.02);
      const plateR = box(0.26, 0.3, 0.05, chainMat); plateR.position.set(0.82, 1.15, 0.02);
      const padlock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.1), chainMat);
      padlock.position.set(0, 1.15, 0.06);
      chain.add(plateL, plateR, padlock);
      chain.position.set(md.x, y, md.z - 0.16);
      this.scene.add(chain);
      this.escapeMeshes.doorChain = chain;
      // çivili tahtalar
      const planks = new THREE.Group();
      for (const [py, rot] of [[0.55, 0.22], [1.05, -0.15], [1.6, 0.3]]) {
        const plank = box(2.2, 0.22, 0.05, this.mats.dark);
        plank.position.set(0, py, 0);
        plank.rotation.z = rot;
        planks.add(plank);
      }
      planks.position.set(md.x, y, md.z - 0.15);
      this.scene.add(planks);
      this.escapeMeshes.doorPlanks = planks;
      // PIN paneli (duvarda, kapının yanında)
      const panel = new THREE.Group();
      const pbox = box(0.3, 0.42, 0.08, this.mats.metal); pbox.position.y = 1.3; panel.add(pbox);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.1),
        new THREE.MeshBasicMaterial({ color: 0x40d8a0 }));
      screen.position.set(0, 1.4, 0.045); panel.add(screen);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const btn = box(0.05, 0.05, 0.02, this.mats.black);
          btn.position.set(-0.07 + c * 0.07, 1.3 - r * 0.07, 0.045);
          panel.add(btn);
        }
      }
      panel.position.set(20.6, y, 27.2);
      panel.rotation.y = -Math.PI / 2;
      this.scene.add(panel);
      this.escapeMeshes.doorPin = panel;
      // --- ana kapı kanadı ---
      const leafG = new THREE.Group();
      const leaf = box(MAIN_DOOR.w, 2.25, 0.09, mat({ map: TX.doorTexture(31), color: 0x8a7860 }));
      leaf.position.set(MAIN_DOOR.w / 2, 1.125, 0);
      leafG.add(leaf);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), this.mats.metal);
      knob.position.set(MAIN_DOOR.w - 0.16, 1.05, 0.07);
      leafG.add(knob);
      leafG.position.set(MAIN_DOOR.x - MAIN_DOOR.w / 2, 0, MAIN_DOOR.z + 0.05);
      leafG.rotation.y = 0;
      this.scene.add(leafG);
      this.escapeMeshes.doorLeaf = leafG;
    }

    // --- silah dolabı etkileşimi ---
    if (this._gunCabinet) {
      const gc = this._gunCabinet;
      this.gunCabinet = { ...gc, opened: false };
      this.interactables.push({
        type: 'gun_cabinet', floor: gc.floor, x: gc.x, z: gc.z, radius: 2.0,
        label: () => (this.gunCabinet.opened ? 'Pompalı tüfeği al' : 'Silah dolabı (kilitli)'),
      });
    }
  }

  /* -------------------------------------------------------------- ışıklar */
  _lights() {
    // Gece dış aydınlatma
    this.scene.add(new THREE.HemisphereLight(0x36405a, 0x14100c, 1.25));
    this.scene.add(new THREE.AmbientLight(0x5a6478, 0.3));
    const moon = new THREE.DirectionalLight(0x94a8d8, 0.8);
    moon.position.set(-24, 36, -18);
    this.scene.add(moon);

    // Kat başına koridor/oda ışıkları
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xd8c8a0, emissive: 0xffa050, emissiveIntensity: 0.9 });
    const spots = [
      [0, 19, 12, 0xffe0b0, 13], [0, 7, 10, 0xffd8a0, 12], [0, 6, 21, 0xffc890, 12],
      [0, 19, 24, 0xffe8c8, 14], [0, 30, 24, 0xffd8a0, 13], [0, 30, 15, 0xffcc98, 11],
      [0, 30, 5, 0xc8d0e0, 9], [0, 19, 3, 0xd8d8c8, 10], [0, 33, 15, 0xb8c8d8, 8],
      [1, 19, 15, 0xffd8a8, 13], [1, 7, 17, 0xffc8a0, 12], [1, 7, 4, 0xffd8b8, 11],
      [1, 30, 6, 0xffd0a0, 12], [1, 30, 24, 0xffc890, 12], [1, 19, 24, 0xd8d8e8, 10],
      [2, 19, 24, 0xd0c8b0, 11], [2, 7, 20, 0xc8b8a0, 10], [2, 7, 6, 0xb8b0a0, 9],
      [2, 30, 20, 0xd8b090, 10], [2, 30, 4, 0xc8d0d8, 8], [2, 19, 3, 0xb8c0c8, 8],
    ];
    for (const [floor, x, z, color, intensity] of spots) {
      const y = FLOORS[floor].y;
      const light = new THREE.PointLight(color, intensity, 12, 1.7);
      light.position.set(x, y + FLOOR_H - 0.4, z);
      light.userData.base = intensity;
      light.userData.seed = x * 3.1 + z * 7.7 + floor * 11;
      this.scene.add(light);
      this.lights.push(light);
      // ampul
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), lampMat);
      bulb.position.copy(light.position);
      this.scene.add(bulb);
      // kablo
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.4, 4), this.mats.black);
      wire.position.set(x, y + FLOOR_H - 0.2, z);
      this.scene.add(wire);
    }
    // Çatı terası ve iskele
    const terraceLight = new THREE.PointLight(0x9ab0d8, 9, 20, 1.5);
    terraceLight.position.set(19, FLOOR_H * 3 + 4, 33);
    this.scene.add(terraceLight);
    const dockLight = new THREE.PointLight(0xa8c8d8, 7, 16, 1.5);
    dockLight.position.set(37, 3.2, 15);
    this.scene.add(dockLight);
  }

  /* ---------------------------------------------------------------- eşyalar */
  _items() {
    for (const [id, spot] of Object.entries(ITEM_SPOTS)) {
      this._spawnItem(id, spot);
    }
    for (const [id, spot] of Object.entries(NOTE_SPOTS)) {
      this._spawnNote(id, spot);
    }
  }

  _spawnItem(id, spot) {
    const def = ITEMS[id];
    if (!def) return;
    const y = FLOORS[spot.floor].y;
    const mesh = new THREE.Group();
    const color = def.color ?? 0xd0b060;

    if (def.kind === 'weapon') {
      // pompalı tüfek
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.72, 8), this.mats.gunMetal);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(0.2, 0, 0);
      const stock = box(0.34, 0.09, 0.06, this.mats.gunWood); stock.position.set(-0.5, -0.02, 0);
      const pump = box(0.22, 0.06, 0.07, this.mats.gunWood); pump.position.set(0.16, -0.04, 0);
      const receiver = box(0.26, 0.1, 0.08, this.mats.gunMetal); receiver.position.set(-0.1, 0.01, 0);
      mesh.add(barrel, stock, pump, receiver);
    } else if (def.kind === 'key' || def.kind === 'smallkey') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.013, 6, 12), this.mats.metal);
      const shaft = box(0.14, 0.015, 0.02, this.mats.metal); shaft.position.x = 0.1;
      const bit = box(0.03, 0.015, 0.035, this.mats.metal); bit.position.set(0.16, 0, 0.02);
      const paint = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.016, 6, 12),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4 }));
      mesh.add(ring, shaft, bit, paint);
      mesh.scale.setScalar(1.7);
    } else if (def.kind === 'ammo') {
      mesh.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8),
        new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.3 })));
      mesh.scale.setScalar(1.4);
    } else if (id === 'flashlight') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.24, 8),
        new THREE.MeshStandardMaterial({ color: 0x3a3a26, roughness: 0.5, metalness: 0.6 }));
      body.rotation.z = Math.PI / 2;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.08, 8),
        new THREE.MeshStandardMaterial({ color: 0xd8d8b0, emissive: 0x554411 }));
      head.rotation.z = Math.PI / 2;
      head.position.x = 0.15;
      mesh.add(body, head);
    } else if (id === 'fuel_can') {
      const can = box(0.2, 0.34, 0.14, new THREE.MeshStandardMaterial({ color: 0x8a2a20, roughness: 0.6 }));
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8), this.mats.metal);
      cap.position.y = 0.2;
      mesh.add(can, cap);
    } else if (id === 'valve') {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 6, 16), this.mats.rust);
      wheel.rotation.x = Math.PI / 2;
      mesh.add(wheel);
    } else if (id === 'crowbar') {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 6), this.mats.rust);
      bar.rotation.z = Math.PI / 2.3;
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 10, Math.PI), this.mats.rust);
      hook.position.set(0.3, 0.14, 0);
      hook.rotation.z = 0.5;
      mesh.add(bar, hook);
    } else {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.13),
        new THREE.MeshStandardMaterial({ color, roughness: 0.5, emissive: color, emissiveIntensity: 0.15 }));
      mesh.add(m);
    }

    mesh.position.set(spot.x, y + 0.35, spot.z);
    mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.scene.add(mesh);

    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.10 }));
    glow.position.copy(mesh.position);
    this.scene.add(glow);

    const entry = {
      id, def, mesh, glow, floor: spot.floor,
      x: spot.x, z: spot.z, y, taken: false,
      baseY: mesh.position.y,
    };
    this.items.push(entry);
    this.interactables.push({
      type: 'item', itemId: id, ref: entry, floor: spot.floor, x: spot.x, z: spot.z, radius: 1.9,
      label: () => def.name,
    });
  }

  _spawnNote(id, spot) {
    const note = NOTES[id];
    if (!note) return;
    const y = FLOORS[spot.floor].y;
    const paper = box(0.22, 0.006, 0.3, new THREE.MeshStandardMaterial({ color: 0xc8c0a0, roughness: 1 }));
    paper.rotation.y = ((id.charCodeAt(5) || 0) % 7) * 0.3;
    paper.position.set(spot.x, y + 0.02, spot.z);
    this.scene.add(paper);
    const entry = { id, note, mesh: paper, floor: spot.floor, x: spot.x, z: spot.z, taken: false };
    this.items.push(entry);
    this.interactables.push({
      type: 'note', noteId: id, ref: entry, floor: spot.floor, x: spot.x, z: spot.z, radius: 1.8,
      label: () => note.title,
    });
  }

  /* ---------------------------------------------------------------- çatı */
  _roof() {
    // Dış duvar üstü korkuluk
    const railMat = this.mats.roofTile;
    for (const [x, z, w, d] of [
      [(HOUSE.x0 + HOUSE.x1) / 2, HOUSE.z0, HOUSE.x1 - HOUSE.x0, 0.3],
      [(HOUSE.x0 + HOUSE.x1) / 2, HOUSE.z1, HOUSE.x1 - HOUSE.x0, 0.3],
      [HOUSE.x0, (HOUSE.z0 + HOUSE.z1) / 2, 0.3, HOUSE.z1 - HOUSE.z0],
      [HOUSE.x1, (HOUSE.z0 + HOUSE.z1) / 2, 0.3, HOUSE.z1 - HOUSE.z0],
    ]) {
      const m = box(w, 0.5, d, railMat);
      m.position.set(x, FLOOR_H * 3 + 0.25, z);
      this.scene.add(m);
    }
    // Çatı katı tavanı (eğimli)
    const roof = new THREE.Mesh(new THREE.ConeGeometry(28, 5, 4), this.mats.roofTile);
    roof.rotation.y = Math.PI / 4;
    roof.position.set((HOUSE.x0 + HOUSE.x1) / 2, FLOOR_H * 3 + 2.6, (HOUSE.z0 + HOUSE.z1) / 2);
    roof.scale.set(1.1, 1, 0.86);
    this.scene.add(roof);
    this.roofMesh = roof;
  }

  /* ---------------------------------------------------------------- güncelle */
  update(dt, elapsed, grannyNear = 0) {
    // kapı animasyonları
    for (const d of this.doors) {
      if (Math.abs(d.angle - d.target) > 0.001) {
        const sp = 3.4 * dt;
        d.angle += Math.sign(d.target - d.angle) * Math.min(sp, Math.abs(d.target - d.angle));
        d.group.rotation.y = d.closedRot + d.angle;
      }
    }
    // ışık titremesi
    for (const l of this.lights) {
      const s = l.userData.seed;
      const fl = 0.84 + Math.sin(elapsed * (6 + s * 0.2) + s) * 0.09 + Math.sin(elapsed * 21 + s * 2) * 0.05;
      const panic = grannyNear > 0 ? 1 - grannyNear * 0.4 : 1;
      l.intensity = l.userData.base * fl * panic;
    }
    // eşya dönüşü
    for (const it of this.items) {
      if (it.taken || !it.mesh.isGroup) continue;
      it.mesh.rotation.y += dt * 0.7;
      it.mesh.position.y = it.baseY + Math.sin(elapsed * 1.6 + it.x) * 0.02;
    }
    // helikopter rotoru (kaçış tamamlanınca hızlanır)
    if (this.heliRotor) {
      const target = this.heliSpinning ? 28 : 0;
      this.heliSpin = (this.heliSpin ?? 0) + (target - (this.heliSpin ?? 0)) * Math.min(1, dt * 0.8);
      this.heliRotor.rotation.y += this.heliSpin * dt;
      if (this.heliTailRotor) this.heliTailRotor.rotation.z += this.heliSpin * 2.4 * dt;
    }
  }

  takeItem(id) {
    const it = this.items.find((i) => i.id === id && !i.taken);
    if (!it) return null;
    it.taken = true;
    this.scene.remove(it.mesh);
    if (it.glow) this.scene.remove(it.glow);
    this.interactables = this.interactables.filter((x) => !(x.type === 'item' && x.itemId === id));
    return it.def ?? it.note;
  }

  takeNote(id) {
    const it = this.items.find((i) => i.id === id && !i.taken);
    if (!it) return null;
    it.taken = true;
    this.scene.remove(it.mesh);
    this.interactables = this.interactables.filter((x) => !(x.type === 'note' && x.noteId === id));
    return it.note;
  }

  resetItems() {
    for (const it of this.items) it.taken = false;
    // Sahnede olmayanları geri ekle
    for (const it of this.items) {
      if (it.mesh.parent) continue;
      this.scene.add(it.mesh);
      if (it.glow) this.scene.add(it.glow);
    }
    this.interactables = this.interactables.filter((i) => i.type !== 'item' && i.type !== 'note');
    for (const it of this.items) {
      if (it.note) {
        this.interactables.push({
          type: 'note', noteId: it.id, ref: it, floor: it.floor, x: it.x, z: it.z, radius: 1.8,
          label: () => it.note.title,
        });
      } else {
        this.interactables.push({
          type: 'item', itemId: it.id, ref: it, floor: it.floor, x: it.x, z: it.z, radius: 1.9,
          label: () => it.def.name,
        });
      }
    }
  }

  roomName(floor, x, z) {
    return roomAt(FLOORS[floor], x, z)?.name ?? '—';
  }
}

function gShutter(m) {
  const grp = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, 0.1), m);
    slat.position.set(0, 0.2 + i * 0.34, 0);
    grp.add(slat);
  }
  return grp;
}
