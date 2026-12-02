/**
 * Pompalı tüfek: görünür model, ateşleme, saçılma (hitscan), geri tepme,
 * pompalama animasyonu, mermi sayacı.
 */

import * as THREE from 'three';

export class Shotgun {
  constructor(camera) {
    this.camera = camera;
    this.shells = 0;
    this.maxShells = 8;
    this.equipped = false;
    this.cooldown = 0;
    this.pumpTimer = 0;
    this.recoil = 0;
    this.model = null;
    this.build();
  }

  build() {
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x24242a, roughness: 0.28, metalness: 0.9 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a1e, roughness: 0.55 });

    // Namlu
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.62, 10), metal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.42);
    g.add(barrel);
    // Namlu altı şarjör borusu
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 10), metal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, -0.028, -0.38);
    g.add(tube);
    // Pompa kundağı
    this.pump = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.055, 0.2), wood);
    this.pump.position.set(0, -0.03, -0.3);
    g.add(this.pump);
    // Gövde
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.26), metal);
    receiver.position.set(0, 0.005, -0.04);
    g.add(receiver);
    // Dipçik
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.3), wood);
    stock.position.set(0, -0.02, 0.2);
    stock.rotation.x = -0.12;
    g.add(stock);
    // Kabza
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.06), wood);
    grip.position.set(0, -0.075, 0.12);
    grip.rotation.x = 0.25;
    g.add(grip);
    // Tetik korkuluğu
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.005, 6, 12, Math.PI), metal);
    guard.rotation.set(Math.PI / 2, 0, 0);
    guard.position.set(0, -0.05, 0.0);
    g.add(guard);

    // Namlu ağzı ışığı
    this.muzzle = new THREE.PointLight(0xffb060, 0, 7, 2);
    this.muzzle.position.set(0, 0.02, -0.76);
    g.add(this.muzzle);
    this.flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd080, transparent: true, opacity: 0 }),
    );
    this.flash.position.set(0, 0.02, -0.78);
    g.add(this.flash);

    // Kameraya göre sağ alt
    g.position.set(0.19, -0.17, -0.28);
    g.rotation.y = 0.03;
    g.traverse((o) => { if (o.isMesh) o.renderOrder = 10; });
    g.visible = false;
    this.camera.add(g);
    this.model = g;
    this.base = { pos: g.position.clone(), rot: g.rotation.clone() };
  }

  equip() {
    this.equipped = true;
    if (this.model) this.model.visible = true;
  }

  unequip() {
    this.equipped = false;
    if (this.model) this.model.visible = false;
  }

  addShells(n) {
    this.shells = Math.min(this.maxShells, this.shells + n);
    return this.shells;
  }

  loaded() {
    return this.shells;
  }

  /**
   * Ateşle. Dönüş: { fired, empty } — hasar oyun tarafında uygulanır.
   */
  fire() {
    if (!this.equipped) return { fired: false };
    if (this.cooldown > 0) return { fired: false, busy: true };
    if (this.shells <= 0) {
      this.cooldown = 0.4;
      return { fired: false, empty: true };
    }
    this.shells -= 1;
    this.cooldown = 0.85;
    this.pumpTimer = 0.35;
    this.recoil = 1;
    this.muzzle.intensity = 26;
    this.flash.material.opacity = 0.95;
    return { fired: true };
  }

  update(dt, playerSprinting = false) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.muzzle.intensity = Math.max(0, this.muzzle.intensity - dt * 90);
    if (this.flash.material.opacity > 0) this.flash.material.opacity = Math.max(0, this.flash.material.opacity - dt * 7);
    this.recoil = Math.max(0, this.recoil - dt * 3.4);
    if (this.pumpTimer > 0) this.pumpTimer = Math.max(0, this.pumpTimer - dt);
    if (!this.model) return;

    const r = this.recoil;
    const sway = playerSprinting ? Math.sin(performance.now() * 0.012) * 0.012 : 0;
    const pumpT = this.pumpTimer > 0 ? Math.sin((0.35 - this.pumpTimer) * 18) : 0;
    this.model.position.set(
      this.base.pos.x + sway,
      this.base.pos.y + r * 0.03,
      this.base.pos.z + r * 0.09,
    );
    this.model.rotation.set(
      this.base.rot.x + r * 0.24,
      this.base.rot.y + r * 0.03,
      this.base.rot.z + r * 0.1,
    );
    this.pump.position.z = -0.3 + pumpT * 0.055;
  }
}
