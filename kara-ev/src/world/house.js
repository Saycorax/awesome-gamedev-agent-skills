/**
 * Evin 3D inşaatı: duvarlar, kapılar, pencereler, mobilyalar, ışıklar, dış dünya.
 * Geometri blueprint.js'ten okunur; burada sadece görünüm ve sahne kurulumu var.
 */

import * as THREE from 'three';
import {
  ROOMS, WALLS, WINDOWS, WINDOW, FURNITURE, ITEMS, LIGHTS, WALL_H, WALL_T,
  splitWall, wallLength, roomAt,
} from './blueprint.js';
import * as TX from './textures.js';

export const DOOR_THICK = 0.06;

function box(w, h, d, mat, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  return m;
}

function matStd(opts) {
  return new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.02, ...opts });
}

export class House {
  constructor(scene) {
    this.scene = scene;
    this.doors = [];       // { mesh, pivot, def, open, angle, target }
    this.interactables = [];
    this.hideSpots = [];
    this.itemMeshes = [];
    this.lights = [];
    this.mainLights = [];
    this.mats = {};
    this.build();
  }

  build() {
    this._materials();
    this._floors();
    this._ceilings();
    this._walls();
    this._exterior();
    this._lights();
    this._furniture();
    this._buildDoors();
    this._mainDoor();
    this._hideSpots();
    this._graveyard();
  }

  _materials() {
    this.mats.wall = matStd({ map: TX.wallpaper(1) });
    this.mats.wallDark = matStd({ map: TX.wallpaper(4, '#3e342c'), color: 0xb8b0a4 });
    this.mats.wood = matStd({ map: TX.woodGrain(6, '#6e4c2e') });
    this.mats.darkWood = matStd({ map: TX.woodGrain(7, '#4a3320') });
    this.mats.fabric = matStd({ map: TX.fabric(8, '#4a525e'), roughness: 0.95 });
    this.mats.white = matStd({ color: 0xcfd2c8, roughness: 0.55 });
    this.mats.metal = new THREE.MeshStandardMaterial({ color: 0x8a8d8f, roughness: 0.35, metalness: 0.75 });
    this.mats.black = matStd({ color: 0x141414, roughness: 0.7 });
    this.mats.glass = new THREE.MeshStandardMaterial({
      color: 0x101a24, roughness: 0.05, metalness: 0.9, transparent: true, opacity: 0.55,
    });
    this.mats.brick = matStd({ color: 0x6b4a3a, roughness: 0.95 });
    this.mats.porcelain = matStd({ color: 0xd8dcd4, roughness: 0.25 });
    this.mats.door = matStd({ map: TX.doorTexture(10) });
    this.mats.rug = matStd({ map: TX.carpet(11, '#5a3030'), roughness: 1 });
    this.mats.rug2 = matStd({ map: TX.carpet(12, '#2f3a3a'), roughness: 1 });
    this.mats.green = matStd({ color: 0x2e4a2e, roughness: 0.9 });
    this.mats.earth = matStd({ color: 0x2a2620, roughness: 1 });
    this.mats.stone = matStd({ map: TX.stoneFloor(4), roughness: 1 });
    this.mats.books = [0x5a2e22, 0x2e3a4a, 0x3a4a2e, 0x4a3a2a, 0x2a2a34, 0x5a4a32]
      .map((c) => matStd({ color: c, roughness: 0.92 }));
  }

  _floors() {
    const floorTex = {
      wood: TX.woodFloor(2, '#6b4a2f'),
      tile: TX.tileFloor(3, '#5d6660'),
      stone: TX.stoneFloor(4),
      carpet: TX.carpet(5, '#5c3232'),
    };
    for (const room of ROOMS) {
      const w = room.x1 - room.x0;
      const d = room.z1 - room.z0;
      const map = floorTex[room.floor].clone();
      map.needsUpdate = true;
      map.repeat.set(w / 2.2, d / 2.2);
      const m = matStd({ map, roughness: room.floor === 'tile' ? 0.4 : 0.9 });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(room.x0 + w / 2, 0.005, room.z0 + d / 2);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }
    // Zemin altı (dışarıdan görünen taban)
    const base = box(28, 0.4, 22, this.mats.earth, false);
    base.position.set(13, -0.21, 10);
    base.receiveShadow = true;
    this.scene.add(base);
  }

  _ceilings() {
    for (const room of ROOMS) {
      const w = room.x1 - room.x0;
      const d = room.z1 - room.z0;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), this.mats.wallDark);
      m.rotation.x = Math.PI / 2;
      m.position.set(room.x0 + w / 2, WALL_H, room.z0 + d / 2);
      this.scene.add(m);
    }
  }

  _walls() {
    const geoCache = new Map();
    for (const w of WALLS) {
      const { pieces, horizontal } = splitWall(w);
      for (const p of pieces) {
        if (p.len < 0.02) continue;
        const mat = w.outer ? this.mats.wallDark : this.mats.wall;
        let mesh;
        if (horizontal) {
          mesh = box(p.len, WALL_H, WALL_T, mat);
          mesh.position.set(p.x, WALL_H / 2, p.z);
        } else {
          mesh = box(WALL_T, WALL_H, p.len, mat);
          mesh.position.set(p.x, WALL_H / 2, p.z);
        }
        // Duvar kağıdı ölçeği parça boyuna göre.
        mesh.material = mat;
        this.scene.add(mesh);
      }
      // Kapı üstü lento (kapı yüksekliğinin üstünü kapat).
      for (const d of w.doors || []) {
        const len = 0.32;
        let mesh;
        if (horizontal) {
          const x = w.a[0] + (w.b[0] - w.a[0]) * (d.t / wallLength(w));
          mesh = box(d.w + 0.1, WALL_H - 2.2, WALL_T, w.outer ? this.mats.wallDark : this.mats.wall);
          mesh.position.set(x, 2.2 + (WALL_H - 2.2) / 2, w.a[1]);
        } else {
          const z = w.a[1] + (w.b[1] - w.a[1]) * (d.t / wallLength(w));
          mesh = box(WALL_T, WALL_H - 2.2, d.w + 0.1, w.outer ? this.mats.wallDark : this.mats.wall);
          mesh.position.set(w.a[0], 2.2 + (WALL_H - 2.2) / 2, z);
        }
        this.scene.add(mesh);
      }
    }
    // Pencereler
    for (const win of WINDOWS) this._window(win);
  }

  _window({ wall, t }) {
    const wdef = WALLS.find((w) => w.id === wall);
    if (!wdef) return;
    const len = wallLength(wdef);
    const horizontal = Math.abs(wdef.b[1] - wdef.a[1]) < 1e-6;
    const ratio = t / len;
    const cx = wdef.a[0] + (wdef.b[0] - wdef.a[0]) * ratio;
    const cz = wdef.a[1] + (wdef.b[1] - wdef.a[1]) * ratio;
    const { w, h, sill } = WINDOW;
    const frame = this.mats.darkWood;
    const group = new THREE.Group();
    group.position.set(cx, 0, cz);
    // cam
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(horizontal ? w : 0.04, h),
      this.mats.glass,
    );
    glass.position.set(0, sill + h / 2, horizontal ? 0 : 0);
    glass.rotation.y = horizontal ? 0 : Math.PI / 2;
    group.add(glass);
    // çerçeve
    const fw = horizontal ? w : 0.12;
    const fd = horizontal ? 0.12 : w;
    const top = box(fw, 0.08, fd, frame);
    top.position.set(0, sill + h, 0);
    const bottom = box(fw, 0.08, fd, frame);
    bottom.position.set(0, sill, 0);
    const left = box(horizontal ? 0.08 : fd, h, horizontal ? fd : 0.08, frame);
    left.position.set(horizontal ? -w / 2 : 0, sill + h / 2, horizontal ? 0 : -w / 2);
    const right = box(horizontal ? 0.08 : fd, h, horizontal ? fd : 0.08, frame);
    right.position.set(horizontal ? w / 2 : 0, sill + h / 2, horizontal ? 0 : w / 2);
    const bar = box(horizontal ? 0.05 : 0.05, h, horizontal ? 0.05 : 0.05, frame);
    bar.position.set(0, sill + h / 2, 0);
    group.add(top, bottom, left, right, bar);
    this.scene.add(group);
  }

  _exterior() {
    // Dış zemin: çamurlu toprak
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), matStd({ color: 0x1c1a16, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(13, -0.02, 10);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Çatı
    const roof = new THREE.Mesh(new THREE.ConeGeometry(21.5, 3.4, 4), matStd({ color: 0x241813, roughness: 1 }));
    roof.rotation.y = Math.PI / 4;
    roof.position.set(13, 4.9, 10);
    roof.castShadow = true;
    this.scene.add(roof);
    const roofBase = box(28.4, 0.3, 22.4, matStd({ color: 0x2a1c16 }), false);
    roofBase.position.set(13, 3.05, 10);
    this.scene.add(roofBase);

    // Dış duvarların dış yüzeyi (iç duvarlar zaten görünüyor, dıştan bakmayacağız).
    // Bahçe: çit
    this._fence();

    // Ağaçlar (silüet)
    const rng = (i) => Math.sin(i * 12.9898) * 43758.5453 % 1;
    const treeMat = matStd({ color: 0x0c0f0a, roughness: 1 });
    for (let i = 0; i < 26; i++) {
      const x = 13 + Math.cos(i * 2.4) * (24 + Math.abs(rng(i)) * 26);
      const z = 10 + Math.sin(i * 1.7) * (20 + Math.abs(rng(i + 7)) * 22);
      if (x > -2 && x < 28 && z > -2 && z < 22) continue;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 5 + Math.abs(rng(i + 3)) * 3, 5), treeMat);
      trunk.position.set(x, 2.5, z);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(2.2 + Math.abs(rng(i + 5)) * 1.6, 6, 6), treeMat);
      crown.position.set(x, 6.5, z);
      this.scene.add(trunk, crown);
    }

    // Gökyüzü
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(160, 32, 16),
      new THREE.MeshBasicMaterial({ map: TX.skyTexture(), side: THREE.BackSide, fog: false }),
    );
    this.scene.add(sky);
  }

  _fence() {
    const fenceMat = matStd({ map: TX.woodGrain(61, '#3a2a1c'), color: 0x8a8278 });
    const postMat = matStd({ color: 0x2e2218 });
    const makeFence = (x, z, len, horizontal) => {
      const g = new THREE.Group();
      const n = Math.floor(len / 0.5);
      for (let i = 0; i < n; i++) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.08), fenceMat);
        p.position.set(horizontal ? -len / 2 + i * 0.5 : 0, 0.58, horizontal ? 0 : -len / 2 + i * 0.5);
        p.castShadow = true;
        g.add(p);
      }
      for (const y of [0.35, 0.95]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(horizontal ? len : 0.06, 0.08, horizontal ? 0.06 : len), postMat);
        rail.position.set(0, y, 0);
        g.add(rail);
      }
      g.position.set(x, 0, z);
      this.scene.add(g);
    };
    makeFence(13, -4, 34, true);
    makeFence(13, 24, 34, true);
    makeFence(-4, 10, 28, false);
    makeFence(30, 10, 28, false);
  }

  _lights() {
    // Gece: çok zayıf genel ışık + ev içi nokta ışıkları.
    const hemi = new THREE.HemisphereLight(0x4a5a7a, 0x1a1612, 1.5);
    this.scene.add(hemi);
    this.hemi = hemi;

    // Çok zayıf genel dolgu: koridorlar tamamen kör olmasın.
    const ambient = new THREE.AmbientLight(0x6a7590, 0.35);
    this.scene.add(ambient);
    this.ambient = ambient;

    const moon = new THREE.DirectionalLight(0x9db4e8, 0.75);
    moon.position.set(-18, 26, -14);
    moon.castShadow = false;
    this.scene.add(moon);
    this.moon = moon;

    for (const L of LIGHTS) {
      const light = new THREE.PointLight(L.color, L.intensity, L.distance, 1.8);
      light.position.set(L.x, L.y, L.z);
      this.scene.add(light);
      this.lights.push(light);
      // Görünür ampul
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 8, 6),
        new THREE.MeshBasicMaterial({ color: L.color }),
      );
      bulb.position.copy(light.position);
      this.scene.add(bulb);
      // Titreşim için başlangıç değerleri
      light.userData.base = L.intensity;
      light.userData.seed = L.x * 13.1 + L.z * 7.7;
    }

    // Ana kapı dışı: soluk sokak lambası
    const street = new THREE.PointLight(0xffd9a0, 8, 14, 1.6);
    street.position.set(13.5, 4.2, 24.5);
    this.scene.add(street);
  }

  /* ----------------------------- kapılar ----------------------------- */

  _doorMesh(def, horizontal, x, z, hingeLeft) {
    const group = new THREE.Group();
    const leaf = box(def.w - 0.04, 2.18, DOOR_THICK, this.mats.door);
    leaf.position.set((def.w - 0.04) / 2, 1.09, 0);
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), this.mats.metal);
    handle.position.set(def.w - 0.16, 1.05, DOOR_THICK / 2 + 0.03);
    group.add(leaf, handle);
    // Menteşe konumu: duvar boyunca kapı merkezi - genişlik/2
    const half = def.w / 2;
    if (horizontal) {
      group.position.set(x - half, 0, z);
      group.rotation.y = hingeLeft ? 0 : Math.PI;
    } else {
      group.position.set(x, 0, z - half);
      group.rotation.y = hingeLeft ? -Math.PI / 2 : Math.PI / 2;
    }
    group.userData.closedRot = group.rotation.y;
    return group;
  }

  _buildDoors() {
    for (const w of WALLS) {
      const { openings, horizontal } = splitWall(w);
      for (const o of openings) {
        if (o.def.type !== 'door') continue;
        if (o.def.main) continue; // ana kapı ayrı kurulur
        const group = this._doorMesh(o.def, horizontal, o.x, o.z, true);
        this.scene.add(group);
        const door = {
          id: o.def.id,
          group,
          open: false,
          angle: 0,
          target: 0,
          locked: !!o.def.locked,
          lockKey: o.def.locked || null,
          x: o.x,
          z: o.z,
          w: o.def.w,
          horizontal,
        };
        this.doors.push(door);
        this.interactables.push({
          type: 'door', ref: door, x: o.x, z: o.z, radius: 1.9,
          label: () => (door.open ? 'Kapıyı kapat' : 'Kapıyı aç'),
        });
      }
    }
  }

  /** CollisionWorld'e kapalı kapı kutularını yaz. */
  registerCollisions(collision) {
    this.collision = collision;
    for (const d of this.doors) {
      const half = d.w / 2;
      collision.registerDoor(d.id, d.horizontal
        ? { x0: d.x - half, x1: d.x + half, z0: d.z - 0.08, z1: d.z + 0.08 }
        : { x0: d.x - 0.08, x1: d.x + 0.08, z0: d.z - half, z1: d.z + half });
    }
  }

  openDoor(door, instantly = false) {
    if (door.open) return;
    door.open = true;
    door.target = Math.PI / 2;
    this.collision?.setDoorOpen(door.id, true);
  }

  closeDoor(door) {
    if (!door.open) return;
    door.open = false;
    door.target = 0;
    this.collision?.setDoorOpen(door.id, false);
  }

  toggleDoor(door) {
    if (door.locked) return false;
    if (door.open) this.closeDoor(door);
    else this.openDoor(door);
    return true;
  }

  /* ----------------------------- mobilya ----------------------------- */

  _furniture() {
    for (const f of FURNITURE) {
      const g = this._furnitureMesh(f);
      if (!g) continue;
      g.position.set(f.x, 0, f.z);
      g.rotation.y = (f.rot * Math.PI) / 180;
      this.scene.add(g);
      if (f.item) this._spawnItem(f);
    }
  }

  _furnitureMesh(f) {
    const g = new THREE.Group();
    const wood = this.mats.wood;
    const dark = this.mats.darkWood;
    const fabric = this.mats.fabric;
    switch (f.type) {
      case 'bed': {
        const frame = box(f.w, 0.35, f.d, dark);
        frame.position.y = 0.24;
        const mattress = box(f.w - 0.16, 0.28, f.d - 0.16, matStd({ color: 0x9a9484, roughness: 0.95 }));
        mattress.position.y = 0.55;
        const pillow = box(f.w - 0.5, 0.14, 0.5, matStd({ color: 0xb8b2a2, roughness: 1 }));
        pillow.position.set(0, 0.72, -f.d / 2 + 0.42);
        const blanket = box(f.w - 0.1, 0.1, f.d * 0.62, matStd({ map: TX.fabric(71, '#4a3a4a'), roughness: 1 }));
        blanket.position.set(0, 0.68, f.d * 0.18);
        const head = box(f.w, 0.9, 0.1, dark);
        head.position.set(0, 0.6, -f.d / 2 - 0.02);
        g.add(frame, mattress, pillow, blanket, head);
        break;
      }
      case 'nightstand': {
        const b = box(f.w, 0.6, f.d, wood);
        b.position.y = 0.3;
        const drawer = box(f.w - 0.08, 0.18, 0.02, dark);
        drawer.position.set(0, 0.42, f.d / 2 + 0.005);
        g.add(b, drawer);
        break;
      }
      case 'wardrobe': {
        const b = box(f.w, 2.2, f.d, dark);
        b.position.y = 1.1;
        const split = box(0.02, 2.05, 0.02, this.mats.black);
        split.position.set(0, 1.1, f.d / 2 + 0.01);
        const h1 = box(0.03, 0.18, 0.03, this.mats.metal);
        h1.position.set(-0.1, 1.05, f.d / 2 + 0.04);
        const h2 = h1.clone();
        h2.position.x = 0.1;
        g.add(b, split, h1, h2);
        break;
      }
      case 'dresser': {
        const b = box(f.w, 0.95, f.d, wood);
        b.position.y = 0.48;
        for (let i = 0; i < 3; i++) {
          const dr = box(f.w - 0.1, 0.22, 0.02, dark);
          dr.position.set(0, 0.2 + i * 0.28, f.d / 2 + 0.005);
          g.add(dr);
        }
        g.add(b);
        break;
      }
      case 'rug':
      case 'rug2': {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(f.w, f.d), f.type === 'rug' ? this.mats.rug : this.mats.rug2);
        m.rotation.x = -Math.PI / 2;
        m.position.y = 0.012;
        m.receiveShadow = true;
        g.add(m);
        break;
      }
      case 'lamp': {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.06, 10), this.mats.metal);
        base.position.y = 0.03;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.45, 6), this.mats.metal);
        pole.position.y = 0.75;
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.35, 10, 1, true),
          new THREE.MeshStandardMaterial({ color: 0xe8d8b0, emissive: 0xffb060, emissiveIntensity: 0.6, side: THREE.DoubleSide }));
        shade.position.y = 1.55;
        g.add(base, pole, shade);
        break;
      }
      case 'bathtub': {
        const outer = box(f.w, 0.65, f.d, this.mats.porcelain);
        outer.position.y = 0.33;
        const inner = box(f.w - 0.2, 0.5, f.d - 0.2, this.mats.black);
        inner.position.y = 0.42;
        g.add(outer, inner);
        break;
      }
      case 'sink': {
        const b = box(f.w, 0.8, f.d, this.mats.porcelain);
        b.position.y = 0.4;
        const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 6), this.mats.metal);
        tap.position.set(0, 0.9, -f.d / 4);
        g.add(b, tap);
        break;
      }
      case 'toilet': {
        const b = box(f.w, 0.42, f.d, this.mats.porcelain);
        b.position.y = 0.21;
        const tank = box(f.w - 0.1, 0.45, 0.2, this.mats.porcelain);
        tank.position.set(0, 0.62, -f.d / 2 + 0.1);
        g.add(b, tank);
        break;
      }
      case 'mirror': {
        const frame = box(f.w, 1.4, 0.06, dark);
        frame.position.y = 1.6;
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(f.w - 0.1, 1.3), this.mats.glass);
        glass.position.set(0, 1.6, 0.04);
        g.add(frame, glass);
        break;
      }
      case 'shelf':
      case 'bookshelf': {
        const h = f.type === 'bookshelf' ? 2.1 : 1.9;
        const back = box(f.w, h, 0.06, dark);
        back.position.set(0, h / 2, -f.d / 2 + 0.03);
        g.add(back);
        const n = 4;
        for (let i = 0; i < n; i++) {
          const shelf = box(f.w, 0.05, f.d, wood);
          shelf.position.set(0, 0.25 + i * (h - 0.4) / (n - 1), 0);
          g.add(shelf);
          // kitaplar: paylaşılan malzemelerle seyrek sıra
          let x = -f.w / 2 + 0.1;
          let k = 0;
          while (x < f.w / 2 - 0.1) {
            const bw = 0.1 + Math.abs(Math.sin(x * 31 + i * 7)) * 0.05;
            const bh = 0.26 + Math.abs(Math.cos(x * 17 + i)) * 0.1;
            const book = box(bw, bh, f.d - 0.14, this.mats.books[k++ % this.mats.books.length]);
            book.position.set(x + bw / 2, 0.25 + (h - 0.4) / (n - 1) * i + bh / 2 + 0.03, 0);
            g.add(book);
            x += bw + 0.09;
          }
        }
        const sideL = box(0.06, h, f.d, dark);
        sideL.position.set(-f.w / 2 + 0.03, h / 2, 0);
        const sideR = sideL.clone();
        sideR.position.x = f.w / 2 - 0.03;
        g.add(sideL, sideR);
        break;
      }
      case 'crates': {
        const c = box(f.w, 0.85, f.d, wood);
        c.position.y = 0.42;
        const top = box(f.w + 0.06, 0.06, f.d + 0.06, dark);
        top.position.y = 0.88;
        g.add(c, top);
        break;
      }
      case 'table': {
        const top = box(f.w, 0.08, f.d, wood);
        top.position.y = 0.74;
        g.add(top);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const leg = box(0.07, 0.74, 0.07, dark);
          leg.position.set(sx * (f.w / 2 - 0.1), 0.37, sz * (f.d / 2 - 0.1));
          g.add(leg);
        }
        break;
      }
      case 'desk': {
        const top = box(f.w, 0.07, f.d, wood);
        top.position.y = 0.78;
        g.add(top);
        const drawer = box(f.w * 0.4, 0.5, f.d - 0.1, dark);
        drawer.position.set(f.w * 0.25, 0.5, 0);
        g.add(drawer);
        const leg = box(0.07, 0.78, 0.07, dark);
        leg.position.set(-f.w / 2 + 0.1, 0.39, 0);
        g.add(leg);
        const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.2, 8), matStd({ color: 0x2e4a2e, emissive: 0x1a301a, emissiveIntensity: 0.4 }));
        lampShade.position.set(-0.35, 1.05, -0.1);
        g.add(lampShade);
        break;
      }
      case 'chair': {
        const seat = box(f.w, 0.06, f.d, dark);
        seat.position.y = 0.44;
        const back = box(f.w, 0.5, 0.05, dark);
        back.position.set(0, 0.7, -f.d / 2 + 0.03);
        g.add(seat, back);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const leg = box(0.04, 0.44, 0.04, wood);
          leg.position.set(sx * (f.w / 2 - 0.05), 0.22, sz * (f.d / 2 - 0.05));
          g.add(leg);
        }
        break;
      }
      case 'globus': {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.06, 8), dark);
        base.position.y = 0.03;
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 5), this.mats.metal);
        arm.position.y = 0.35;
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8),
          matStd({ color: 0x2b4a5a, roughness: 0.6 }));
        globe.position.y = 0.72;
        g.add(base, arm, globe);
        break;
      }
      case 'counter': {
        const body = box(f.w, 0.88, f.d, dark);
        body.position.y = 0.44;
        const top = box(f.w + 0.05, 0.06, f.d + 0.04, matStd({ color: 0x7d7f78, roughness: 0.5 }));
        top.position.y = 0.91;
        g.add(body, top);
        break;
      }
      case 'fridge': {
        const b = box(f.w, 1.9, f.d, matStd({ color: 0xb8bcb4, roughness: 0.4, metalness: 0.3 }));
        b.position.y = 0.95;
        const handle = box(0.04, 0.7, 0.04, this.mats.metal);
        handle.position.set(f.w / 2 - 0.08, 1.2, f.d / 2 + 0.03);
        g.add(b, handle);
        break;
      }
      case 'console': {
        const top = box(f.w, 0.06, f.d, wood);
        top.position.y = 0.82;
        const body = box(f.w, 0.25, f.d, dark);
        body.position.y = 0.65;
        g.add(top, body);
        for (const [sx] of [[-1], [1]]) {
          const leg = box(0.05, 0.55, 0.05, dark);
          leg.position.set(sx * (f.w / 2 - 0.08), 0.28, 0);
          g.add(leg);
        }
        break;
      }
      case 'painting': {
        const frame = box(f.w, 0.8, 0.05, dark);
        frame.position.y = 1.85;
        const art = new THREE.Mesh(new THREE.PlaneGeometry(f.w - 0.12, 0.68),
          new THREE.MeshStandardMaterial({ map: TX.painting(13), roughness: 0.9 }));
        art.position.set(0, 1.85, 0.03);
        g.add(frame, art);
        break;
      }
      case 'plant': {
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.38, 8), this.mats.brick);
        pot.position.y = 0.19;
        const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), this.mats.green);
        leaves.position.y = 0.75;
        leaves.scale.set(1, 1.4, 1);
        g.add(pot, leaves);
        break;
      }
      case 'sofa': {
        const base = box(f.w, 0.35, f.d, fabric);
        base.position.y = 0.28;
        const seat = box(f.w - 0.2, 0.22, f.d - 0.25, matStd({ map: TX.fabric(81, '#565e6a'), roughness: 1 }));
        seat.position.set(0, 0.55, 0.06);
        const back = box(f.w, 0.65, 0.22, fabric);
        back.position.set(0, 0.7, -f.d / 2 + 0.12);
        const armL = box(0.18, 0.5, f.d, fabric);
        armL.position.set(-f.w / 2 + 0.09, 0.5, 0);
        const armR = armL.clone();
        armR.position.x = f.w / 2 - 0.09;
        g.add(base, seat, back, armL, armR);
        break;
      }
      case 'tv': {
        const stand = box(f.w, 0.5, f.d, dark);
        stand.position.y = 0.25;
        const screen = box(f.w - 0.2, 0.85, 0.06, this.mats.black);
        screen.position.set(0, 1.05, 0);
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(f.w - 0.28, 0.75),
          new THREE.MeshBasicMaterial({ color: 0x1a2430 }));
        glow.position.set(0, 1.05, 0.04);
        g.add(stand, screen, glow);
        break;
      }
      case 'coffeeTable': {
        const top = box(f.w, 0.06, f.d, wood);
        top.position.y = 0.46;
        g.add(top);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const leg = box(0.06, 0.46, 0.06, dark);
          leg.position.set(sx * (f.w / 2 - 0.08), 0.23, sz * (f.d / 2 - 0.08));
          g.add(leg);
        }
        break;
      }
      case 'fireplace': {
        const surround = box(f.w, 1.4, f.d, this.mats.brick);
        surround.position.y = 0.7;
        const hole = box(f.w - 0.6, 0.8, f.d + 0.1, this.mats.black);
        hole.position.set(0, 0.5, 0.02);
        const ember = new THREE.Mesh(new THREE.PlaneGeometry(f.w - 0.7, 0.35),
          new THREE.MeshBasicMaterial({ color: 0xff5a1a }));
        ember.position.set(0, 0.3, f.d / 2 + 0.01);
        const mantle = box(f.w + 0.2, 0.12, f.d + 0.14, dark);
        mantle.position.y = 1.5;
        g.add(surround, hole, ember, mantle);
        break;
      }
      case 'workbench': {
        const top = box(f.w, 0.1, f.d, wood);
        top.position.y = 0.9;
        g.add(top);
        const shelf = box(f.w, 0.05, f.d, dark);
        shelf.position.y = 0.4;
        g.add(shelf);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const leg = box(0.08, 0.9, 0.08, dark);
          leg.position.set(sx * (f.w / 2 - 0.1), 0.45, sz * (f.d / 2 - 0.1));
          g.add(leg);
        }
        // Aletler
        const saw = box(0.5, 0.02, 0.12, this.mats.metal);
        saw.position.set(-0.4, 0.96, 0.1);
        saw.rotation.y = 0.3;
        g.add(saw);
        break;
      }
      case 'shoeRack': {
        const b = box(f.w, 0.5, f.d, dark);
        b.position.y = 0.25;
        g.add(b);
        for (let i = 0; i < 3; i++) {
          const shoe = box(0.16, 0.1, 0.3, matStd({ color: 0x241a14 }));
          shoe.position.set(-f.w / 2 + 0.3 + i * 0.35, 0.05, 0.05);
          g.add(shoe);
        }
        break;
      }
      case 'coatRack': {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.8, 6), dark);
        pole.position.y = 0.9;
        const arm1 = box(0.7, 0.04, 0.04, dark);
        arm1.position.y = 1.65;
        arm1.rotation.z = 0.2;
        const coat = box(0.42, 0.9, 0.2, matStd({ color: 0x2a2a34, roughness: 1 }));
        coat.position.set(0.22, 1.15, 0);
        g.add(pole, arm1, coat);
        break;
      }
      default:
        return null;
    }
    return g;
  }

  _spawnItem(f) {
    const def = ITEMS[f.item];
    if (!def) return;
    const y = this._itemHeight(f.type);
    let mesh;
    if (def.kind === 'key' || def.kind === 'smallkey') {
      mesh = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12), this.mats.metal);
      const shaft = box(0.11, 0.014, 0.02, this.mats.metal);
      shaft.position.x = 0.09;
      const bit1 = box(0.03, 0.014, 0.04, this.mats.metal);
      bit1.position.set(0.14, 0, 0.02);
      const bit2 = box(0.02, 0.014, 0.03, this.mats.metal);
      bit2.position.set(0.11, 0, 0.03);
      const paint = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.014, 6, 12),
        new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.5, emissive: def.color, emissiveIntensity: 0.25 }));
      mesh.add(ring, shaft, bit1, bit2, paint);
      mesh.scale.setScalar(1.6);
    } else if (def.kind === 'note') {
      mesh = new THREE.Group();
      const paper = box(0.16, 0.004, 0.22, matStd({ color: 0xd8d0b0, roughness: 1 }));
      paper.rotation.y = 0.4;
      mesh.add(paper);
    } else if (def.kind === 'battery') {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.09, 8),
        new THREE.MeshStandardMaterial({ color: 0x2a6a2a, roughness: 0.4, metalness: 0.3, emissive: 0x113311 }));
      mesh.rotation.z = Math.PI / 2;
    } else if (f.item === 'flashlight') {
      mesh = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.22, 8),
        new THREE.MeshStandardMaterial({ color: 0x4a4a2a, roughness: 0.5, metalness: 0.5 }));
      body.rotation.z = Math.PI / 2;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.07, 8),
        new THREE.MeshStandardMaterial({ color: 0xd8d8b0, emissive: 0x554411 }));
      head.rotation.z = Math.PI / 2;
      head.position.x = 0.14;
      mesh.add(body, head);
    } else {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.12),
        new THREE.MeshStandardMaterial({ color: def.color || 0x888888 }));
    }
    mesh.position.set(f.x, y + 0.05, f.z);
    mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.scene.add(mesh);
    // Görünürlük için hafif parıltı halkası
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshBasicMaterial({ color: def.color || 0xffe0a0, transparent: true, opacity: 0.12 }));
    glow.position.copy(mesh.position);
    this.scene.add(glow);
    this.itemMeshes.push({ mesh, glow, itemId: f.item, def, baseY: mesh.position.y, taken: false });
    this.interactables.push({
      type: 'item', itemId: f.item, ref: mesh, x: f.x, z: f.z, radius: 1.7,
      label: () => def.name,
    });
  }

  _itemHeight(type) {
    const map = {
      desk: 0.82, counter: 0.94, table: 0.78, nightstand: 0.62, console: 0.84,
      workbench: 0.92, coffeeTable: 0.48, shoeRack: 0.55, shelf: 1.9,
    };
    return map[type] ?? 0.7;
  }

  /* ----------------------------- ana kapı ----------------------------- */

  _mainDoor() {
    // Ana kapı güney dış duvarda, x=13.5, z=20.  Kanat 1.66 x 2.36.
    const g = new THREE.Group();
    const leafMat = matStd({ map: TX.doorTexture(31), color: 0x8a7a6a });
    const door = box(1.66, 2.36, 0.1, leafMat);
    door.position.y = 1.18;
    // çapraz tahta kaplama (eski ev kapısı hissi)
    for (const y of [0.45, 1.18, 1.9]) {
      const plank = box(1.6, 0.06, 0.02, this.mats.darkWood);
      plank.position.set(0, y, 0.06);
      g.add(plank);
    }
    g.add(door);
    // Üç kilit: renkli kilit göbekleri
    const lockDefs = [
      { x: -0.45, y: 1.45, c: 0xd63b3b, id: 'lock_red' },
      { x: 0.45, y: 1.45, c: 0x3b6fd6, id: 'lock_blue' },
      { x: 0, y: 1.0, c: 0xd9b23a, id: 'lock_gold' },
    ];
    this.locks = [];
    for (const l of lockDefs) {
      const plate = box(0.16, 0.24, 0.03, this.mats.metal);
      plate.position.set(l.x, l.y, -0.06);
      const keyhole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 8),
        new THREE.MeshStandardMaterial({ color: l.c, emissive: l.c, emissiveIntensity: 0.9 }));
      keyhole.rotation.x = Math.PI / 2;
      keyhole.position.set(l.x, l.y, -0.085);
      g.add(plate, keyhole);
      this.locks.push({ ...l, unlocked: false, mesh: keyhole });
    }
    // Kilit zinciri: kapı kapalıyken görünen demir çubuk
    const chain = box(1.6, 0.05, 0.05, this.mats.metal);
    chain.position.set(0, 1.25, -0.03);
    g.add(chain);
    this.mainDoorChain = chain;

    // Menteşe sol kenarda: kapı -0.85..+0.85 aralığında salınır.
    g.children.forEach((c) => { c.position.x += 0.85; });
    g.position.set(13.5 - 0.85, 0, 20);
    g.rotation.y = Math.PI;
    this.scene.add(g);
    this.mainDoor = {
      group: g, x: 13.5, z: 20, w: 1.7,
      open: false, target: 0, angle: 0,
    };
    this.interactables.push({
      type: 'maindoor', ref: this.mainDoor, x: 13.5, z: 19.1, radius: 2.8,
      label: () => 'Ana kapı (3 kilit)',
    });
    // Kapı dışına ışık huzmesi (kaçış noktası hissi)
    const glow = new THREE.PointLight(0xff9a4a, 4, 9, 1.5);
    glow.position.set(13.5, 2.3, 21.4);
    this.scene.add(glow);
  }

  unlockLock(id) {
    const l = this.locks.find((x) => x.id === id);
    if (!l) return false;
    l.unlocked = true;
    l.mesh.material.color.setHex(0x2a3a2a);
    l.mesh.material.emissive.setHex(0x2a3a2a);
    l.mesh.material.emissiveIntensity = 0.2;
    return true;
  }

  allLocksOpen() {
    return this.locks.every((l) => l.unlocked);
  }

  /* --------------------------- saklanma yerleri --------------------------- */

  _hideSpots() {
    const defs = [];
    for (const f of FURNITURE) {
      if (!f.hide) continue;
      defs.push({ id: f.hide, name: f.hideName, x: f.x, z: f.z, rot: f.rot || 0, type: f.type });
    }
    // Banyo küvetinin içi
    defs.push({ id: 'tub_bath', name: 'Küvet', x: 10.1, z: 1.0, rot: 90, type: 'bathtub' });
    for (const d of defs) {
      const marker = new THREE.Mesh(
        new THREE.RingGeometry(0.3, 0.42, 24),
        new THREE.MeshBasicMaterial({ color: 0x88ff88, transparent: true, opacity: 0.0, side: THREE.DoubleSide }),
      );
      marker.rotation.x = -Math.PI / 2;
      marker.position.set(d.x, 0.03, d.z);
      this.scene.add(marker);
      const spot = { ...d, marker };
      this.hideSpots.push(spot);
      this.interactables.push({
        type: 'hide', ref: spot, x: d.x, z: d.z, radius: 1.6,
        label: () => `${d.name} içine saklan`,
      });
    }
  }

  /* --------------------------- dışarıdaki mezar --------------------------- */

  _graveyard() {
    const g = new THREE.Group();
    const stoneMat = matStd({ color: 0x4a4a46, roughness: 1 });
    for (let i = 0; i < 5; i++) {
      const s = box(0.7, 0.9, 0.12, stoneMat);
      s.position.set(-6 + i * 1.3, 0.45, 6 + Math.sin(i) * 0.6);
      s.rotation.z = (Math.sin(i * 3) * 0.08);
      g.add(s);
    }
    const cross = box(0.12, 1.4, 0.12, matStd({ color: 0x2a2a26 }));
    cross.position.set(-2, 0.7, 8);
    const arm = box(0.7, 0.12, 0.12, matStd({ color: 0x2a2a26 }));
    arm.position.set(-2, 1.0, 8);
    g.add(cross, arm);
    this.scene.add(g);
  }

  /* ---------------------------- güncelleme ---------------------------- */

  update(dt, elapsed, grannyNear = 0) {
    // Kapı animasyonu
    for (const d of this.doors) {
      if (Math.abs(d.angle - d.target) > 0.001) {
        const speed = 3.2 * dt;
        d.angle += Math.sign(d.target - d.angle) * Math.min(speed, Math.abs(d.target - d.angle));
        d.group.rotation.y = d.group.userData.closedRot + d.angle;
      }
    }
    if (Math.abs(this.mainDoor.angle - this.mainDoor.target) > 0.001) {
      const speed = 2.2 * dt;
      this.mainDoor.angle += Math.sign(this.mainDoor.target - this.mainDoor.angle)
        * Math.min(speed, Math.abs(this.mainDoor.target - this.mainDoor.angle));
      this.mainDoor.group.rotation.y = Math.PI - this.mainDoor.angle;
    }
    // Işık titreşimi: ampuller ve korku nabzı
    for (const l of this.lights) {
      const s = l.userData.seed;
      const flicker = 0.82 + Math.sin(elapsed * (7 + s * 0.3) + s) * 0.1 + Math.sin(elapsed * 23.7 + s * 2) * 0.06;
      const panic = grannyNear > 0 ? 1 - grannyNear * 0.45 : 1;
      l.intensity = l.userData.base * flicker * panic;
    }
    // Eşyalar: hafif dönme ve nefes gibi parıltı
    for (const it of this.itemMeshes) {
      if (it.taken) continue;
      it.mesh.rotation.y += dt * 0.8;
      it.mesh.position.y = it.baseY + Math.sin(elapsed * 1.7) * 0.02;
      it.glow.material.opacity = 0.08 + Math.sin(elapsed * 2.3) * 0.04;
    }
    // Saklanma noktaları, sadece yakınken görünür ipucu
    for (const h of this.hideSpots) {
      h.marker.material.opacity = Math.max(0, 0.22 + Math.sin(elapsed * 2) * 0.08);
    }
  }

  /** Yeniden başlatmada tüm eşyaları yerine koyar. */
  resetItems() {
    for (const it of this.itemMeshes) {
      if (!it.taken) continue;
      it.taken = false;
      this.scene.add(it.mesh);
      this.scene.add(it.glow);
    }
    // etkileşim listesini yeniden kur
    this.interactables = this.interactables.filter((i) => i.type !== 'item');
    for (const it of this.itemMeshes) {
      if (it.taken) continue;
      this.interactables.push({
        type: 'item', itemId: it.itemId, ref: it.mesh, x: it.mesh.position.x, z: it.mesh.position.z,
        radius: 1.7, label: () => it.def.name,
      });
    }
  }

  removeItem(itemId) {
    const it = this.itemMeshes.find((i) => i.itemId === itemId && !i.taken);
    if (!it) return null;
    it.taken = true;
    this.scene.remove(it.mesh);
    this.scene.remove(it.glow);
    const idx = this.interactables.findIndex((i) => i.type === 'item' && i.itemId === itemId);
    if (idx >= 0) this.interactables.splice(idx, 1);
    return it.def;
  }

  getRoomName(x, z) {
    return roomAt(x, z)?.name ?? 'Dışarısı';
  }
}
