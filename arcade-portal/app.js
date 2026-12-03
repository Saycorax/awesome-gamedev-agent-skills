// ArcadeBox — Portal & Özel Giriş Kodu Mantığı

const PIN_KEY = 'arcadebox_pin_v2';
const SCORES_KEY = 'arcadebox_scores_v1';
const DEFAULT_PIN = '2027';

let enteredPin = '';
let currentCategory = 'all';
let searchQuery = '';
let activeGame = null;
let activeCleanup = null;

const lockScreen = document.getElementById('lock-screen');
const portal = document.getElementById('portal');
const pinDots = document.getElementById('pin-dots');
const pinError = document.getElementById('pin-error');
const keypad = document.getElementById('keypad');
const gamesGrid = document.getElementById('games-grid');
const searchInput = document.getElementById('search-input');
const categoriesNav = document.getElementById('categories');

const gameOverlay = document.getElementById('game-overlay');
const gameStage = document.getElementById('game-stage');
const activeGameTitle = document.getElementById('active-game-title');
const activeGameHint = document.getElementById('active-game-hint');
const hudScore = document.getElementById('hud-score');
const hudBest = document.getElementById('hud-best');

const settingsModal = document.getElementById('settings-modal');
const newPinInput = document.getElementById('new-pin-input');
const settingsMsg = document.getElementById('settings-msg');

function getSavedPin() {
  return localStorage.getItem(PIN_KEY) || DEFAULT_PIN;
}

function getScores() {
  try {
    return JSON.parse(localStorage.getItem(SCORES_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveBestScore(gameId, score) {
  const scores = getScores();
  if (score > (scores[gameId] || 0)) {
    scores[gameId] = score;
    localStorage.setItem(SCORES_KEY, JSON.stringify(scores));
    return score;
  }
  return scores[gameId] || 0;
}

/* ===== PIN LOGIC ===== */
function updateDots() {
  const dots = pinDots.querySelectorAll('.dot');
  dots.forEach((d, i) => d.classList.toggle('filled', i < enteredPin.length));
}

function handlePinInput(key) {
  pinError.textContent = '';
  if (key === 'clear') {
    enteredPin = '';
    updateDots();
    return;
  }
  if (key === 'back') {
    enteredPin = enteredPin.slice(0, -1);
    updateDots();
    return;
  }
  if (!/^\d$/.test(key) || enteredPin.length >= 4) return;

  enteredPin += key;
  updateDots();

  if (enteredPin.length === 4) {
    if (enteredPin === getSavedPin()) {
      setTimeout(() => {
        lockScreen.classList.add('hidden');
        portal.classList.remove('hidden');
        enteredPin = '';
        updateDots();
        renderGames();
      }, 120);
    } else {
      pinDots.classList.add('shake');
      pinError.textContent = 'Hatalı kod! Tekrar dene.';
      setTimeout(() => {
        pinDots.classList.remove('shake');
        enteredPin = '';
        updateDots();
      }, 400);
    }
  }
}

keypad.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-key]');
  if (!btn) return;
  handlePinInput(btn.dataset.key);
});

window.addEventListener('keydown', (e) => {
  if (!lockScreen.classList.contains('hidden')) {
    if (/^\d$/.test(e.key)) handlePinInput(e.key);
    else if (e.key === 'Backspace') handlePinInput('back');
    else if (e.key === 'Escape') handlePinInput('clear');
  }
});

/* ===== PORTAL LOGIC ===== */
function renderGames() {
  const scores = getScores();
  const q = searchQuery.trim().toLowerCase();
  const list = window.ARCADE_GAMES.filter(g => {
    const matchCat = currentCategory === 'all' || g.category === currentCategory;
    const matchQ = !q || g.title.toLowerCase().includes(q) || g.desc.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  gamesGrid.innerHTML = '';
  if (!list.length) {
    gamesGrid.innerHTML = '<p style="color:#94a3b8;grid-column:1/-1;text-align:center;padding:40px;">Aradığın oyun bulunamadı.</p>';
    return;
  }

  list.forEach(game => {
    const best = scores[game.id] || 0;
    const card = document.createElement('div');
    card.className = 'game-card';
    card.innerHTML = `
      <div class="game-card-top">
        <div class="game-emoji">${game.emoji}</div>
        <span class="game-badge">${game.badge}</span>
      </div>
      <h3>${game.title}</h3>
      <p>${game.desc}</p>
      <div class="game-card-footer">
        <span>🏆 Rekor: ${best}</span>
        <span class="play-pill">Oyna ▶</span>
      </div>
    `;
    card.addEventListener('click', () => openGame(game));
    gamesGrid.appendChild(card);
  });
}

categoriesNav.addEventListener('click', (e) => {
  const btn = e.target.closest('.cat-btn');
  if (!btn) return;
  categoriesNav.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  currentCategory = btn.dataset.cat;
  renderGames();
});

searchInput.addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderGames();
});

/* ===== GAME OVERLAY ===== */
function openGame(game) {
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
  activeGame = game;
  activeGameTitle.textContent = `${game.emoji} ${game.title}`;
  activeGameHint.textContent = game.hint;
  gameStage.innerHTML = '';

  const best = getScores()[game.id] || 0;
  hudScore.textContent = 'Skor: 0';
  hudBest.textContent = `Rekor: ${best}`;

  gameOverlay.classList.remove('hidden');

  activeCleanup = game.mount(gameStage, {
    setScore(val) {
      hudScore.textContent = `Skor: ${val}`;
      const newBest = saveBestScore(game.id, val);
      hudBest.textContent = `Rekor: ${newBest}`;
    }
  });
}

function closeGame() {
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
  activeGame = null;
  gameStage.innerHTML = '';
  gameOverlay.classList.add('hidden');
  renderGames();
}

document.getElementById('btn-back').addEventListener('click', closeGame);
document.getElementById('btn-restart').addEventListener('click', () => {
  if (activeGame) openGame(activeGame);
});

/* ===== TOPBAR ACTIONS ===== */
document.getElementById('btn-lock').addEventListener('click', () => {
  closeGame();
  portal.classList.add('hidden');
  lockScreen.classList.remove('hidden');
});

document.getElementById('btn-sound').addEventListener('click', (e) => {
  const muted = window.SFX.toggleMute();
  e.currentTarget.textContent = muted ? '🔇 Sessiz' : '🔊 Ses';
});

document.getElementById('btn-fullscreen').addEventListener('click', () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.();
  } else {
    document.exitFullscreen?.();
  }
});

document.getElementById('btn-settings').addEventListener('click', () => {
  newPinInput.value = '';
  settingsMsg.textContent = '';
  settingsModal.classList.remove('hidden');
  newPinInput.focus();
});

document.getElementById('btn-cancel-settings').addEventListener('click', () => {
  settingsModal.classList.add('hidden');
});

document.getElementById('btn-save-pin').addEventListener('click', () => {
  const val = newPinInput.value.trim();
  if (!/^\d{4}$/.test(val)) {
    settingsMsg.textContent = 'Lütfen sadece 4 rakam girin (ör. 1453).';
    return;
  }
  localStorage.setItem(PIN_KEY, val);
  settingsMsg.textContent = '✅ Yeni erişim kodu kaydedildi!';
  setTimeout(() => settingsModal.classList.add('hidden'), 700);
});
