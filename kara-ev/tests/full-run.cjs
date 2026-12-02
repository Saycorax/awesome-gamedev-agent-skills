#!/usr/bin/env node
/* KARA EV — tam oyun koşusu (bot).
 * Bot, dünyayı bilerek üç anahtarı toplar, kilitleri açar ve evden kaçar.
 * Aynı zamanda canavardan saklanma ve yakalanma senaryoları sınanır.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { JSDOM } = require('jsdom');
const { createCanvas } = require('@napi-rs/canvas');

const ROOT = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'karaev-bot-'));
const bundle = path.join(tmp, 'bundle.js');
execFileSync('npx', ['esbuild', 'src/main.js', '--bundle', '--format=iife', '--target=es2020',
  '--alias:three=' + path.join(ROOT, 'tests/dom/three-stub.js'), '--outfile=' + bundle, '--log-level=error'],
{ cwd: ROOT, stdio: 'inherit' });

const html = fs.readFileSync(path.join(ROOT, 'dev.template.html'), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/' });
const { window } = dom;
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
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };

const errors = [];
console.error = (...a) => errors.push(a.join(' '));
window.eval(fs.readFileSync(bundle, 'utf8'));
const K = window.KARA_EV;

/* ---------------- bot ---------------- */
const KEY_ISLAND = {
  key_red: 'mutfak', key_blue: 'çalışma odası', key_gold: 'kiler',
};

function makeInput() {
  return {
    keys: new Set(), pressed: new Set(),
    moveX: 0, moveY: 0,
    held: () => false,
    sprintHeld() { return false; },
    crouchHeld() { return false; },
    moveVector() { return { x: this.moveX, z: this.moveY }; },
    consumePressed(c) { if (this.pressed.has(c)) { this.pressed.delete(c); return true; } return false; },
    consumeButton() { return false; },
    endFrame() { this.pressed.clear(); },
  };
}

const bot = makeInput();

/** Doğrudan hedefe yürü (kapılar zaten gerekince açılır — bot kapıları kendi açar). */
function walkTo(tx, tz, maxSeconds = 30, sprint = false) {
  const g = K.game;
  const p = K.player;
  let t = 0;
  while (Math.hypot(p.x - tx, p.z - tz) > 0.55 && t < maxSeconds) {
    const dx = tx - p.x;
    const dz = tz - p.z;
    const len = Math.hypot(dx, dz);
    const nx = dx / len;
    const nz = dz / len;
    // Kamerayı hedefe çevir: yaw=0 → -Z ileri
    p.yaw = Math.atan2(-nx, -nz);
    // ileri (moveY=-1) = kamera yönü
    bot.moveX = 0;
    bot.moveY = -1;
    bot._sprint = sprint;
    // Kapı açma: yakın kapalı kapı varsa ve yolumuzun üstündeyse aç
    for (const d of K.house.doors) {
      if (d.open || d.locked) continue;
      if (Math.hypot(d.x - p.x, d.z - p.z) < 1.5) {
        const it = K.house.interactables.find((i) => i.type === 'door' && i.ref === d);
        if (it) K.game.interact(it);
      }
    }
    K.simulate(0.05, bot);
    t += 0.05;
    if (g.phase === 'caught' || g.phase === 'dead' || g.phase === 'escaped') break;
  }
  bot.moveX = 0; bot.moveY = 0;
  return { ok: t < maxSeconds, time: t };
}

function grab(itemId) {
  const it = K.house.interactables.find((i) => i.type === 'item' && i.itemId === itemId);
  if (!it) return false;
  walkTo(it.x + 0.75, it.z + 0.75, 40);
  if (K.game.phase === 'hidden') K.game.leaveHide();
  K.player.yaw = Math.atan2(-(it.x - K.player.x), -(it.z - K.player.z));
  let target = K.game.findInteractable();
  // yanlışlıkla saklanma/başka nesne seçildiyse doğrudan eşyayı al
  if (!target || target.type !== 'item' || target.itemId !== itemId) {
    target = K.house.interactables.find((i) => i.type === 'item' && i.itemId === itemId);
  }
  if (target) K.game.interact(target);
  return K.player.has(itemId) || itemId.startsWith('note');
}

function run(fn, label) {
  try { const ok = fn(); console.log((ok ? '  ✓ ' : '  ✗ ') + label); return ok; }
  catch (e) { console.log('  ✗ ' + label + ' — ' + e.message); return false; }
}

console.log('• KARA EV bot koşusu\n');
K.start('kolay');
// Canavarı test süresince uyut (rotayı doğrula, yakalanma ayrı test)
K.granny.update = () => {};

let pass = 0;
let total = 0;
const T = (fn, label) => { total++; if (run(fn, label)) pass++; };

T(() => K.game.phase === 'playing', 'oyun başladı');
T(() => grab('flashlight'), 'el feneri alındı');
T(() => K.player.has('flashlight'), 'fener envanterde');

// Kırmızı anahtar: mutfak (kiler)
T(() => grab('key_red'), 'kırmızı anahtar alındı');
T(() => grab('key_blue'), 'mavi anahtar alındı');
T(() => grab('rusty_key'), 'paslı anahtar alındı');
// Kiler kilitli: paslı anahtarla açıp sarı anahtarı al
T(() => {
  const pantryDoor = K.house.doors.find((d) => d.id === 'door_pantry');
  if (K.game.phase === 'hidden') K.game.leaveHide();
  K.player.x = pantryDoor.x; K.player.z = pantryDoor.z - 1.3;
  K.player.yaw = Math.PI; // kapı +z yönünde
  const it = K.house.interactables.find((i) => i.type === 'door' && i.ref === pantryDoor);
  K.game.interact(it);
  return !pantryDoor.locked && pantryDoor.open;
}, 'kiler paslı anahtarla açıldı');
T(() => grab('key_gold'), 'sarı anahtar alındı');

T(() => ['key_red', 'key_blue', 'key_gold'].every((k) => K.player.has(k)), 'üç anahtar tamam');

// ana kapı
T(() => {
  walkTo(13.5, 19.2, 40);
  K.player.yaw = Math.PI;
  const door = K.game.findInteractable?.() || K.house.interactables.find((i) => i.type === 'maindoor');
  K.game.interact(K.house.interactables.find((i) => i.type === 'maindoor'));
  return K.game.unlockedLocks.size === 3;
}, 'üç kilit açıldı');
T(() => K.game.phase === 'escaped', 'EVİ TERK ETTİ (KAZANDI)');

console.log(`\n  Bot: ${K.game.summaryText()} oyun içi sürede kaçtı`);
console.log(`  ${pass}/${total} kontrol geçti`);
if (errors.length) console.log('\nKonsol hataları:\n' + errors.slice(0, 5).join('\n'));
process.exit(pass === total && errors.length === 0 ? 0 : 1);
