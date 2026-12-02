/**
 * Basit ragdoll fiziği: 9 parçalı iskelet, Verlet entegrasyonu, mesafe kısıtları,
 * zemin çarpışması ve sürtünme. Pompalı ile vurulunca Granny gerçek zamanlı
 * olarak yere serilir, basamaklardan yuvarlanır, duvarlara çarpar.
 *
 * Neden Verlet? Az parça, stabil, hızlı ve dış kütüphane gerekmiyor.
 */

import * as THREE from 'three';
import { clamp } from '../core/mathx.js';

const GRAVITY = -17.5;
const AIR = 0.995;
const GROUND_FRICTION = 0.72;
const ITER = 6;

/** Parçalar: konum + yarıçap + kütle. */
const PARTS = {
  head:     { r: 0.16, mass: 0.6, y: 1.84 },
  chest:    { r: 0.20, mass: 1.4, y: 1.42 },
  hips:     { r: 0.19, mass: 1.2, y: 1.02 },
  armL:     { r: 0.08, mass: 0.4, y: 1.30, ox: -0.30 },
  armR:     { r: 0.08, mass: 0.4, y: 1.30, ox: 0.30 },
  handL:    { r: 0.07, mass: 0.2, y: 0.98, ox: -0.36 },
  handR:    { r: 0.07, mass: 0.2, y: 0.98, ox: 0.36 },
  legL:     { r: 0.10, mass: 0.7, y: 0.55, ox: -0.14 },
  legR:     { r: 0.10, mass: 0.7, y: 0.55, ox: 0.14 },
  footL:    { r: 0.08, mass: 0.2, y: 0.06, ox: -0.14 },
  footR:    { r: 0.08, mass: 0.2, y: 0.06, ox: 0.14 },
};

const LINK = [
  ['head', 'chest', 0.42],
  ['chest', 'hips', 0.44],
  ['chest', 'armL', 0.30],
  ['chest', 'armR', 0.30],
  ['armL', 'handL', 0.34],
  ['armR', 'handR', 0.34],
  ['hips', 'legL', 0.28],
  ['hips', 'legR', 0.28],
  ['legL', 'footL', 0.5],
  ['legR', 'footR', 0.5],
  ['head', 'hips', 0.62],
];

const _v = new THREE.Vector3();

export class Ragdoll {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.time = 0;
    this.parts = {};
    this.links = LINK.map(([a, b, len]) => ({ a, b, len }));
    this.mesh = new THREE.Group();
    this.mesh.visible = false;
    scene.add(this.mesh);
    this._buildMesh();
  }

  _buildMesh() {
    const skin = new THREE.MeshStandardMaterial({ color: 0x8a8468, roughness: 0.92 });
    const dress = new THREE.MeshStandardMaterial({ color: 0x4a3a52, roughness: 0.85 });
    const hair = new THREE.MeshStandardMaterial({ color: 0xcfc9b6, roughness: 1 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1410 });
    const mk = (geo, mat) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      return m;
    };
    // Parçaların görsel karşılıkları
    const P = this.parts;
    P.head = { m: mk(new THREE.SphereGeometry(0.145, 14, 12), skin), ...PARTS.head };
    P.chest = { m: mk(new THREE.CapsuleGeometry(0.19, 0.3, 4, 10), dress), ...PARTS.chest };
    P.hips = { m: mk(new THREE.SphereGeometry(0.19, 12, 10), dress), ...PARTS.hips };
    P.armL = { m: mk(new THREE.CapsuleGeometry(0.055, 0.26, 4, 8), dress), ...PARTS.armL };
    P.armR = { m: mk(new THREE.CapsuleGeometry(0.055, 0.26, 4, 8), dress), ...PARTS.armR };
    P.handL = { m: mk(new THREE.SphereGeometry(0.068, 8, 6), skin), ...PARTS.handL };
    P.handR = { m: mk(new THREE.SphereGeometry(0.068, 8, 6), skin), ...PARTS.handR };
    P.legL = { m: mk(new THREE.CapsuleGeometry(0.075, 0.34, 4, 8), dress), ...PARTS.legL };
    P.legR = { m: mk(new THREE.CapsuleGeometry(0.075, 0.34, 4, 8), dress), ...PARTS.legR };
    P.footL = { m: mk(new THREE.BoxGeometry(0.13, 0.1, 0.24), dark), ...PARTS.footL };
    P.footR = { m: mk(new THREE.BoxGeometry(0.13, 0.1, 0.24), dark), ...PARTS.footR };

    // Saç (kafaya bağlı görsel)
    P.head.hairMesh = mk(new THREE.SphereGeometry(0.158, 12, 10), hair);
    P.head.hairMesh.scale.set(0.98, 1.02, 1);
    P.head.hairMesh.position.set(0, 0.02, -0.02);

    for (const key of Object.keys(P)) {
      const p = P[key];
      p.pos = new THREE.Vector3();
      p.prev = new THREE.Vector3();
      p.vel = new THREE.Vector3();
      p.mesh = p.m;
      this.mesh.add(p.m);
      if (p.hairMesh) this.mesh.add(p.hairMesh);
    }
  }

  /** Canavarın o anki duruşundan ragdoll başlatır. */
  start(origin, yaw, impulseDir, power = 6) {
    this.active = true;
    this.time = 0;
    this.mesh.visible = true;
    const sy = Math.sin(yaw);
    const cy = Math.cos(yaw);
    for (const key of Object.keys(this.parts)) {
      const p = this.parts[key];
      const ox = p.ox ?? 0;
      // yerel (x, y) → dünya
      const wx = origin.x + ox * cy;
      const wz = origin.z - ox * sy;
      p.pos.set(wx, origin.y + p.y, wz);
      p.prev.copy(p.pos);
      p.vel.set(0, 0, 0);
    }
    // Çarpma darbesi: gövdeye yön, kafaya ekstra savrulma
    const dir = impulseDir
      ? _v.set(impulseDir.x, 0, impulseDir.z).normalize()
      : _v.set(0, 0, 1);
    P_impulse(this, 'chest', dir.x * power, 1.4, dir.z * power);
    P_impulse(this, 'head', dir.x * power * 1.4, 2.2, dir.z * power * 1.4);
    P_impulse(this, 'hips', dir.x * power * 0.7, 1.0, dir.z * power * 0.7);
    P_impulse(this, 'armL', dir.x * power * 1.2, 1.8, dir.z * power * 1.2);
    P_impulse(this, 'armR', dir.x * power * 1.2, 1.8, dir.z * power * 1.2);
    this._syncMeshes();
  }

  stop() {
    this.active = false;
    this.mesh.visible = false;
  }

  /**
   * @param dt saniye
   * @param solids çarpışma kutuları (floor filtrelenmiş)
   * @param groundY o katın zemin yüksekliği
   */
  update(dt, solids, groundY) {
    if (!this.active) return;
    dt = Math.min(dt, 0.033);
    this.time += dt;
    const P = this.parts;
    const keys = Object.keys(P);

    // 1) Verlet entegrasyonu
    for (const k of keys) {
      const p = P[k];
      p.vel.y += GRAVITY * dt;
      // hava sürtünmesi
      p.vel.multiplyScalar(AIR);
      p.prev.copy(p.pos);
      p.pos.addScaledVector(p.vel, dt);
    }

    // 2) Kısıt çözümü (mesafeler)
    for (let it = 0; it < ITER; it++) {
      for (const l of this.links) {
        const a = P[l.a];
        const b = P[l.b];
        if (!a || !b) continue;
        _v.subVectors(b.pos, a.pos);
        const d = _v.length() || 1e-6;
        const diff = (d - l.len) / d;
        const ma = a.mass ?? 0.5;
        const mb = b.mass ?? 0.5;
        const total = ma + mb;
        const wa = mb / total;
        const wb = ma / total;
        a.pos.addScaledVector(_v, diff * wa * 0.85);
        b.pos.addScaledVector(_v, -diff * wb * 0.85);
      }
      // 3) Zemin ve duvarlar
      for (const k of keys) {
        const p = P[k];
        // zemin
        const minY = groundY + p.r;
        if (p.pos.y < minY) {
          p.pos.y = minY;
          // sürtünme
          const dx = p.pos.x - p.prev.x;
          const dz = p.pos.z - p.prev.z;
          p.prev.x = p.pos.x - dx * GROUND_FRICTION;
          p.prev.z = p.pos.z - dz * GROUND_FRICTION;
        }
        // çarpışma kutuları (itme)
        for (const b of solids) {
          const cx = Math.max(b.x0, Math.min(p.pos.x, b.x1));
          const cz = Math.max(b.z0, Math.min(p.pos.z, b.z1));
          const ddx = p.pos.x - cx;
          const ddz = p.pos.z - cz;
          const d2 = ddx * ddx + ddz * ddz;
          if (d2 < p.r * p.r) {
            const d = Math.sqrt(d2) || 1e-5;
            const push = (p.r - d) / d;
            p.pos.x += ddx * push;
            p.pos.z += ddz * push;
            // sekme kaybı
            p.prev.x = p.pos.x - (p.pos.x - p.prev.x) * 0.4;
            p.prev.z = p.pos.z - (p.pos.z - p.prev.z) * 0.4;
          }
        }
      }
    }

    // 4) Hız güncelle (görsel yumuşatma için)
    for (const k of keys) {
      const p = P[k];
      p.vel.subVectors(p.pos, p.prev).divideScalar(Math.max(dt, 1e-4));
    }

    this._syncMeshes();
    // 12 saniye sonra yavaşça dur (görünmez olmasın)
    if (this.time > 14) {
      // hafif kıpırtı için hızları sıfırla
      for (const k of keys) P[k].vel.multiplyScalar(0.9);
    }
  }

  _syncMeshes() {
    const P = this.parts;
    for (const k of Object.keys(P)) {
      const p = P[k];
      p.m.position.copy(p.pos);
      if (p.hairMesh) {
        p.hairMesh.position.copy(p.pos).add(_v.set(0, 0.02, -0.02));
      }
    }
    // Uzuvları yönlendir (basit: birbirine bakar)
    const orient = (from, to, mesh) => {
      if (!mesh) return;
      const a = P[from].pos;
      const b = P[to].pos;
      const dir = _v.subVectors(b, a).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      mesh.quaternion.copy(q);
    };
    orient('armL', 'handL', P.armL.m);
    orient('armR', 'handR', P.armR.m);
    orient('legL', 'footL', P.legL.m);
    orient('legR', 'footR', P.legR.m);
    orient('hips', 'chest', P.chest.m);
  }

  /** En alçak nokta (kamera/efekt için). */
  lowestY() {
    let y = Infinity;
    for (const k of Object.keys(this.parts)) y = Math.min(y, this.parts[k].pos.y);
    return y;
  }

  center() {
    const p = this.parts.chest.pos;
    return new THREE.Vector3(p.x, p.y, p.z);
  }
}

function P_impulse(rag, key, x, y, z) {
  const p = rag.parts[key];
  if (!p) return;
  p.vel.x += x;
  p.vel.y += y;
  p.vel.z += z;
  p.prev.copy(p.pos).sub(new THREE.Vector3(x, y, z).multiplyScalar(0.016));
}

/** Sarsıntı/savrulma için yardımcı. */
export function ragdollImpulse(rag, dir, power, up = 1.4) {
  P_impulse(rag, 'chest', dir.x * power, up, dir.z * power);
  P_impulse(rag, 'head', dir.x * power * 1.3, up * 1.6, dir.z * power * 1.3);
}

export { clamp };
