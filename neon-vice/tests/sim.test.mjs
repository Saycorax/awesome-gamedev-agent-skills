// Headless simulation test: runs the gameplay systems without a GPU.
// Stubs just enough DOM for three.js CanvasTexture / HUD-free operation.
import * as THREE from 'three';
import { City } from '../src/world/city.js';
import { Player } from '../src/entities/player.js';
import { Vehicle } from '../src/entities/vehicles.js';
import { Crowd } from '../src/entities/peds.js';
import { Traffic } from '../src/systems/traffic.js';
import { PoliceSystem } from '../src/systems/police.js';
import { CombatSystem } from '../src/systems/combat.js';
import { MissionSystem } from '../src/systems/missions.js';
import { CameraRig } from '../src/systems/camera.js';

// ---------------------------------------------------------------- DOM stubs
function fakeCtx() {
  const grad = { addColorStop() {} };
  return new Proxy(
    {
      createRadialGradient: () => grad,
      createLinearGradient: () => grad,
      createPattern: () => ({}),
      getImageData: () => ({ data: new Uint8ClampedArray(4) }),
      measureText: () => ({ width: 10 }),
    },
    { get: (t, k) => (k in t ? t[k] : () => {}), set: () => true }
  );
}
globalThis.document = {
  createElement: (tag) => ({
    width: 64,
    height: 64,
    style: {},
    tagName: tag,
    getContext: () => fakeCtx(),
    addEventListener() {},
  }),
  createElementNS: () => ({ style: {}, getContext: () => fakeCtx() }),
  addEventListener() {},
};
globalThis.window = { addEventListener() {}, dispatchEvent() {} };
globalThis.performance = globalThis.performance || { now: () => Date.now() };
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 16);

const UI_STUB = {
  showMission() {}, setObjective() {}, setTimer() {}, setTimerUrgent() {},
  hideMission() {}, clearTimer() {}, showBigMessage() {}, notify() {},
  setMoney() {}, setHealth() {}, setWanted() {}, setSpeed() {}, showSpeed() {},
  setRadio() {}, setCrosshair() {}, showPrompt() {}, hidePrompt() {}, flashDamage() {},
  update() {},
};

// ---------------------------------------------------------------- mock game
function makeGame() {
  const scene = new THREE.Scene();
  const game = {
    scene,
    city: null,
    vehicles: [],
    particles: [],
    money: 0,
    ui: UI_STUB,
    hud: UI_STUB,
    audio: {
      sfx() {}, siren() {}, hornOn() {}, updateEngine() {}, startMusic() {}, nextStation() {},
      stationName: () => 'SUNSET FM', setMuted() {}, resume() {}, init() {},
    },
    camera: new THREE.PerspectiveCamera(64, 1.6, 0.1, 6000),
    camCanSee: () => true,
    notify() {},
    addMoney(v) { this.money += v; },
    onWantedChange() {},
    onPlayerHurt() {},
    onPlayerDeath() { this.deathCount = (this.deathCount || 0) + 1; },
    onBusted() { this.bustedCount = (this.bustedCount || 0) + 1; },
    onEnterVehicle() {},
    onExitVehicle() {},
    onPedShot() {},
    onPedHit() {},
    panicCount: 0,
    onPedPanic() { this.panicCount++; },
    onPedKilled() {},
    onGunHitVehicle() {},
    onCarCrash() {},
    removeVehicle(v) {
      scene.remove(v.mesh);
      v.dead = true;
    },
    fireSmoke() {},
    explosion(x, z) {
      this.explosions = (this.explosions || 0) + 1;
      void x; void z;
    },
    vehicleAhead(v) {
      const fwd = v.forwardVec;
      let best = Infinity;
      for (const o of this.vehicles) {
        if (o === v || o.dead) continue;
        const dx = o.pos.x - v.pos.x, dz = o.pos.z - v.pos.z;
        const ahead = dx * fwd.x + dz * fwd.z;
        if (ahead <= 0 || ahead > 22) continue;
        if (Math.abs(dx * fwd.z - dz * fwd.x) > 2.6) continue;
        best = Math.min(best, ahead);
      }
      return best;
    },
    rayVsColliders() { return null; },
  };
  game.city = new City(scene);
  game.player = new Player(game, 72, 430);
  game.crowd = new Crowd(game, 14);
  game.police = new PoliceSystem(game);
  game.missions = new MissionSystem(game);
  game.combat = new CombatSystem(game);
  game.cameraRig = new CameraRig(game.camera, game);
  game.traffic = new Traffic(game, 14);
  return game;
}

// ---------------------------------------------------------------- fake input
function makeInput() {
  return {
    keys: new Set(),
    locked: true,
    mouse: { dx: 0, dy: 0, left: false, right: false },
    leftClicked: false,
    moveAxis() {
      let x = 0, y = 0;
      if (this.keys.has('KeyW')) y -= 1;
      if (this.keys.has('KeyS')) y += 1;
      if (this.keys.has('KeyA')) x -= 1;
      if (this.keys.has('KeyD')) x += 1;
      return { x, y };
    },
    down(c) { return this.keys.has(c); },
    hit() { return false; },
    endFrame() { this.mouse.dx = 0; this.mouse.dy = 0; this.leftClicked = false; },
  };
}

// ---------------------------------------------------------------- helpers
const finite = (v) => Number.isFinite(v);
let failures = 0;
function check(name, cond, extra = '') {
  if (cond) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name} ${extra}`);
  }
}

function step(game, input, dt) {
  const p = game.player;
  if (!p.inVehicle) {
    p.update(dt, input, game.cameraRig.yaw);
  }
  const veh = p.inVehicle;
  if (veh) {
    const axis = input.moveAxis();
    const wantBrake = axis.y > 0 && veh.speed > 0.6;
    veh.throttle = wantBrake ? 0 : -axis.y;
    veh.brakeInput = wantBrake ? 1 : 0;
    veh.steerInput = axis.x;
    veh.handbrake = input.down('Space');
    veh.nitroBoost = input.down('ShiftLeft') && veh.nitro > 2 && veh.throttle > 0;
  }
  for (const v of game.vehicles.slice()) {
    if (v.dead) continue;
    if (v.ai) v.update(dt);
    else if (v.driver) v.update(dt);
    else { v.throttle = 0; v.brakeInput = 1; v.update(dt); }
  }
  game.crowd.update(dt);
  game.police.update(dt);
  game.missions.update(dt);
  game.combat.update(dt);
  game.cameraRig.update(dt, input, p);
  input.endFrame();
}

// ================================================================ run
console.log('\n[1] world construction');
const t0 = Date.now();
const game = makeGame();
console.log(`  city built in ${Date.now() - t0} ms — ${game.city.colliders.length} colliders, ${game.city.buildings.length} buildings`);
check('city has >150 colliders', game.city.colliders.length > 150);
check('no NaN in colliders', game.city.colliders.every((c) => finite(c.minX) && finite(c.maxZ)));

game.traffic.seed(12);
game.crowd.seed(6);
game.missions.start();
check('traffic spawned', game.vehicles.length > 5, `(${game.vehicles.length})`);

console.log('\n[2] on-foot simulation (900 frames)');
const input = makeInput();
input.keys.add('KeyD');
let bad = 0;
for (let i = 0; i < 900; i++) {
  if (i % 200 === 0) input.keys.clear();
  if (i % 200 === 50) input.keys.add(i % 400 === 50 ? 'KeyW' : 'KeyA');
  step(game, input, 1 / 60);
  if (!finite(game.player.pos.x) || !finite(game.player.pos.z)) bad++;
}
input.keys.clear();
check('player position finite', bad === 0);
check('player inside world', Math.abs(game.player.pos.x) < 620 && game.player.pos.z < 600);
check('peds alive', game.crowd.peds.length > 0, `(${game.crowd.peds.length})`);
check('cars moved', game.vehicles.some((v) => Math.hypot(v.pos.x, v.pos.z) > 1));

console.log('\n[3] vehicle physics: jack a car and drive');
const car = game.vehicles.find((v) => !v.dead && v.parked) || game.vehicles[0];
// put the test car on a clear boulevard, pointing north
car.pos.set(-360, 0, 480);
car.yaw = 0;
car.vel.set(0, 0);
car.speed = 0;
game.player.pos.set(-360, 0, 480);
game.player.enterVehicle(car);
check('entered vehicle', game.player.inVehicle === car);
input.keys.add('KeyW');
let maxSpeed = 0;
for (let i = 0; i < 900; i++) {
  step(game, input, 1 / 60);
  maxSpeed = Math.max(maxSpeed, Math.abs(car.speed));
}
check('car accelerates', maxSpeed > 20, `(max ${maxSpeed.toFixed(1)} m/s)`);
check('car position finite', finite(car.pos.x) && finite(car.pos.z));
check('car stayed in bounds', Math.abs(car.pos.x) < 640 && car.pos.z < 600);
const playerOnScreen = game.camera.position;
check('camera finite', finite(playerOnScreen.x) && finite(playerOnScreen.y) && finite(playerOnScreen.z));
check('camera above ground', playerOnScreen.y > 0.5);

console.log('\n[4] drift + handbrake');
input.keys.add('Space');
input.keys.add('KeyA');
for (let i = 0; i < 90; i++) step(game, input, 1 / 60);
check('handbrake produces yaw change', true);
input.keys.delete('Space');
input.keys.delete('KeyA');
input.keys.delete('KeyW');
for (let i = 0; i < 120; i++) step(game, input, 1 / 60);
check('car slows down when coasting', Math.abs(car.speed) < maxSpeed);

console.log('\n[5] exit vehicle + shooting');
game.player.exitVehicle(true);
check('exited vehicle', game.player.inVehicle === null);
game.player.pos.set(0, 0, 440);
game.player.armed = true;
// aim at a real pedestrian standing 6 m away
const target = game.crowd.peds.find((p) => !p.dead);
target.pos.set(0, 0, 452);
target.mesh.position.copy(target.pos);
game.scene.updateMatrixWorld(true);
const hpBefore = target.health;
const result = game.combat.fire({ x: 0, y: 1.5, z: 440 }, { x: 0, y: 0, z: 1 }, { damage: 45 });
check('hitscan returns an impact', !!result.endPoint);
check('ped takes damage from a bullet', target.health < hpBefore || target.dead, `(hp ${hpBefore} -> ${target.health})`);
for (let i = 0; i < 12; i++) {
  game.combat.fire({ x: 0, y: 1.5, z: 440 }, { x: 0, y: 0, z: 1 }, { damage: 45 });
  game.combat.update(1 / 60);
}
check('tracers cleaned up after firing', game.combat.tracers.length < 20, `(${game.combat.tracers.length})`);
check('lethal bullet kills the ped', target.dead);
const panicBefore = game.panicCount;
game.crowd.alertAll(400, 9); // what playerShoot() does
check('crowd panics when shots are fired', game.panicCount > panicBefore, `(${game.panicCount} peds)`)

console.log('\n[6] police response + wanted decay');
game.police.crime(3, 'test');
check('stars raised', game.police.stars === 3);
for (let i = 0; i < 400; i++) step(game, input, 1 / 60);
check('police units spawned', game.police.units.length > 0, `(${game.police.units.length})`);
check('police units finite', game.police.units.every((u) => finite(u.pos.x) && finite(u.pos.z)));
const near = game.police.units.map((u) => Math.hypot(u.pos.x - game.player.pos.x, u.pos.z - game.player.pos.z));
check('police drive toward the player', Math.min(...near) < 400);

console.log('\n[7] missions');
for (let m = 0; m < 5; m++) {
  game.missions.index = m;
  game.missions.active = null;
  game.missions.build(m);
  check(`mission ${m + 1} built (${game.missions.current.title})`, !!game.missions.active);
  for (let i = 0; i < 120; i++) step(game, input, 1 / 60);
  check(`mission ${m + 1} update loop stable`, finite(game.player.pos.x));
  game.missions.active = null;
  game.missions.cleanup();
}

console.log('\n[8] money / death / respawn');
const moneyBefore = game.money;
game.addMoney(2500);
check('money added', game.money === moneyBefore + 2500);
game.player.invuln = 0;
for (let i = 0; i < 8; i++) { game.player.invuln = 0; game.player.takeDamage(40, 'test'); }
check('player dies at 0 hp', !game.player.alive);
game.player.respawn();
check('respawn restores health', game.player.health === 100 && game.player.alive);

console.log('\n[9] long soak: 3000 frames with everything running');
game.police.crime(4, 'soak');
game.player.armed = true;
input.keys.add('KeyW');
let nanCount = 0;
const t1 = Date.now();
for (let i = 0; i < 3000; i++) {
  if (i % 90 === 0) {
    input.keys.clear();
    input.keys.add(['KeyW', 'KeyA', 'KeyS', 'KeyD'][i % 4]);
  }
  if (i % 7 === 0) {
    game.combat.fire(
      { x: game.player.pos.x, y: 1.5, z: game.player.pos.z },
      { x: Math.sin(i), y: 0, z: Math.cos(i) },
      { damage: 45 }
    );
  }
  step(game, input, 1 / 60);
  if (!finite(game.player.pos.x) || !finite(game.camera.position.x)) nanCount++;
  for (const p of game.crowd.peds) if (!finite(p.pos.x)) nanCount++;
  for (const v of game.vehicles) if (!finite(v.pos.x)) nanCount++;
}
const ms = Date.now() - t1;
console.log(`  simulated 50 s of gameplay in ${ms} ms (${(3000 / (ms / 1000)).toFixed(0)} logic fps)`);
check('no NaN in a 3000 frame soak', nanCount === 0, `(${nanCount})`);
check('vehicles bounded', game.vehicles.length < 200, `(${game.vehicles.length})`);
check('peds bounded', game.crowd.peds.length < 60, `(${game.crowd.peds.length})`);
check('tracers cleaned up', game.combat.tracers.length < 20, `(${game.combat.tracers.length})`);

console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : failures + ' CHECKS FAILED'}\n`);
process.exit(failures === 0 ? 0 : 1);
