import * as THREE from 'three';
import { City, GRID, CELL, BLOCK, CITY_HALF } from './world/city.js';
import { Sky } from './world/sky.js';
import { Input } from './core/input.js';
import { AudioEngine } from './core/audio.js';
import { Player } from './entities/player.js';
import { Vehicle, CAR_TYPES } from './entities/vehicles.js';
import { Crowd } from './entities/peds.js';
import { Traffic } from './systems/traffic.js';
import { PoliceSystem } from './systems/police.js';
import { CombatSystem } from './systems/combat.js';
import { MissionSystem } from './systems/missions.js';
import { CameraRig } from './systems/camera.js';
import { HUD } from './ui/hud.js';
import { TouchControls, TOUCH_CSS } from './ui/touch.js';
import { clamp, rand, pick, dist2 } from './core/utils.js';

const $ = (id) => document.getElementById(id);

class Game {
  constructor() {
    this.canvas = $('scene');
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.maxPixelRatio = Math.min(devicePixelRatio || 1, 1.6);
    this.pixelRatio = this.maxPixelRatio;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = !matchMedia('(pointer: coarse)').matches;
    this.frameSamples = [];
    this.quality = 1;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x4a1f45, 0.0016);

    this.camera = new THREE.PerspectiveCamera(64, innerWidth / innerHeight, 0.1, 6000);

    this.clock = new THREE.Clock();
    this.state = 'menu'; // menu | playing | paused | dead | busted
    this.money = 500;
    this.time = 0;
    this.vehicles = [];
    this.particles = [];
    this.pointLight = new THREE.PointLight(0xff2a2a, 0, 60, 2);
    this.scene.add(this.pointLight);
    this.cityConst = { GRID, CELL, BLOCK, CITY_HALF };
    this._buildWorld();
    this._bindUI();
    this._resize = () => this._onResize();
    addEventListener('resize', this._resize);
  }

  _buildWorld() {
    this.sky = new Sky(this.scene, this.renderer);
    this.city = new City(this.scene);
    this.audio = new AudioEngine();
    this.input = new Input(this.canvas);
    this.touch = new TouchControls(this);
    // touch look/aim should behave like a locked mouse
    if (this.touch.enabled) this.input.locked = true;
    if (this.touch.enabled) {
      const st = document.createElement('style');
      st.textContent = TOUCH_CSS;
      document.head.appendChild(st);
    }

    this.hud = new HUD(this);
    this.ui = this.hud; // alias used by the mission system
    this.combat = new CombatSystem(this);
    this.police = new PoliceSystem(this);
    this.traffic = new Traffic(this, 20);
    this.missions = new MissionSystem(this);
    this.cameraRig = new CameraRig(this.camera, this);

    // spawn player on Ocean Drive facing the beach
    const spawn = { x: 72, z: 430 };
    this.player = new Player(this, spawn.x, spawn.z);
    this.player.yaw = Math.PI;
    this.crowd = new Crowd(this, 30);

    this.traffic.seed(18);
    this.crowd.seed(18);
    this.missions.start();

    // start the camera behind the player (player faces inland, camera to the south)
    this.cameraRig.yaw = 0;
    this.camera.position.set(spawn.x, 8, spawn.z + 11);
    this.cameraRig.look.set(spawn.x, 1.6, spawn.z);
  }

  _bindUI() {
    const play = $('btnPlay');
    const cont = $('btnContinue');
    const help = $('btnHelp');
    const helpClose = $('btnHelpClose');
    const helpPanel = $('helpPanel');
    const pause = $('pauseScreen');
    const loading = $('loading');
    const loadFill = $('loadFill');
    const loadText = $('loadText');
    const statusEl = $('startStatus');

    const setLoad = (p, text) => {
      loadFill.style.width = `${p * 100}%`;
      if (text) loadText.textContent = text;
    };

    // fake-but-honest build progress (geometry is already built by now)
    let p = 0;
    const tick = setInterval(() => {
      p = Math.min(1, p + 0.14);
      setLoad(p, p < 0.45 ? 'paving ocean drive…' : p < 0.8 ? 'lighting the neon…' : 'tuning the radio…');
      if (p >= 1) {
        clearInterval(tick);
        setTimeout(() => {
          loading.classList.add('gone');
          play.disabled = false;
          statusEl.textContent = 'ready — free roam + 5 jobs · 3 radio stations';
        }, 320);
      }
    }, 130);
    play.disabled = true;

    const startGame = (isNew = true) => {
      this.audio.init();
      this.audio.resume();
      this.audio.startMusic(0);
      this.audio.sfx('blip');
      if (isNew) {
        this.money = 500;
        this.player.respawnPoint = { x: 72, z: 430 };
        this.player.pos.set(72, 0, 430);
        this.hud.setMoney(500);
      }
      $('startScreen').classList.add('gone');
      pause.classList.add('hidden');
      this.hud.show();
      this.state = 'playing';
      this.input.requestLock();
      this.hud.notify('Welcome to Vice City', 'good');
      this.hud.notify('Press E at the cyan marker for a job', '');
    };

    play.addEventListener('click', () => startGame(true));
    cont.addEventListener('click', () => startGame(false));
    help.addEventListener('click', () => helpPanel.classList.remove('hidden'));
    helpClose.addEventListener('click', () => helpPanel.classList.add('hidden'));
    $('btnResume').addEventListener('click', () => {
      pause.classList.add('hidden');
      this.state = 'playing';
      this.input.requestLock();
    });
    $('btnControls').addEventListener('click', () => {
      helpPanel.classList.remove('hidden');
    });
    $('btnReset').addEventListener('click', () => {
      location.reload();
    });

    this.input.onLockChange((locked) => {
      if (!locked && this.state === 'playing' && !this._ignoreUnlock) {
        this.pause();
      }
    });

    this.canvas.addEventListener('click', () => {
      if (this.state === 'playing' && !this.input.locked) this.input.requestLock();
    });

    // radio station feedback
    window.addEventListener('radio-change', (e) => {
      this.hud.setRadio(e.detail);
    });
  }

  pause() {
    this.state = 'paused';
    $('pauseScreen').classList.remove('hidden');
    for (const k of this.input.keys) void k;
    this.input.keys.clear();
  }

  resume() {
    this.state = 'playing';
    $('pauseScreen').classList.add('hidden');
    this.input.requestLock();
  }

  start() {
    this.loop();
  }

  // Keep the frame rate playable: if we are consistently slow, drop the
  // internal render resolution; if we have headroom, give it back.
  _adaptQuality(raw) {
    this.frameSamples.push(raw);
    if (this.frameSamples.length < 90) return;
    const avg = this.frameSamples.reduce((a, b) => a + b, 0) / this.frameSamples.length;
    this.frameSamples.length = 0;
    const fps = 1 / avg;
    if (fps < 42 && this.pixelRatio > 0.75) {
      this.pixelRatio = Math.max(0.7, this.pixelRatio - 0.2);
      this.renderer.setPixelRatio(this.pixelRatio);
    } else if (fps > 58 && this.pixelRatio < this.maxPixelRatio) {
      this.pixelRatio = Math.min(this.maxPixelRatio, this.pixelRatio + 0.1);
      this.renderer.setPixelRatio(this.pixelRatio);
    }
  }

  _onResize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }

  // ------------------------------------------------------------------ loop
  loop() {
    requestAnimationFrame(() => this.loop());
    const raw = this.clock.getDelta();
    const dt = Math.min(raw, 0.05);
    this.time += dt;

    if (this.state === 'playing') {
      if (this.touch) this.touch.applyTo(this.input);
      this.update(dt);
    } else if (this.state === 'menu') {
      // slow orbit of the city behind the menu
      this.menuTime = (this.menuTime || 0) + dt;
      const a = this.menuTime * 0.08;
      this.camera.position.set(Math.cos(a) * 250, 120 + Math.sin(a * 0.7) * 20, Math.sin(a) * 250 + 260);
      this.camera.lookAt(0, 30, 120);
    } else if (this.state === 'paused' || this.state === 'dead' || this.state === 'busted') {
      // gentle camera drift while paused/dead
      this.cameraRig.update(dt, { locked: false, mouse: { dx: 0, dy: 0 } }, this.player);
    }

    this._adaptQuality(raw);
    this.sky.update(dt, this.camera, this.state === 'playing' ? this.player.position : { x: 0, z: 200 });
    if (this.state === 'playing') this.hud.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.input.endFrame();
  }

  update(dt) {
    const input = this.input;
    const player = this.player;

    // ---------------- global keys
    if (input.hit('Escape')) {
      this.pause();
      return;
    }
    if (input.hit('Digit1')) this.hud.setRadio(this.audio.nextStation(-1));
    if (input.hit('Digit2')) {
      this.audio.startMusic(0);
      this.hud.setRadio(this.audio.stationName());
    }
    if (input.hit('Digit3')) this.hud.setRadio(this.audio.nextStation(1));
    if (input.hit('KeyM')) {
      this.muted = !this.muted;
      this.audio.setMuted(this.muted);
      this.hud.notify(this.muted ? 'Audio muted' : 'Audio on', '');
    }
    if (input.hit('KeyR')) {
      this.cameraRig.yaw = player.inVehicle ? player.inVehicle.yaw : player.yaw + Math.PI;
    }

    // ---------------- player on foot
    if (!player.inVehicle) {
      player.update(dt, input, this.cameraRig.yaw);

      if (input.hit('KeyF') || (this.touch && this.touch.buttons.action && !this.touch._actionPrev)) this.tryEnterOrInteract();
      if (input.hit('KeyE')) this.tryInteract();

      // weapon handling
      if (input.hit('KeyQ')) {
        player.armed = !player.armed;
        this.hud.notify(player.armed ? 'Weapon drawn' : 'Weapon holstered', '');
        if (player.armed) this.crowd.alertAll(14, 5);
      }
      player.aiming = input.mouse.right && input.locked;
      if (player.aiming) {
        const aim = this.cameraRig.aimDirection();
        player.yaw = Math.atan2(aim.x, aim.z);
      }
      if ((input.leftClicked && player.armed) || (input.mouse.left && input.locked && player.armed && player.shootCooldown <= 0)) {
        this.playerShoot();
      }
      // reload / refill ammo when clicking with gun drawn but no ammo handled below
      this.hud.setCrosshair(player.armed && (player.aiming || !player.inVehicle));
    } else {
      this.hud.setCrosshair(false);
    }

    // ---------------- vehicle driving
    const veh = player.inVehicle;
    if (veh) {
      const axis = input.moveAxis();
      const wantBrake = axis.y > 0 && veh.speed > 0.6;
      veh.throttle = wantBrake ? 0 : -axis.y;
      veh.brakeInput = wantBrake ? 1 : 0;
      veh.steerInput = axis.x;
      veh.handbrake = input.down('Space');
      const nitroKey = input.down('ShiftLeft') || input.down('ShiftRight');
      veh.nitroBoost = nitroKey && veh.nitro > 2 && veh.throttle > 0;
      if (input.hit('KeyH')) this.audio.sfx('horn');
      if (input.hit('KeyF')) player.exitVehicle();
      // shooting from the car is disabled (keeps the loop tight)

      this.hud.showSpeed(true);
      this.hud.setSpeed(Math.abs(veh.speed) * 3.6, veh.speed < -0.5 ? 'R' : 'D');
    } else {
      this.hud.showSpeed(false);
      this.audio.updateEngine(0, 0, false);
    }

    // ---------------- vehicles
    for (const v of this.vehicles.slice()) {
      if (v.dead) continue;
      if (v === veh) {
        v.update(dt);
        continue;
      }
      if (v.ai) {
        v.update(dt);
      } else if (v.driver) {
        v.update(dt);
      } else {
        // parked / abandoned cars still settle
        v.throttle = 0;
        v.brakeInput = 1;
        v.update(dt);
      }
    }

    // vehicle-vs-vehicle collision (simple soft resolution)
    this.resolveVehicleCollisions(dt);

    // ---------------- other systems
    this.crowd.update(dt);
    this.police.update(dt);
    this.missions.update(dt);
    this.combat.update(dt);
    this.cameraRig.update(dt, input, player);
    this.updateParticles(dt);

    // ---------------- HUD
    const hp = clamp(player.health / player.maxHealth, 0, 1);
    this.hud.setHealth(hp, hp < 0.3);
    this.hud.setMoney(this.money);
    this.hud.setWanted(this.police.stars);

    // interaction prompt
    const prompt = this.getContextPrompt();
    if (prompt) this.hud.showPrompt(prompt);
    else this.hud.hidePrompt();
  }

  // ------------------------------------------------------------------ actions
  // single button context action (also used by the mobile USE button)
  tryEnterOrInteract() {
    const p = this.player;
    const st = this.missions.startPoint;
    const nearStart = st.group.visible && Math.hypot(p.pos.x - st.position.x, p.pos.z - st.position.z) < 6 && !this.missions.active;
    if (nearStart) return this.tryInteract();
    let nearCar = false;
    for (const v of this.vehicles) {
      if (!v.dead && dist2(v.pos.x, v.pos.z, p.pos.x, p.pos.z) < 5.2 * 5.2) { nearCar = true; break; }
    }
    if (nearCar) return this.tryEnterNearestVehicle();
    if (!p.armed) {
      p.armed = true;
      this.hud.notify('Weapon drawn', '');
      this.crowd.alertAll(14, 5);
    }
  }

  tryEnterNearestVehicle() {
    const p = this.player;
    let best = null;
    let bd = 5.2 * 5.2;
    for (const v of this.vehicles) {
      if (v.dead) continue;
      if (v.parked || v.ai || !v.driver) {
        const d = dist2(v.pos.x, v.pos.z, p.pos.x, p.pos.z);
        if (d < bd) {
          bd = d;
          best = v;
        }
      }
    }
    if (best) p.enterVehicle(best);
  }

  tryInteract() {
    const p = this.player.position;
    const st = this.missions.startPoint;
    if (st.group.visible && Math.hypot(p.x - st.position.x, p.z - st.position.z) < 6) {
      if (this.missions.active) {
        this.notify('Finish the current job first', '');
        return;
      }
      if (!this.missions.available) {
        this.notify('No jobs right now — come back later', '');
        return;
      }
      this.audio.sfx('pickup');
      this.missions.build(this.missions.index);
      return;
    }
  }

  getContextPrompt() {
    const p = this.player;
    if (p.inVehicle) {
      return '<kbd>F</kbd> EXIT VEHICLE <span style="opacity:.55;margin-left:10px">SPACE = HANDBRAKE</span>';
    }
    const st = this.missions.startPoint;
    if (st.group.visible && Math.hypot(p.pos.x - st.position.x, p.pos.z - st.position.z) < 6 && !this.missions.active) {
      return '<kbd>E</kbd> START JOB';
    }
    for (const v of this.vehicles) {
      if (v.dead) continue;
      if (dist2(v.pos.x, v.pos.z, p.pos.x, p.pos.z) < 5.2 * 5.2) {
        const spec = CAR_TYPES[v.type];
        return `<kbd>F</kbd> ${v.parked || !v.ai ? 'JACK' : 'ENTER'} ${spec.name}`;
      }
    }
    if (!p.armed) return '<kbd>Q</kbd> DRAW WEAPON';
    return null;
  }

  playerShoot() {
    const p = this.player;
    if (!p.alive) return;
    if (!p.armed) return;
    if (p.shootCooldown > 0) return;
    p.shootCooldown = 0.13;
    p.recoil = 1;
    const aim = this.cameraRig.aimDirection();
    const muzzle = {
      x: p.pos.x + aim.x * 0.85 + Math.cos(p.yaw) * 0.32,
      y: 1.5,
      z: p.pos.z + aim.z * 0.85 - Math.sin(p.yaw) * 0.32,
    };
    this.combat.fire(muzzle, { x: aim.x, y: 0, z: aim.z }, { damage: 45 });
    this.cameraRig.addShake(0.16);
    this.police.crime(1, 'Shots fired');
    this.crowd.alertAll(30, 9);
  }

  // ------------------------------------------------------------------ callbacks
  onPedShot(ped) {
    void ped;
    this.police.crime(2, 'Assault');
  }

  onPedHit(ped) {
    void ped;
  }

  onPedKilled(ped) {
    void ped;
    this.police.crime(2, 'You just caught a body');
  }

  onGunHitVehicle(v, opts) {
    void opts;
    if (v.isPolice) this.police.crime(2, 'Shooting at cops');
    this.cameraRig.addShake(0.05);
  }

  onCarCrash(v, force) {
    if (force > 18) this.cameraRig.addShake(Math.min(0.6, force / 60));
    this.audio.sfx('crash', { force: clamp(force / 30, 0.2, 1) });
    const dmg = force * 0.9;
    if (v === this.player.inVehicle) {
      this.player.takeDamage(force * 0.35, 'crash');
    }
    v.damage(dmg);
    // hitting a building hard isn't a crime, but hitting a police car is
    for (const other of this.vehicles) {
      if (other === v || other.dead) continue;
      if (dist2(other.pos.x, other.pos.z, v.pos.x, v.pos.z) < 12) {
        other.damage(force * 0.5);
      }
    }
  }

  onPlayerHurt(amount, source) {
    this.hud.flashDamage(amount);
    this.audio.sfx('hurt');
    this.cameraRig.addShake(0.2);
    if (source === 'police car') this.hud.notify('The cops are ramming you', 'danger');
  }

  onPlayerDeath() {
    this.state = 'dead';
    this.hud.showBigMessage('WASTED', '');
    this.audio.sfx('fail');
    this.input.exitLock();
    this.player.invuln = 99;
    setTimeout(() => {
      this.player.respawn();
      this.player.health = this.player.maxHealth;
      this.player.invuln = 1.5;
      this.police.clear();
      this.money = Math.max(0, this.money - 200);
      this.cameraRig.yaw = this.player.yaw + Math.PI;
      this.state = 'playing';
      this.input.requestLock();
      this.hud.notify('Hospital bill: -$200', 'danger');
    }, 3200);
  }

  onBusted() {
    this.state = 'busted';
    this.hud.showBigMessage('BUSTED', 'busted');
    this.audio.sfx('fail');
    this.input.exitLock();
    this.player.invuln = 99;
    setTimeout(() => {
      this.player.respawn();
      this.player.invuln = 1.5;
      this.police.clear();
      this.money = Math.max(0, this.money - 400);
      this.cameraRig.yaw = this.player.yaw + Math.PI;
      this.state = 'playing';
      this.input.requestLock();
      this.hud.notify('Bail: -$400', 'danger');
      if (this.missions.active) this.missions.fail('Busted');
    }, 3200);
  }

  onWantedChange(stars, pulse) {
    this.hud.setWanted(stars, pulse);
    if (pulse && stars > 0) this.audio.sfx('star');
    this.hud.setObjective && void 0;
  }

  addWanted(n) {
    this.police.crime(n, '');
  }

  onEnterVehicle(v) {
    if (v.missionCar) this.hud.notify('Nice wheels', 'good');
    this.hud.setSpeed(true);
  }

  onExitVehicle() {
    this.hud.setSpeed(false);
    this.audio.updateEngine(0, 0, false);
  }

  addMoney(v, reason = '') {
    this.money += v;
    this.hud.setMoney(this.money, true);
    if (reason && v > 0) this.hud.notify(`+$${v.toLocaleString()}`, 'cash');
    this.audio.sfx('cash');
  }

  notify(text, kind = '') {
    this.hud.notify(text, kind);
  }

  camCanSee(pos) {
    const cam = this.camera.position;
    return dist2(cam.x, cam.z, pos.x, pos.z) < 150 * 150;
  }

  // ray vs building AABBs (2D, y is ignored for the sandbox feel)
  rayVsColliders(origin, dir, maxDist) {
    let bestT = maxDist;
    let found = null;
    for (const c of this.city.colliders) {
      // slab test in the XZ plane
      let tmin = 0, tmax = maxDist;
      // x slab
      if (Math.abs(dir.x) < 1e-6) {
        if (origin.x < c.minX || origin.x > c.maxX) continue;
      } else {
        const t1 = (c.minX - origin.x) / dir.x;
        const t2 = (c.maxX - origin.x) / dir.x;
        tmin = Math.max(tmin, Math.min(t1, t2));
        tmax = Math.min(tmax, Math.max(t1, t2));
        if (tmin > tmax) continue;
      }
      // z slab
      if (Math.abs(dir.z) < 1e-6) {
        if (origin.z < c.minZ || origin.z > c.maxZ) continue;
      } else {
        const t1 = (c.minZ - origin.z) / dir.z;
        const t2 = (c.maxZ - origin.z) / dir.z;
        tmin = Math.max(tmin, Math.min(t1, t2));
        tmax = Math.min(tmax, Math.max(t1, t2));
        if (tmin > tmax) continue;
      }
      if (tmin > 0 && tmin < bestT) {
        bestT = tmin;
        found = { x: origin.x + dir.x * tmin, y: origin.y, z: origin.z + dir.z * tmin };
      }
    }
    return found;
  }

  vehicleAhead(v) {
    // distance to the nearest vehicle in front of v (for AI braking)
    const fwd = v.forwardVec;
    let best = Infinity;
    for (const other of this.vehicles) {
      if (other === v || other.dead) continue;
      const dx = other.pos.x - v.pos.x;
      const dz = other.pos.z - v.pos.z;
      const ahead = dx * fwd.x + dz * fwd.z;
      if (ahead <= 0 || ahead > 22) continue;
      const lateral = Math.abs(dx * fwd.z - dz * fwd.x);
      if (lateral > 2.6) continue;
      if (ahead < best) best = ahead;
    }
    return best;
  }

  removeVehicle(v) {
    this.scene.remove(v.mesh);
    const i = this.vehicles.indexOf(v);
    if (i >= 0) this.vehicles.splice(i, 1);
    const pi = this.police.units.indexOf(v);
    if (pi >= 0) this.police.units.splice(pi, 1);
  }

  resolveVehicleCollisions(dt) {
    const vs = this.vehicles;
    const n = vs.length;
    for (let i = 0; i < n; i++) {
      const a = vs[i];
      if (a.dead) continue;
      for (let j = i + 1; j < n; j++) {
        const b = vs[j];
        if (b.dead) continue;
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const ra = a.radius, rb = b.radius;
        const d2 = dx * dx + dz * dz;
        const minD = ra + rb;
        if (d2 > minD * minD || d2 < 1e-4) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d, nz = dz / d;
        const overlap = minD - d;
        // push apart (mass weighted)
        const ma = a.spec.mass, mb = b.spec.mass;
        const total = ma + mb;
        a.pos.x -= nx * overlap * (mb / total);
        a.pos.z -= nz * overlap * (mb / total);
        b.pos.x += nx * overlap * (ma / total);
        b.pos.z += nz * overlap * (ma / total);

        // relative velocity along normal
        const rvx = b.vel.x - a.vel.x;
        const rvz = b.vel.y - a.vel.y;
        const vn = rvx * nx + rvz * nz;
        if (vn > 0) continue;
        const restitution = 0.28;
        const impulse = (-(1 + restitution) * vn) / (1 / ma + 1 / mb);
        a.vel.x -= (impulse / ma) * nx;
        a.vel.y -= (impulse / ma) * nz;
        b.vel.x += (impulse / mb) * nx;
        b.vel.y += (impulse / mb) * nz;

        const force = Math.abs(vn);
        if (force > 5) {
          a.damage(force * 0.5);
          b.damage(force * 0.5);
          if (a === this.player.inVehicle || b === this.player.inVehicle) {
            this.cameraRig.addShake(Math.min(0.5, force / 50));
            this.player.takeDamage(force * 0.12, 'crash');
            this.audio.sfx('crash', { force: clamp(force / 25, 0.2, 1) });
          }
          if (a.isPolice || b.isPolice) this.police.crime(1, 'Ramming a cop car');
        }
      }
    }
    void dt;
  }

  // ------------------------------------------------------------------ fx
  fireSmoke(x, z, color, size) {
    const geo = new THREE.SphereGeometry(size, 5, 4);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x + rand(-0.8, 0.8), 0.3, z + rand(-0.8, 0.8));
    this.scene.add(m);
    this.particles.push({ mesh: m, life: 0.7, max: 0.7, vy: 0.5, grow: 2.4, fade: 0.28 });
  }

  explosion(x, z) {
    this.audio.sfx('crash', { force: 1 });
    this.cameraRig.addShake(0.9);
    for (let i = 0; i < 26; i++) {
      const geo = new THREE.SphereGeometry(0.8 + Math.random() * 1.6, 6, 5);
      const mat = new THREE.MeshBasicMaterial({
        color: pick([0xffd166, 0xff6f3d, 0xff2d95]),
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x + rand(-2, 2), rand(0.4, 2.6), z + rand(-2, 2));
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        life: 0.9 + Math.random() * 0.7,
        max: 1.6,
        vy: rand(1.5, 6),
        vx: rand(-3, 3),
        vz: rand(-3, 3),
        grow: 1.6,
        fade: 0.9,
      });
    }
    // light flash
    const light = new THREE.PointLight(0xffa040, 90, 70, 2);
    light.position.set(x, 3, z);
    this.scene.add(light);
    this.particles.push({ light, life: 0.5, max: 0.5 });
    if (this.missions.active) this.missions.onVehicleDestroyed({ parked: true });
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.light) {
        p.light.intensity = Math.max(0, (p.life / p.max) * 90);
      } else {
        const m = p.mesh;
        if (p.vx) m.position.x += p.vx * dt;
        if (p.vz) m.position.z += p.vz * dt;
        if (p.vy) {
          m.position.y += p.vy * dt;
          p.vy -= 2.4 * dt;
        }
        if (p.grow) m.scale.setScalar(1 + (1 - p.life / p.max) * p.grow);
        m.material.opacity = Math.max(0, (p.life / p.max) * (p.fade || 0.8));
      }
      if (p.life <= 0) {
        if (p.light) {
          this.scene.remove(p.light);
        } else {
          this.scene.remove(p.mesh);
          p.mesh.geometry.dispose();
          p.mesh.material.dispose();
        }
        this.particles.splice(i, 1);
      }
    }

    // recycle abandoned vehicles far from the player to keep draw calls low
    if (!this._recycleT) this._recycleT = 0;
    this._recycleT += dt;
    if (this._recycleT > 6) {
      this._recycleT = 0;
      const ppos = this.player.position;
      for (const v of this.vehicles.slice()) {
        if (v.dead || v.driver === this.player || v.missionCar) continue;
        if (v.ai) continue;
        if (dist2(v.pos.x, v.pos.z, ppos.x, ppos.z) > 280 * 280) {
          this.removeVehicle(v);
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
const game = new Game();
game.start();
window.game = game;

// Debug helpers
window.__neon = {
  teleport(x, z) {
    game.player.inVehicle?.exitVehicle(true);
    game.player.pos.set(x, 0, z);
    game.player.mesh.position.copy(game.player.pos);
  },
  money(n = 10000) {
    game.addMoney(n);
  },
  stars(n = 3) {
    game.police.crime(n, 'debug');
  },
  mission(n = 0) {
    game.missions.index = n;
    game.missions.build(n);
  },
  stats() {
    return {
      vehicles: game.vehicles.length,
      peds: game.crowd.peds.length,
      particles: game.particles.length,
      drawCalls: game.renderer.info.render.calls,
      triangles: game.renderer.info.render.triangles,
      fps: Math.round(1 / game.clock.getDelta()),
    };
  },
};
