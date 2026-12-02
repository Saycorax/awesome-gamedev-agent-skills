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
check('sahne kuruldu', () => K.scene.children.length > 60);
check('ev materyalleri üretildi', () => {
  let tex = 0;
  K.scene.traverse((o) => { if (o.material?.map) tex++; });
  return tex >= 8;
});
check('kapılar kayıtlı', () => K.mansion.doors.length >= 18);
check('saklanma noktaları var', () => K.mansion.hideSpots.length >= 4);
check('eşyalar sahnede', () => K.mansion.items.length >= 20);
check('3 kat var', () => K.mansion.doors.some((d) => d.floor === 2));

console.log('\n— oyun —');
K.start('normal');
const G = () => K.game;

check('oyun başladı', () => G().phase === 'playing');
check('oyuncu evde', () => K.player.floor === 0 && K.player.x > 10 && K.player.x < 30);
check('canavar devriye', () => K.granny.state === 'patrol');
check('5 kaçış yolu var', () => G().escapes.length === 5);
check('başlangıçta hiçbir kaçış bitmedi', () => G().progressSummary().every((e) => e.done === 0));

// yürüme simülasyonu
const input = {
  keys: new Set(), pressed: new Set(), moveX: 0, moveY: 0,
  sprintHeld: () => false, crouchHeld: () => false,
  moveVector() { return { x: 0, z: 0 }; },
  held: () => false,
  consumePressed() { return false; },
  consumeButton() { return false; },
  endFrame() {},
};
const g0 = { x: K.granny.x, z: K.granny.z, f: K.granny.floor };
for (let i = 0; i < 120; i++) G().update(0.05, input);
check('120 kare simülasyon çökmedi', () => G().phase === 'playing');
check('canavar hareket etti', () => Math.hypot(K.granny.x - g0.x, K.granny.z - g0.z) > 0.5);

// yardımcı: eşyaya git
function goTo(it) {
  K.player.x = it.x + 0.9;
  K.player.z = it.z + 0.9;
  K.player.floor = it.floor;
  K.player.yaw = Math.atan2(-(it.x - K.player.x), -(it.z - K.player.z));
  return it;
}
function findItem(id) { return K.mansion.interactables.find((i) => i.type === 'item' && i.itemId === id); }

console.log('\n— etkileşim zinciri —');
const flash = findItem('flashlight');
check('el feneri konumu bulundu', () => !!flash);
if (flash) {
  goTo(flash);
  const target = G().findInteractable();
  check('fener görüş alanında', () => target && target.itemId === 'flashlight');
  G().interact(target);
  check('envanterde fener var', () => K.player.has('flashlight'));
}

// notları okuma → kodlar
const pin3 = K.mansion.items.find((i) => i.id === 'note_pin3');
if (pin3) {
  goTo(pin3);
  const noteIt = K.mansion.interactables.find((i) => i.type === 'note' && i.noteId === 'note_pin3');
  if (noteIt) G().interact(noteIt);
}
check('şifre nottan öğrenildi', () => G().knownCodes.get('door') === '739146');

// PIN ile ana kapı adımı
G().pinTarget = { escapeId: 'door', stationId: 'door_pin' };
for (const d of '739146') G().pinPress(d);
check('PIN doğru → adım tamam', () => G().escapeDone.has('door:pin'));

// yanlış kod reddedilir
G().escapeDone.delete('door:pin');
G().pinTarget = { escapeId: 'door', stationId: 'door_pin' };
for (const d of '111111') G().pinPress(d);
check('yanlış PIN reddedildi', () => !G().escapeDone.has('door:pin'));
G().pinTarget = null;

// demir makası + levye ile kapıyı aç
for (const [id, step] of [['bolt_cutter', 'chain'], ['crowbar', 'planks']]) {
  const it = findItem(id);
  if (it) { goTo(it); G().interact(G().findInteractable() || it); }
}
check('demir makası ve levye alındı', () => K.player.has('bolt_cutter') && K.player.has('crowbar'));
G()._doEscapeStep('door', 'chain');
G()._doEscapeStep('door', 'planks');
check('zincir + tahtalar açıldı', () => G().escapeDone.has('door:chain') && G().escapeDone.has('door:planks'));
// son adım: doğru PIN
G().pinTarget = { escapeId: 'door', stationId: 'door_pin' };
for (const d of '739146') G().pinPress(d);
check('ana kapı tamamlandı → kaçış', () => G().phase === 'escaped' && G().wonBy?.id === 'door');

console.log('\n— pompalı + ragdoll —');
K.start('normal');
check('oyun yeniden başladı', () => G().phase === 'playing' && !K.player.has('shotgun'));
K.player.add('gun_key');
const cab = K.mansion.interactables.find((i) => i.type === 'gun_cabinet');
goTo(cab);
G().interact(G().findInteractable());
check('dolap anahtarla açıldı', () => G().gunUnlocked === true);
G().interact(G().findInteractable());
check('pompalı alındı', () => K.player.has('shotgun') && K.weapon.equipped);
check('6 fişek dolu', () => K.weapon.shells === 6);
const shellsBefore = K.weapon.shells;
G().fireWeapon();
check('ateş edildi, fişek azaldı', () => K.weapon.shells === shellsBefore - 1);

// Granny'yi önüne koy ve vur (açık alan: giriş salonu)
K.player.x = 19; K.player.z = 24.5; K.player.floor = 0;
K.granny.teleport(19, 22.1, 0);
K.granny.state = 'chase';
K.player.yaw = 0; // -Z ileri
K.weapon.shells = 8;
for (let i = 0; i < 8 && !K.granny.stunned; i++) { K.weapon.cooldown = 0; G().fireWeapon(); }
check('Granny yere serildi', () => K.granny.stunned === true);
check('ragdoll aktif', () => K.ragdoll.active === true);

console.log('\n— yakalanma —');
K.start('normal');
G().phase = 'playing';
K.granny.teleport(K.player.x, K.player.z - 0.6, 0);
K.granny.state = 'chase';
G().update(0.05, input);
check('yakalanma tetiklendi', () => G().phase === 'caught');
// jumpscare zamanını ilerlet → hayat düşer
for (let i = 0; i < 3; i++) G().update(0.05, input);
G().finishJumpscare();
check('can eksildi', () => G().lives === 0 || G().phase === 'dead');

console.log('\n— kat geçişi —');
K.start('normal');
const up = K.mansion.interactables.find((i) => i.type === 'stairs' && i.ref.floor === 0);
goTo(up);
G().interact(G().findInteractable());
check('1. kata çıkıldı', () => K.player.floor === 1);
const up2 = K.mansion.interactables.find((i) => i.type === 'stairs' && i.ref.floor === 1 && i.ref.to.floor === 2);
goTo(up2);
const tgt2 = G().findInteractable();
if (tgt2?.type !== 'stairs') console.log('  (debug) hedef:', tgt2?.type, tgt2?.ref?.label);
G().interact(tgt2);
check('çatı katına çıkıldı', () => K.player.floor === 2);

console.log('\n— saklanma —');
const spot = K.mansion.hideSpots[0];
K.player.x = spot.x; K.player.z = spot.z; K.player.floor = spot.floor;
const hideIt = K.mansion.interactables.find((i) => i.type === 'hide' && i.ref === spot);
G().interact(hideIt);
check('saklanıldı', () => G().phase === 'hidden' && !!K.player.hidden);
G().phase = 'playing';
K.player.hidden = null;

console.log('\n— HUD —');
const hudEl = window.document.getElementById('inventory');
const K2 = window.KARA_EV;
K2.start('normal');
K2.player.add('bolt_cutter');
K2.player.add('crowbar');
K2.player.add('flashlight');
K2.player.battery = 45;
K2.hud.update(0.05, K2.game);
K2.hud.update(0.05, K2.game);

check('HUD envanteri çizildi', () => hudEl.innerHTML.includes('invItem') && hudEl.innerHTML.includes('battery'));
check('hedef çubuğu dolu', () => window.document.getElementById('objectiveText').textContent.length > 3);
check('kaçış listesi çizildi', () => window.document.getElementById('escapeList').children.length === 5);
check('konsol hatası yok', () => errors.length === 0);

/* ------------------ özet ------------------ */
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} test geçti`);
if (errors.length) console.log('\nHatalar:\n' + errors.slice(0, 10).join('\n'));
process.exit(failed.length ? 1 : 0);
