import * as THREE from 'three';
import { Vehicle } from '../entities/vehicles.js';
import { clamp, dist2, rand, pick } from '../core/utils.js';

/**
 * Mission chain. Each mission has one objective type:
 *  - goto     : drive to a marker in time
 *  - deliver  : carry a stolen car to a drop-off (car takes damage)
 *  - wipeout  : destroy N cars within the time limit
 *  - survive  : stay alive / outrun the police for N seconds
 *  - collect  : pick up N cash stashes
 */
export class MissionSystem {
  constructor(game) {
    this.game = game;
    this.active = null;
    this.index = 0;
    this.marker = this._makeMarker();
    game.scene.add(this.marker.group);
    this.marker.group.visible = false;
    this.startPoint = this._makeStartMarker();
    game.scene.add(this.startPoint.group);
    this.completed = new Set();
    this.available = true;
    this.reward = 0;
  }

  _makeMarker() {
    const group = new THREE.Group();
    const ringGeo = new THREE.TorusGeometry(4.2, 0.22, 8, 40);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffd166, toneMapped: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.9;
    group.add(ring);

    const beamGeo = new THREE.CylinderGeometry(3.4, 4.6, 55, 20, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffd166, transparent: true, opacity: 0.16, side: THREE.DoubleSide,
      depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 27;
    group.add(beam);

    const chevGeo = new THREE.ConeGeometry(1.7, 3.2, 4);
    const chev = new THREE.Mesh(chevGeo, new THREE.MeshBasicMaterial({ color: 0xfff3c4, toneMapped: false }));
    chev.position.y = 7.5;
    chev.rotation.y = Math.PI / 4;
    group.add(chev);

    group.userData.ring = ring;
    group.userData.beam = beam;
    group.userData.chev = chev;
    return { group, position: new THREE.Vector3() };
  }

  _makeStartMarker() {
    const group = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.16, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0x22e6ff, toneMapped: false })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.6;
    group.add(ring);
    const letter = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.6, 0.3),
      new THREE.MeshBasicMaterial({ color: 0x22e6ff, toneMapped: false })
    );
    letter.position.y = 4;
    group.add(letter);
    group.userData.ring = ring;
    group.userData.letter = letter;
    return { group, position: new THREE.Vector3() };
  }

  placeStartMarker(x, z) {
    this.startPoint.position.set(x, 0, z);
    this.startPoint.group.position.set(x, 0, z);
    this.startPoint.group.visible = true;
  }

  hideStartMarker() {
    this.startPoint.group.visible = false;
  }

  start() {
    const g = this.game;
    const p = g.player;
    this.completed = new Set();
    this.available = true;
    // start point: a fixed spot on Ocean Drive near the player's spawn
    const sx = 72, sz = 420;
    this.placeStartMarker(sx, sz);
    void p;
  }

  // ---------------------------------------------------------------- missions
  build(index) {
    const g = this.game;
    const p = g.player.position;
    const rng = () => Math.random();
    const missions = [
      {
        title: 'FIRST SCORE',
        objective: 'Steal the pink Cheetah parked at the marina and lose the cops',
        type: 'deliver',
        reward: 2500,
        time: 0,
        setup: () => {
          const spot = { x: 72, z: 486 };
          const car = new Vehicle(g, 'supercar', 0xff2d95, { x: spot.x, z: spot.z, yaw: Math.PI });
          car.parked = true;
          car.missionCar = true;
          g.vehicles.push(car);
          this.targetCar = car;
          this.setObjectivePoint(spot.x, spot.z, 'Steal the pink Cheetah');
          this._phase = 'steal';
        },
      },
      {
        title: 'NIGHT RUN',
        objective: 'Deliver the ride to the drop-off before the timer runs out',
        type: 'goto',
        reward: 4000,
        time: 75,
        setup: () => {
          const dx = -CITY_POINT(1).x;
          this.dropPoint = { x: dx.x, z: dx.z };
          this.setObjectivePoint(dx.x, dx.z, 'Race to the drop-off');
        },
      },
      {
        title: 'STREET JUSTICE',
        objective: 'Wreck 4 cars in 90 seconds or the boss walks',
        type: 'wipeout',
        reward: 5000,
        time: 90,
        target: 4,
        setup: () => {
          this.kills = 0;
          this.setTimer(90);
        },
      },
      {
        title: 'HEAT',
        objective: 'Keep 3 stars of heat alive for 45 seconds',
        type: 'survive',
        reward: 7000,
        time: 45,
        setup: () => {
          g.police.crime(2, 'You kicked the hornets nest');
          this.setTimer(45);
        },
      },
      {
        title: 'THE BIG ONE',
        objective: 'Collect 5 cash stashes scattered across the city',
        type: 'collect',
        reward: 12000,
        time: 120,
        target: 5,
        setup: () => {
          this.stashes = [];
          for (let i = 0; i < 5; i++) {
            const pt = g.city.randomRoadPoint(rng);
            this.stashes.push({ x: pt.x, z: pt.z, taken: false });
          }
          this.stashMesh = this.stashes.map((s) => {
            const m = new THREE.Mesh(
              new THREE.BoxGeometry(1.6, 1.2, 1.6),
              new THREE.MeshBasicMaterial({ color: 0xffd166, toneMapped: false })
            );
            m.position.set(s.x, 1.0, s.z);
            m.userData.spin = Math.random() * 6;
            g.scene.add(m);
            return m;
          });
          this.setTimer(120);
          this.setObjectivePoint(this.stashes[0].x, this.stashes[0].z, 'Grab the cash');
        },
      },
    ];
    const m = missions[index % missions.length];
    this.timeLeft = m.time || undefined;
    this.game.ui.clearTimer();
    this.current = m;
    this.active = { ...m, elapsed: 0, phase: 'run' };
    this.index = index;
    g.ui.showMission(m.title, m.objective);
    if (m.time) this.setTimer(m.time);
    m.setup();
    g.audio.sfx('pickup');
    return m;
  }

  setObjectivePoint(x, z, text) {
    this.marker.position.set(x, 0, z);
    this.marker.group.position.set(x, 0, z);
    this.marker.group.visible = true;
    if (text) this.game.ui.setObjective(text);
    this.objective = { x, z };
  }

  setTimer(t) {
    this.timeLeft = t;
    this.game.ui.setTimer(t);
  }

  fail(reason) {
    if (!this.active) return;
    this.game.ui.showBigMessage('MISSION FAILED', 'fail');
    this.game.notify(reason || 'Mission failed', 'danger');
    this.game.audio.sfx('fail');
    this.cleanup();
    this.active = null;
    this.available = true;
    this.placeStartMarker(72, 420);
    this.game.ui.hideMission();
  }

  complete() {
    if (!this.active) return;
    const r = this.active.reward;
    this.game.addMoney(r, 'Mission reward');
    this.game.ui.showBigMessage('MISSION PASSED', 'good');
    this.game.notify(`+$${r.toLocaleString()}`, 'cash');
    this.game.audio.sfx('cash');
    this.completed.add(this.index);
    this.cleanup();
    this.active = null;
    this.available = false;
    this.game.ui.hideMission();
    this.index++;
    // re-arm the start marker after a few seconds
    setTimeout(() => {
      this.placeStartMarker(72, 420);
      this.available = true;
    }, 4000);
  }

  cleanup() {
    if (this.stashMesh) {
      for (const m of this.stashMesh) {
        this.game.scene.remove(m);
        m.geometry.dispose();
        m.material.dispose();
      }
      this.stashMesh = null;
    }
    if (this.targetCar && !this.targetCar.dead) {
      this.targetCar = null;
    }
  }

  // ---------------------------------------------------------------- update
  update(dt) {
    const g = this.game;
    const p = g.player.position;

    // marker animation
    const t = performance.now() / 1000;
    for (const mk of [this.marker, this.startPoint]) {
      if (!mk.group.visible) continue;
      mk.group.userData.ring.rotation.z = t * 0.8;
      mk.group.userData.ring.scale.setScalar(1 + Math.sin(t * 2.4) * 0.05);
      if (mk.group.userData.chev) {
        mk.group.userData.chev.rotation.y = t * 1.6;
        mk.group.userData.chev.position.y = 7.5 + Math.sin(t * 2.2) * 0.8;
      }
      if (mk.group.userData.letter) mk.group.userData.letter.rotation.y = t * 1.2;
    }

    // start marker interaction handled in main (E key)

    if (!this.active) return;
    const m = this.active;
    m.elapsed += dt;
    if (this.timeLeft !== undefined) {
      this.timeLeft -= dt;
      g.ui.setTimer(Math.max(0, this.timeLeft));
      if (this.timeLeft <= 0) {
        this.fail('Out of time');
        return;
      }
      if (this.timeLeft < 10) g.ui.setTimerUrgent(true);
    }

    switch (m.type) {
      case 'deliver': {
        if (this._phase === 'steal') {
          const car = this.targetCar;
          if (!car || car.dead) { this.fail('The car was destroyed'); return; }
          if (g.player.inVehicle === car) {
            this._phase = 'deliver';
            this.setObjectivePoint(-120, 250, 'Lose the cops, then reach the drop-off');
            this.setTimer(90);
            g.police.crime(2, 'Grand theft auto');
            g.ui.setObjective('Lose the cops, then reach the drop-off');
            this.marker.group.visible = true;
          }
        } else {
          const d = Math.hypot(p.x - this.objective.x, p.z - this.objective.z);
          const inCar = g.player.inVehicle && g.player.inVehicle === this.targetCar;
          if (inCar && d < 7) {
            if (g.police.stars > 0) {
              g.ui.setObjective('Shake the cops first!');
            } else {
              this.complete();
              return;
            }
          }
        }
        break;
      }
      case 'goto': {
        const d = Math.hypot(p.x - this.objective.x, p.z - this.objective.z);
        if (d < 9) {
          this.complete();
          return;
        }
        break;
      }
      case 'wipeout': {
        g.ui.setObjective(`Wreck ${this.kills}/${m.target} cars`);
        if (this.kills >= m.target) {
          this.complete();
          return;
        }
        break;
      }
      case 'survive': {
        if (g.police.stars < 2) {
          g.police.crime(3, 'Heat is dropping!');
        }
        g.ui.setObjective(`Survive the heat — ${Math.ceil(this.timeLeft)}s`);
        if (this.timeLeft <= 0) {
          this.complete();
          return;
        }
        break;
      }
      case 'collect': {
        let remaining = this.stashes.filter((s) => !s.taken);
        for (const s of remaining) {
          if (Math.hypot(p.x - s.x, p.z - s.z) < 4.5) {
            s.taken = true;
            g.addMoney(800, 'Cash stash');
            g.audio.sfx('pickup');
            this.stashMesh[this.stashes.indexOf(s)].visible = false;
            remaining = this.stashes.filter((x) => !x.taken);
            if (remaining.length) {
              this.setObjectivePoint(remaining[0].x, remaining[0].z, 'Grab the next stash');
            } else {
              this.complete();
              return;
            }
          }
        }
        g.ui.setObjective(`Collect the cash — ${this.stashes.length - remaining.length}/${this.stashes.length}`);
        break;
      }
      default:
        break;
    }
  }

  onVehicleDestroyed(v) {
    if (this.active && this.active.type === 'wipeout') {
      if (v.parked || v.ai) this.kills = (this.kills || 0) + 1;
    }
  }
}

function CITY_POINT(i) {
  // deterministic downtown drop-off
  if (i === 1) return { x: -216, z: -216 };
  return { x: 0, z: 0 };
}
void clamp; void dist2; void rand; void pick;
