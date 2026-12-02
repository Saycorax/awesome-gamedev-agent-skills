/**
 * Yakalanınca oynayan sinematik ölüm sahnesi.
 *
 * Sırasıyla:
 *  0.00–0.25  Kamera Granny yüzüne kilitlenir, kollar yukarı kalkar.
 *  0.25–0.80  Kamera hızla yüze dalar (lunge) — bat sallanır.
 *  0.80–1.35  Yüz ekranı doldurur; kafa çılgınca sallanır, ekran sarsılır.
 *  1.35–2.10  Karartma + "YAKALANDIN" yazısı.
 *
 * Sinematik "owner" oyun döngüsündeki başka bir kamerayı ezmesin diye
 * game.js bu sınıfı en son günceller ve render kamera ayarını kendisi yapar.
 */

import * as THREE from 'three';
import { clamp, lerp } from '../core/mathx.js';

export class Jumpscare {
  constructor(camera, scene) {
    this.camera = camera;
    this.scene = scene;
    this.active = false;
    this.t = 0;
    this.duration = 2.1;
    this.face = null;
    this.baseQuat = new THREE.Quaternion();
    this.tmp = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.onDone = null;
    this.baseFov = camera.fov;
  }

  /**
   * @param {Granny} granny
   * @param {Function} onDone  animasyon bitince çağrılır (ölüm ekranı)
   */
  start(granny, onDone) {
    if (this.active) return;
    this.active = true;
    this.baseFov = this.camera.fov;
    this.t = 0;
    this.onDone = onDone;
    this.face = granny;
    this.snap = { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z, yaw: this.camera.rotation.y };
    this.baseQuat.copy(this.camera.quaternion);
  }

  update(dt) {
    if (!this.active || !this.face) return false;
    this.t += dt;
    const g = this.face;
    const k = clamp(this.t / this.duration, 0, 1);

    // Granny kollarını kaldırır, batı savurur
    if (g.armL) {
      g.armL.rotation.x = -2.4 + Math.sin(this.t * 22) * 0.4;
      g.armR.rotation.x = -2.2 + Math.sin(this.t * 26 + 1) * 0.5;
      g.armR.rotation.z = -0.5;
      g.head.rotation.x = -0.1 + Math.sin(this.t * 18) * 0.12;
      g.head.rotation.z = Math.sin(this.t * 15) * 0.14;
    }

    // Kafa dünyasında yüz noktası
    const headPos = new THREE.Vector3();
    if (g.head) g.head.getWorldPosition(headPos);
    else headPos.set(g.x, g.y + 1.8, g.z);
    headPos.add(new THREE.Vector3(Math.sin(g.yaw) * 0.1, 0.05, Math.cos(g.yaw) * 0.1));

    // Yaklaşma eğrisi: önce yavaş, sonra hızlanan lunge
    const lunge = this._easeIn(k, 2.4);
    const faceDist = 0.34;
    const target = headPos.clone();
    // yüzün hemen önü
    target.x -= Math.sin(g.yaw) * faceDist;
    target.z -= Math.cos(g.yaw) * faceDist;
    target.y += 0.02;

    // ilk 25%: yerinde dönme; sonra lunge
    const startPos = new THREE.Vector3(this.snap.x, this.snap.y, this.snap.z);
    const hold = Math.min(1, this.t / 0.25);
    const pos = hold < 1
      ? startPos.clone().lerp(startPos.clone().add(new THREE.Vector3(0, 0.06, 0)), hold)
      : startPos.clone().lerp(target, lunge);

    // sarsıntı (lunge sonrası şiddetli)
    const shake = k < 0.25 ? 0.01 : 0.11 * lunge;
    pos.x += (Math.random() - 0.5) * shake;
    pos.y += (Math.random() - 0.5) * shake;
    pos.z += (Math.random() - 0.5) * shake;

    this.camera.position.copy(pos);

    // Granny'nin yüzüne bak (kafa pozisyonu)
    this.look.copy(headPos);
    this.look.y += 0.02;
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.look);

    // kafa devrilme / roll sarsıntısı
    this.camera.rotation.z += (Math.random() - 0.5) * 0.16 * lunge;

    // Yüzü doldur: kamera çok yakınsa görüş açısını küçült (zoom hissi)
    const d = this.camera.position.distanceTo(headPos);
    const fov = d < 1.2 ? 38 : d < 2.2 ? 48 : 58;
    if (Math.abs(this.camera.fov - fov) > 0.1) {
      this.camera.fov = lerp(this.camera.fov, fov, 0.5);
      this.camera.updateProjectionMatrix();
    }
    // yüz ekranı doldurunca ekranı kırmızıya boğ (hud 'flash' ile birlikte)

    // hız çizgileri / kırmızı vinyet CSS ile hud tarafında
    if (k >= 1) {
      this.active = false;
      const cb = this.onDone;
      this.onDone = null;
      if (cb) cb();
      return false;
    }
    return true; // hâlâ aktif
  }

  _easeIn(t, p) {
    // 0.25'ten sonra başlayan hızlanma
    const local = clamp((t - 0.12) / 0.88, 0, 1);
    return Math.pow(local, p);
  }

  reset() {
    this.active = false;
    this.t = 0;
    this.face = null;
    this.camera.fov = this.baseFov || 72;
    this.camera.updateProjectionMatrix();
  }
}
