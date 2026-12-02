#!/usr/bin/env node
/* Üretilen KARA-EV.html tek dosya sürümünü doğrular:
 * gerçek HTML'i jsdom'a yükler, gömülü <script> içeriğini çıkarıp çalıştırır
 * ve oyunun boot ettiğini + temel akışın çalıştığını kontrol eder.
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const { createCanvas } = require('@napi-rs/canvas');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SINGLE = path.join(ROOT, 'KARA-EV.html');
if (!fs.existsSync(SINGLE)) {
  execFileSync('python3', [path.join(ROOT, 'scripts/bundle-single.py')], { cwd: ROOT, stdio: 'inherit' });
}

const html = fs.readFileSync(SINGLE, 'utf8');
const scriptMatch = html.match(/<script id="karaev-game">([\s\S]*?)<\/script>/);
if (!scriptMatch) { console.error('✗ gömülü script bulunamadı'); process.exit(1); }
// Test: gerçek WebGL yok → oyunun renderer sınıfını stub ile değiştir.
const { WebGLRenderer: StubRenderer } = require('./dom/three-stub.js');
const REAL_RE = /new ([A-Za-z_$]+)\(\{canvas:/;
let js = scriptMatch[1];
const m = js.match(REAL_RE);
if (!m) { console.error('✗ renderer kurulumu bulunamadı'); process.exit(1); }
js = js.replace(REAL_RE, 'new window.__StubRenderer({canvas:');
if (!js.includes('__StubRenderer({canvas:')) { console.error('✗ replace failed'); process.exit(1); }
// three'nin sahne sınıfları stub içinde yeniden dışa aktarılıyor; oyun bunları kullanmıyor.

const htmlNoJs = html.replace(/<script id="karaev-game">[\s\S]*?<\/script>/, '');

const dom = new JSDOM(htmlNoJs, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/' });
const { window } = dom;
window.__StubRenderer = StubRenderer;
for (const k of ['document', 'navigator', 'HTMLElement', 'MouseEvent', 'KeyboardEvent', 'Event',
  'localStorage', 'getComputedStyle', 'Image']) if (window[k] !== undefined) globalThis[k] = window[k];
globalThis.window = window;
globalThis.innerWidth = 1280;
globalThis.innerHeight = 720;
globalThis.devicePixelRatio = 1;
globalThis.addEventListener = window.addEventListener.bind(window);
const mm = () => ({ matches: false, addEventListener() {} });
globalThis.matchMedia = mm; if (!window.matchMedia) window.matchMedia = mm;
window.HTMLCanvasElement.prototype.getContext = function (t) {
  return t === '2d' ? createCanvas(this.width || 256, this.height || 256).getContext('2d') : null;
};
window.HTMLCanvasElement.prototype.requestPointerLock = function () {};
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };

const html2 = html;
console.log('• tek dosya:', Math.round(html2.length / 1024) + ' KB');

const errs = [];
window.addEventListener('error', (e) => errs.push(e.message));
try {
  window.eval(js);
} catch (e) {
  console.error('✗ script çalıştırılamadı:', e.message);
  process.exit(1);
}

const K = window.KARA_EV;
const checks = [];
const T = (fn, label) => {
  let ok = false;
  try { ok = !!fn(); } catch (e) { errs.push(label + ': ' + e.message); }
  checks.push(ok);
  console.log((ok ? '  ✓ ' : '  ✗ ') + label);
};

T(() => !!K, 'KARA_EV globali yüklendi');
T(() => K.scene.children.length > 40, 'sahne kuruldu (' + (K?.scene.children.length ?? 0) + ' nesne)');
T(() => {
  K.start('normal');
  return K.game.phase === 'playing';
}, 'menüden oyun başladı');
T(() => {
  // 3 saniye simüle et
  const fake = {
    keys: new Set(), pressed: new Set(), moveX: 0, moveY: 0, held: () => false,
    sprintHeld: () => false, crouchHeld: () => false,
    moveVector() { return { x: 0, z: 0 }; },
    consumePressed: () => false, consumeButton: () => false, endFrame() {},
  };
  for (let i = 0; i < 60; i++) K.simulate(0.05, fake);
  return K.game.phase === 'playing' && K.granny.state;

}, '60 kare simülasyon');
T(() => window.document.getElementById('hud').classList.contains('hidden') === false, 'HUD görünür');
T(() => K.game.escapes.length === 5, '5 kaçış yolu');
T(() => K.mansion.doors.length >= 18, '3 katlı ev kapıları');
T(() => !!K.weapon && !!K.ragdoll, 'pompalı + ragdoll');
T(() => window.document.getElementById('menu').classList.contains('hidden') === true, 'menü kapandı');
T(() => errs.length === 0, 'hata yok');

const pass = checks.filter(Boolean).length;
console.log(`\n${pass}/${checks.length} kontrol geçti`);
if (errs.length) console.log(errs.slice(0, 5).join('\n'));
process.exit(pass === checks.length ? 0 : 1);
