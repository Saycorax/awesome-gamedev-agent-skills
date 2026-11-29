import * as THREE from 'three';
import { mergeGeos } from '../world/city.js';
import { clamp, damp, shortestAngle, resolveCircleAABB } from '../core/utils.js';

// Simple but readable low-poly character: jacket, jeans, sunglasses, hair.
export function buildCharacterMesh(opts = {}) {
  const skin = new THREE.MeshStandardMaterial({ color: opts.skin || 0xc98f6a, roughness: 0.82 });
  const shirt = new THREE.MeshStandardMaterial({ color: opts.shirt || 0xf3e6ff, roughness: 0.7 });
  const jacket = new THREE.MeshStandardMaterial({ color: opts.jacket || 0xf4f1ff, roughness: 0.55, metalness: 0.1 });
  const pants = new THREE.MeshStandardMaterial({ color: opts.pants || 0x2a3f66, roughness: 0.85 });
  const shoes = new THREE.MeshStandardMaterial({ color: 0x161620, roughness: 0.6 });
  const hair = new THREE.MeshStandardMaterial({ color: opts.hair || 0x241a12, roughness: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x101018, roughness: 0.15, metalness: 0.9 });

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.36), jacket);
  torso.position.y = 1.42;
  torso.castShadow = true;
  body.add(torso);

  // shirt triangle
  const shirtMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.06), shirt);
  shirtMesh.position.set(0, 1.48, 0.19);
  body.add(shirtMesh);

  // head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 6), skin);
  neck.position.y = 1.86;
  body.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.32), skin);
  head.position.y = 2.08;
  head.castShadow = true;
  body.add(head);
  const hairMesh = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.16, 0.35), hair);
  hairMesh.position.set(0, 2.27, -0.005);
  body.add(hairMesh);
  const glasses = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.1, 0.05), glass);
  glasses.position.set(0, 2.12, 0.17);
  body.add(glasses);

  // arms (pivot at shoulder)
  const mkArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.4, 1.72, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.44, 0.19), jacket);
    upper.position.y = -0.22;
    upper.castShadow = true;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.17), skin);
    lower.position.y = -0.62;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.14), skin);
    hand.position.y = -0.86;
    pivot.add(upper, lower, hand);
    body.add(pivot);
    return pivot;
  };
  const armL = mkArm(-1);
  const armR = mkArm(1);

  // legs (pivot at hip)
  const mkLeg = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.16, 1.02, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.46, 0.24), pants);
    thigh.position.y = -0.24;
    thigh.castShadow = true;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.44, 0.22), pants);
    shin.position.y = -0.68;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.34), shoes);
    shoe.position.set(0, -0.94, 0.05);
    pivot.add(thigh, shin, shoe);
    body.add(pivot);
    return pivot;
  };
  const legL = mkLeg(-1);
  const legR = mkLeg(1);

  // gun in right hand (hidden until armed)
  const gun = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.42), glass);
  barrel.position.z = 0.2;
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.09), glass);
  grip.position.set(0, -0.12, 0.04);
  gun.add(barrel, grip);
  gun.position.set(0, -0.9, 0.12);
  gun.visible = false;
  armR.add(gun);

  root.userData = { armL, armR, legL, legR, body, gun, head, torso };
  return root;
}

export class Player {
  constructor(game, x = 0, z = 0) {
    this.game = game;
    this.mesh = buildCharacterMesh();
    game.scene.add(this.mesh);
    this.pos = new THREE.Vector3(x, 0, z);
    this.yaw = 0;
    this.vel = new THREE.Vector2();
    this.health = 100;
    this.maxHealth = 100;
    this.armed = false;
    this.aiming = false;
    this.aimYaw = 0;
    this.inVehicle = null;
    this.walkPhase = 0;
    this.alive = true;
    this.respawnPoint = { x, z };
    this.shootCooldown = 0;
    this.recoil = 0;
    this.radius = 0.42;
    this.hurtCooldown = 0;
    this.sprinting = false;
    this._appliedCamera = null;
    this.invuln = 0;
    this.mesh.position.copy(this.pos);
  }

  get position() {
    return this.inVehicle ? this.inVehicle.pos : this.pos;
  }

  enterVehicle(v) {
    if (v.dead) return;
    this.inVehicle = v;
    v.driver = this;
    v.brakeInput = 0;
    v.throttle = 0;
    this.mesh.visible = false;
    this.game.audio.sfx('door');
    // if it's an NPC-driven car, kick them out and spook them
    if (v.ai) {
      v.ai = null;
      this.game.addWanted(1);
      this.game.notify('Grand theft auto', 'danger');
    }
    this.game.onEnterVehicle(v);
  }

  exitVehicle(force = false) {
    const v = this.inVehicle;
    if (!v) return;
    if (!force && Math.abs(v.speed) > 14) {
      this.game.notify('Too fast to jump out!', 'danger');
      return;
    }
    this.mesh.visible = true;
    const side = { x: Math.cos(v.yaw), z: -Math.sin(v.yaw) };
    this.pos.set(v.pos.x + side.x * 2.1, 0, v.pos.z + side.z * 2.1);
    this.pos.z = Math.min(this.pos.z, 580);
    this.yaw = v.yaw + Math.PI / 2;
    this.inVehicle = null;
    v.driver = null;
    v.throttle = 0;
    v.brakeInput = 1;
    this.game.audio.sfx('door');
    this.game.onExitVehicle(v);
  }

  takeDamage(amount, source = '') {
    if (!this.alive || this.invuln > 0) return;
    this.health -= amount;
    this.invuln = 0.12;
    this.game.onPlayerHurt(amount, source);
    if (this.health <= 0) {
      this.die();
    }
  }

  die() {
    this.alive = false;
    this.health = 0;
    if (this.inVehicle) this.exitVehicle(true);
    this.game.onPlayerDeath();
  }

  respawn() {
    const p = this.respawnPoint;
    this.pos.set(p.x, 0, p.z);
    this.health = this.maxHealth;
    this.alive = true;
    this.mesh.visible = true;
    this.vel.set(0, 0);
    this.invuln = 1.5;
    this.mesh.position.copy(this.pos);
    if (this.inVehicle) {
      this.inVehicle.driver = null;
      this.inVehicle = null;
    }
  }

  // ---------------------------------------------------------------- update
  update(dt, input, camYaw) {
    if (!this.alive) return;
    this.shootCooldown = Math.max(0, this.shootCooldown - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.hurtCooldown = Math.max(0, this.hurtCooldown - dt);
    this.recoil = damp(this.recoil, 0, 12, dt);

    if (this.inVehicle) {
      this.aiming = false;
      this._applyCharacterVehiclePose();
      return;
    }

    const { x: mx, y: my } = input.moveAxis();
    const moving = mx !== 0 || my !== 0;
    this.sprinting = input.down('ShiftLeft') || input.down('ShiftRight');
    const speed = this.sprinting ? 9.2 : 5.2;

    // camera-relative movement
    const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
    // camera forward on the ground = (-sin, -cos)
    const fwd = { x: -sin, z: -cos };
    const right = { x: cos, z: -sin };
    let dx = fwd.x * -my + right.x * mx;
    let dz = fwd.z * -my + right.z * mx;
    const len = Math.hypot(dx, dz);
    if (len > 0.001) {
      dx /= len;
      dz /= len;
    }

    const accel = moving ? 40 : 22;
    this.vel.x = damp(this.vel.x, dx * speed, accel / 2, dt);
    this.vel.y = damp(this.vel.y, dz * speed, accel / 2, dt);

    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.y * dt;

    // world bounds & water
    this.pos.x = clamp(this.pos.x, -600, 600);
    this.pos.z = clamp(this.pos.z, -600, 585);

    // collision push-out
    for (const c of this.game.city.colliders) {
      if (this.pos.x + this.radius > c.minX && this.pos.x - this.radius < c.maxX &&
          this.pos.z + this.radius > c.minZ && this.pos.z - this.radius < c.maxZ) {
        const fixed = resolveCircleAABB(this.pos.x, this.pos.z, this.radius, c);
        if (fixed) {
          this.pos.x = fixed.x;
          this.pos.z = fixed.z;
        }
      }
    }

    // face direction
    if (moving) {
      const want = Math.atan2(dx, dz);
      this.yaw = damp(this.yaw, this.yaw + shortestAngle(this.yaw, want), 14, dt);
    } else if (this.armed) {
      // strafe-aim: face the camera
      this.yaw = damp(this.yaw, this.yaw + shortestAngle(this.yaw, camYaw + Math.PI), 10, dt);
    }

    // animation
    const spd = Math.hypot(this.vel.x, this.vel.y);
    this.walkPhase += spd * dt * 2.4;
    const swing = Math.sin(this.walkPhase) * Math.min(spd / 5, 1.2) * 0.75;
    const ud = this.mesh.userData;
    ud.legL.rotation.x = swing;
    ud.legR.rotation.x = -swing;
    ud.body.position.y = Math.abs(Math.sin(this.walkPhase)) * Math.min(spd / 5, 1) * 0.05;

    if (this.aiming) {
      ud.armR.rotation.x = -1.45;
      ud.armL.rotation.x = -1.2;
      ud.armL.rotation.z = 0.25;
      ud.body.rotation.x = 0;
    } else {
      ud.armL.rotation.x = -swing * 0.9;
      ud.armR.rotation.x = swing * 0.9;
      ud.armL.rotation.z = 0;
      ud.body.rotation.x = -0.05;
    }
    ud.gun.visible = this.armed;
    ud.gun.rotation.x = this.recoil * -0.8;

    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
  }

  _applyCharacterVehiclePose() {
    this.mesh.position.copy(this.inVehicle.pos);
    this.mesh.rotation.set(0, this.inVehicle.yaw, this.inVehicle.bodyRoll);
  }

  // muzzle spawn point in world space
  muzzle() {
    const dir = { x: Math.sin(this.yaw), z: Math.cos(this.yaw) };
    return {
      x: this.pos.x + dir.x * 0.9,
      y: 1.5,
      z: this.pos.z + dir.z * 0.9,
      dir,
    };
  }
}
