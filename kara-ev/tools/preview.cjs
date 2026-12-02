#!/usr/bin/env node
/**
 * KARA EV — yazılım önizleme render'ı.
 *
 * Sandbox'ta GPU/tarayıcı yok. Bu araç oyunu jsdom içinde başlatır, three.js
 * sahnesindeki üçgenleri toplar ve z-buffer'lı bir yazılım rasterizer ile PNG'ye
 * çizer. Amaç: geometri, yerleşim, ışık ve ölçek hatalarını gözle görmek.
 * Shader'ların birebir kopyası değil; yaklaşık ama temsilî bir görüntü verir.
 *
 *   node tools/preview.cjs
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { JSDOM } = require('jsdom');
const { createCanvas } = require('@napi-rs/canvas');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'tools/out');
fs.mkdirSync(OUT_DIR, { recursive: true });

/* ---------------------------------------------------------------- boot */
const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'karaev-prev-'));
const bundle = path.join(tmp, 'bundle.js');
execFileSync('npx', ['esbuild', 'src/main.js', '--bundle', '--format=iife', '--target=es2020',
  '--alias:three=' + path.join(ROOT, 'tests/dom/three-stub.js'), '--outfile=' + bundle, '--log-level=error'],
{ cwd: ROOT, stdio: 'inherit' });

const html = fs.readFileSync(path.join(ROOT, 'dev.template.html'), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/' });
const { window } = dom;

// gerçek 2D canvas: dokuların pikseline erişebilmek için
const origCreate = window.document.createElement.bind(window.document);
window.document.createElement = function (tag) {
  if (String(tag).toLowerCase() === 'canvas') {
    const c = createCanvas(300, 150);
    c.style = {};
    c.addEventListener = () => {};
    c.removeEventListener = () => {};
    c.getBoundingClientRect = () => ({ left: 0, top: 0, width: c.width, height: c.height });
    return c;
  }
  return origCreate(tag);
};

for (const k of ['document', 'navigator', 'HTMLElement', 'MouseEvent', 'KeyboardEvent', 'Event',
  'localStorage', 'getComputedStyle', 'Image']) if (window[k] !== undefined) globalThis[k] = window[k];
globalThis.window = window;
globalThis.innerWidth = 1280;
globalThis.innerHeight = 720;
globalThis.devicePixelRatio = 1;
globalThis.addEventListener = window.addEventListener.bind(window);
const mm = () => ({ matches: false, addEventListener() {} });
globalThis.matchMedia = mm; if (!window.matchMedia) window.matchMedia = mm;
window.matchMedia = mm;
// ana renderer canvas'ı için 2D bağlam istemiyoruz; three stub zaten GPU kullanmıyor
window.HTMLCanvasElement.prototype.getContext = function (t) {
  return t === '2d' ? createCanvas(this.width || 256, this.height || 256).getContext('2d') : null;
};
window.HTMLCanvasElement.prototype.requestPointerLock = function () {};
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };

window.eval(fs.readFileSync(bundle, 'utf8'));
const K = window.KARA_EV;
const THREE = K.THREE;

/* ---------------------------------------------------------------- render */
const W = Number(process.env.PREVIEW_W || 720);
const H = Number(process.env.PREVIEW_H || 405);
const ONLY = process.env.PREVIEW_ONLY ? process.env.PREVIEW_ONLY.split(',').map(Number) : null;
let shotNo = 0;

function textureSize(tex) {
  const img = tex?.image;
  if (!img) return null;
  return { w: img.width || 0, h: img.height || 0 };
}

function sampleTextureAverage(tex) {
  if (!tex) return null;
  if (tex.__avg) return tex.__avg;
  const img = tex.image;
  if (!img || !img.getContext) return null;
  try {
    const w = Math.min(img.width, 64);
    const h = Math.min(img.height, 64);
    const ctx = img.getContext('2d');
    const d = ctx.getImageData(0, 0, img.width, img.height).data;
    let r = 0, g = 0, b = 0, n = 0;
    const stepX = Math.max(1, Math.floor(img.width / w));
    const stepY = Math.max(1, Math.floor(img.height / h));
    for (let y = 0; y < img.height; y += stepY) {
      for (let x = 0; x < img.width; x += stepX) {
        const i = (y * img.width + x) * 4;
        r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
      }
    }
    const avg = [r / n / 255, g / n / 255, b / n / 255];
    tex.__avg = avg;
    return avg;
  } catch { return null; }
}

function materialColor(mat) {
  if (!mat) return [0.8, 0.8, 0.8];
  const col = mat.color ? mat.color : new THREE.Color(1, 1, 1);
  let rgb = [col.r, col.g, col.b];
  const avg = sampleTextureAverage(mat.map);
  if (avg) rgb = [rgb[0] * avg[0], rgb[1] * avg[1], rgb[2] * avg[2]];
  // sRGB → lineer (yaklaşık)
  rgb = rgb.map((c) => Math.pow(c, 2.0));
  return rgb;
}

function gatherLights(scene) {
  const pts = [];
  let hemi = null;
  let dir = null;
  scene.traverse((o) => {
    if (o.isPointLight && o.intensity > 0) {
      pts.push({ pos: o.position.clone(), color: o.color, intensity: o.intensity, distance: o.distance || 20, decay: o.decay ?? 2 });
    } else if (o.isHemisphereLight) {
      hemi = { sky: o.color, ground: o.groundColor, intensity: o.intensity };
    } else if (o.isDirectionalLight) {
      dir = { dir: o.position.clone().normalize(), color: o.color, intensity: o.intensity };
    }
  });
  return { pts, hemi, dir };
}

function renderView(camera, scene, { label }) {
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);

  const view = camera.matrixWorldInverse.clone();
  const proj = camera.projectionMatrix.clone();
  const vp = new THREE.Matrix4().multiplyMatrices(proj, view);

  const color = new Float32Array(W * H * 3);
  const depth = new Float32Array(W * H).fill(Infinity);

  // Gökyüzü arka planı (fog rengiyle uyumlu dikey degrade)
  for (let y = 0; y < H; y++) {
    const t = y / H;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      color[i] = 0.02 + t * 0.03;
      color[i + 1] = 0.022 + t * 0.035;
      color[i + 2] = 0.032 + t * 0.045;
    }
  }

  const lights = gatherLights(scene);
  const fog = scene.fog;
  const camPos = camera.position.clone();
  const tris = [];

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const nrm = new THREE.Vector3();

  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if (!mat) return;
    if (mat.side === THREE.BackSide) return; // gökyüzü küresi: arka plan kullanılıyor
    if (mat.transparent && (mat.opacity ?? 1) < 0.25) return;
    const geo = obj.geometry;
    const pos = geo.attributes.position;
    if (!pos) return;
    const idx = geo.index;
    const count = idx ? idx.count : pos.count;
    const colorBase = materialColor(mat);
    const emissive = mat.emissive ? [mat.emissive.r, mat.emissive.g, mat.emissive.b] : [0, 0, 0];
    const emissiveIntensity = mat.emissiveIntensity ?? 1;
    const metalness = mat.metalness ?? 0;
    const roughness = mat.roughness ?? 0.8;

    for (let i = 0; i < count; i += 3) {
      const ia = idx ? idx.getX(i) : i;
      const ib = idx ? idx.getX(i + 1) : i + 1;
      const ic = idx ? idx.getX(i + 2) : i + 2;
      vA.fromBufferAttribute(pos, ia).applyMatrix4(obj.matrixWorld);
      vB.fromBufferAttribute(pos, ib).applyMatrix4(obj.matrixWorld);
      vC.fromBufferAttribute(pos, ic).applyMatrix4(obj.matrixWorld);
      tris.push({ a: vA.clone(), b: vB.clone(), c: vC.clone(), color: colorBase, emissive, emissiveIntensity, metalness, roughness });
    }
  });

  const p = new THREE.Vector3();
  const tmpa = new THREE.Vector3();
  const tmpb = new THREE.Vector3();
  const NEAR = 0.08;

  /** Görüş uzayında y<0 → kamera önü. */
  const viewTransform = (v) => v.clone().applyMatrix4(view);

  /** Bir üçgeni near düzlemine göre kırpar (görüş uzayında z<0 önde). */
  function clipNear(triView) {
    const inside = (v) => v.z <= -NEAR;
    const vs = [triView.a, triView.b, triView.c];
    const ins = vs.map(inside);
    if (ins[0] && ins[1] && ins[2]) return [triView];
    if (!ins[0] && !ins[1] && !ins[2]) return [];
    const out = [];
    const interp = (v1, v2) => {
      const t = (-NEAR - v1.z) / (v2.z - v1.z);
      return new THREE.Vector3().lerpVectors(v1, v2, t);
    };
    for (let i = 0; i < 3; i++) {
      const a = vs[i];
      const b = vs[(i + 1) % 3];
      const ain = ins[i];
      const bin = ins[(i + 1) % 3];
      if (ain && bin) {
        out.push({ a: a.clone(), b: b.clone(), c: null });
      } else if (ain && !bin) {
        const i2 = interp(a, b);
        out.push({ a: a.clone(), b: i2, c: null });
        out.push({ a: i2, b: null, c: null, marker: true });
      }
    }
    // basit fan: içeride kalan köşeler + kesişim noktaları
    const poly = [];
    for (let i = 0; i < 3; i++) {
      const v = vs[i];
      const nv = vs[(i + 1) % 3];
      if (ins[i]) poly.push(v);
      if (ins[i] !== ins[(i + 1) % 3]) poly.push(interp(v, nv));
    }
    const res = [];
    for (let i = 1; i + 1 < poly.length; i++) {
      res.push({ a: poly[0], b: poly[i], c: poly[i + 1] });
    }
    return res;
  }

  for (const tri of tris) {
    const va = viewTransform(tri.a);
    const vb = viewTransform(tri.b);
    const vc = viewTransform(tri.c);
    const clipped = clipNear({ a: va, b: vb, c: vc });
    if (!clipped.length) continue;

    for (const part of clipped) {
    const ca = part.a.clone().applyMatrix4(proj);
    const cb = part.b.clone().applyMatrix4(proj);
    const cc = part.c.clone().applyMatrix4(proj);

    const sx = (v) => (v.x * 0.5 + 0.5) * W;
    const sy = (v) => (-v.y * 0.5 + 0.5) * H;

    const ax = sx(ca), ay = sy(ca);
    const bx = sx(cb), by = sy(cb);
    const cx = sx(cc), cy = sy(cc);
    const az = ca.z, bz = cb.z, cz = cc.z;

    const minX = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
    const maxX = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
    const minY = Math.max(0, Math.floor(Math.min(ay, by, cy)));
    const maxY = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
    if (minX > maxX || minY > maxY) continue;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-9) continue;

    // normal + gölgeleme
    tmpa.subVectors(tri.b, tri.a);
    tmpb.subVectors(tri.c, tri.a);
    nrm.crossVectors(tmpa, tmpb).normalize();
    const centroid = tri.a.clone().add(tri.b).add(tri.c).multiplyScalar(1 / 3);
    const toCam = camPos.clone().sub(centroid).normalize();
    if (nrm.dot(toCam) < 0) nrm.negate(); // iki yüzlü

    let lr = 0.10, lg = 0.105, lb = 0.125; // ortam
    if (lights.hemi) {
      const up = nrm.y * 0.5 + 0.5;
      lr += lights.hemi.sky.r * up * lights.hemi.intensity * 0.22 + lights.hemi.ground.r * (1 - up) * lights.hemi.intensity * 0.1;
      lg += lights.hemi.sky.g * up * lights.hemi.intensity * 0.22 + lights.hemi.ground.g * (1 - up) * lights.hemi.intensity * 0.1;
      lb += lights.hemi.sky.b * up * lights.hemi.intensity * 0.22 + lights.hemi.ground.b * (1 - up) * lights.hemi.intensity * 0.1;
    }
    if (lights.dir) {
      const d = Math.max(0, nrm.dot(lights.dir.dir));
      lr += lights.dir.color.r * d * lights.dir.intensity * 0.35;
      lg += lights.dir.color.g * d * lights.dir.intensity * 0.35;
      lb += lights.dir.color.b * d * lights.dir.intensity * 0.35;
    }
    for (const pl of lights.pts) {
      const dx = pl.pos.x - centroid.x;
      const dy = pl.pos.y - centroid.y;
      const dz = pl.pos.z - centroid.z;
      const dist2 = dx * dx + dy * dy + dz * dz;
      const dist = Math.sqrt(dist2);
      if (dist > pl.distance) continue;
      const atten = Math.max(0, 1 - dist / pl.distance) / (1 + dist2);
      const nl = Math.max(0, (dx * nrm.x + dy * nrm.y + dz * nrm.z) / (dist || 1));
      const diff = 0.45 + 0.55 * nl;
      const k = pl.intensity * atten * diff * 1.6;
      lr += pl.color.r * k;
      lg += pl.color.g * k;
      lb += pl.color.b * k;
    }
    // metal biraz yansıma hissi
    const spec = (1 - tri.roughness) * 0.15;
    lr += spec; lg += spec; lb += spec;

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area;
        const w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * az + w1 * bz + w2 * cz;
        const pi = y * W + x;
        if (z >= depth[pi]) continue;
        if (z < -1 || z > 1) continue;
        depth[pi] = z;

        let r = tri.color[0] * lr + tri.emissive[0] * tri.emissiveIntensity;
        let g = tri.color[1] * lg + tri.emissive[1] * tri.emissiveIntensity;
        let b = tri.color[2] * lb + tri.emissive[2] * tri.emissiveIntensity;

        // fog (FogExp2)
        if (fog) {
          const d = Math.abs(z) * 20;
          const f = 1 - Math.exp(-fog.density * fog.density * d * d);
          r = r * (1 - f) + fog.color.r * f;
          g = g * (1 - f) + fog.color.g * f;
          b = b * (1 - f) + fog.color.b * f;
        }

        const o = pi * 3;
        color[o] = r;
        color[o + 1] = g;
        color[o + 2] = b;
      }
    }
    } // clipped part
  }

  // tone map + sRGB
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  for (let i = 0; i < W * H; i++) {
    const o = i * 3;
    const tm = (v) => {
      const x = 1 - Math.exp(-v * 1.15);
      return Math.max(0, Math.min(255, Math.round(Math.pow(x, 1 / 2.2) * 255)));
    };
    img.data[i * 4] = tm(color[o]);
    img.data[i * 4 + 1] = tm(color[o + 1]);
    img.data[i * 4 + 2] = tm(color[o + 2]);
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // etiket
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px sans-serif';
  ctx.fillText(label, 10, H - 12);

  const file = path.join(OUT_DIR, label.replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.png');
  fs.writeFileSync(file, canvas.toBuffer('image/png'));
  return file;
}

/* ---------------------------------------------------------------- views */
K.start('normal');
// teleport helper
const P = (x, z, yaw, pitch = 0, y = 1.68) => {
  K.player.x = x; K.player.z = z; K.player.yaw = yaw; K.player.pitch = pitch;
  K.player.crouching = false;
  K.player.y = y;
};

const cam = new THREE.PerspectiveCamera(72, W / H, 0.05, 180);
cam.rotation.order = 'YXZ';

const shots = [];
/** Kamerayı (x,z)'den (tx,tz) hedefine bakan şekilde yerleştirir. */
function shootAt(label, x, z, tx, tz, pitch = 0, y = 1.68) {
  shotNo++;
  if (ONLY && !ONLY.includes(shotNo)) return;
  const yaw = Math.atan2(-(tx - x), -(tz - z)); // kamera: yaw=0 → -Z
  const rz = z;
  P(x, z, yaw, pitch, y);
  cam.position.set(x, y, rz);
  cam.rotation.y = yaw;
  cam.rotation.x = pitch;
  cam.aspect = W / H;
  cam.updateProjectionMatrix();
  const f = renderView(cam, K.scene, { label });
  shots.push(f);
  console.log('  ✓ ' + label + ' → ' + path.relative(ROOT, f));
}

console.log('• önizleme render alınıyor…');
// yaw: 0 → +z (güney, ana kapıya doğru bakış), PI → -z (kuzey, eve doğru)
shootAt('01 giris evin icine', 13.5, 18.4, 13.5, 12.0, 0.0);
shootAt('02 koridor kuzeye', 13.5, 14.0, 13.5, 6.0, -0.02);
shootAt('03 koridor guneye', 13.5, 11.0, 13.5, 19.0, 0.0);
shootAt('04 mutfak', 6.5, 13.8, 1.0, 11.0, -0.02);
shootAt('05 mutfak tezgah', 5.0, 12.0, 0.6, 10.0, 0.0);
shootAt('06 oturma odasi', 19.2, 13.6, 24.0, 9.0, 0.0);
shootAt('07 yatak odasi', 7.5, 6.5, 2.0, 2.0, 0.0);
shootAt('08 kutuphane', 19.5, 16.0, 24.0, 19.0, 0.0);
shootAt('09 kiler', 16.5, 4.5, 15.5, 0.8, 0.0);
shootAt('10 calisma odasi', 20.0, 6.5, 24.0, 2.0, 0.0);
shootAt('11 depo', 6.5, 16.5, 2.0, 19.0, 0.0);
shootAt('12 ana kapi disaridan', 13.5, 23.5, 13.5, 19.9, 0.06);
shootAt('13 koridordan giris bakisi', 13.5, 15.5, 13.5, 20.0, 0.0);
// granny: koridorda, kameraya bakar
K.granny.x = 13.5; K.granny.z = 11.5; K.granny.yaw = 0; K.granny.mesh.rotation.y = 0; // +Z ön → kameraya bakar
K.granny.mesh.position.set(13.5, 0, 11.5);
shootAt('14 granny', 13.5, 14.6, 13.5, 11.5, -0.02);

console.log('\n' + shots.length + ' görüntü üretildi.');
