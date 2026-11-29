import * as THREE from 'three';
import { makeRng, rand, pick, TAU } from '../core/utils.js';

/*
  Procedural Vice City.
  A grid of city blocks (120x120m) separated by 22m roads.
  Blocks near the water are shorter / low-rise; the centre is a neon skyline.
  Everything is merged geometry per material family => very few draw calls.
*/

export const BLOCK = 120;
export const ROAD = 24;
export const CELL = BLOCK + ROAD; // 144
export const GRID = 7;            // 7x7 blocks
export const CITY_HALF = (GRID * CELL) / 2;
export const WATER_Y = -2.2;

const NEON_COLORS = [0xff2d95, 0x22e6ff, 0xffd166, 0xb967ff, 0x35ffb0, 0xff6f61];

export class City {
  constructor(scene, rngSeed = 20250401) {
    this.scene = scene;
    this.rng = makeRng(rngSeed);
    this.colliders = [];      // {minX,maxX,minZ,maxZ,h}
    this.buildings = [];      // {x,z,w,d,h,cx,cz}
    this.palmSpots = [];
    this.streetLamps = [];
    this.neonSigns = [];
    this.parkingSpots = [];   // spawn points for parked cars
    this.waterAreas = [];
    this.group = new THREE.Group();
    this.group.name = 'city';
    scene.add(this.group);
    this._mats();
    this._buildGround();
    this._buildBlocks();
    this._buildPalms();
    this._buildStreetLights();
    this._buildBeachfront();
    this._buildLandmarks();
  }

  _mats() {
    const M = THREE.MeshStandardMaterial;
    this.mat = {
      road: new M({ color: 0x1b1725, roughness: 0.72, metalness: 0.12 }),
      sidewalk: new M({ color: 0x3b3450, roughness: 0.9 }),
      line: new THREE.MeshBasicMaterial({ color: 0xffe9a8, toneMapped: false }),
      lineDim: new THREE.MeshBasicMaterial({ color: 0x6a5f7a }),
      bldg: [
        new M({ color: 0x2b2440, roughness: 0.62, metalness: 0.25, flatShading: true }),
        new M({ color: 0x3a2d4e, roughness: 0.7, metalness: 0.18, flatShading: true }),
        new M({ color: 0x241d38, roughness: 0.55, metalness: 0.35, flatShading: true }),
        new M({ color: 0x453454, roughness: 0.75, metalness: 0.1, flatShading: true }),
        new M({ color: 0x1e2a3d, roughness: 0.5, metalness: 0.4, flatShading: true }),
      ],
      glass: new M({ color: 0x6fd9ff, emissive: 0x2a7fa8, emissiveIntensity: 0.7, roughness: 0.15, metalness: 0.9, transparent: true, opacity: 0.55 }),
      windowLit: new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }),
      windowLitCyan: new THREE.MeshBasicMaterial({ color: 0x9df0ff, toneMapped: false }),
      trim: new M({ color: 0x14101f, roughness: 0.9 }),
      palmTrunk: new M({ color: 0x4b3728, roughness: 0.95, flatShading: true }),
      palmLeaf: new M({ color: 0x2f7a4a, roughness: 0.85, side: THREE.DoubleSide, flatShading: true }),
      sand: new M({ color: 0xd9b78a, roughness: 1 }),
      water: new M({ color: 0x0b3f6b, roughness: 0.12, metalness: 0.85, transparent: true, opacity: 0.94 }),
      concrete: new M({ color: 0x554a63, roughness: 0.85 }),
      gold: new M({ color: 0xffcf5c, emissive: 0xff9d2d, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.8 }),
      neon: NEON_COLORS.map((c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false })),
      neonHalo: NEON_COLORS.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.16, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending })),
      grass: new M({ color: 0x235c3d, roughness: 1 }),
      roof: new M({ color: 0x1a1528, roughness: 0.95 }),
    };
  }

  // ------------------------------------------------------------------ ground
  _buildGround() {
    const span = GRID * CELL + 160;

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(span, span, 1, 1), this.mat.road);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = true;
    this.group.add(ground);

    // sidewalk plates on every block, merged
    const plates = [];
    const h = 0.22;
    for (let i = 0; i < GRID; i++) {
      for (let j = 0; j < GRID; j++) {
        const cx = -CITY_HALF + i * CELL + CELL / 2;
        const cz = -CITY_HALF + j * CELL + CELL / 2;
        const g = new THREE.BoxGeometry(BLOCK, h, BLOCK);
        g.translate(cx, h / 2, cz);
        plates.push(g);
      }
    }
    const plateMesh = new THREE.Mesh(mergeGeos(plates), this.mat.sidewalk);
    plateMesh.receiveShadow = true;
    this.group.add(plateMesh);

    // lane markings – dashed centre lines on both axes
    const dashGeo = [];
    for (let i = 0; i <= GRID; i++) {
      const p = -CITY_HALF + i * CELL - ROAD / 2 + ROAD / 2; // road centre
      const axisPos = -CITY_HALF + i * CELL;
      if (i > GRID) continue;
      // vertical roads
      if (i > 0) {
        for (let d = -CITY_HALF; d < CITY_HALF; d += 12) {
          const g = new THREE.BoxGeometry(0.35, 0.02, 5);
          g.translate(axisPos, 0.03, d + 6);
          dashGeo.push(g);
        }
      }
    }
    for (let j = 0; j <= GRID; j++) {
      const zPos = -CITY_HALF + j * CELL;
      if (j > 0) {
        for (let d = -CITY_HALF; d < CITY_HALF; d += 12) {
          const g = new THREE.BoxGeometry(5, 0.02, 0.35);
          g.translate(d + 6, 0.03, zPos);
          dashGeo.push(g);
        }
      }
    }
    const dashes = new THREE.Mesh(mergeGeos(dashGeo), this.mat.lineDim);
    this.group.add(dashes);
  }

  // ------------------------------------------------------------------ blocks
  _buildBlocks() {
    const bldgGeos = this.mat.bldg.map(() => []);
    const winGeos = [];
    const winCyanGeos = [];
    const neonGeos = this.mat.neon.map(() => []);
    const haloGeos = this.mat.neonHalo.map(() => []);
    const roofGeos = [];
    const poolGeos = [];
    const grassGeos = [];

    for (let i = 0; i < GRID; i++) {
      for (let j = 0; j < GRID; j++) {
        const blockCX = -CITY_HALF + i * CELL + CELL / 2;
        const blockCZ = -CITY_HALF + j * CELL + CELL / 2;
        const distFromEdge = Math.min(i, j, GRID - 1 - i, GRID - 1 - j);
        const distFromCentre = Math.hypot(i - 3, j - 3);

        // downtown: tall towers; edge blocks: low-rise
        let maxH = 20 + distFromEdge * 26 + (4 - Math.min(distFromCentre, 4)) * 26;
        maxH = Math.min(maxH, 150);
        const lots = this.rng() < 0.25 ? 1 : this.rng() < 0.6 ? 2 : 4;

        if (lots === 1) {
          this._tower(blockCX, blockCZ, BLOCK * 0.62, maxH * rand(0.8, 1.25), bldgGeos, winGeos, winCyanGeos, neonGeos, haloGeos, roofGeos);
        } else if (lots === 2) {
          const off = BLOCK * 0.25;
          const dir = this.rng() < 0.5 ? 'x' : 'z';
          for (let s = -1; s <= 1; s += 2) {
            const ox = dir === 'x' ? s * off : 0;
            const oz = dir === 'z' ? s * off : 0;
            this._tower(blockCX + ox, blockCZ + oz, BLOCK * 0.4, maxH * rand(0.55, 1.0), bldgGeos, winGeos, winCyanGeos, neonGeos, haloGeos, roofGeos);
          }
          // small garden or parking between
          if (this.rng() < 0.5) {
            const g = new THREE.BoxGeometry(BLOCK * 0.3, 0.12, BLOCK * 0.34);
            g.translate(blockCX, 0.28, blockCZ);
            grassGeos.push(g);
          }
        } else {
          const off = BLOCK * 0.26;
          for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
              this._tower(blockCX + sx * off, blockCZ + sz * off, BLOCK * 0.3, maxH * rand(0.42, 0.85), bldgGeos, winGeos, winCyanGeos, neonGeos, haloGeos, roofGeos);
            }
          }
        }

        // rooftop pools on some low downtown blocks (very Vice City)
        if (distFromEdge <= 2 && this.rng() < 0.16) {
          const px = blockCX + rand(-20, 20);
          const pz = blockCZ + rand(-20, 20);
          const g = new THREE.BoxGeometry(11, 0.3, 6);
          g.translate(px, 0.5, pz);
          poolGeos.push(g);
        }
      }
    }

    // commit merged meshes
    bldgGeos.forEach((list, idx) => {
      if (!list.length) return;
      const mesh = new THREE.Mesh(mergeGeos(list), this.mat.bldg[idx]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    });
    if (winGeos.length) {
      const m = new THREE.Mesh(mergeGeos(winGeos), this.mat.windowLit);
      this.group.add(m);
    }
    if (winCyanGeos.length) {
      this.group.add(new THREE.Mesh(mergeGeos(winCyanGeos), this.mat.windowLitCyan));
    }
    neonGeos.forEach((list, idx) => {
      if (!list.length) return;
      this.group.add(new THREE.Mesh(mergeGeos(list), this.mat.neon[idx]));
    });
    haloGeos.forEach((list, idx) => {
      if (!list.length) return;
      this.group.add(new THREE.Mesh(mergeGeos(list), this.mat.neonHalo[idx]));
    });
    if (roofGeos.length) this.group.add(new THREE.Mesh(mergeGeos(roofGeos), this.mat.roof));
    if (poolGeos.length) this.group.add(new THREE.Mesh(mergeGeos(poolGeos), this.mat.water));
    if (grassGeos.length) this.group.add(new THREE.Mesh(mergeGeos(grassGeos), this.mat.grass));
  }

  _tower(cx, cz, footprint, height, bldgGeos, winGeos, winCyanGeos, neonGeos, haloGeos, roofGeos) {
    const w = footprint * rand(0.75, 1.0);
    const d = footprint * rand(0.75, 1.0);
    const h = Math.max(9, height);
    const styleIdx = Math.floor(this.rng() * this.mat.bldg.length);

    // main volume (base sits on the sidewalk slab)
    let geo = new THREE.BoxGeometry(w, h, d);
    geo.translate(cx, h / 2 + 0.2, cz);
    bldgGeos[styleIdx].push(geo);

    // setbacks for tall towers
    if (h > 55 && this.rng() < 0.7) {
      const w2 = w * rand(0.55, 0.8), d2 = d * rand(0.55, 0.8);
      const h2 = h * rand(0.18, 0.42);
      const g2 = new THREE.BoxGeometry(w2, h2, d2);
      g2.translate(cx, h + 0.2 + h2 / 2, cz);
      bldgGeos[(styleIdx + 1) % this.mat.bldg.length].push(g2);
      if (this.rng() < 0.5) {
        const spire = new THREE.CylinderGeometry(0.5, 0.9, rand(8, 26), 6);
        spire.translate(cx, h + 0.2 + h2 + 13, cz);
        neonGeos[0].push(spire);
      }
    }

    // roof cap
    if (h > 30) {
      const rg = new THREE.BoxGeometry(w * 1.02, 1.6, d * 1.02);
      rg.translate(cx, h + 0.2, cz);
      roofGeos.push(rg);
    }

    this.colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, h });
    this.buildings.push({ x: cx, z: cz, w, d, h, cx, cz });

    // --- windows: three vertical bands of emissive quads on two faces
    const bands = Math.min(9, Math.max(2, Math.floor(h / 7)));
    for (let b = 0; b < bands; b++) {
      const y = 3.5 + b * (h - 5) / bands;
      if (y > h - 1.5) break;
      const lit = this.rng() < 0.55;
      const target = lit ? winGeos : winCyanGeos;
      if (!lit && this.rng() < 0.4) continue;
      const bw = w * rand(0.24, 0.3);
      const bh = rand(0.7, 1.5);
      const offs = [-w * 0.28, 0, w * 0.28];
      for (const off of offs) {
        const g = new THREE.PlaneGeometry(bw, bh);
        g.rotateY(0);
        g.translate(cx + off, y, cz + d / 2 + 0.06);
        target.push(g);
        const g2 = new THREE.PlaneGeometry(bw, bh);
        g2.rotateY(Math.PI / 2);
        g2.translate(cx + w / 2 + 0.06, y, cz + off * (d / w));
        target.push(g2);
      }
    }

    // --- neon: vertical strip on the corner + halo
    if (this.rng() < 0.72) {
      const ci = Math.floor(this.rng() * this.mat.neon.length);
      const stripH = h * rand(0.55, 0.95);
      const g = new THREE.BoxGeometry(0.25, stripH, 0.25);
      g.translate(cx + w / 2 - 0.4, stripH / 2 + 1.5, cz + d / 2 - 0.4);
      neonGeos[ci].push(g);
      const halo = new THREE.BoxGeometry(1.5, stripH * 1.02, 1.5);
      halo.translate(cx + w / 2 - 0.4, stripH / 2 + 1.5, cz + d / 2 - 0.4);
      haloGeos[ci].push(halo);
      this.neonSigns.push({ x: cx + w / 2, z: cz + d / 2, color: NEON_COLORS[ci] });
    }
    // horizontal crown light (downtown towers)
    if (h > 60 && this.rng() < 0.8) {
      const ci = Math.floor(this.rng() * this.mat.neon.length);
      const g = new THREE.BoxGeometry(w * 1.04, 0.4, d * 1.04);
      g.translate(cx, h + 1.0, cz);
      neonGeos[ci].push(g);
      const halo = new THREE.BoxGeometry(w * 1.16, 3.2, d * 1.16);
      halo.translate(cx, h + 1.0, cz);
      haloGeos[ci].push(halo);
    }

    // tiny shopfronts at street level
    if (this.rng() < 0.5) {
      const ci = Math.floor(this.rng() * this.mat.neon.length);
      const g = new THREE.PlaneGeometry(Math.min(w * 0.8, 26), 2.2);
      g.translate(cx, 2.0, cz + d / 2 + 0.08);
      neonGeos[ci].push(g);
    }
  }

  // ------------------------------------------------------------------ palms
  _buildPalms() {
    const trunkGeos = [];
    const leafGeos = [];
    const spots = [];

    // along the beachfront (south edge, z > CITY_HALF*0.55)
    for (let x = -CITY_HALF + 10; x < CITY_HALF; x += rand(16, 26)) {
      spots.push({ x, z: CITY_HALF + rand(26, 52) });
    }
    // boulevards: palms at every block corner
    for (let i = 0; i <= GRID; i++) {
      for (let j = 0; j <= GRID; j++) {
        if (this.rng() < 0.45) continue;
        const x = -CITY_HALF + i * CELL;
        const z = -CITY_HALF + j * CELL;
        spots.push({ x: x + pick([-17, 17]), z: z + pick([-17, 17]), small: true });
      }
    }

    for (const s of spots) {
      const h = s.small ? rand(8, 12) : rand(11, 17);
      const lean = rand(-0.12, 0.12);
      const segs = 5;
      for (let k = 0; k < segs; k++) {
        const r0 = 0.55 - k * 0.08;
        const seg = new THREE.CylinderGeometry(r0 * 0.9, r0, h / segs, 6);
        seg.translate((lean * h * (k / segs)), (h / segs) * (k + 0.5) + 0.2, 0);
        trunkGeos.push(seg);
      }
      const topY = h + 0.2;
      const topX = lean * h;
      const fronds = 8;
      for (let f = 0; f < fronds; f++) {
        const ang = (f / fronds) * TAU + rand(-0.15, 0.15);
        const len = rand(4, 5.6);
        const leaf = new THREE.BoxGeometry(len, 0.14, 1.5);
        leaf.translate(len / 2, 0, 0);
        const m = new THREE.Matrix4()
          .makeRotationY(ang)
          .multiply(new THREE.Matrix4().makeRotationZ(rand(0.34, 0.62)));
        leaf.applyMatrix4(m);
        leaf.translate(topX, topY, 0);
        leafGeos.push(leaf);
      }
      // translate the trunk cluster to the spot
      const dx = s.x, dz = s.z;
      for (let k = trunkGeos.length - segs; k < trunkGeos.length; k++) trunkGeos[k].translate(dx, 0, dz);
      for (let k = leafGeos.length - fronds; k < leafGeos.length; k++) leafGeos[k].translate(dx, 0, dz);

      this.colliders.push({ minX: s.x - 0.7, maxX: s.x + 0.7, minZ: s.z - 0.7, maxZ: s.z + 0.7, h, palm: true });
      this.palmSpots.push({ x: s.x, z: s.z });
    }
    this.group.add(new THREE.Mesh(mergeGeos(trunkGeos), this.mat.palmTrunk));
    const leaves = new THREE.Mesh(mergeGeos(leafGeos), this.mat.palmLeaf);
    leaves.castShadow = true;
    this.group.add(leaves);
  }

  // ------------------------------------------------------------------ lamps
  _buildStreetLights() {
    const poleGeos = [];
    const bulbGeos = [];
    for (let i = 1; i <= GRID; i++) {
      for (let j = 1; j <= GRID; j++) {
        for (const side of [-1, 1]) {
          if (this.rng() < 0.35) continue;
          const x = -CITY_HALF + i * CELL + side * (ROAD / 2 + 2.6);
          const z = -CITY_HALF + j * CELL + ROAD / 2 + 2.6;
          poleGeos.push(new THREE.CylinderGeometry(0.16, 0.22, 9, 5).translate(x, 4.6, z));
          bulbGeos.push(new THREE.SphereGeometry(0.42, 8, 6).translate(x, 9.2, z));
          this.streetLamps.push({ x, z });
        }
      }
    }
    const poles = new THREE.Mesh(mergeGeos(poleGeos), this.mat.concrete);
    poles.castShadow = true;
    this.group.add(poles);
    const bulbs = new THREE.Mesh(mergeGeos(bulbGeos), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }));
    this.group.add(bulbs);

    // fake cheap point lights near the player are handled by a light pool in main
  }

  // ------------------------------------------------------------------ beach + ocean
  _buildBeachfront() {
    const z0 = CITY_HALF + 10;
    const width = GRID * CELL + 900;

    // sand strip
    const sand = new THREE.Mesh(new THREE.BoxGeometry(width, 0.5, 90), this.mat.sand);
    sand.position.set(0, 0.1, z0 + 42);
    sand.receiveShadow = true;
    this.group.add(sand);
    this.waterAreas.push({ minX: -width, maxX: width, minZ: z0 + 87, maxZ: 9999 });

    // ocean
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(width + 2000, 1600, 1, 1), this.mat.water);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, WATER_Y, z0 + 87 + 800);
    this.group.add(ocean);
    this.ocean = ocean;

    // shoreline glow
    const shore = new THREE.Mesh(
      new THREE.PlaneGeometry(width, 8),
      new THREE.MeshBasicMaterial({ color: 0x8ef4ff, transparent: true, opacity: 0.35, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    shore.rotation.x = -Math.PI / 2;
    shore.position.set(0, WATER_Y + 0.05, z0 + 90);
    this.group.add(shore);

    // seawall
    const wall = new THREE.Mesh(new THREE.BoxGeometry(width, 2.6, 2), this.mat.concrete);
    wall.position.set(0, 0.6, z0 + 86);
    this.group.add(wall);
    this.colliders.push({ minX: -width / 2, maxX: width / 2, minZ: z0 + 85, maxZ: z0 + 87, h: 2 });

    // lifeguard towers / umbrellas for beach flavour
    const umbGeo = [];
    const umbMat = [0xff2d95, 0x22e6ff, 0xffd166];
    for (let k = 0; k < 6; k++) {
      const x = -CITY_HALF + 40 + k * 70 + rand(-15, 15);
      const z = z0 + rand(14, 62);
      umbGeo.push(new THREE.ConeGeometry(3.4, 1.5, 10).translate(x, 2.6, z));
      umbGeo.push(new THREE.CylinderGeometry(0.1, 0.1, 2.6, 5).translate(x, 1.4, z));
    }
    // split by colour: simple approach – use one hot pink set
    const umb = new THREE.Mesh(mergeGeos(umbGeo), new THREE.MeshStandardMaterial({ color: 0xff2d95, roughness: 0.6, flatShading: true }));
    this.group.add(umb);
    void umbMat;

    // south edge block: turn the bottom row into a marina promenade (no towers)
    // (visual only – towers there are already low-rise)
  }

  // ------------------------------------------------------------------ landmarks
  _buildLandmarks() {
    // "Vice Tower": gold spire at the city centre
    const cx = 0, cz = 0;
    const h = 176;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(9, 14, h, 8), this.mat.bldg[4]);
    body.position.set(cx, h / 2 + 0.2, cz);
    body.castShadow = true;
    this.group.add(body);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(11, 34, 8), this.mat.gold);
    crown.position.set(cx, h + 17, cz);
    this.group.add(crown);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(11.4, 0.45, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffcf5c, toneMapped: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(cx, h - 6, cz);
    this.group.add(ring);
    const ring2 = ring.clone();
    ring2.position.y = h - 30;
    this.group.add(ring2);
    this.colliders.push({ minX: cx - 12, maxX: cx + 12, minZ: cz - 12, maxZ: cz + 12, h });

    // beacon light on top
    const beacon = new THREE.PointLight(0xffcf5c, 60, 220, 2);
    beacon.position.set(cx, h + 26, cz);
    this.group.add(beacon);
    this.landmarkBeacon = beacon;

    // drive-in sign near the beach
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(3, 10, 0.6),
      new THREE.MeshBasicMaterial({ color: 0x22e6ff, toneMapped: false })
    );
    sign.position.set(-CITY_HALF + 60, 12, CITY_HALF + 40);
    this.group.add(sign);

    // Giant palm-leaf arch over the main boulevard
    const archMat = new THREE.MeshBasicMaterial({ color: 0xff2d95, toneMapped: false });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(20, 0.5, 8, 40, Math.PI), archMat);
    arch.position.set(0, 0.2, -CITY_HALF + 7 * CELL - ROAD / 2);
    arch.rotation.z = 0;
    this.group.add(arch);
  }

  // ------------------------------------------------------------------ queries
  get areaName() {
    return 'VICE BEACH';
  }

  areaAt(x, z) {
    if (z > CITY_HALF + 8) return 'VICE BEACH';
    if (z > CITY_HALF - 60) return 'OCEAN DRIVE';
    const di = Math.round((x + CITY_HALF) / CELL);
    const dj = Math.round((z + CITY_HALF) / CELL);
    if (di >= 2 && di <= 4 && dj >= 2 && dj <= 4) return 'DOWNTOWN';
    if (x < -CITY_HALF * 0.4) return 'LITTLE HAVANA';
    if (x > CITY_HALF * 0.4) return 'STARFISH ISLAND';
    return 'VICE SHORES';
  }

  // random legal street position (on a road, away from buildings)
  randomRoadPoint(rng = Math.random) {
    const vertical = rng() < 0.5;
    const line = Math.floor(rng() * (GRID + 1));
    const pos = -CITY_HALF + line * CELL;
    const along = -CITY_HALF + rng() * GRID * CELL;
    if (vertical) return { x: pos + (rng() - 0.5) * 4, z: along };
    return { x: along, z: pos + (rng() - 0.5) * 4 };
  }

  // Is a point on drivable road (used by traffic AI)
  nearestRoadPoint(x, z) {
    const i = Math.round((x + CITY_HALF) / CELL);
    const j = Math.round((z + CITY_HALF) / CELL);
    const rx = -CITY_HALF + i * CELL;
    const rz = -CITY_HALF + j * CELL;
    const dx = Math.abs(x - rx);
    const dz = Math.abs(z - rz);
    return dx < dz ? { x: rx, z, axis: 'z' } : { x, z: rz, axis: 'x' };
  }

  colliderAt(x, z, r) {
    for (const c of this.colliders) {
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return c;
    }
    return null;
  }
}

// helper: merge many BufferGeometries sharing attributes
export function mergeGeos(geos) {
  let total = 0;
  let idxTotal = 0;
  for (const g of geos) {
    total += g.attributes.position.count;
    if (g.index) idxTotal += g.index.count;
  }
  const pos = new Float32Array(total * 3);
  const norm = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const idx = new Uint32Array(idxTotal);
  let vo = 0, io = 0;
  for (const g of geos) {
    const p = g.attributes.position.array;
    const n = g.attributes.normal ? g.attributes.normal.array : null;
    const u = g.attributes.uv ? g.attributes.uv.array : null;
    pos.set(p, vo * 3);
    if (n) norm.set(n, vo * 3);
    if (u) uv.set(u, vo * 2);
    if (g.index) {
      const gi = g.index.array;
      for (let k = 0; k < gi.length; k++) idx[io + k] = gi[k] + vo;
      io += gi.length;
    } else {
      for (let k = 0; k < g.attributes.position.count; k++) idx[io + k] = k + vo;
      io += g.attributes.position.count;
    }
    vo += g.attributes.position.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}
