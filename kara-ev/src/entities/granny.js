/**
 * Granny: devriye → duy → ara → kovala → yakala durum makinesi.
 * Görme (görüş konisi + LOS), duyma (oyuncu gürültüsü), kapı açma, yol bulma.
 */

import * as THREE from 'three';
import { clamp, damp, dampAngle } from '../core/mathx.js';
import { PATROL_ROUTE, PATROL_NODES, DIFFICULTY, roomAt } from '../world/blueprint.js';
import { NavGrid } from '../systems/pathfind.js';

const NODE_BY_ID = Object.fromEntries(PATROL_NODES.map((n) => [n.id, n]));

export class Granny {
  constructor(scene, collision, difficulty = 'normal') {
    this.collision = collision;
    this.diff = DIFFICULTY[difficulty] || DIFFICULTY.normal;
    this.nav = new NavGrid(collision);
    this.x = 22.0;
    this.z = 4.4;
    this.yaw = 0;
    this.targetYaw = 0;
    this.speed = 0;
    this.state = 'patrol';      // patrol | suspicious | search | chase | attack
    this.stateTime = 0;
    this.path = null;
    this.pathIndex = 0;
    this.routeIndex = 0;
    this.waitTime = 0;
    this.lastSeen = null;
    this.searchPoint = null;
    this.searchTime = this.diff.searchTime;
    this.alertness = 0;         // 0..1 (görünce artar)
    this.seeing = 0;
    this.doorCooldown = 0;
    this.stepTimer = 0;
    this.moanTimer = 3 + Math.random() * 5;
    this.catchRadius = 0.95;
    this.visible = 0;           // oyuncuya görünürlük (ışıklandırma için)
    this.stuckTimer = 0;
    this.lastX = this.x;
    this.lastZ = this.z;
    this.mesh = new THREE.Group();
    this._buildMesh();
    scene.add(this.mesh);
    this.flashlightOn = false;
  }

  _buildMesh() {
    const grp = this.mesh;
    // elbise gövdesi (koni)
    const dressMat = new THREE.MeshStandardMaterial({
      color: 0x8a8296, roughness: 0.9, side: THREE.DoubleSide,
    });
    const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.40, 1.30, 12, 4, true), dressMat);
    dress.position.y = 0.68;
    dress.castShadow = true;
    // gövde omuz
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.42, 6, 12), dressMat);
    body.position.y = 1.42;
    body.castShadow = true;
    // boyun
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.15, 8),
      new THREE.MeshStandardMaterial({ color: 0x7d7663, roughness: 0.95 }));
    neck.position.y = 1.70;
    // kafa
    const headMat = new THREE.MeshStandardMaterial({ color: 0x8f8a72, roughness: 0.95 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 16), headMat);
    head.position.y = 1.84;
    head.scale.set(0.9, 1.16, 0.98);
    // yüz: koyu çukurlar + parlayan gözler + ağız (hepsi +Z yönünde)
    const socketMat = new THREE.MeshBasicMaterial({ color: 0x120c08 });
    const eyeGlowMat = new THREE.MeshBasicMaterial({ color: 0xf2e2b0 });
    const sockL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), socketMat);
    sockL.position.set(-0.052, 1.885, 0.128);
    const sockR = sockL.clone();
    sockR.position.x = 0.052;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 6), eyeGlowMat);
    eyeL.position.set(-0.052, 1.885, 0.158);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.052;
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.014, 0.012), new THREE.MeshBasicMaterial({ color: 0x3a0e0e }));
    mouth.position.set(0, 1.795, 0.140);
    // saç
    const hairMat = new THREE.MeshStandardMaterial({ color: 0xcfc9b8, roughness: 1 });
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.158, 16, 14), hairMat);
    hair.position.set(0, 1.895, -0.014);
    hair.scale.set(0.97, 1.02, 0.97);
    // saç topuz
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), hairMat);
    bun.position.set(0, 1.885, -0.155);
    // kollar
    const armGeo = new THREE.CapsuleGeometry(0.048, 0.66, 4, 8);
    this.armL = new THREE.Mesh(armGeo, dressMat);
    this.armL.position.set(-0.265, 1.30, 0.02);
    this.armL.rotation.z = -0.12;
    this.armL.castShadow = true;
    this.armR = new THREE.Mesh(armGeo, dressMat);
    this.armR.position.set(0.265, 1.30, 0.02);
    this.armR.rotation.z = 0.12;
    this.armR.castShadow = true;
    // eller
    const handMat = new THREE.MeshStandardMaterial({ color: 0x8a846f, roughness: 0.95 });
    const handL = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 6), handMat);
    handL.position.set(-0.30, 0.96, 0.05);
    const handR = handL.clone();
    handR.position.x = 0.30;
    // ayaklar
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x2a201a, roughness: 1 });
    this.footL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.23), shoeMat);
    this.footL.position.set(-0.12, 0.04, 0.04);
    this.footR = this.footL.clone();
    this.footR.position.x = 0.12;
    // fener (elinde)
    this.torch = new THREE.Group();
    const torchBody = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a2a22, roughness: 0.5, metalness: 0.6 }));
    torchBody.rotation.z = Math.PI / 2;
    const torchLens = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.045, 0.06, 8),
      new THREE.MeshBasicMaterial({ color: 0xffeeaa }));
    torchLens.rotation.z = -Math.PI / 2;
    torchLens.position.x = 0.12;
    this.torch.add(torchBody, torchLens);
    this.torch.position.set(0.30, 1.00, 0.06);
    this.torch.rotation.y = 0;
    this.torch.visible = true;
    // fener ışığı
    this.torchLight = new THREE.SpotLight(0xffe0a0, 0, 14, Math.PI / 7, 0.55, 1.4);
    this.torchLight.position.set(0.30, 1.5, 0.1);
    this.torchTarget = new THREE.Object3D();
    this.torchTarget.position.set(0.30, 0.4, 4);
    this.glowLight = new THREE.PointLight(0xc8d0ff, 2.2, 6, 1.8);
    this.glowLight.position.set(0, 2.1, 0.55);
    grp.add(this.glowLight);
    grp.add(this.torchLight, this.torchTarget);
    this.torchLight.target = this.torchTarget;

    grp.add(dress, body, neck, head, sockL, sockR, eyeL, eyeR, mouth, hair, bun, this.armL, this.armR,
      handL, handR, this.footL, this.footR, this.torch);
  }

  get isChasing() {
    return this.state === 'chase' || this.state === 'attack';
  }

  setDifficulty(key) {
    this.diff = DIFFICULTY[key] || DIFFICULTY.normal;
    this.searchTime = this.diff.searchTime;
  }

  /* ------------------------- algılama ------------------------- */

  canSee(px, pz, playerHidden) {
    if (playerHidden) return false;
    const dx = px - this.x;
    const dz = pz - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist > this.diff.sightRange) return false;
    // Canavarın önü +Z: yaw = atan2(dx, dz)
    const angleTo = Math.atan2(dx, dz);
    let diff = ((angleTo - this.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    // Fener kapalıyken görüş konisi dar; açıkken geniş
    const halfFov = this.flashlightOn ? Math.PI / 3.1 : Math.PI / 4.2;
    if (Math.abs(diff) > halfFov) return false;
    if (this.collision.lineBlocked(this.x, this.z, px, pz)) return false;
    return true;
  }

  hear(px, pz, noise) {
    if (noise <= 0) return false;
    const dist = Math.hypot(px - this.x, pz - this.z);
    const range = 9 * noise * this.diff.hearing;
    return dist < range;
  }

  /* ------------------------- durum makinesi ------------------------- */

  update(dt, player, audio, house) {
    this.stateTime += dt;
    this.doorCooldown -= dt;
    this.nav.syncDoors(this.collision);

    const px = player.x;
    const pz = player.z;
    const dist = Math.hypot(px - this.x, pz - this.z);
    const sees = this.canSee(px, pz, !!player.hidden);
    const hears = this.hear(px, pz, player.noise);

    if (sees) this.seeing = clamp(this.seeing + dt * 3.5, 0, 1);
    else this.seeing = clamp(this.seeing - dt * 1.2, 0, 1);

    // Görme → kovalama geçişi (bir anda değil, kısa bir farkındalık gecikmesi)
    if (sees && this.seeing > 0.35 && !this.isChasing) {
      this._enterChase(px, pz, audio);
    }
    if (sees && this.isChasing) {
      this.lastSeen = { x: px, z: pz };
    }
    if (!sees && this.isChasing && this.state === 'chase') {
      // görüşü kaybetti: son görülen yere git
      if (this.lastSeen && Math.hypot(this.lastSeen.x - this.x, this.lastSeen.z - this.z) < 1.2) {
        this.state = 'search';
        this.stateTime = 0;
        this.searchPoint = this.lastSeen;
        this.searchTime = this.diff.searchTime;
        this._setPath(this.searchPoint.x, this.searchPoint.z);
      }
    }
    // Duyma
    if (!this.isChasing && hears && !player.hidden) {
      if (this.state !== 'search' || this.stateTime > 1.5) {
        this.state = 'search';
        this.stateTime = 0;
        this.searchPoint = { x: px, z: pz };
        this.searchTime = this.diff.searchTime * 0.8;
        this._setPath(px, pz);
        audio?.grannyAlert();
      }
    }

    // Yakalama
    if (this.isChasing && dist < this.catchRadius && !player.hidden) {
      this.state = 'attack';
      if (!this.attackAnnounced) {
        this.attackAnnounced = true;
        audio?.grannyScream();
      }
    }
    if (this.state === 'attack') {
      if (dist < this.catchRadius * 1.4 && !player.hidden) {
        // yakalama oyun tarafında işlenir
        this.caughtPlayer = true;
      }
      this._face(dt, Math.atan2(px - this.x, pz - this.z), 8);
      this._animate(dt, 0.1);
      return;
    }

    // Durum davranışları
    switch (this.state) {
      case 'patrol': this._patrol(dt, audio, house); break;
      case 'search': this._search(dt, audio, house); break;
      case 'chase': this._chase(dt, px, pz, house); break;
      default: break;
    }

    // Hareket: yol takibi
    let moved = 0;
    if (this.path && this.pathIndex < this.path.length) {
      const wp = this.path[this.pathIndex];
      const dx = wp.x - this.x;
      const dz = wp.z - this.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.28) {
        this.pathIndex++;
      } else {
        const sp = this.state === 'chase' ? this.diff.chaseSpeed
          : this.state === 'search' ? this.diff.grannySpeed * 1.18 : this.diff.grannySpeed;
        const vx = (dx / d) * sp;
        const vz = (dz / d) * sp;
        const res = this.collision.moveCircle(this.x, this.z, vx * dt, vz * dt, 0.36);
        moved = Math.hypot(res.x - this.x, res.z - this.z);
        this.x = res.x;
        this.z = res.z;
        this.targetYaw = Math.atan2(dx, dz);
        this.speed = sp;
      }
    } else {
      this.speed = damp(this.speed, 0, 8, dt);
      if (this.state === 'chase' && this.lastSeen) {
        // yol yok: doğrudan yönel
        const dx = this.lastSeen.x - this.x;
        const dz = this.lastSeen.z - this.z;
        const d = Math.hypot(dx, dz) || 1;
        const res = this.collision.moveCircle(this.x, this.z, (dx / d) * this.diff.chaseSpeed * dt, (dz / d) * this.diff.chaseSpeed * dt, 0.36);
        moved = Math.hypot(res.x - this.x, res.z - this.z);
        this.x = res.x;
        this.z = res.z;
        this.targetYaw = Math.atan2(dx, dz);
      }
    }

    // Kapı açma: yol kapalı bir kapıdan geçiyorsa aç
    this._handleDoors(house, audio);

    // Takılma tespiti: 1.2 saniye yer değiştirmediyse yeniden planla
    if (this.path) {
      this.stuckTimer += dt;
      if (this.stuckTimer > 1.2) {
        const movedSince = Math.hypot(this.x - this.lastX, this.z - this.lastZ);
        if (movedSince < 0.15) {
          this.path = null;
          this.waitTime = 0.2;
        }
        this.lastX = this.x;
        this.lastZ = this.z;
        this.stuckTimer = 0;
      }
    }

    this._face(dt, this.targetYaw, 9);
    this._animate(dt, this.speed);

    // Sesler
    this.stepTimer -= dt;
    if (this.speed > 0.2 && this.stepTimer <= 0) {
      this.stepTimer = this.state === 'chase' ? 0.34 : 0.5;
      const vol = clamp(1.25 - dist / 16, 0.12, 1);
      audio?.grannyStep(vol);
    }
    this.moanTimer -= dt;
    if (this.moanTimer <= 0) {
      this.moanTimer = 6 + Math.random() * 10;
      if (dist < 18) audio?.grannyAlert();
    }

    // El feneri: kovalarken açık, devriyede sadece koridorda (ürkütücü ışık)
    const torchOn = this.state !== 'patrol' || roomAt(this.x, this.z)?.id === 'hallway';
    this.torchOn = torchOn;
    this.torchLight.intensity = damp(this.torchLight.intensity, torchOn ? 9 : 0, 6, dt);

    this.dist = dist;
  }

  _enterChase(px, pz, audio) {
    this.state = 'chase';
    this.stateTime = 0;
    this.lastSeen = { x: px, z: pz };
    this.attackAnnounced = false;
    this._setPath(px, pz);
    audio?.grannyAlert();
  }

  _patrol(dt, audio, house) {
    if (!this.path) {
      if (this.waitTime > 0) {
        this.waitTime -= dt;
        // beklerken yavaşça etrafa bak
        this.targetYaw = this.yaw + Math.sin(this.stateTime * 1.2) * 0.5;
        return;
      }
      const nodeId = PATROL_ROUTE[this.routeIndex % PATROL_ROUTE.length];
      const node = NODE_BY_ID[nodeId];
      this.routeIndex++;
      this._setPath(node.x, node.z);
      if (!this.path) {
        // yol bulunamadı: sıradaki noktaya geç
        this.waitTime = 0.4;
        return;
      }
      this.waitTime = this.diff.patrolPause + Math.random() * this.diff.patrolPause;
    } else if (this.pathIndex >= this.path.length) {
      this.path = null;
      this.waitTime = this.diff.patrolPause + Math.random() * this.diff.patrolPause;
      // bazen rastgele bir kapıyı açar (ürkütücü)
      if (Math.random() < this.diff.doorOpenChance && house) {
        const closed = house.doors.filter((d) => !d.open && !d.locked);
        if (closed.length) {
          const d = closed[Math.floor(Math.random() * closed.length)];
          house.openDoor(d);
          this.collision.setDoorOpen(d.id, true);
          audio?.doorCreak();
        }
      }
    }
  }

  _search(dt, audio, house) {
    if (!this.path) {
      this.searchTime -= dt;
      this.targetYaw = this.yaw + Math.sin(this.stateTime * 2.4) * 1.1;
      if (this.searchTime <= 0) {
        this.state = 'patrol';
        this.path = null;
        this.waitTime = 0.5;
      } else if (!this.searchPoint || Math.random() < dt * 0.8) {
        // son görülen yerin çevresinde kısa bir arama yürüyüşü
        const base = this.searchPoint || { x: this.x, z: this.z };
        const a = Math.random() * Math.PI * 2;
        const r = 1.5 + Math.random() * 3;
        const tx = base.x + Math.cos(a) * r;
        const tz = base.z + Math.sin(a) * r;
        if (this.collision.isFree(tx, tz, 0.4)) this._setPath(tx, tz);
      }
      return;
    }
    if (this.pathIndex >= this.path.length) {
      this.path = null;
    }
  }

  _chase(dt, px, pz, house) {
    // 0.35 sn'de bir yeniden plan (canavar duvar arkasından dolanabilsin)
    this.repathTimer = (this.repathTimer || 0) - dt;
    if (this.repathTimer <= 0) {
      this.repathTimer = 0.35;
      this._setPath(px, pz);
    }
  }

  _setPath(tx, tz) {
    const path = this.nav.findPath(this.x, this.z, tx, tz);
    if (path) {
      this.path = path;
      this.pathIndex = 0;
    }
  }

  _handleDoors(house, audio) {
    if (!house || this.doorCooldown > 0) return;
    for (const door of house.doors) {
      if (door.open || door.locked) continue;
      const dist = Math.hypot(door.x - this.x, door.z - this.z);
      if (dist < 1.5) {
        // yol bu kapıdan mı geçiyor?
        const inPath = this.path?.slice(this.pathIndex, this.pathIndex + 4)
          .some((p) => Math.hypot(p.x - door.x, p.z - door.z) < 1.6);
        if (inPath || this.state === 'chase') {
          house.openDoor(door);
          this.collision.setDoorOpen(door.id, true);
          this.doorCooldown = 1.2;
          audio?.doorSlam();
        }
      }
    }
  }

  _face(dt, targetYaw, speed) {
    this.yaw = dampAngle(this.yaw, targetYaw, speed, dt);
    this.mesh.rotation.y = this.yaw;
    this.mesh.position.set(this.x, 0, this.z);
  }

  _animate(dt, speed) {
    if (!this._t) this._t = 0;
    this._t += dt * (speed > 0.2 ? 6 : 1.4);
    const sw = Math.sin(this._t);
    this.footL.position.z = 0.04 + sw * 0.13;
    this.footR.position.z = 0.04 - sw * 0.13;
    this.armL.rotation.x = sw * 0.55;
    this.armR.rotation.x = -sw * 0.55;
    this.mesh.position.y = Math.abs(Math.sin(this._t * 2)) * 0.02;
  }
}
