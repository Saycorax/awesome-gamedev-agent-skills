import * as THREE from 'three';

/**
 * Raycast hitscan weapons + combat feedback (tracers, muzzle flash, sparks).
 */
export class CombatSystem {
  constructor(game) {
    this.game = game;
    this.raycaster = new THREE.Raycaster();
    this.tracers = [];
    this.flashes = [];
    this.sparkParticles = [];
    this.flashPool = [];
    this.tracerGeo = new THREE.BoxGeometry(1, 1, 1);
    this.tracerMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.92, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
    this.sparkMat = new THREE.MeshBasicMaterial({ color: 0xffc24a, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });

    this.flashLight = new THREE.PointLight(0xffd9a0, 0, 26, 2);
    game.scene.add(this.flashLight);

    // reusable targets list (refreshed each shot)
    this._targets = [];
  }

  fire(origin, dir, opts = {}) {
    const g = this.game;
    const maxDist = opts.range || 90;
    this.raycaster.set(new THREE.Vector3(origin.x, origin.y, origin.z), new THREE.Vector3(dir.x, dir.y || 0, dir.z).normalize());
    this.raycaster.far = maxDist;

    // gather candidate meshes: peds + police peds (we only have peds + vehicles)
    this._targets.length = 0;
    for (const ped of g.crowd.peds) {
      if (!ped.dead) this._targets.push(ped.mesh);
    }
    // vehicles are shootable too (they take damage / drivers get hit)
    for (const v of g.vehicles) {
      if (!v.dead && v.mesh.visible) this._targets.push(v.mesh);
    }

    const hits = this.raycaster.intersectObjects(this._targets, true);
    let endPoint = {
      x: origin.x + dir.x * maxDist,
      y: origin.y,
      z: origin.z + dir.z * maxDist,
    };
    let hitSomething = null;

    if (hits.length) {
      const h = hits[0];
      endPoint = { x: h.point.x, y: h.point.y, z: h.point.z };
      // resolve the root object
      let root = h.object;
      while (root && !root.userData.vehicle && !root.userData.armL) root = root.parent;
      hitSomething = root;
    } else {
      // hit a building
      const boxHits = g.rayVsColliders ? g.rayVsColliders(origin, dir, maxDist) : null;
      if (boxHits) endPoint = boxHits;
    }

    // ---- impact resolution
    if (hitSomething) {
      if (hitSomething.userData.vehicle) {
        const v = hitSomething.userData.vehicle;
        v.damage(opts.damage ? opts.damage * 0.6 : 12);
        g.onGunHitVehicle(v, opts);
        this.sparks(endPoint, 6);
      } else {
        // a person mesh → find the ped owning it
        const ped = g.crowd.peds.find((p) => p.mesh === hitSomething);
        if (ped) {
          ped.hit(opts.damage ? opts.damage * 3 : 45);
          this.sparks(endPoint, 10, 0xff5a6a);
          g.onPedShot(ped);
        }
      }
    } else {
      this.sparks(endPoint, 4, 0xffe4a0);
    }

    // ---- visual tracer
    this._tracer(origin, endPoint);
    this._muzzleFlash(origin, dir);
    g.audio.sfx('shot');

    return { endPoint, hit: hitSomething };
  }

  _tracer(from, to) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.2) return;
    const mesh = new THREE.Mesh(this.tracerGeo, this.tracerMat.clone());
    mesh.scale.set(0.05, 0.05, len);
    mesh.position.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
    mesh.lookAt(to.x, to.y, to.z);
    this.game.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.07, max: 0.07 });
  }

  _muzzleFlash(origin, dir) {
    this.flashLight.position.set(origin.x, origin.y, origin.z);
    this.flashLight.intensity = 22;
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 5), this.sparkMat);
    s.position.set(origin.x + dir.x * 0.5, origin.y, origin.z + dir.z * 0.5);
    this.game.scene.add(s);
    this.flashes.push({ mesh: s, life: 0.05, max: 0.05 });
  }

  sparks(pos, count = 5, color = 0xffc24a) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.tracerGeo, this.sparkMat.clone());
      m.material.color.setHex(color);
      m.scale.setScalar(0.05 + Math.random() * 0.06);
      m.position.set(pos.x, pos.y || 1.2, pos.z);
      this.game.scene.add(m);
      this.sparkParticles.push({
        mesh: m,
        life: 0.35 + Math.random() * 0.25,
        max: 0.6,
        vx: (Math.random() - 0.5) * 5,
        vy: Math.random() * 4,
        vz: (Math.random() - 0.5) * 5,
      });
    }
  }

  update(dt) {
    this.flashLight.intensity = Math.max(0, this.flashLight.intensity - dt * 260);

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      t.mesh.material.opacity = Math.max(0, t.life / t.max) * 0.95;
      if (t.life <= 0) {
        this.game.scene.remove(t.mesh);
        t.mesh.material.dispose();
        this.tracers.splice(i, 1);
      }
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life -= dt;
      f.mesh.scale.multiplyScalar(1 + dt * 6);
      f.mesh.material.opacity = Math.max(0, f.life / f.max);
      if (f.life <= 0) {
        this.game.scene.remove(f.mesh);
        f.mesh.geometry.dispose();
        f.mesh.material.dispose();
        this.flashes.splice(i, 1);
      }
    }
    for (let i = this.sparkParticles.length - 1; i >= 0; i--) {
      const s = this.sparkParticles[i];
      s.life -= dt;
      s.vy -= 14 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.material.opacity = Math.max(0, s.life / s.max);
      if (s.life <= 0) {
        this.game.scene.remove(s.mesh);
        s.mesh.material.dispose();
        this.sparkParticles.splice(i, 1);
      }
    }
  }
}
