/**
 * KARA EV — giriş noktası (Aşama 2).
 * Sahne, oyuncu, canavar, ragdoll, pompalı, oyun kuralları ve arayüzü bağlar.
 */

import * as THREE from 'three';
import { Input } from './core/input.js';
import { AudioFx } from './core/audio.js';
import { CollisionWorld } from './world/collision.js';
import { Mansion } from './world/mansion.js';
import { PLAYER_SPAWN, DIFFICULTY, FLOORS } from './world/plan.js';
import { Player } from './entities/player.js';
import { Granny } from './entities/granny.js';
import { Game, PHASE } from './systems/game.js';
import { Ragdoll } from './systems/ragdoll.js';
import { Shotgun } from './systems/weapon.js';
import { Jumpscare } from './systems/jumpscare.js';
import { Hud } from './ui/hud.js';
import * as TX from './world/textures.js';

const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const BEST_KEY = 'karaev_best2';

/* ------------------------------ sahne ------------------------------ */

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !isTouch,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.35 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !isTouch;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = isTouch ? 1.45 : 1.2;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x07070a, 0.028);

const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 200);
camera.rotation.order = 'YXZ';
scene.add(camera);
camera.position.set(19, 1.68, 25.5);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

/* ------------------------------ kurulum ------------------------------ */

const collision = new CollisionWorld();
const mansion = new Mansion(scene);
mansion.registerCollisions(collision);

const input = new Input(canvas);
const audio = new AudioFx();
const hud = new Hud({ isTouch });
hud.setupTouch(input);
const ragdoll = new Ragdoll(scene);
const shotgun = new Shotgun(camera);
const jumpscare = new Jumpscare(camera, scene);

let lockWarned = false;
input.onLockError = () => {
  if (lockWarned) return;
  lockWarned = true;
  setTimeout(() => {
    if (!menuOpen) hud.toast('Fare kilidi yok — bakmak için fareyle sürükle', 4200);
  }, 700);
};

let player = null;
let granny = null;
let game = null;
let difficulty = 'normal';
let menuOpen = true;
let paused = false;
let flashlight = null;
let cinActive = false;

/* ------------------------------ el feneri ------------------------------ */

function buildFlashlight() {
  const light = new THREE.SpotLight(0xfff2cc, 0, 18, Math.PI / 7.5, 0.45, 1.2);
  light.position.set(0, 0, 0);
  const target = new THREE.Object3D();
  target.position.set(0, 0, -1);
  scene.add(light, target);
  light.target = target;
  flashlight = { light, target };
}
buildFlashlight();

/* ------------------------------ oyun kur ------------------------------ */

function startGame(diff) {
  difficulty = diff;
  if (granny) scene.remove(granny.mesh);
  ragdoll.stop();
  jumpscare.reset();
  cinActive = false;

  const spawn = PLAYER_SPAWN;
  player = new Player(collision, spawn);
  player.yaw = spawn.yaw;
  player.lives = DIFFICULTY[diff].lives;
  granny = new Granny(scene, collision, diff);
  granny.teleport(30, 20, 2);
  game = new Game({ player, granny, mansion, audio, difficulty: diff, ragdoll });
  game.weapon = shotgun;

  input.yaw = spawn.yaw;
  input.pitch = 0;
  input.enabled = true;
  input.pressed.clear();

  hud.show('menu', false);
  hud.show('hud', true);
  hud.show('end', false);
  hud.show('pause', false);
  hud.closeNote();
  hud.closePin();
  hud.escCache = '';
  hud.codeCache = '';
  menuOpen = false;
  paused = false;
  if (!isTouch) input.lockPointer();
  audio.init();
  audio.resume();

  for (const d of mansion.doors) mansion.setDoorOpen(d, false);
  mansion.resetItems();
  mansion.updateEscapeVisuals(new Set());
  shotgun.unequip();
  shotgun.shells = 0;
  camera.fov = 72;
  camera.updateProjectionMatrix();
  hud.toast('Merhaba. Fenerini bul, notları oku. 5 çıkış var.', 5000);
}

/* ------------------------------ menü ------------------------------ */

const diffButtons = [...document.querySelectorAll('.diffBtn')];
for (const b of diffButtons) {
  b.addEventListener('click', () => {
    diffButtons.forEach((x) => x.classList.remove('selected'));
    b.classList.add('selected');
    difficulty = b.dataset.diff;
    audio.init();
    audio.tone({ freq: 320, dur: 0.06, gain: 0.05 });
  });
}
document.getElementById('playBtn').addEventListener('click', () => {
  audio.init();
  audio.resume();
  startGame(difficulty);
});
document.getElementById('resumeBtn').addEventListener('click', () => resumeGame());
document.getElementById('restartBtn').addEventListener('click', () => {
  hud.show('pause', false);
  startGame(difficulty);
});
document.getElementById('menuBtn').addEventListener('click', () => toMenu());
document.getElementById('againBtn').addEventListener('click', () => {
  hud.show('end', false);
  startGame(difficulty);
});
document.getElementById('endMenuBtn').addEventListener('click', () => toMenu());
document.getElementById('noteClose').addEventListener('click', () => {
  hud.closeNote();
  input.pressed.clear();
  if (!isTouch) input.lockPointer();
});

hud.onPinKey = (k) => {
  if (!game?.pinTarget) return;
  game.pinPress(k);
  hud.updatePin(game.pinEntry);
  if (game.pinError) { game.pinError = 0; }
};
hud.onPinClose = () => {
  game?.closePin();
  hud.closePin();
  input.pressed.clear();
  if (!isTouch) input.lockPointer();
};

function resumeGame() {
  paused = false;
  hud.show('pause', false);
  input.enabled = true;
  audio.resume();
  if (!isTouch) input.lockPointer();
}

function pauseGame() {
  if (menuOpen || paused || !game) return;
  if (game.phase === PHASE.DEAD || game.phase === PHASE.ESCAPED || game.phase === PHASE.CAUGHT) return;
  paused = true;
  hud.show('pause', true);
  input.enabled = false;
  input.unlockPointer();
}

function toMenu() {
  paused = false;
  menuOpen = true;
  if (game) game.phase = PHASE.MENU;
  input.enabled = false;
  input.unlockPointer();
  ragdoll.stop();
  jumpscare.reset();
  hud.show('pause', false);
  hud.show('end', false);
  hud.show('hud', false);
  hud.show('menu', true);
  hud.show('caught', false);
  hud.closeNote();
  hud.closePin();
  updateBest();
}

function updateBest() {
  try {
    const best = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
    const el = document.getElementById('menuBest');
    if (best && best.win) el.textContent = `En iyi kaçış: ${best.time} · ${best.diff} · ${best.esc ?? ''}`;
    else if (best) el.textContent = `En iyi: henüz kaçamadın · ${best.diff}`;
  } catch { /* localStorage yok */ }
}
updateBest();

/* ------------------------------ klavye ------------------------------ */

addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (hud.pinOpen) { hud.onPinClose(); return; }
    if (hud.noteOpen) { hud.closeNote(); if (!isTouch) input.lockPointer(); return; }
    if (!menuOpen && !paused && game && game.phase === PHASE.PLAYING) pauseGame();
    else if (paused) resumeGame();
  }
  if (e.code === 'KeyM') {
    audio.setMuted(!audio.muted);
    hud.toast(audio.muted ? 'Ses kapalı' : 'Ses açık', 1200);
  }
  // PIN paneli açıkken sayı tuşları
  if (hud.pinOpen && game?.pinTarget) {
    if (/^Digit[0-9]$/.test(e.code)) { hud.onPinKey(e.code.slice(5)); }
    else if (e.code === 'Backspace') hud.onPinKey('back');
    else if (e.code === 'KeyC') hud.onPinKey('clear');
  }
});
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) return;
  if (isTouch || menuOpen || paused || hud.noteOpen || hud.pinOpen) return;
  if (!game || game.phase !== PHASE.PLAYING) return;
  if (game.__lockAvailable === false) return;
  pauseGame();
});
window.addEventListener('blur', () => {
  if (!menuOpen && !paused && game?.phase === PHASE.PLAYING) pauseGame();
});

// Ateş: fare sol tuşu
canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || isTouch || menuOpen || paused) return;
  if (game?.weapon?.equipped && game.phase === PHASE.PLAYING && input.locked) game.fireWeapon();
});

/* ------------------------------ döngü ------------------------------ */

const clock = new THREE.Clock();
let elapsed = 0;
let hudTick = 0;

function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  if (game && !menuOpen && !paused) {
    input.update();
    if (hud.noteOpen) {
      handleNoteInput();
    } else if (hud.pinOpen) {
      if (input.consumePressed('KeyE') || input.consumeButton('interact')) { hud.onPinClose(); }
    } else {
      game.update(dt, input);
      handleEvents();
    }
    if (input.consumeButton('pause')) pauseGame();
    if (input.consumeButton('interact') && game.phase === PHASE.PLAYING && !hud.noteOpen) {
      // mobil E düğmesi: game.update zaten tüketti; burada sadece güvenlik
    }
    if (game.weapon?.equipped && input.consumeButton('fire')) game.fireWeapon();
  }

  // --- kamera ---
  if (player) {
    if (!menuOpen && !paused) {
      player.yaw = input.yaw;
      player.pitch = input.pitch;
    }
    if (!cinActive) {
      const eye = player.eyePosition();
      camera.position.set(eye.x, eye.y, eye.z);
      camera.rotation.y = input.yaw;
      camera.rotation.x = input.pitch;
      camera.rotation.z = 0;
      if (player.hidden) camera.position.y = player.baseY + 0.95;
      if (game && game.granny.isChasing && !player.hidden) {
        const shake = 0.012 * (0.5 + game.grannyNear);
        camera.position.x += (Math.random() - 0.5) * shake;
        camera.position.y += (Math.random() - 0.5) * shake;
      }
    }
    // el feneri
    if (flashlight) {
      const fe = player.flashlight && !player.hidden && player.battery > 0;
      flashlight.light.intensity += ((fe ? 34 : 0) - flashlight.light.intensity) * Math.min(1, dt * 10);
      flashlight.light.position.set(camera.position.x, camera.position.y - 0.12, camera.position.z);
      const dir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
      flashlight.target.position.copy(camera.position).addScaledVector(dir, 4);
    }
  }

  // --- canavar / ragdoll ---
  if (game) {
    if (game.ragdollActive && ragdoll.active) {
      const solids = collision.boxesFor(granny.floor);
      ragdoll.update(dt, solids, granny.y);
    }
    if (game.phase === PHASE.CAUGHT) {
      // jumpscare sinematiği
      if (!cinActive) {
        cinActive = true;
        jumpscare.start(granny, () => {
          cinActive = false;
          game.finishJumpscare();
          handleEvents();
        });
      }
      jumpscare.update(dt);
      if (game.jumpscareTime > 1.25 && !granny.stunned) {
        // yüz yakınlaşması sırasında korku ışığı
        granny.glowLight.intensity = 6 + Math.sin(elapsed * 40) * 3;
      }
    } else if (cinActive) {
      cinActive = false;
      jumpscare.reset();
      camera.rotation.z = 0;
    }
  }

  if (mansion) mansion.update(dt, elapsed, game ? game.grannyNear : 0);
  if (game) audio.grannyProximity = game.grannyNear;
  shotgun.update(dt, player?.sprinting);

  // HUD
  hudTick += dt;
  if (hudTick > 0.05 && game && !menuOpen) {
    hudTick = 0;
    hud.update(0.05, game);
    if (hud.pinOpen && game.pinTarget) hud.updatePin(game.pinEntry);
  }

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

/* ------------------------------ olaylar ------------------------------ */

function handleEvents() {
  if (!game) return;
  for (const e of game.drainEvents()) {
    switch (e.type) {
      case 'toast': hud.toast(e.text); break;
      case 'note':
        hud.openNote(e.title, e.text);
        input.pressed.clear();
        input.unlockPointer();
        break;
      case 'pin_open':
        hud.openPin(e.label);
        input.unlockPointer();
        break;
      case 'pin_close':
        hud.closePin();
        if (!isTouch && game.phase === PHASE.PLAYING) input.lockPointer();
        break;
      case 'escape_step':
        if (e.done >= e.total) hud.toast(`✅ ${e.escapeId.toUpperCase()} HAZIR!`, 3200);
        break;
      case 'granny_down':
        hud.toast('Granny yere serildi! Kısa bir süre kalkamaz.', 3200);
        break;
      case 'shot':
        break;
      case 'caught':
        hud.toast('KAÇAMIYORSUN!', 900);
        break;
      case 'dead': {
        const best = getBest();
        setTimeout(() => {
          hud.showEnd({
            title: 'ÖLDÜN',
            text: `Evin sahibi seni yakaladı.\nDayanma süresi: ${game.summaryText()}\nZorluk: ${DIFFICULTY[difficulty].label}`,
            win: false,
            best: best?.win ? `En iyi: ${best.time}` : '',
          });
          input.enabled = false;
          input.unlockPointer();
        }, 900);
        break;
      }
      case 'win': {
        saveBest(true, e.escape);
        setTimeout(() => {
          hud.showEnd({
            title: 'KAÇTIN',
            text: `${e.escape} ile kaçtın!\nSüre: ${game.summaryText()}\nZorluk: ${DIFFICULTY[difficulty].label} · Kalan can: ${game.lives}`,
            win: true,
            best: '',
          });
          input.enabled = false;
          input.unlockPointer();
        }, 700);
        break;
      }
      case 'respawn':
        hud.toast('Uyandın. O hâlâ evde...', 2600);
        break;
      default: break;
    }
  }
  // animasyon görselleri
  mansion.updateEscapeVisuals(game.escapeDone);
}

function handleNoteInput() {
  if (!hud.noteOpen) return;
  if (input.consumePressed('KeyE') || input.consumePressed('Escape') || input.consumeButton('interact')) {
    hud.closeNote();
    input.pressed.clear();
    if (!isTouch) input.lockPointer();
  }
}

function getBest() {
  try { return JSON.parse(localStorage.getItem(BEST_KEY) || 'null'); } catch { return null; }
}

function saveBest(win = false, esc = '') {
  const prev = getBest();
  const secs = Math.floor(game.time);
  const entry = { time: game.summaryText(), diff: DIFFICULTY[difficulty].label, win, esc, secs };
  if (win && (!prev || !prev.win || secs < (prev.secs ?? Infinity))) {
    try { localStorage.setItem(BEST_KEY, JSON.stringify(entry)); } catch { /* kapalı */ }
    updateBest();
  }
}

/* ------------------------------ başlat ------------------------------ */

camera.position.set(19, 1.68, 25.5);
camera.rotation.y = 0;
requestAnimationFrame(loop);

window.dispatchEvent(new Event('karaev:ready'));

window.KARA_EV = {
  get game() { return game; },
  get player() { return player; },
  get granny() { return granny; },
  get mansion() { return mansion; },
  get house() { return mansion; },
  get scene() { return scene; },
  get renderer() { return renderer; },
  get audio() { return audio; },
  start: startGame,
  get hud() { return hud; },
  get input() { return input; },
  get ragdoll() { return ragdoll; },
  get weapon() { return shotgun; },
  get jumpscare() { return jumpscare; },
  tick(dt = 0.05) {
    if (!game || menuOpen || paused) return;
    input.update();
    game.update(dt, input);
    handleEvents();
    hud.update(dt, game);
  },
  simulate(dt, fakeInput) {
    if (!game) return;
    game.update(dt, fakeInput ?? input);
    handleEvents();
    hud.update(dt, game);
  },
  THREE,
  collision,
  disposeTextures: TX.disposeCache,
};

window.addEventListener('error', (e) => {
  const t = document.getElementById('toast');
  if (t) {
    t.textContent = 'Hata: ' + (e.message || 'bilinmeyen');
    t.classList.add('show');
  }
});
