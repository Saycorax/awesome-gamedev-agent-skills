#!/usr/bin/env node
/* KARA EV — headless DOM testi.
 * Gerçek oyunu jsdom içinde çalıştırır; yalnızca GPU (WebGLRenderer) sahtelenir.
 * Ekran görüntüsü yerine mantık, HUD ve olay zinciri doğrulanır.
 *
 *   node tests/dom/run.cjs
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { JSDOM } = require('jsdom');
const { createCanvas } = require('@napi-rs/canvas');

const ROOT = path.resolve(__dirname, '../..');
const tmpDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'karaev-'));
const bundle = path.join(tmpDir, 'bundle.js');

console.log('• bundling with a stubbed renderer…');
execFileSync('npx', [
  'esbuild', 'src/main.js', '--bundle', '--format=iife', '--target=es2020',
  '--alias:three=' + path.join(ROOT, 'tests/dom/three-stub.js'),
  '--outfile=' + bundle, '--log-level=error',
], { cwd: ROOT, stdio: 'inherit' });

// HTML iskeleti dev.template.html'den (gömülü script yok)
const html = fs.readFileSync(path.join(ROOT, 'dev.template.html'), 'utf8');
const js = fs.readFileSync(bundle, 'utf8');
const htmlNoJs = html.replace(/<script[\s\S]*?<\/script>/g, '');

const dom = new JSDOM(htmlNoJs, {
  runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/',
});
const { window } = dom;

/* ------------------ tarayıcı API'lerini doldur ------------------ */
for (const k of ['document', 'navigator', 'HTMLElement', 'MouseEvent', 'KeyboardEvent',
  'Event', 'CustomEvent', 'localStorage', 'requestAnimationFrame', 'cancelAnimationFrame',
  'getComputedStyle', 'matchMedia', 'Image', 'AudioContext']) {
  if (window[k] !== undefined) globalThis[k] = window[k];
}
globalThis.window = window;
globalThis.innerWidth = 1280;
globalThis.innerHeight = 720;
globalThis.devicePixelRatio = 1;
globalThis.addEventListener = window.addEventListener.bind(window);
const mm = () => ({ matches: false, addEventListener() {}, addListener() {} });
globalThis.matchMedia = mm;
if (!window.matchMedia) window.matchMedia = mm;

// canvas: gerçek 2D (dokular için @napi-rs/canvas), WebGL yok
window.HTMLCanvasElement.prototype.getContext = function (type, opts) {
  if (type === '2d') {
    const c = createCanvas(this.width || 256, this.height || 256);
    c.style = {};
    return c.getContext('2d');
  }
  return null;
};
window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,';
window.HTMLCanvasElement.prototype.requestPointerLock = function () {};
window.HTMLCanvasElement.prototype.clientWidth = 1280;

// localStorage
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

// Web Audio yok → AudioFx sessizce devre dışı kalır (init null döner).

/* ------------------ konsol ------------------ */
const errors = [];
const origError = console.error;
console.error = (...a) => { errors.push(a.join(' ')); origError(...a); };
window.addEventListener('error', (e) => errors.push('window.error: ' + e.message));

/* ------------------ çalıştır ------------------ */
console.log('• booting game…');
window.eval(js);

const K = window.KARA_EV;
if (!K) { console.error('KARA_EV yok — main.js çalışmadı'); process.exit(1); }

const results = [];
function check(name, fn) {
  try {
    const ok = fn();
    results.push({ name, ok: !!ok });
    console.log((ok ? '  ✓ ' : '  ✗ ') + name);
  } catch (e) {
    results.push({ name, ok: false });
    console.log('  ✗ ' + name + ' — ' + e.message);
  }
}

/* ------------------ testler ------------------ */
console.log('\n— dünya —');
check('sahne kuruldu', () => K.scene.children.length > 40);
check('ev materyalleri üretildi', () => {
  let tex = 0;
  K.scene.traverse((o) => { if (o.material?.map) tex++; });
  return tex >= 8;
});
check('kapılar kayıtlı', () => K.house.doors.length >= 10);
check('saklanma noktaları var', () => K.house.hideSpots.length >= 4);
check('eşyalar sahnede', () => K.house.itemMeshes.length >= 7);

console.log('\n— oyun —');
K.start('normal');
const G = () => K.game;

check('oyun başladı', () => G().phase === 'playing');
check('oyuncu evde', () => K.player.x > 9 && K.player.x < 18);
check('canavar devriye', () => K.granny.state === 'patrol');

// yürüme simülasyonu: 10 saniye boyunca kapıya doğru
const input = {
  keys: new Set(), pressed: new Set(), moveX: 0, moveY: 0,
  sprintHeld: () => false, crouchHeld: () => false,
  moveVector() { return { x: 0, z: 0 }; },
  held: () => false,
  consumePressed() { return false; },
  consumeButton() { return false; },
  endFrame() {},
};
for (let i = 0; i < 120; i++) G().update(0.05, input);
check('120 kare simülasyon çökmedi', () => G().phase === 'playing');
check('canavar hareket etti', () => Math.hypot(K.granny.x - 22, K.granny.z - 4.4) > 0.5);

// etkileşim: en yakın eşya
function nearestItem(id) {
  const it = K.house.interactables.find((i) => i.type === 'item' && i.itemId === id);
  if (!it) return null;
  K.player.x = it.x + 0.9;
  K.player.z = it.z + 0.9;
  K.player.yaw = Math.atan2(-(it.x - K.player.x), -(it.z - K.player.z));
  return it;
}

console.log('\n— etkileşim zinciri —');
const flash = nearestItem('flashlight');
check('el feneri konumu bulundu', () => !!flash);
if (flash) {
  const target = G().findInteractable();
  check('fener görüş alanında', () => target && target.itemId === 'flashlight');
  G().interact(target);
  check('envanterde fener var', () => K.player.has('flashlight'));
}

for (const [id, keyName] of [['key_red', 'kırmızı'], ['key_blue', 'mavi'], ['key_gold', 'sarı']]) {
  const it = nearestItem(id);
  check(`${keyName} anahtar sahnede`, () => !!it);
  if (it) {
    const t = G().findInteractable();
    G().interact(t || it);
  }
}
check('üç anahtar envanterde', () => ['key_red', 'key_blue', 'key_gold'].every((k) => K.player.has(k)));

// ana kapı
K.player.x = 13.5; K.player.z = 18.7; K.player.yaw = Math.PI; // kapı +z (güney): yaw=PI
const door = G().findInteractable();
check('ana kapı bulundu', () => door && door.type === 'maindoor');
G().interact(door ?? K.house.interactables.find((i) => i.type === 'maindoor'));
check('kilitler açıldı', () => G().unlockedLocks.size === 3);
check('oyun kazanıldı', () => G().phase === 'escaped');

console.log('\n— yakalanma —');
K.start('normal');
G().phase = 'playing';
K.granny.x = K.player.x; K.granny.z = K.player.z;
K.granny.state = 'chase';
G().update(0.05, input);
check('yakalanma tetiklendi', () => G().phase === 'caught');
for (let i = 0; i < 60; i++) G().update(0.05, input);
check('can eksildi ve yeniden doğdu', () => G().lives === 1 && G().phase === 'playing');

console.log('\n— saklanma —');
const spot = K.house.hideSpots[0];
K.player.x = spot.x; K.player.z = spot.z;
K.player.yaw = 0;
const hideIt = K.house.interactables.find((i) => i.type === 'hide' && i.ref === spot);
G().interact(hideIt);
check('saklanıldı', () => G().phase === 'hidden' && !!K.player.hidden);
G().phase = 'playing';
K.player.hidden = null;

console.log('\n— HUD —');
const hudEl = window.document.getElementById('inventory');
const K2 = window.KARA_EV;
K2.start('normal');
K2.player.add('key_red');
K2.player.add('key_gold');
K2.player.battery = 45;
K2.player.add('flashlight');
K2.player.battery = 45;
K2.hud.update(0.05, K2.game);
K2.hud.update(0.05, K2.game);

check('HUD envanteri çizildi', () => hudEl.innerHTML.includes('invItem') && hudEl.innerHTML.includes('battery'));
check('hedef çubuğu dolu', () => window.document.getElementById('objectiveText').textContent.length > 3);
check('konsol hatası yok', () => errors.length === 0);

/* ------------------ özet ------------------ */
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} test geçti`);
if (errors.length) console.log('\nHatalar:\n' + errors.slice(0, 10).join('\n'));
process.exit(failed.length ? 1 : 0);
