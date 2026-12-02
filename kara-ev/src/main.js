/**
 * KARA EV — giriş noktası.
 * Sahne, oyuncu, canavar, oyun kuralları ve arayüzü birbirine bağlar.
 */

import * as THREE from 'three';
import { Input } from './core/input.js';
import { AudioFx } from './core/audio.js';
import { CollisionWorld } from './world/collision.js';
import { House } from './world/house.js';
import { itemWorldPositions, PLAYER_SPAWN, DIFFICULTY } from './world/blueprint.js';
import { Player } from './entities/player.js';
import { Granny } from './entities/granny.js';
import { Game, PHASE } from './systems/game.js';
import { Hud } from './ui/hud.js';
import * as TX from './world/textures.js';

const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const BEST_KEY = 'karaev_best';

/* ------------------------------ sahne ------------------------------ */

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !isTouch,          // mobilde kapalı: ucuz ve yeterli
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.4 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !isTouch;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = isTouch ? 1.45 : 1.2;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x07070a, 0.032);

const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 180);
camera.rotation.order = 'YXZ';
camera.position.set(13.5, 1.68, 18.2);

// Dış görüş: pencere arkası için çok hafif ay ışığı zaten evde var.

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

/* ------------------------------ kurulum ------------------------------ */

const collision = new CollisionWorld();
const house = new House(scene);
house.registerCollisions(collision);
collision.staticItems = house.itemMeshes;

const input = new Input(canvas);
const audio = new AudioFx();
const hud = new Hud({ isTouch });
hud.setupTouch(input);

// Fare kilidi alınamazsa (iframe/izin): sürükleyerek bak moduna geç ve uyar.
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

/* ------------------------------ el feneri ------------------------------ */

function buildFlashlight() {
  const light = new THREE.SpotLight(0xfff2cc, 0, 16, Math.PI / 7.5, 0.45, 1.2);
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
  // Temizlik: eski aktörler
  if (granny) scene.remove(granny.mesh);

  const spawn = PLAYER_SPAWN;
  player = new Player(collision, spawn);
  player.yaw = spawn.yaw;
  player.lives = DIFFICULTY[diff].lives;
  granny = new Granny(scene, collision, diff);
  game = new Game({ player, granny, house, audio, difficulty: diff, objective: true });
  game.registerInitialItemPositions(itemWorldPositions());

  input.yaw = spawn.yaw;
  input.pitch = 0;
  input.enabled = true;
  input.pressed.clear();

  hud.show('menu', false);
  hud.show('hud', true);
  hud.show('end', false);
  hud.show('pause', false);
  menuOpen = false;
  paused = false;
  hud.closeNote();
  if (!isTouch) input.lockPointer();
  audio.init();
  audio.resume();

  // Önceki oyundan açılmış kapıları kapat
  for (const d of house.doors) {
    house.closeDoor(d);
  }
  // Toplanmış eşyaları geri koy
  house.resetItems();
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

function resumeGame() {
  paused = false;
  hud.show('pause', false);
  input.enabled = true;
  audio.resume();
  if (!isTouch) input.lockPointer();
}

function pauseGame() {
  if (menuOpen || paused || !game) return;
  paused = true;
  hud.show('pause', true);
  input.enabled = false;
  input.unlockPointer();
}

function toMenu() {
  paused = false;
  menuOpen = true;
  if (game) {
    game.phase = PHASE.MENU;
  }
  input.enabled = false;
  input.unlockPointer();
  hud.show('pause', false);
  hud.show('end', false);
  hud.show('hud', false);
  hud.show('menu', true);
  hud.show('caught', false);
  updateBest();
}

function updateBest() {
  try {
    const best = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
    const el = document.getElementById('menuBest');
    if (best) el.textContent = `En iyi kaçış: ${best.time} · ${best.diff}`;
  } catch { /* localStorage yok */ }
}
updateBest();

/* ------------------------------ duraklatma ------------------------------ */

addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (!menuOpen && !paused && game && game.phase !== PHASE.DEAD && game.phase !== PHASE.ESCAPED) {
      pauseGame();
    } else if (paused) {
      resumeGame();
    }
  }
  if (e.code === 'KeyM') {
    audio.setMuted(!audio.muted);
    hud.toast(audio.muted ? 'Ses kapalı' : 'Ses açık', 1200);
  }
});
document.addEventListener('pointerlockchange', () => {
  // Pointer lock tarayıcı tarafından reddedildiyse (iframe, izin vb.) oyunu
  // duraklatma: klavye + sürükleme ile oynanabilsin.
  if (document.pointerLockElement) return;
  if (isTouch || menuOpen || paused || hud.noteOpen) return;
  if (!game || game.phase !== PHASE.PLAYING) return;
  if (game.__lockAvailable === false) return;
  pauseGame();
});
window.addEventListener('blur', () => {
  if (!menuOpen && !paused && game?.phase === PHASE.PLAYING) pauseGame();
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
    } else {
      game.update(dt, input);
      handleEvents();
    }
    if (input.consumeButton('pause')) pauseGame();
  }

  // Kamera
  if (player) {
    if (!menuOpen && !paused) {
      player.yaw = input.yaw;
      player.pitch = input.pitch;
    }
    const eye = player.eyePosition();
    camera.position.set(eye.x, eye.y, eye.z);
    camera.rotation.y = input.yaw;
    camera.rotation.x = input.pitch;
    if (player.hidden) {
      // Saklanırken karanlık, dar görüş
      camera.position.y = 0.9;
    }
    // Korku: kamera titremesi
    if (game && game.granny.isChasing && !player.hidden) {
      const shake = 0.012 * (0.5 + game.grannyNear);
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
    }
    // Yakalanma: kafayı canavara çevir
    if (game && game.phase === PHASE.CAUGHT) {
      const g = game.granny;
      const targetYaw = Math.atan2(g.x - player.x, g.z - player.z) + Math.PI;
      let d = ((targetYaw - input.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      input.yaw += d * Math.min(1, dt * 6);
      input.pitch += (-0.12 - input.pitch) * Math.min(1, dt * 4);
    }
    // El feneri
    if (flashlight) {
      const fe = player.flashlight && !player.hidden && player.battery > 0;
      flashlight.light.intensity += ((fe ? (player.crouching ? 22 : 34) : 0) - flashlight.light.intensity) * Math.min(1, dt * 10);
      flashlight.light.position.set(camera.position.x, camera.position.y - 0.12, camera.position.z);
      const dir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
      flashlight.target.position.copy(camera.position).addScaledVector(dir, 4);
    }
  }

  if (house) {
    house.update(dt, elapsed, game ? game.grannyNear : 0);
  }

  if (game) {
    audio.grannyProximity = game.grannyNear;
  }

  // HUD ~20 fps yeterli
  hudTick += dt;
  if (hudTick > 0.05 && game && !menuOpen) {
    hudTick = 0;
    hud.update(0.05, game);
  }

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

/* ------------------------------ olaylar ------------------------------ */

function handleEvents() {
  for (const e of game.drainEvents()) {
    switch (e.type) {
      case 'toast': hud.toast(e.text); break;
      case 'note':
        hud.openNote(e.text);
        input.pressed.clear();
        input.unlockPointer();
        break;
      case 'caught':
        // ekran zaten phase ile gösteriliyor
        break;
      case 'dead': {
        const best = getBest();
        setTimeout(() => {
          hud.showEnd({
            title: 'ÖLDÜN',
            text: `Evin sahibi seni buldu.\nSüre: ${game.summaryText()}\nZorluk: ${DIFFICULTY[difficulty].label}`,
            win: false,
            best: best ? `En iyi: ${best.time}` : '',
          });
          input.enabled = false;
          input.unlockPointer();
        }, 900);
        saveBest();
        break;
      }
      case 'win': {
        saveBest(true);
        setTimeout(() => {
          hud.showEnd({
            title: 'KAÇTIN',
            text: `Kara Ev'den kurtuldun.\nSüre: ${game.summaryText()}\nZorluk: ${DIFFICULTY[difficulty].label}\nKalan can: ${game.lives}`,
            win: true,
            best: '',
          });
          input.enabled = false;
          input.unlockPointer();
        }, 700);
        break;
      }
      default: break;
    }
  }
}

/** Not açıkken oyun donar; E / ESC / buton ile kapanır. */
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

function saveBest(win = false) {
  const prev = getBest();
  const entry = { time: game.summaryText(), diff: DIFFICULTY[difficulty].label, win };
  const secs = Math.floor(game.time);
  if (win && (!prev || !prev.win || secs < (prev.secs ?? Infinity))) {
    entry.secs = secs;
    try { localStorage.setItem(BEST_KEY, JSON.stringify(entry)); } catch { /* depolama kapalı */ }
    updateBest();
  }
}

/* ------------------------------ başlat ------------------------------ */

// Menüdeyken boş sahne değil, evin karanlık bir köşesini göster.
camera.position.set(13.5, 1.6, 17.6);
camera.rotation.y = 0;
requestAnimationFrame(loop);

// Test / hata ayıklama için dışa aç
window.dispatchEvent(new Event('karaev:ready'));

window.KARA_EV = {
  get game() { return game; },
  get player() { return player; },
  get granny() { return granny; },
  get house() { return house; },
  get scene() { return scene; },
  get renderer() { return renderer; },
  get audio() { return audio; },
  start: startGame,
  get hud() { return hud; },
  get input() { return input; },
  tick(dt = 0.05) {
    if (!game || menuOpen || paused) return;
    input.update();
    if (hud.noteOpen) { handleNoteInput(); return; }
    game.update(dt, input);
    handleEvents();
    hud.update(dt, game);
  },
  /** Testler için: verilen sahte girişle oyun mantığını ilerletir. */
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

// Hata yakalama: kullanıcıya kırmızı ekran yerine anlaşılır mesaj.
window.addEventListener('error', (e) => {
  const t = document.getElementById('toast');
  if (t) {
    t.textContent = 'Hata: ' + (e.message || 'bilinmeyen');
    t.classList.add('show');
  }
});