import * as THREE from 'three';
import { mergeGeos } from '../world/city.js';
import { clamp, damp, TAU, shortestAngle, resolveCircleAABB } from '../core/utils.js';

export const CAR_TYPES = {
  sedan:    { len: 4.6, wid: 2.0, hgt: 1.05, mass: 1.0, accel: 11, top: 38, grip: 7.0, name: 'SENTINEL' },
  sports:   { len: 4.5, wid: 2.05, hgt: 0.86, mass: 0.85, accel: 17, top: 52, grip: 8.6, name: 'INFERNUS' },
  muscle:   { len: 5.0, wid: 2.1, hgt: 1.02, mass: 1.15, accel: 15, top: 46, grip: 5.4, name: 'VOODOO' },
  suv:      { len: 5.2, wid: 2.2, hgt: 1.5, mass: 1.35, accel: 9.5, top: 33, grip: 6.2, name: 'LANDSTALKER' },
  taxi:     { len: 4.7, wid: 2.0, hgt: 1.1, mass: 1.0, accel: 11, top: 38, grip: 7.0, name: 'CABBIE' },
  police:   { len: 4.9, wid: 2.05, hgt: 1.1, mass: 1.1, accel: 15, top: 47, grip: 8.2, name: 'VCPD CRUISER' },
  van:      { len: 5.4, wid: 2.15, hgt: 1.9, mass: 1.4, accel: 8.5, top: 30, grip: 6.0, name: 'BURRITO' },
  supercar: { len: 4.6, wid: 2.1, hgt: 0.76, mass: 0.8, accel: 19, top: 58, grip: 9.2, name: 'CHEETAH' },
};

const PAINTS = [0xff2d95, 0x22e6ff, 0xf5f0ff, 0x1b1b26, 0xffcf5c, 0x6a2cff, 0x24c98a, 0xff6f3d, 0x8f9bb3, 0xb21f4f];

let sharedMats = null;
function mats() {
  if (sharedMats) return sharedMats;
  const M = THREE.MeshStandardMaterial;
  sharedMats = {
    glass: new M({ color: 0x0d1420, roughness: 0.08, metalness: 0.95, transparent: true, opacity: 0.78 }),
    rubber: new M({ color: 0x0c0c10, roughness: 0.95 }),
    rim: new M({ color: 0xc9d3e0, roughness: 0.25, metalness: 1 }),
    chrome: new M({ color: 0xd8e2ee, roughness: 0.12, metalness: 1 }),
    black: new M({ color: 0x14141c, roughness: 0.7 }),
    headlight: new THREE.MeshBasicMaterial({ color: 0xfff6d8, toneMapped: false }),
    taillight: new THREE.MeshBasicMaterial({ color: 0xff2a4a, toneMapped: false }),
    paintCache: new Map(),
    policeBlue: new THREE.MeshBasicMaterial({ color: 0x2f6bff, toneMapped: false }),
    policeRed: new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false }),
  };
  return sharedMats;
}

function paintMat(color) {
  const m = mats();
  if (!m.paintCache.has(color)) {
    m.paintCache.set(
      color,
      new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.72, envMapIntensity: 1.4 })
    );
  }
  return m.paintCache.get(color);
}

// ---------------------------------------------------------------------------
// Car mesh: merged body (1 draw call) + 4 wheels + lights
// ---------------------------------------------------------------------------
export function buildCarMesh(type, color) {
  const spec = CAR_TYPES[type] || CAR_TYPES.sedan;
  const L = spec.len, W = spec.wid, H = spec.hgt;
  const paint = paintMat(color);
  const M = mats();
  const bodyParts = [];
  const glassParts = [];
  const chromeParts = [];

  const add = (arr, geo) => arr.push(geo);

  const isSuv = type === 'suv' || type === 'van';
  const boxH = isSuv ? H * 0.55 : H * 0.36;

  // lower body
  const lower = new THREE.BoxGeometry(W, boxH, L);
  lower.translate(0, 0.42 + boxH / 2, 0);
  add(bodyParts, lower);

  // hood / trunk taper (front & rear slabs)
  const nose = new THREE.BoxGeometry(W * 0.94, boxH * 0.55, L * 0.24);
  nose.translate(0, 0.42 + boxH * 0.62, L * 0.42);
  add(bodyParts, nose);
  const tail = new THREE.BoxGeometry(W * 0.94, boxH * 0.6, L * 0.18);
  tail.translate(0, 0.42 + boxH * 0.65, -L * 0.44);
  add(bodyParts, tail);

  // cabin / greenhouse
  const cabinH = isSuv ? H * 0.62 : H * 0.5;
  const cabinL = isSuv ? L * 0.56 : L * 0.42;
  const cabin = new THREE.BoxGeometry(W * 0.86, cabinH, cabinL);
  cabin.translate(0, 0.42 + boxH + cabinH / 2, isSuv ? -L * 0.03 : -L * 0.06);
  add(bodyParts, cabin);

  // roof
  const roof = new THREE.BoxGeometry(W * 0.8, 0.09, cabinL * 0.94);
  roof.translate(0, 0.42 + boxH + cabinH, isSuv ? -L * 0.03 : -L * 0.06);
  add(bodyParts, roof);

  // windshield + rear glass + sides
  const ws = new THREE.BoxGeometry(W * 0.82, cabinH * 0.92, 0.1);
  ws.rotateX(-0.42);
  ws.translate(0, 0.42 + boxH + cabinH * 0.5, (isSuv ? -L * 0.03 : -L * 0.06) + cabinL / 2 + 0.02);
  add(glassParts, ws);
  const rg = new THREE.BoxGeometry(W * 0.82, cabinH * 0.9, 0.1);
  rg.rotateX(0.42);
  rg.translate(0, 0.42 + boxH + cabinH * 0.5, (isSuv ? -L * 0.03 : -L * 0.06) - cabinL / 2 - 0.02);
  add(glassParts, rg);
  for (const sd of [-1, 1]) {
    const sg = new THREE.BoxGeometry(0.08, cabinH * 0.78, cabinL * 0.92);
    sg.translate(sd * (W * 0.86) / 2, 0.42 + boxH + cabinH * 0.5, isSuv ? -L * 0.03 : -L * 0.06);
    add(glassParts, sg);
  }

  // bumpers + skirts
  for (const z of [1, -1]) {
    const b = new THREE.BoxGeometry(W * 1.0, 0.28, 0.4);
    b.translate(0, 0.58, z * (L / 2 - 0.12));
    add(chromeParts, b);
  }
  const skirtL = new THREE.BoxGeometry(0.14, 0.16, L * 0.78);
  skirtL.translate(W / 2 - 0.02, 0.46, 0);
  add(chromeParts, skirtL);
  const skirtR = skirtL.clone();
  skirtR.translate(-W + 0.04, 0, 0);
  add(chromeParts, skirtR);

  // spoiler for sports/supercar
  if (type === 'sports' || type === 'supercar' || type === 'muscle') {
    const sp = new THREE.BoxGeometry(W * 0.86, 0.08, 0.34);
    sp.translate(0, 0.42 + boxH + 0.45, -L * 0.46);
    add(chromeParts, sp);
    for (const sd of [-1, 1]) {
      const st = new THREE.BoxGeometry(0.09, 0.35, 0.18);
      st.translate(sd * W * 0.34, 0.42 + boxH + 0.27, -L * 0.46);
      add(chromeParts, st);
    }
  }
  // taxi roof sign
  if (type === 'taxi') {
    const sign = new THREE.BoxGeometry(0.9, 0.24, 0.32);
    sign.translate(0, 0.42 + boxH + cabinH + 0.16, -L * 0.02);
    add(chromeParts, sign);
  }

  const group = new THREE.Group();
  const body = new THREE.Mesh(mergeGeos(bodyParts), paint);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  if (glassParts.length) group.add(new THREE.Mesh(mergeGeos(glassParts), M.glass));
  if (chromeParts.length) group.add(new THREE.Mesh(mergeGeos(chromeParts), M.chrome));

  // lights
  const headGeo = [];
  for (const sd of [-1, 1]) {
    const g = new THREE.BoxGeometry(0.5, 0.18, 0.08);
    g.translate(sd * W * 0.32, 0.72, L / 2 + 0.02);
    headGeo.push(g);
  }
  group.add(new THREE.Mesh(mergeGeos(headGeo), M.headlight));
  const tailGeo = [];
  for (const sd of [-1, 1]) {
    const g = new THREE.BoxGeometry(0.55, 0.16, 0.08);
    g.translate(sd * W * 0.32, 0.78, -L / 2 - 0.02);
    tailGeo.push(g);
  }
  group.add(new THREE.Mesh(mergeGeos(tailGeo), M.taillight));

  // police lightbar
  let lightbar = null;
  if (type === 'police') {
    lightbar = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.BoxGeometry(W * 0.6, 0.12, 0.4), M.black);
    bar.position.set(0, 0.42 + boxH + cabinH + 0.09, -L * 0.02);
    lightbar.add(bar);
    const blue = new THREE.Mesh(new THREE.BoxGeometry(W * 0.26, 0.16, 0.3), M.policeBlue.clone());
    blue.position.set(-W * 0.16, 0.42 + boxH + cabinH + 0.17, -L * 0.02);
    const red = new THREE.Mesh(new THREE.BoxGeometry(W * 0.26, 0.16, 0.3), M.policeRed.clone());
    red.position.set(W * 0.16, 0.42 + boxH + cabinH + 0.17, -L * 0.02);
    lightbar.add(blue, red);
    lightbar.userData.blue = blue;
    lightbar.userData.red = red;
    group.add(lightbar);
  }

  // wheels
  const wheels = [];
  const wheelR = isSuv ? 0.48 : 0.38;
  const wheelW = 0.32;
  const wgeo = new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 12);
  wgeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(wheelR * 0.55, wheelR * 0.55, wheelW + 0.02, 8);
  rimGeo.rotateZ(Math.PI / 2);
  const wx = W / 2 - 0.1;
  const wz = L / 2 - 0.95;
  const positions = [
    [wx, wz], [-wx, wz], [wx, -wz], [-wx, -wz],
  ];
  positions.forEach(([x, z], i) => {
    const wg = new THREE.Group();
    const tyre = new THREE.Mesh(wgeo, M.rubber);
    tyre.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, M.rim);
    wg.add(tyre, rim);
    wg.position.set(x, wheelR, z);
    wg.userData.spin = 0;
    wg.userData.front = i < 2;
    group.add(wg);
    wheels.push(wg);
  });

  group.userData.wheels = wheels;
  group.userData.lightbar = lightbar;
  group.userData.spec = spec;
  group.userData.length = L;
  group.userData.width = W;
  return group;
}

// ---------------------------------------------------------------------------
// Vehicle: arcade physics + optional AI
// ---------------------------------------------------------------------------
export class Vehicle {
  constructor(game, type = 'sedan', color = PAINTS[0], opts = {}) {
    this.game = game;
    this.type = type;
    this.spec = CAR_TYPES[type];
    this.color = color;
    this.mesh = buildCarMesh(type, color);
    this.mesh.userData.vehicle = this;
    game.scene.add(this.mesh);

    this.pos = new THREE.Vector3(opts.x || 0, 0, opts.z || 0);
    this.yaw = opts.yaw || 0;
    this.vel = new THREE.Vector2(0, 0); // world XZ
    this.speed = 0;
    this.steer = 0;
    this.throttle = 0;
    this.brakeInput = 0;
    this.handbrake = false;
    this.health = 100;
    this.driver = null;            // player | npc
    this.isPolice = type === 'police';
    this.ai = null;                // AI driver state
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.wheelSpin = 0;
    this.nitro = 100;
    this.lastCrash = 0;
    this.radius = Math.max(this.spec.len, this.spec.wid) * 0.42;
    this.braking = false;
    this.reverse = false;
    this.dead = false;
    this.mesh.position.set(this.pos.x, 0, this.pos.z);
    this.mesh.rotation.y = this.yaw;
  }

  get forwardVec() {
    return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) };
  }

  setAI(mode) {
    this.ai = {
      mode,
      target: null,
      laneOffset: (Math.random() < 0.5 ? -1 : 1) * 3.0,
      axis: Math.random() < 0.5 ? 'x' : 'z',
      dir: Math.random() < 0.5 ? 1 : -1,
      cruise: 13 + Math.random() * 9,
      stuckTimer: 0,
      honkTimer: 0,
    };
  }

  // ---------------------------------------------------------------- physics
  update(dt, ctx) {
    if (this.dead) return;
    const spec = this.spec;
    const fwd = this.forwardVec;
    const right = { x: fwd.z, z: -fwd.x };

    let vF = this.vel.x * fwd.x + this.vel.y * fwd.z;
    let vL = this.vel.x * right.x + this.vel.y * right.z;

    const grounded = this.pos.y < 0.6;

    // --- engine / brakes
    let accel = 0;
    if (grounded) {
      if (this.throttle > 0) {
        // power curve: strong low-end pull, asymptote at the car's top speed
        const ratio = clamp(vF / spec.top, 0, 1);
        accel += spec.accel * Math.max(0, 1 - ratio * ratio) * this.throttle;
      }
      if (this.throttle < 0) {
        if (vF > 0.4) accel += 26 * this.throttle; // braking
        else accel += spec.accel * 0.55 * this.throttle; // reverse
      }
      if (this.brakeInput > 0) {
        accel -= Math.sign(vF) * 22 * this.brakeInput;
        this.braking = true;
      } else this.braking = false;
    }
    vF += accel * dt;

    // rolling + aero drag, plus engine braking when coasting
    const coasting = this.throttle === 0 && this.brakeInput === 0;
    const linearDrag = 0.06 + (coasting ? 0.5 : 0);
    const dragAccel = vF * linearDrag + Math.sign(vF) * 0.0006 * vF * vF;
    vF -= dragAccel * dt;
    if (Math.abs(vF) < 0.06) vF = 0;

    // nitro (player only)
    if (this.nitroBoost) {
      vF += 26 * dt;
      this.nitro = Math.max(0, this.nitro - 34 * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + 9 * dt);
    }

    // --- lateral grip
    const grip = this.handbrake ? 1.05 : spec.grip;
    vL *= Math.exp(-grip * dt);

    // --- steering
    const speedFactor = clamp(Math.abs(vF) / 9, 0, 1);
    const maxSteerAngle = 0.62 - clamp(Math.abs(vF) / spec.top, 0, 1) * 0.34;
    this.steer = damp(this.steer, this.steerInput || 0, 9, dt);
    const turnRate = this.steer * maxSteerAngle * speedFactor * (vF < -0.2 ? -1 : 1) * 2.2;
    this.yaw += turnRate * dt * (this.handbrake ? 1.25 : 1);

    // rebuild velocity in new heading
    const nf = this.forwardVec;
    const nr = { x: nf.z, z: -nf.x };
    this.vel.x = nf.x * vF + nr.x * vL;
    this.vel.y = nf.z * vF + nr.z * vL;

    // --- integrate
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.y * dt;
    this.speed = vF;

    // --- collision with buildings / palms / seawall
    const hit = this.game.city.colliderAt(this.pos.x, this.pos.z, this.radius * 0.9);
    if (hit) {
      const fixed = resolveCircleAABB(this.pos.x, this.pos.z, this.radius * 0.95, hit);
      if (fixed) {
        this.pos.x = fixed.x;
        this.pos.z = fixed.z;
        const impact = Math.abs(vF);
        if (impact > 4) {
          // nose-on test: reflect
          const vlen = Math.hypot(this.vel.x, this.vel.y) || 1;
          const nx = (this.pos.x - (hit.minX + hit.maxX) / 2);
          const nz = (this.pos.z - (hit.minZ + hit.maxZ) / 2);
          const nlen = Math.hypot(nx, nz) || 1;
          const dot = (this.vel.x * nx + this.vel.y * nz) / (vlen * nlen);
          if (dot < 0) {
            this.vel.x *= -0.32;
            this.vel.y *= -0.32;
          }
          this.game.onCarCrash(this, impact);
        } else {
          this.vel.x *= 0.5;
          this.vel.y *= 0.5;
        }
      }
    }

    // --- keep inside the world / out of the ocean
    const lim = 620;
    if (this.pos.x > lim) this.pos.x = lim;
    if (this.pos.x < -lim) this.pos.x = -lim;
    if (this.pos.z > 582) { this.pos.z = 582; this.vel.y = -Math.abs(this.vel.y) * 0.2; }
    if (this.pos.z < -lim) this.pos.z = -lim;

    // --- visual body motion
    const targetRoll = clamp(-this.steer * clamp(vF / spec.top, -1, 1) * 0.10, -0.12, 0.12);
    this.bodyRoll = damp(this.bodyRoll, targetRoll, 6, dt);
    const targetPitch = clamp((this.throttle > 0 ? -0.03 : 0) + (this.brakeInput > 0 || this.throttle < 0 ? 0.045 : 0), -0.06, 0.06);
    this.bodyPitch = damp(this.bodyPitch, targetPitch, 6, dt);

    // --- wheels
    const spinSpeed = vF / 0.38;
    this.wheelSpin += spinSpeed * dt;
    const wheels = this.mesh.userData.wheels;
    for (const w of wheels) {
      w.rotation.x = this.wheelSpin;
      if (w.userData.front) w.rotation.y = this.steer * 0.42;
    }

    // --- apply transform
    this.mesh.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.mesh.rotation.y = this.yaw;
    this.mesh.rotation.z = this.bodyRoll;
    this.mesh.rotation.x = this.bodyPitch;

    // --- police lights
    if (this.isPolice && this.game) {
      this._updateLightbar(dt);
    }

    // --- engine sound for player
    if (this.driver === this.game.player) {
      this.game.audio.updateEngine(clamp(Math.abs(vF) / spec.top, 0, 1), this.throttle, true);
    }

    // --- smoke when drifting
    if (this.handbrake && Math.abs(vF) > 8) this._driftSmoke(dt);
  }

  _updateLightbar(dt) {
    const lb = this.mesh.userData.lightbar;
    if (!lb) return;
    const t = performance.now() * 0.006;
    const on = Math.sin(t) > 0;
    const blue = lb.userData.blue;
    const red = lb.userData.red;
    blue.visible = on;
    red.visible = !on;
    if (this.game.pointLight) {
      this.game.pointLight.color.setHex(on ? 0x2f6bff : 0xff2a2a);
      this.game.pointLight.position.set(this.pos.x, 2.6, this.pos.z);
    }
  }

  _driftSmoke(dt) {
    if (!this.game.fireSmoke) return;
    this._smokeT = (this._smokeT || 0) + dt;
    if (this._smokeT > 0.05) {
      this._smokeT = 0;
      this.game.fireSmoke(this.pos.x, this.pos.z, 0xf4e3ff, 1.4);
    }
  }

  damage(amount) {
    this.health -= amount;
    if (this.health <= 0 && !this.dead) {
      this.explode();
    }
  }

  explode() {
    this.dead = true;
    this.game.explosion(this.pos.x, this.pos.z);
    this.mesh.visible = false;
    if (this.driver === this.game.player) {
      this.game.player.takeDamage(55, 'vehicle explosion');
      this.game.player.exitVehicle(true);
    }
    if (this.ai) this.ai = null;
    setTimeout(() => {
      this.game.removeVehicle(this);
    }, 6000);
  }

  // AI driving on the road grid
  updateAI(dt, playerPos) {
    if (!this.ai) return;
    const ai = this.ai;
    const road = this.game.city.nearestRoadPoint(this.pos.x, this.pos.z);
    const targetSpeed = this.isPolice ? 22 : ai.cruise;

    if (ai.mode === 'chase' && playerPos) {
      const dx = playerPos.x - this.pos.x;
      const dz = playerPos.z - this.pos.z;
      const distP = Math.hypot(dx, dz);
      const desired = Math.atan2(dx, dz);
      let diff = shortestAngle(this.yaw, desired);
      this.steerInput = clamp(diff * 2.2, -1, 1);
      this.throttle = distP > 12 ? (Math.abs(diff) > 1.6 ? 0.25 : 1) : -0.4;
      this.brakeInput = Math.abs(diff) > 0.9 && this.speed > 18 ? 0.6 : 0;
      this.handbrake = Math.abs(diff) > 1.3 && this.speed > 14;
      if (distP < 16 && this.speed < 3) this.throttle = 0;
      return;
    }

    // --- patrol / commute: follow the current road axis
    const lane = ai.laneOffset;
    let tx, tz;
    if (ai.axis === 'x') {
      tz = road.z + lane;
      tx = this.pos.x + ai.dir * 24;
    } else {
      tx = road.x + lane;
      tz = this.pos.z + ai.dir * 24;
    }
    const dx = tx - this.pos.x;
    const dz = tz - this.pos.z;
    const desired = Math.atan2(dx, dz);
    const diff = shortestAngle(this.yaw, desired);
    this.steerInput = clamp(diff * 2.6, -1, 1);

    // arrival at intersection => maybe turn
    const nearNodeX = Math.abs(this.pos.x - road.x) < 7;
    const nearNodeZ = Math.abs(this.pos.z - road.z) < 7;
    if (nearNodeX && nearNodeZ && this._turnCooldown === undefined) {
      this._turnCooldown = 1.6;
    }
    if (this._turnCooldown !== undefined) {
      this._turnCooldown -= dt;
      if (this._turnCooldown <= 0) {
        this._turnCooldown = undefined;
        if (Math.random() < 0.42) {
          const wasAxis = ai.axis;
          ai.axis = wasAxis === 'x' ? 'z' : 'x';
          ai.dir = Math.random() < 0.5 ? 1 : -1;
        }
      }
    }

    this.throttle = this.speed < targetSpeed ? 0.75 : 0;
    this.brakeInput = this.speed > targetSpeed + 4 ? 0.5 : 0;
    this.handbrake = false;

    // obstacle ahead? brake
    const ahead = this.game.vehicleAhead(this);
    if (ahead && ahead < 9) {
      this.throttle = 0;
      this.brakeInput = 1;
      ai.honkTimer -= dt;
      if (ai.honkTimer <= 0) {
        ai.honkTimer = 4 + Math.random() * 5;
        this.game.audio.sfx('horn');
      }
    }

    // stuck recovery
    if (Math.abs(this.speed) < 0.6) {
      ai.stuckTimer += dt;
      if (ai.stuckTimer > 3.5) {
        ai.stuckTimer = 0;
        ai.dir *= -1;
        this.yaw += Math.PI;
      }
    } else ai.stuckTimer = 0;
  }
}
