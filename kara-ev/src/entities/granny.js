/**
 * GRANNY — tahta beyzbol sopalı, ürkütücü ev sahibi.
 *
 * Görsel: solgun/çürümüş ten, batık gözler, uzun dağınık saç, kanlı önlük,
 * eğri duruş, sırtında kambur. Elinde tahta beyzbol sopası (kan lekeli).
 *
 * Davranış: patrol → suspicious → search → chase → attack.
 * Görme (görüş konisi + LOS), duyma, A* yol bulma, kapı açma, merdiven kullanma.
 * Vurulunca ragdoll ile yere serilir; bir süre sonra homurdanarak kalkar.
 */

import * as THREE from 'three';
import { clamp, damp, dampAngle } from '../core/mathx.js';
import { DIFFICULTY, PATROL, FLOORS, STAIR_TRIGGERS } from '../world/plan.js';
import { NavGrid } from '../systems/pathfind.js';

export class Granny {
  constructor(scene, collision, difficulty = 'normal') {
    this.scene = scene;
    this.collision = collision;
    this.diff = DIFFICULTY[difficulty] || DIFFICULTY.normal;
    this.nav = new NavGrid(collision, this.diff);
    this.nav.syncDoors(collision);
    this.x = 30;
    this.z = 20;
    this.floor = 2;
    this.y = FLOORS[2].y;
    this.yaw = 0;
    this.targetYaw = 0;
    this.state = 'patrol';
    this.stateTime = 0;
    this.path = null;
    this.pathIndex = 0;
    this.patrolIndex = 0;
    this.waitTime = 0;
    this.lastSeen = null;
    this.searchPoint = null;
    this.searchTime = this.diff.searchTime;
    this.seeing = 0;
    this.doorCooldown = 0;
    this.stepTimer = 0;
    this.moanTimer = 4;
    this.stunTimer = 0;
    this.stunned = false;
    this.hp = 3;                // pompalı ile 3 isabet → bir süre yerde
    this.speed = 0;
    this.glow = 0;
    this.mesh = new THREE.Group();
    this._build();
    scene.add(this.mesh);
    this.attackAnnounced = false;
    this.torchOn = false;
  }

  /* =============================== MODEL =============================== */

  _build() {
    const g = this.mesh;
    // --- malzemeler ---
    this.skinMat = new THREE.MeshStandardMaterial({
      color: 0x9a9478, roughness: 0.95, metalness: 0,
      emissive: 0x1a1a10, emissiveIntensity: 0.25,
    });
    this.skinDark = new THREE.MeshStandardMaterial({ color: 0x6a6450, roughness: 1 });
    this.dressMat = new THREE.MeshStandardMaterial({ color: 0x3a3040, roughness: 0.92 });
    this.apronMat = new THREE.MeshStandardMaterial({ color: 0x8a8070, roughness: 1 });
    this.hairMat = new THREE.MeshStandardMaterial({ color: 0xcac2ae, roughness: 1 });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0xfff0b0 });
    this.socketMat = new THREE.MeshBasicMaterial({ color: 0x0a0806 });
    this.bloodMat = new THREE.MeshStandardMaterial({ color: 0x4a0e0c, roughness: 0.55 });
    this.woodMat = new THREE.MeshStandardMaterial({ map: null, color: 0x7a5a34, roughness: 0.85 });

    // --- kambur gövde ---
    const torso = new THREE.Group();
    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.34, 6, 12), this.dressMat);
    chest.position.y = 1.40;
    chest.scale.set(1.0, 1, 0.86);
    torso.add(chest);
    // kambur (arkada)
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), this.dressMat);
    hump.position.set(0, 1.52, -0.13);
    hump.scale.set(1.1, 0.9, 0.8);
    torso.add(hump);
    // önlük (kanlı)
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.62, 0.03), this.apronMat);
    apron.position.set(0, 1.18, 0.17);
    torso.add(apron);
    const blood = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.34), this.bloodMat);
    blood.position.set(0.02, 1.06, 0.19);
    torso.add(blood);
    // etek
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.0, 12, 2, true), this.dressMat);
    skirt.position.y = 0.56;
    torso.add(skirt);
    g.add(torso);
    this.torso = torso;

    // --- boyun + kafa ---
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.16, 8), this.skinMat);
    neck.position.y = 1.70;
    g.add(neck);

    const head = new THREE.Group();
    head.position.y = 1.80;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 16), this.skinMat);
    skull.scale.set(0.92, 1.12, 0.98);
    head.add(skull);
    // yanaklar çökük: elmacık kemikleri
    for (const sx of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), this.skinDark);
      cheek.position.set(sx * 0.075, -0.02, 0.09);
      head.add(cheek);
    }
    // derin göz çukurları + parlayan gözler
    for (const sx of [-1, 1]) {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), this.socketMat);
      socket.position.set(sx * 0.052, 0.018, 0.098);
      socket.scale.set(1, 0.85, 0.6);
      head.add(socket);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), this.eyeMat);
      eye.position.set(sx * 0.052, 0.018, 0.121);
      head.add(eye);
      // karanlıkta parlayan göz ışığı
      const eyeGlow = new THREE.PointLight(0xffe090, 0.55, 1.6, 2.2);
      eyeGlow.position.set(sx * 0.052, 0.02, 0.16);
      head.add(eyeGlow);
    }
    // öfkeli kaş çıkıntısı
    for (const sx of [-1, 1]) {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.016, 0.02), this.skinDark);
      brow.position.set(sx * 0.055, 0.062, 0.115);
      brow.rotation.z = sx * 0.42;
      head.add(brow);
    }
    // çürük ağız
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.03, 0.012), this.socketMat);
    mouth.position.set(0, -0.077, 0.118);
    head.add(mouth);
    // dişler
    for (let i = 0; i < 3; i++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.02, 0.008),
        new THREE.MeshStandardMaterial({ color: 0xc8c0a0, roughness: 0.7 }));
      tooth.position.set(-0.022 + i * 0.022, -0.064, 0.121);
      head.add(tooth);
    }
    // uzun dağınık saç — yalnızca arka ve yanları örter, yüzü KAPATMAZ
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.152, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      this.hairMat,
    );
    hairCap.position.y = 0.01;
    hairCap.rotation.x = -0.62;   // tepeyi geriye yatır → alın açık
    hairCap.scale.set(1.03, 1.05, 1.04);
    head.add(hairCap);
    // arka kütle
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), this.hairMat);
    hairBack.position.set(0, -0.02, -0.075);
    hairBack.scale.set(1.0, 1.25, 0.72);
    head.add(hairBack);
    // yanlardan sarkan tutamlar (yüzün iki yanı)
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const front = Math.cos(a);  // +1 = ön (z+)
      if (front > 0.35 && Math.abs(Math.sin(a)) < 0.6) continue; // yüzün ortasını boş bırak
      const len = 0.26 + (i % 5) * 0.075;
      const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.003, len, 4), this.hairMat);
      strand.position.set(Math.cos(a) * 0.128, -0.1 - (i % 3) * 0.045, Math.sin(a) * 0.128);
      strand.rotation.z = Math.cos(a) * 0.2;
      strand.rotation.x = Math.sin(a) * 0.2;
      head.add(strand);
    }
    // topuz
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), this.hairMat);
    bun.position.set(0, 0.1, -0.13);
    head.add(bun);
    g.add(head);
    this.head = head;

    // --- kollar ---
    const armGeo = new THREE.CapsuleGeometry(0.048, 0.28, 4, 8);
    this.armL = new THREE.Group();
    const armLm = new THREE.Mesh(armGeo, this.skinMat);
    armLm.position.y = -0.2;
    this.armL.add(armLm);
    this.armL.position.set(-0.26, 1.52, 0);
    g.add(this.armL);

    this.armR = new THREE.Group();
    const armRm = new THREE.Mesh(armGeo, this.skinMat);
    armRm.position.y = -0.2;
    this.armR.add(armRm);
    this.armR.position.set(0.26, 1.52, 0);
    g.add(this.armR);

    // eller
    const handGeo = new THREE.SphereGeometry(0.06, 8, 6);
    const handL = new THREE.Mesh(handGeo, this.skinMat);
    handL.position.y = -0.42;
    this.armL.add(handL);
    const handR = new THREE.Mesh(handGeo, this.skinMat);
    handR.position.y = -0.42;
    this.armR.add(handR);

    // --- BEYZBOL SOPASI (sağ elde) ---
    this.bat = new THREE.Group();
    const batMat = new THREE.MeshStandardMaterial({ color: 0x8a6234, roughness: 0.8 });
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.036, 0.62, 10), batMat);
    barrel.position.y = -0.28;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), batMat);
    knob.position.y = 0.03;
    // kan lekeleri
    const stain = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.05, 0.12, 10), this.bloodMat);
    stain.position.y = -0.5;
    this.bat.add(barrel, knob, stain);
    this.bat.position.y = -0.42;
    this.bat.rotation.x = 0.7;
    this.armR.add(this.bat);

    // --- bacaklar ---
    const legGeo = new THREE.CapsuleGeometry(0.06, 0.3, 4, 8);
    this.legL = new THREE.Group();
    const legLm = new THREE.Mesh(legGeo, this.skinMat);
    legLm.position.y = -0.22;
    this.legL.add(legLm);
    this.legL.position.set(-0.11, 0.62, 0);
    g.add(this.legL);

    this.legR = new THREE.Group();
    const legRm = new THREE.Mesh(legGeo, this.skinMat);
    legRm.position.y = -0.22;
    this.legR.add(legRm);
    this.legR.position.set(0.11, 0.62, 0);
    g.add(this.legR);

    // ayaklar
    const shoeGeo = new THREE.BoxGeometry(0.11, 0.08, 0.22);
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 1 });
    const footL = new THREE.Mesh(shoeGeo, shoeMat);
    footL.position.y = -0.4;
    this.legL.add(footL);
    const footR = new THREE.Mesh(shoeGeo, shoeMat);
    footR.position.y = -0.4;
    this.legR.add(footR);

    // --- korku ışığı: solgun, soğuk aura ---
    this.glowLight = new THREE.PointLight(0x9aa8c8, 2.6, 7, 1.6);
    this.glowLight.position.set(0, 2.0, 0.5);
    g.add(this.glowLight);

    // iskelet parçalarına gölge
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });

    // pembe ışık: vurulduğunda yanıp söner
    this.hitFlash = new THREE.PointLight(0xff4020, 0, 3.5, 2);
    this.hitFlash.position.set(0, 1.2, 0.4);
    g.add(this.hitFlash);

    // yürüyüş animasyonu için referanslar
    this.mesh.position.y = 0;
  }

  /* =============================== API =============================== */

  get isChasing() {
    return this.state === 'chase' || this.state === 'attack';
  }

  get pos() {
    return { x: this.x, y: this.y, z: this.z, floor: this.floor };
  }

  setDifficulty(key) {
    this.diff = DIFFICULTY[key] || DIFFICULTY.normal;
    this.searchTime = this.diff.searchTime;
  }

  teleport(x, z, floor) {
    this.x = x;
    this.z = z;
    this.floor = floor;
    this.y = FLOORS[floor].y;
    this.path = null;
    this.mesh.position.set(x, this.y, z);
  }

  /** Pompalı isabeti. */
  hit(direction) {
    if (this.stunned) return { blocked: true };
    this.hp -= 1;
    this.hitFlash.intensity = 22;
    if (this.hp <= 0) {
      this.hp = 3;
      this.stunned = true;
      this.stunTimer = this.diff.stunTime;
      this.state = 'stunned';
      this.hitDir = direction;
      this.mesh.visible = false;
      return { downed: true };
    }
    // sadece sarsılır
    this.hitStagger = 0.45;
    return { downed: false, hp: this.hp };
  }

  recover() {
    this.stunned = false;
    this.stunTimer = 0;
    this.state = 'chase';
    this.mesh.visible = true;
    this.hp = 3;
    this.mesh.position.set(this.x, this.y, this.z);
  }

  /* ============================= ALGI ============================= */

  canSee(px, pz, pFloor, playerHidden, flashlightOn) {
    if (playerHidden) return false;
    if (pFloor !== this.floor) return false;
    const dx = px - this.x;
    const dz = pz - this.z;
    const dist = Math.hypot(dx, dz);
    const range = this.diff.sightRange * (flashlightOn ? 1.35 : 1);
    if (dist > range) return false;
    // yaw konvansiyonu: +Z ön (mesh), yani atan2(dx,dz)
    const angleTo = Math.atan2(dx, dz);
    let diff = ((angleTo - this.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    const halfFov = flashlightOn ? Math.PI / 3.2 : Math.PI / 4.4;
    if (Math.abs(diff) > halfFov) return false;
    if (this.collision.lineBlocked(this.x, this.z, px, pz, this.floor)) return false;
    return true;
  }

  hear(px, pz, pFloor, noise) {
    if (noise <= 0) return false;
    const floorPenalty = Math.abs(pFloor - this.floor) * 0.55;
    const range = 10 * noise * this.diff.hearing * (1 - floorPenalty);
    return Math.hypot(px - this.x, pz - this.z) < Math.max(0, range);
  }

  /* ============================ GÜNCELLEME ============================ */

  update(dt, player, audio, house) {
    this.stateTime += dt;
    this.doorCooldown -= dt;
    this.nav.syncDoors(this.collision);
    if (this.hitFlash.intensity > 0) this.hitFlash.intensity = Math.max(0, this.hitFlash.intensity - dt * 60);

    if (this.stunned) {
      this.stunTimer -= dt;
      if (this.stunTimer <= 0) {
        this.recover();
        audio?.grannyScream();
      }
      return;
    }

    const px = player.x;
    const pz = player.z;
    const pFloor = player.floor;
    const dx = px - this.x;
    const dz = pz - this.z;
    const dist = Math.hypot(dx, dz);
    this.dist = dist;

    const sees = this.canSee(px, pz, pFloor, !!player.hidden, !!player.flashlight);
    const hears = this.hear(px, pz, pFloor, player.noise);

    if (sees) this.seeing = clamp(this.seeing + dt / Math.max(0.08, this.diff.detectTime), 0, 1);
    else this.seeing = clamp(this.seeing - dt * 1.4, 0, 1);

    if (sees && this.seeing > 0.6 && !this.isChasing) this._enterChase(px, pz, audio);
    if (sees && this.isChasing) this.lastSeen = { x: px, z: pz, floor: pFloor };
    if (!sees && this.state === 'chase') {
      if (this.lastSeen && Math.hypot(this.lastSeen.x - this.x, this.lastSeen.z - this.z) < 1.4
        && this.lastSeen.floor === this.floor) {
        this.state = 'search';
        this.stateTime = 0;
        this.searchPoint = this.lastSeen;
        this.searchTime = this.diff.searchTime;
        this._setPath(this.searchPoint.x, this.searchPoint.z, this.searchPoint.floor);
      }
    }
    if (!this.isChasing && hears && !player.hidden) {
      if (this.state !== 'search' || this.stateTime > 1.6) {
        this.state = 'search';
        this.stateTime = 0;
        this.searchPoint = { x: px, z: pz, floor: pFloor };
        this.searchTime = this.diff.searchTime * 0.85;
        this._setPath(px, pz, pFloor);
        audio?.grannyAlert();
      }
    }

    // yakalama
    if (this.isChasing && this.floor === pFloor && dist < 1.0 && !player.hidden) {
      if (this.state !== 'attack') {
        this.state = 'attack';
        audio?.grannyScream();
      }
      this.caughtPlayer = true;
      this._face(dt, Math.atan2(px - this.x, pz - this.z), 12);
      this._animateAttack(dt);
      return;
    }

    switch (this.state) {
      case 'patrol': this._patrol(dt, audio, house); break;
      case 'search': this._search(dt, house); break;
      case 'chase': this._chase(dt, px, pz, pFloor); break;
      default: break;
    }

    this._move(dt, house);

    // Sıkışma koruması: yol var ama yer değiştirmiyorsa ışınlan/yeni yol
    if (this.path) {
      this.stuckTimer = (this.stuckTimer ?? 0) + dt;
      if (this.stuckTimer > 2.5) {
        const movedDist = Math.hypot(this.x - (this._lastX ?? this.x), this.z - (this._lastZ ?? this.z));
        if (movedDist < 0.35) {
          // yakındaki boş hücreye kaydır
          const cell = this.nav.nearestWalkable(this.x, this.z, this.floor);
          if (cell) {
            const nx = (cell.cx + 0.5) * 0.5;
            const nz = (cell.cz + 0.5) * 0.5;
            if (this.collision.isFree(nx, nz, 0.4, this.floor)) { this.x = nx; this.z = nz; }
          }
          this.path = null;
          this.waitTime = 0.2;
        }
        this.stuckTimer = 0;
        this._lastX = this.x;
        this._lastZ = this.z;
      }
    } else {
      this.stuckTimer = 0;
      this._lastX = this.x;
      this._lastZ = this.z;
    }

    // sesler
    this.stepTimer -= dt;
    if (this.speed > 0.25 && this.stepTimer <= 0) {
      this.stepTimer = this.state === 'chase' ? 0.33 : 0.52;
      audio?.grannyStep(clamp(1.2 - dist / 20, 0.1, 1));
    }
    this.moanTimer -= dt;
    if (this.moanTimer <= 0) {
      this.moanTimer = 8 + Math.random() * 12;
      if (dist < 22) audio?.grannyAlert();
    }

    // korku ışığı: kovalarken daha parlak
    this.glow = damp(this.glow, this.isChasing ? 1 : 0.35, 3, dt);
    this.glowLight.intensity = 1.6 + this.glow * 3.4;

    this._face(dt, this.targetYaw, 8);
    this._animateWalk(dt, this.speed);
  }

  _enterChase(px, pz, audio) {
    this.state = 'chase';
    this.stateTime = 0;
    this.lastSeen = { x: px, z: pz, floor: this.floor };
    this.attackAnnounced = false;
    this._setPath(px, pz, this.floor);
    audio?.grannyAlert();
  }

  _patrol(dt, audio, house) {
    if (!this.path) {
      if (this.waitTime > 0) {
        this.waitTime -= dt;
        this.targetYaw = this.yaw + Math.sin(this.stateTime * 1.3) * 0.6;
        return;
      }
      const node = PATROL[this.patrolIndex % PATROL.length];
      this.patrolIndex++;
      this._setPath(node.x, node.z, node.floor);
      this.waitTime = this.diff.patrolPause;
      if (!this.path) {
        this.waitTime = 0.15;
        // ulaşılamaz düğümü atla: sıradaki farklı kata geç
        const next = PATROL[this.patrolIndex % PATROL.length];
        if (next.floor !== node.floor) {
          const t = STAIR_TRIGGERS.find((x) => x.floor === this.floor && x.to.floor === next.floor);
          if (t) this._setPath(t.x, t.z, this.floor);
        }
      }
    } else if (this.pathIndex >= this.path.length) {
      this.path = null;
      this.waitTime = this.diff.patrolPause + Math.random() * 0.8;
      // ara sıra kapı açar
      if (Math.random() < this.diff.doorOpenChance && house) {
        const closed = house.doors.filter((d) => !d.open && !d.locked && d.floor === this.floor);
        if (closed.length) {
          const d = closed[Math.floor(Math.random() * closed.length)];
          house.setDoorOpen(d, true);
          audio?.doorCreak();
        }
      }
    }
  }

  _search(dt, house) {
    if (!this.path) {
      this.searchTime -= dt;
      this.targetYaw = this.yaw + Math.sin(this.stateTime * 2.6) * 1.2;
      if (this.searchTime <= 0) {
        this.state = 'patrol';
        this.path = null;
        this.waitTime = 0.4;
      } else if (this.searchPoint && Math.random() < dt * 0.9) {
        const a = Math.random() * Math.PI * 2;
        const r = 1.5 + Math.random() * 3.5;
        const tx = this.searchPoint.x + Math.cos(a) * r;
        const tz = this.searchPoint.z + Math.sin(a) * r;
        if (this.collision.isFree(tx, tz, 0.4, this.floor)) this._setPath(tx, tz, this.floor);
      }
      return;
    }
    if (this.pathIndex >= this.path.length) this.path = null;
  }

  _chase(dt, px, pz, pFloor) {
    this.repathTimer = (this.repathTimer ?? 0) - dt;
    if (this.repathTimer <= 0) {
      this.repathTimer = 0.4;
      this._setPath(px, pz, pFloor);
    }
  }

  _setPath(tx, tz, tFloor) {
    const path = this.nav.findPath(this.x, this.z, this.floor, tx, tz, tFloor);
    if (path) {
      this.path = path;
      this.pathIndex = 0;
    } else {
      this.path = null;
    }
  }

  _move(dt, house) {
    let moved = 0;
    if (this.path && this.pathIndex < this.path.length) {
      const wp = this.path[this.pathIndex];
      const dwp = Math.hypot(wp.x - this.x, wp.z - this.z);
      if (dwp < 0.3 && (wp.floor === this.floor || dwp < 0.5)) {
        this.pathIndex++;
        return;
      }
      // kat değişimi: merdivene binmeden kat atlanmaz
      const sp = this.state === 'chase' ? this.diff.chaseSpeed
        : this.state === 'search' ? this.diff.speed * 1.15 : this.diff.speed;
      const dx = wp.x - this.x;
      const dz = wp.z - this.z;
      const d = Math.hypot(dx, dz) || 1;
      const res = this.collision.moveCircle(this.x, this.z, (dx / d) * sp * dt, (dz / d) * sp * dt, 0.36, this.floor);
      moved = Math.hypot(res.x - this.x, res.z - this.z);
      this.x = res.x;
      this.z = res.z;
      this.targetYaw = Math.atan2(dx, dz);
      this.speed = sp;
    } else {
      this.speed = damp(this.speed, 0, 9, dt);
    }
    this.y = FLOORS[this.floor].y;
    this._handleDoors(house);
  }



  _handleDoors(house) {
    if (!house || this.doorCooldown > 0) return;
    for (const door of house.doors) {
      if (door.open || door.locked || door.floor !== this.floor) continue;
      const dist = Math.hypot(door.x - this.x, door.z - this.z);
      if (dist < 1.6) {
        const inPath = this.path?.slice(this.pathIndex, this.pathIndex + 5)
          .some((p) => Math.hypot(p.x - door.x, p.z - door.z) < 1.8);
        if (inPath || this.state === 'chase') {
          house.setDoorOpen(door, true);
          this.doorCooldown = 1.1;
        }
      }
    }
  }

  _face(dt, target, k) {
    this.yaw = dampAngle(this.yaw, target, k, dt);
    this.mesh.rotation.y = this.yaw;
    this.mesh.position.set(this.x, this.y, this.z);
  }

  _animateWalk(dt, speed) {
    this._t = (this._t ?? 0) + dt * (speed > 0.25 ? 5.6 : 1.4);
    const sw = Math.sin(this._t);
    const amp = clamp(speed * 0.2, 0.1, 0.55);
    this.legL.rotation.x = sw * amp;
    this.legR.rotation.x = -sw * amp;
    this.armL.rotation.x = -sw * amp * 0.8;
    this.armR.rotation.x = sw * amp * 0.5;
    this.torso.rotation.z = sw * 0.035;
    this.head.rotation.z = -sw * 0.03;
    // sopayı kaldırma (kovalarken)
    const raise = this.isChasing ? 1 : 0;
    this.armR.rotation.z = damp(this.armR.rotation.z, -raise * 1.2, 4, dt);
    this.bat.rotation.x = damp(this.bat.rotation.x, raise ? -0.3 : 0.7, 4, dt);
    this.mesh.position.y = this.y + Math.abs(Math.sin(this._t)) * 0.02;
  }

  _animateAttack(dt) {
    this._at = (this._at ?? 0) + dt * 9;
    this.armR.rotation.x = -1.9 + Math.sin(this._at) * 0.9;
    this.armR.rotation.z = -0.4;
    this.torso.rotation.x = Math.sin(this._at * 0.9) * 0.08;
    this.head.rotation.x = -0.15;
  }
}
