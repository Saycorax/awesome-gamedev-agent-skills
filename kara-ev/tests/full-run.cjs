#!/usr/bin/env node
/* KARA EV — tam oyun koşusu (bot).
 * Bot gerçekten oynar: notları okur, eşyaları toplar, 5 kaçıştan birini
 * adım adım açar ve evden kaçar. Ayrıca ikinci bir rota (araba) doğrulanır.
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

/** Merdivenlerden istenen kata git. */
function goFloor(target) {
  let guard = 0;
  while (K.player.floor !== target && guard++ < 12) {
    const cur = K.player.floor;
    const next = cur < target ? cur + 1 : cur - 1;
    const trig = K.mansion.interactables.find((i) => i.type === 'stairs'
      && i.ref.floor === cur && i.ref.to.floor === next);
    if (!trig) return false;
    walkTo(trig.x + 0.5, trig.z + 0.6, 40);
    K.game.interact(trig);
  }
  return K.player.floor === target;
}

/** Doğrudan hedefe yürü; yol üstündeki kilitli olmayan kapıları açar. */
function walkTo(tx, tz, maxSeconds = 40) {
  const g = K.game;
  const p = K.player;
  let t = 0;
  while (Math.hypot(p.x - tx, p.z - tz) > 0.6 && t < maxSeconds) {
    const dx = tx - p.x;
    const dz = tz - p.z;
    const len = Math.hypot(dx, dz) || 1;
    p.yaw = Math.atan2(-(dx / len), -(dz / len));
    bot.moveX = 0;
    bot.moveY = -1;
    for (const d of K.mansion.doors) {
      if (d.open || d.locked || d.floor !== p.floor) continue;
      if (Math.hypot(d.x - p.x, d.z - p.z) < 1.6) K.mansion.setDoorOpen(d, true);
    }
    K.simulate(0.05, bot);
    t += 0.05;
    if (g.phase === 'caught' || g.phase === 'dead' || g.phase === 'escaped') break;
  }
  bot.moveX = 0; bot.moveY = 0;
  return t < maxSeconds;
}

/** Eşyaya/nota git ve al. */
function grab(id, kind = 'item') {
  const prop = kind === 'note' ? 'noteId' : 'itemId';
  const it = K.mansion.interactables.find((i) => i.type === kind && i[prop] === id);
  if (!it) return false;
  if (K.player.floor !== it.floor) goFloor(it.floor);
  walkTo(it.x + 0.7, it.z + 0.7, 60);
  if (K.game.phase === 'hidden') K.game.leaveHide();
  K.player.yaw = Math.atan2(-(it.x - K.player.x), -(it.z - K.player.z));
  let target = K.game.findInteractable();
  if (!target || target.type !== kind) {
    target = K.mansion.interactables.find((i) => i.type === kind && i[prop] === id);
  }
  if (target) K.game.interact(target);
  if (kind === 'item') return K.player.has(id);
  return K.game.readNotes.has(id);
}

/** Kaçış istasyonunu kullan (gerekli eşya envanterde olmalı). */
function useStation(escapeId, stepId) {
  const st = K.mansion.interactables.find((i) => i.type === 'escape'
    && i.ref.escape === escapeId && i.ref.step === stepId);
  if (!st) return false;
  if (K.player.floor !== st.floor) goFloor(st.floor);
  walkTo(st.x + 0.6, st.z + 0.6, 50);
  K.player.yaw = Math.atan2(-(st.x - K.player.x), -(st.z - K.player.z));
  K.game.interact(st);
  return K.game.escapeDone.has(`${escapeId}:${stepId}`);
}

function run(fn, label) {
  try { const ok = fn(); console.log((ok ? '  ✓ ' : '  ✗ ') + label); return ok; }
  catch (e) { console.log('  ✗ ' + label + ' — ' + e.message); return false; }
}

console.log('• KARA EV bot koşusu\n');
K.start('kolay');
// Canavarı test süresince dondur (rotayı doğrula; yakalanma ayrı testte)
K.granny.update = () => {};

let pass = 0;
let total = 0;
const T = (fn, label) => { total++; if (run(fn, label)) pass++; };

T(() => K.game.phase === 'playing', 'oyun başladı');
T(() => grab('flashlight'), 'el feneri alındı');
T(() => grab('bolt_cutter'), 'demir makası alındı (garaj)');
T(() => grab('crowbar'), 'levye alındı (depo)');

// --- ROTA 1: ANA KAPI ---
console.log('\n  ▸ rota: ANA KAPI');
T(() => grab('note_pin1', 'note'), 'yırtık not okundu (zemin)');
T(() => goFloor(1), '1. kata çıkıldı');
T(() => grab('note_pin2', 'note'), 'kanlı not okundu (1. kat)');
T(() => goFloor(2), 'çatı katına çıkıldı');
T(() => grab('note_pin3', 'note'), 'yanmış not okundu (çatı katı)');
T(() => K.game.knownCodes.get('door') === '739146', 'ana kapı şifresi öğrenildi');
T(() => goFloor(0), 'zemine inildi');

T(() => useStation('door', 'chain'), 'zincir kesildi');
T(() => useStation('door', 'planks'), 'tahtalar söküldü');
T(() => {
  const st = K.mansion.interactables.find((i) => i.ref?.escape === 'door' && i.ref?.step === 'pin');
  walkTo(st.x + 0.6, st.z + 0.6, 40);
  K.player.yaw = Math.atan2(-(st.x - K.player.x), -(st.z - K.player.z));
  K.game.interact(st);
  if (!K.game.pinTarget) return false;
  for (const d of '739146') K.game.pinPress(d);
  return K.game.escapeDone.has('door:pin');
}, 'şifre girildi');
T(() => K.game.phase === 'escaped' && K.game.wonBy?.id === 'door', 'ANA KAPIDAN KAÇTI');

// --- ROTA 2: ARABA (garaj) ---
console.log('\n  ▸ rota: GARAJ / ARABA');
K.start('kolay');
K.granny.update = () => {};
T(() => grab('bolt_cutter'), 'demir makası alındı');
T(() => grab('car_key'), 'araba anahtarı alındı (yatak odası)');
T(() => K.game.escapes.find((e) => e.id === 'car').steps.length === 3, 'araba 3 adımlı');
T(() => useStation('car', 'clamp'), 'teker kelepçesi kesildi');
T(() => useStation('car', 'key'), 'kontağa anahtar takıldı');
T(() => {
  // garaj kodu notu
  const st = K.mansion.interactables.find((i) => i.ref?.escape === 'car' && i.ref?.step === 'pin');
  K.game.knownCodes.set('car', '2846');
  walkTo(st.x + 0.6, st.z + 0.6, 40);
  K.player.yaw = Math.atan2(-(st.x - K.player.x), -(st.z - K.player.z));
  K.game.interact(st);
  if (!K.game.pinTarget) return false;
  for (const d of '2846') K.game.pinPress(d);
  return K.game.escapeDone.has('car:pin');
}, 'garaj kodu girildi');
T(() => K.game.phase === 'escaped' && K.game.wonBy?.id === 'car', 'ARABAYLA KAÇTI');

// --- ROTA 3: HELİKOPTER ---
console.log('\n  ▸ rota: ÇATI / HELİKOPTER');
K.start('kolay');
K.granny.update = () => {};
K.player.add('roof_key'); K.player.add('rotor_pin'); K.player.add('heli_key');
K.player.add('fuse');
T(() => goFloor(2), 'çatı katına çıkıldı');
T(() => useStation('heli', 'roof'), 'çatı kapısı açıldı');
T(() => useStation('heli', 'rotor'), 'rotor pimi takıldı');
T(() => useStation('heli', 'key'), 'helikopter çalıştırıldı');
T(() => K.game.phase === 'escaped' && K.game.wonBy?.id === 'heli', 'HELİKOPTERLE KAÇTI');
T(() => K.mansion.heliSpinning === true, 'helikopter rotoru dönüyor');

// --- ROTA 4: BOT ---
console.log('\n  ▸ rota: İSKELE / BOT');
K.start('kolay');
K.granny.update = () => {};
T(() => grab('bolt_cutter'), 'demir makası alındı');
T(() => grab('fuel_can'), 'yakıt bidonu alındı (garaj)');
T(() => grab('boat_key'), 'bot anahtarı alındı (kütüphane)');
T(() => useStation('boat', 'fuel'), 'depo dolduruldu');
T(() => useStation('boat', 'key'), 'bot çalıştırıldı');
T(() => useStation('boat', 'rope'), 'halat çözüldü');
T(() => K.game.phase === 'escaped' && K.game.wonBy?.id === 'boat', 'BOTLA KAÇTI');

// --- ROTA 5: RÖGAR ---
console.log('\n  ▸ rota: RÖGAR / KANAL');
K.start('kolay');
K.granny.update = () => {};
T(() => grab('wrench'), 'ingiliz anahtarı alındı (çatı katı)');
T(() => grab('valve'), 'vana çarkı alındı (çatı katı)');
T(() => grab('fuse'), 'sigorta alındı (çamaşır odası)');
T(() => useStation('sewer', 'cover'), 'rögar kapağı söküldü');
T(() => useStation('sewer', 'valve'), 'vana takıldı');
T(() => useStation('sewer', 'power'), 'pompa çalıştırıldı');
T(() => K.game.phase === 'escaped' && K.game.wonBy?.id === 'sewer', 'RÖGARDAN KAÇTI');

console.log(`\n  Bot: ${K.game.summaryText()} oyun içi sürede kaçtı`);
console.log(`  ${pass}/${total} kontrol geçti`);
if (errors.length) console.log('\nKonsol hataları:\n' + errors.slice(0, 5).join('\n'));
process.exit(pass === total && errors.length === 0 ? 0 : 1);
