import * as THREE from 'three';
import { clamp, damp, shortestAngle } from '../core/utils.js';

/**
 * Third-person orbit camera. Mouse orbit while on foot + auto-follow
 * behind vehicles based on speed, with a slight look-ahead and FOV kick.
 */
export class CameraRig {
  constructor(camera, game) {
    this.camera = camera;
    this.game = game;
    this.yaw = 0;
    this.pitch = 0.22;
    this.dist = 6.5;
    this.targetDist = 6.5;
    this.pos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.shake = 0;
    this.shakeTime = 0;
    this.mode = 'foot';
    this.aimFov = 62;
    this.baseFov = 64;
    this.autoAlign = true;
    this.time = 0;
  }

  addShake(amount) {
    this.shake = Math.min(1.6, this.shake + amount);
    this.shakeTime = 0.2;
  }

  update(dt, input, player) {
    this.time += dt;
    const v = player.inVehicle;
    const target = player.position;

    // ---------------- mouse look
    if (input.locked || input.touchLook) {
      const sens = 0.0022;
      this.yaw -= input.mouse.dx * sens;
      this.pitch = clamp(this.pitch + input.mouse.dy * sens, -0.42, 1.02);
    }

    if (v) {
      this.mode = 'vehicle';
      const spd = Math.abs(v.speed);
      // gently rotate behind the car while driving
      if (this.autoAlign && spd > 1.4) {
        const behind = v.yaw;
        const alignRate = clamp(spd / v.spec.top, 0, 1) * 0.9 + 0.35;
        this.yaw += shortestAngle(this.yaw, behind) * Math.min(1, dt * alignRate * 2.2);
      }
      this.targetDist = 8.2 + clamp(spd / v.spec.top, 0, 1) * 2.4;
      this.dist = damp(this.dist, this.targetDist, 4, dt);
      const spd01 = clamp(spd / v.spec.top, 0, 1);
      const fov = this.baseFov + spd01 * 14 + (v.nitroBoost ? 6 : 0);
      this.camera.fov = damp(this.camera.fov, fov, 3, dt);
      this.pitch = damp(this.pitch, 0.13 + spd01 * 0.05, 2.5, dt);
    } else {
      this.mode = 'foot';
      this.targetDist = player.aiming ? 3.6 : 6.2;
      this.dist = damp(this.dist, this.targetDist, 6, dt);
      const fov = player.aiming ? 52 : this.baseFov;
      this.camera.fov = damp(this.camera.fov, fov, 6, dt);
      this.pitch = clamp(this.pitch, -0.42, 1.02);
    }

    // ---------------- desired position
    const focusY = v ? 1.45 : player.aiming ? 1.72 : 1.6;
    const shoulder = v ? 0 : player.aiming ? 0.55 : 0.35;
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);

    const backX = sy * cp;
    const backZ = cy * cp;
    const side = { x: cy, z: -sy };

    let px = target.x + backX * this.dist + side.x * shoulder;
    let pz = target.z + backZ * this.dist + side.z * shoulder;
    let py = focusY + this.dist * sp + 0.9;

    // look-ahead at speed
    if (v) {
      const lookAhead = clamp(v.speed * 0.22, -2, 6);
      px += Math.sin(v.yaw) * lookAhead * 0.25;
      pz += Math.cos(v.yaw) * lookAhead * 0.25;
    }

    // ---------------- collision: keep camera out of buildings
    const collide = this.game.city.colliderAt(px, pz, 0.6);
    if (collide) {
      this.dist = Math.max(2.2, this.dist * 0.72);
      px = target.x + backX * this.dist + side.x * shoulder;
      pz = target.z + backZ * this.dist + side.z * shoulder;
      py = focusY + this.dist * sp + 0.9;
    }

    // ---------------- smooth follow
    const posLerp = v ? 9 : 12;
    this.camera.position.x = damp(this.camera.position.x, px, posLerp, dt);
    this.camera.position.y = damp(this.camera.position.y, py, posLerp, dt);
    this.camera.position.z = damp(this.camera.position.z, pz, posLerp, dt);
    // never below ground
    this.camera.position.y = Math.max(0.6, this.camera.position.y);

    // ---------------- look target
    const lx = target.x + (v ? Math.sin(v.yaw) * 2.4 : 0);
    const lz = target.z + (v ? Math.cos(v.yaw) * 2.4 : 0);
    const ly = focusY + 0.18;
    this.look.x = damp(this.look.x, lx, 14, dt);
    this.look.y = damp(this.look.y, ly, 14, dt);
    this.look.z = damp(this.look.z, lz, 14, dt);

    // ---------------- shake
    if (this.shake > 0.001) {
      this.shake = Math.max(0, this.shake - dt * 3.4);
      const s = this.shake * this.shake * 0.35;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
      this.camera.position.z += (Math.random() - 0.5) * s;
      this.look.x += (Math.random() - 0.5) * s * 0.5;
      this.look.y += (Math.random() - 0.5) * s * 0.5;
    }

    this.camera.lookAt(this.look);
    this.camera.updateProjectionMatrix();
  }

  // Where the player should aim: camera forward flattened
  aimDirection() {
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    dir.y = 0;
    dir.normalize();
    return { x: dir.x, z: dir.z };
  }
}
