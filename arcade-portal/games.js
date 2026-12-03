// ArcadeBox — 14 Gerçekçi Grafikli, Efektli & Sesli Akıllı Tahta Oyunu

window.ARCADE_GAMES = [
  { id: 'snake', title: 'Yılan (Snake Pro)', emoji: '🐍', category: 'classic', badge: 'Klasik', desc: 'Parlak 3D elmaları topla, efektli parçacıklarla büyü ve rekor kır!', hint: 'Ok tuşları / WASD veya alttaki yön tuşları', mount: mountSnake },
  { id: 'g2048', title: '2048', emoji: '🔢', category: 'puzzle', badge: 'Bulmaca', desc: 'Aynı sayıları birleştirip 2048 karesine ulaşmaya çalış.', hint: 'Kaydır, ok tuşlarını veya yön butonlarını kullan', mount: mount2048 },
  { id: 'xox', title: 'XOX (Tic-Tac-Toe)', emoji: '❌', category: '2p', badge: '2 Kişilik / Bot', desc: 'Arkadaşınla veya akıllı bota karşı klasik XOX kapışması!', hint: 'Karelere dokunarak hamleni yap', mount: mountXOX },
  { id: 'memory', title: 'Hafıza Kartları', emoji: '🃏', category: 'puzzle', badge: 'Zeka', desc: 'Tüm emoji çiftlerini en az hamlede eşleştirerek yüksek puan topla.', hint: 'Kartlara dokunup eşlerini bul', mount: mountMemory },
  { id: 'mole', title: 'Köstebek Vurma', emoji: '🐹', category: 'reflex', badge: 'Refleks', desc: '30 saniyede çıkan köstebeklere hızlıca dokun, bombalardan kaçın!', hint: '🐹 +10 puan, 🌟 +25 puan, 💣 -15 puan', mount: mountMole },
  { id: 'pong', title: 'Neon Pong Pro', emoji: '🏓', category: '2p', badge: '2 Kişilik / Bot', desc: 'Işıklı top izi, kıvılcım efektleri ve 2 kişilik hızlı masa tenisi!', hint: 'Dokunmatik sürükle (Sol/Sağ yarı) veya W/S & ↑/↓', mount: mountPong },
  { id: 'breakout', title: 'Tuğla Kırma Pro', emoji: '🧱', category: 'classic', badge: 'Klasik', desc: '3D metalik tuğlaları parçala, kıvılcım patlamalarıyla rekor kır!', hint: 'Fare veya parmağınla raketi sağa sola kaydır', mount: mountBreakout },
  { id: 'reflex', title: 'Refleks Testi', emoji: '⚡', category: 'reflex', badge: 'Hız', desc: 'Ekran yeşile döndüğü an dokun ve tepki süreni milisaniye olarak ölç!', hint: 'Kırmızıda bekle, yeşil olunca hemen dokun', mount: mountReflex },
  { id: 'flappy', title: 'Flappy City', emoji: '🐦', category: 'reflex', badge: 'Refleks', desc: 'Yıldızlı gece şehri üzerinde 3D boruların arasından uç!', hint: 'Ekrana dokun, tıkla veya Boşluk tuşuna bas', mount: mountFlappy },
  { id: 'tetris', title: 'Tetris Pro', emoji: '🟦', category: 'classic', badge: 'Klasik', desc: '3D kabartmalı bloklar, düşüş gölgesi (ghost) ve satır patlama efektleri!', hint: 'Ok tuşları veya alttaki dokunmatik kontrol butonları', mount: mountTetris },
  { id: 'mines', title: 'Mayın Tarlası', emoji: '💣', category: 'puzzle', badge: 'Zeka', desc: '9x9 alanda tüm mayınları bulmadan güvenli kareleri aç!', hint: 'Kare aç veya 🚩 Bayrak moduna geçip mayınları işaretle', mount: mountMinesweeper },
  { id: 'space', title: 'Uzay Savaşçısı Pro', emoji: '🚀', category: 'classic', badge: 'Aksiyon', desc: '3 katmanlı yıldız uzayında çift lazerli savaş uçağıyla meteorları patlat!', hint: 'Parmağınla/fareyle gemini sağa sola sürükle', mount: mountSpaceShooter },
  { id: 'connect4', title: '4\'lü Sıra (Connect 4)', emoji: '🔴', category: '2p', badge: '2 Kişilik / Bot', desc: 'Yatay, dikey veya çapraz 4 taşı ilk dizen kazanır! Akıllı tahtada efsane.', hint: 'Taş bırakmak istediğin sütuna dokun', mount: mountConnect4 },
  { id: 'math', title: 'Hızlı Matematik', emoji: '🧮', category: 'puzzle', badge: 'Zeka', desc: '45 saniyede art arda gelen işlemleri doğru çöz, kombo bonusu kazan!', hint: 'Doğru şıkka hızlıca dokun', mount: mountMathBlitz }
];

/* =========================================================
   1. YILAN (SNAKE PRO — 3D Elma, Gözlü Yılan, Parçacık Efekti)
   ========================================================= */
function mountSnake(stage, api) {
  const size = 22, cells = 20;
  const canvas = document.createElement('canvas');
  canvas.width = size * cells;
  canvas.height = size * cells;
  canvas.className = 'game-canvas';
  stage.appendChild(canvas);

  const dpad = document.createElement('div');
  dpad.className = 'dpad';
  dpad.innerHTML = `<button class="up" data-dir="up">▲</button><button class="left" data-dir="left">◀</button><button class="down" data-dir="down">▼</button><button class="right" data-dir="right">▶</button>`;
  stage.appendChild(dpad);

  const ctx = canvas.getContext('2d');
  let snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
  let dir = { x: 1, y: 0 }, nextDir = { x: 1, y: 0 };
  let food = spawnFood();
  let score = 0, alive = true, pulse = 0;
  const particles = [];
  api.setScore(0);

  function spawnFood() {
    let pos;
    do { pos = { x: Math.floor(Math.random() * cells), y: Math.floor(Math.random() * cells) }; }
    while (snake.some(s => s.x === pos.x && s.y === pos.y));
    return pos;
  }

  function setDirection(name) {
    if (name === 'up' && dir.y === 0) nextDir = { x: 0, y: -1 };
    if (name === 'down' && dir.y === 0) nextDir = { x: 0, y: 1 };
    if (name === 'left' && dir.x === 0) nextDir = { x: -1, y: 0 };
    if (name === 'right' && dir.x === 0) nextDir = { x: 1, y: 0 };
  }

  const onKey = (e) => {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) e.preventDefault();
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') setDirection('up');
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') setDirection('down');
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') setDirection('left');
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') setDirection('right');
  };
  window.addEventListener('keydown', onKey);
  dpad.querySelectorAll('button').forEach(btn => btn.addEventListener('pointerdown', e => { e.preventDefault(); setDirection(btn.dataset.dir); }));

  function tick() {
    if (!alive) return;
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (head.x < 0 || head.x >= cells || head.y < 0 || head.y >= cells || snake.some(s => s.x === head.x && s.y === head.y)) {
      alive = false;
      SFX.play('lose');
      FX.spawnParticles(particles, snake[0].x * size + size / 2, snake[0].y * size + size / 2, '#f43f5e', 26, 5);
      return;
    }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score += 10;
      api.setScore(score);
      SFX.play('score');
      FX.spawnParticles(particles, food.x * size + size / 2, food.y * size + size / 2, '#fb7185', 18, 4.5);
      food = spawnFood();
    } else {
      snake.pop();
    }
  }

  let rafId;
  function render() {
    pulse += 0.1;
    // Rich dark grass/arena checkerboard
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#0d1526' : '#111b30';
        ctx.fillRect(c * size, r * size, size, size);
      }
    }

    // Realistic glossy apple with leaf
    const fx = food.x * size + size / 2, fy = food.y * size + size / 2;
    const appleR = size * 0.42 + Math.sin(pulse) * 1.2;
    ctx.save();
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 14;
    const ag = ctx.createRadialGradient(fx - 3, fy - 3, 1, fx, fy, appleR);
    ag.addColorStop(0, '#fda4af');
    ag.addColorStop(0.35, '#f43f5e');
    ag.addColorStop(1, '#9f1239');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(fx, fy, appleR, 0, Math.PI * 2);
    ctx.fill();
    // Leaf
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.ellipse(fx + 3, fy - appleR, 4, 2, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Smooth gradient snake body
    for (let i = snake.length - 1; i >= 0; i--) {
      const seg = snake[i];
      const t = i / Math.max(1, snake.length - 1);
      const col = i === 0 ? '#22d3ee' : `hsl(${190 + t * 55}, 85%, ${58 - t * 18}%)`;
      FX.drawBevelRect(ctx, seg.x * size + 1, seg.y * size + 1, size - 2, size - 2, col, i === 0 ? 7 : 5);
      if (i === 0) {
        // Eyes looking in direction
        ctx.fillStyle = '#090d16';
        const ex1 = seg.x * size + size / 2 + dir.x * 4 - dir.y * 4;
        const ey1 = seg.y * size + size / 2 + dir.y * 4 + dir.x * 4;
        const ex2 = seg.x * size + size / 2 + dir.x * 4 + dir.y * 4;
        const ey2 = seg.y * size + size / 2 + dir.y * 4 - dir.x * 4;
        ctx.beginPath(); ctx.arc(ex1, ey1, 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(ex2, ey2, 2.4, 0, Math.PI * 2); ctx.fill();
      }
    }

    FX.updateAndDrawParticles(ctx, particles);

    if (!alive) {
      ctx.fillStyle = 'rgba(6,10,20,0.72)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('OYUN BİTTİ!', canvas.width / 2, canvas.height / 2 - 10);
      ctx.font = '18px sans-serif';
      ctx.fillStyle = '#22d3ee';
      ctx.fillText('Skor: ' + score + ' — Yeniden butonuna bas', canvas.width / 2, canvas.height / 2 + 26);
    }

    rafId = requestAnimationFrame(render);
  }

  const interval = setInterval(tick, 120);
  rafId = requestAnimationFrame(render);

  return () => {
    clearInterval(interval);
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKey);
  };
}

/* =========================================================
   2. 2048
   ========================================================= */
function mount2048(stage, api) {
  const colors = { 0:'#25304f', 2:'#334155', 4:'#475569', 8:'#d97706', 16:'#ea580c', 32:'#dc2626', 64:'#e11d48', 128:'#7c3aed', 256:'#6366f1', 512:'#2563eb', 1024:'#0891b2', 2048:'#10b981' };
  let grid = Array.from({ length: 4 }, () => Array(4).fill(0));
  let score = 0;
  api.setScore(0);

  const board = document.createElement('div');
  board.className = 'grid-2048';
  stage.appendChild(board);

  const dpad = document.createElement('div');
  dpad.className = 'dpad';
  dpad.innerHTML = `<button class="up" data-dir="up">▲</button><button class="left" data-dir="left">◀</button><button class="down" data-dir="down">▼</button><button class="right" data-dir="right">▶</button>`;
  stage.appendChild(dpad);

  function addTile() {
    const empty = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (grid[r][c] === 0) empty.push([r, c]);
    if (!empty.length) return;
    const [r, c] = empty[Math.floor(Math.random() * empty.length)];
    grid[r][c] = Math.random() < 0.9 ? 2 : 4;
  }

  function render() {
    board.innerHTML = '';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const val = grid[r][c];
        const tile = document.createElement('div');
        tile.className = 'tile-2048';
        tile.textContent = val || '';
        tile.style.background = val ? `linear-gradient(145deg, ${colors[val] || '#10b981'}, #0f172a)` : '#1e293b';
        tile.style.boxShadow = val ? 'inset 0 2px 4px rgba(255,255,255,0.25), 0 4px 10px rgba(0,0,0,0.3)' : 'none';
        tile.style.fontSize = val >= 1024 ? '22px' : '28px';
        board.appendChild(tile);
      }
    }
  }

  function slide(row) {
    const arr = row.filter(Boolean);
    for (let i = 0; i < arr.length - 1; i++) {
      if (arr[i] === arr[i + 1]) { arr[i] *= 2; score += arr[i]; arr.splice(i + 1, 1); }
    }
    while (arr.length < 4) arr.push(0);
    return arr;
  }

  function move(dir) {
    const before = JSON.stringify(grid);
    if (dir === 'left') grid = grid.map(slide);
    else if (dir === 'right') grid = grid.map(r => slide([...r].reverse()).reverse());
    else if (dir === 'up') {
      for (let c = 0; c < 4; c++) {
        const col = slide([grid[0][c], grid[1][c], grid[2][c], grid[3][c]]);
        for (let r = 0; r < 4; r++) grid[r][c] = col[r];
      }
    } else if (dir === 'down') {
      for (let c = 0; c < 4; c++) {
        const col = slide([grid[3][c], grid[2][c], grid[1][c], grid[0][c]]).reverse();
        for (let r = 0; r < 4; r++) grid[r][c] = col[r];
      }
    }
    if (JSON.stringify(grid) !== before) {
      SFX.play('click');
      addTile();
      api.setScore(score);
      render();
    }
  }

  const onKey = (e) => {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) e.preventDefault();
    if (e.key === 'ArrowUp') move('up');
    if (e.key === 'ArrowDown') move('down');
    if (e.key === 'ArrowLeft') move('left');
    if (e.key === 'ArrowRight') move('right');
  };
  window.addEventListener('keydown', onKey);
  dpad.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => move(btn.dataset.dir)));

  let sx = 0, sy = 0;
  board.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
  board.addEventListener('pointerup', e => {
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 25) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
    else move(dy > 0 ? 'down' : 'up');
  });

  addTile(); addTile(); render();
  return () => window.removeEventListener('keydown', onKey);
}

/* =========================================================
   3. XOX (TIC-TAC-TOE)
   ========================================================= */
function mountXOX(stage, api) {
  let vsBot = false, cells = Array(9).fill(''), turn = 'X', over = false, winsX = 0;
  api.setScore(0);

  const modeBar = document.createElement('div');
  modeBar.className = 'mode-bar';
  modeBar.innerHTML = `<button class="mode-btn active" data-mode="2p">👥 2 Kişilik</button><button class="mode-btn" data-mode="bot">🤖 Bota Karşı</button>`;
  stage.appendChild(modeBar);

  const banner = document.createElement('div');
  banner.className = 'game-status-banner';
  banner.textContent = 'Sıra: X';
  stage.appendChild(banner);

  const board = document.createElement('div');
  board.className = 'xox-board';
  stage.appendChild(board);

  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  function checkWinner() {
    for (const line of lines) {
      const [a,b,c] = line;
      if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) return { winner: cells[a], line };
    }
    if (cells.every(Boolean)) return { winner: 'DRAW', line: [] };
    return null;
  }

  function render(winLine = []) {
    board.innerHTML = '';
    cells.forEach((val, i) => {
      const btn = document.createElement('button');
      btn.className = 'xox-cell ' + (val ? val.toLowerCase() : '') + (winLine.includes(i) ? ' win' : '');
      btn.textContent = val;
      btn.addEventListener('click', () => play(i));
      board.appendChild(btn);
    });
  }

  function play(i) {
    if (over || cells[i]) return;
    cells[i] = turn;
    SFX.play('click');
    const res = checkWinner();
    if (res) {
      over = true;
      if (res.winner === 'DRAW') banner.textContent = '🤝 Berabere!';
      else {
        SFX.play('win');
        banner.textContent = `🏆 Kazanan: ${res.winner}!`;
        if (res.winner === 'X') { winsX++; api.setScore(winsX); }
      }
      render(res.line);
      return;
    }
    turn = turn === 'X' ? 'O' : 'X';
    banner.textContent = `Sıra: ${turn}`;
    render();
    if (vsBot && turn === 'O' && !over) {
      setTimeout(() => {
        const empty = cells.map((v, idx) => v ? null : idx).filter(v => v !== null);
        if (empty.length) play(empty[Math.floor(Math.random() * empty.length)]);
      }, 280);
    }
  }

  modeBar.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => {
    modeBar.querySelectorAll('button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    vsBot = btn.dataset.mode === 'bot';
    cells = Array(9).fill(''); turn = 'X'; over = false; banner.textContent = 'Sıra: X';
    render();
  }));

  render();
  return () => {};
}

/* =========================================================
   4. HAFIZA KARTLARI
   ========================================================= */
function mountMemory(stage, api) {
  const icons = ['🚀','🎮','🍕','⚡','🐱','🌈','🎸','🏆'];
  const deck = [...icons, ...icons].sort(() => Math.random() - 0.5);
  let flipped = [], matched = 0, moves = 0, lock = false;
  api.setScore(0);

  const banner = document.createElement('div');
  banner.className = 'game-status-banner';
  banner.textContent = 'Hamle: 0 | Eşleşme: 0 / 8';
  stage.appendChild(banner);

  const grid = document.createElement('div');
  grid.className = 'memory-grid';
  stage.appendChild(grid);

  deck.forEach((icon, idx) => {
    const el = document.createElement('button');
    el.className = 'mem-card';
    el.textContent = '❓';
    el.addEventListener('click', () => {
      if (lock || el.classList.contains('flipped') || el.classList.contains('matched')) return;
      SFX.play('click');
      el.classList.add('flipped');
      el.textContent = icon;
      flipped.push({ el, icon, idx });
      if (flipped.length === 2) {
        moves++; lock = true;
        const [a, b] = flipped;
        if (a.icon === b.icon) {
          a.el.classList.add('matched'); b.el.classList.add('matched');
          matched++;
          SFX.play(matched === 8 ? 'win' : 'score');
          api.setScore(Math.max(10, matched * 50 - moves * 2));
          flipped = []; lock = false;
          banner.textContent = matched === 8 ? `🎉 Tebrikler! ${moves} hamlede bitirdin!` : `Hamle: ${moves} | Eşleşme: ${matched} / 8`;
        } else {
          banner.textContent = `Hamle: ${moves} | Eşleşme: ${matched} / 8`;
          setTimeout(() => {
            a.el.classList.remove('flipped'); b.el.classList.remove('flipped');
            a.el.textContent = '❓'; b.el.textContent = '❓';
            flipped = []; lock = false;
          }, 600);
        }
      }
    });
    grid.appendChild(el);
  });
  return () => {};
}

/* =========================================================
   5. KÖSTEBEK VURMA
   ========================================================= */
function mountMole(stage, api) {
  let score = 0, timeLeft = 30, activeIdx = -1, activeType = 'mole';
  api.setScore(0);

  const banner = document.createElement('div');
  banner.className = 'game-status-banner';
  banner.textContent = '⏱️ Süre: 30s';
  stage.appendChild(banner);

  const grid = document.createElement('div');
  grid.className = 'mole-grid';
  stage.appendChild(grid);

  const holes = Array.from({ length: 9 }, (_, i) => {
    const hole = document.createElement('button');
    hole.className = 'mole-hole';
    hole.textContent = '🕳️';
    hole.addEventListener('pointerdown', () => {
      if (timeLeft <= 0 || i !== activeIdx) return;
      if (activeType === 'mole') { score += 10; SFX.play('score'); }
      else if (activeType === 'star') { score += 25; SFX.play('win'); }
      else if (activeType === 'bomb') { score = Math.max(0, score - 15); SFX.play('boom'); }
      api.setScore(score);
      clearActive();
    });
    grid.appendChild(hole);
    return hole;
  });

  function clearActive() {
    if (activeIdx >= 0) { holes[activeIdx].className = 'mole-hole'; holes[activeIdx].textContent = '🕳️'; activeIdx = -1; }
  }
  function spawn() {
    clearActive();
    if (timeLeft <= 0) return;
    activeIdx = Math.floor(Math.random() * 9);
    const r = Math.random();
    if (r < 0.15) { activeType = 'star'; holes[activeIdx].className = 'mole-hole active'; holes[activeIdx].textContent = '🌟'; }
    else if (r < 0.30) { activeType = 'bomb'; holes[activeIdx].className = 'mole-hole bomb'; holes[activeIdx].textContent = '💣'; }
    else { activeType = 'mole'; holes[activeIdx].className = 'mole-hole active'; holes[activeIdx].textContent = '🐹'; }
  }
  spawn();
  const spawnTimer = setInterval(spawn, 720);
  const clockTimer = setInterval(() => {
    timeLeft--;
    if (timeLeft <= 0) { clearInterval(spawnTimer); clearInterval(clockTimer); clearActive(); SFX.play('win'); banner.textContent = `🏁 Süre Bitti! Toplam Skor: ${score}`; }
    else banner.textContent = `⏱️ Süre: ${timeLeft}s`;
  }, 1000);

  return () => { clearInterval(spawnTimer); clearInterval(clockTimer); };
}

/* =========================================================
   6. NEON PONG PRO (Işıklı İz + Kıvılcım + 3D Raket)
   ========================================================= */
function mountPong(stage, api) {
  let vsBot = true;
  const modeBar = document.createElement('div');
  modeBar.className = 'mode-bar';
  modeBar.innerHTML = `<button class="mode-btn active" data-mode="bot">🤖 Bota Karşı</button><button class="mode-btn" data-mode="2p">👥 2 Kişilik</button>`;
  stage.appendChild(modeBar);

  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 380;
  canvas.className = 'game-canvas';
  stage.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const paddleH = 78, paddleW = 14;
  let leftY = 151, rightY = 151, scoreL = 0, scoreR = 0;
  let ball = { x: 320, y: 190, vx: 5, vy: 3 };
  const trail = [], particles = [], keys = {};
  api.setScore(0);

  function resetBall(dir = 1) {
    trail.length = 0;
    ball = { x: canvas.width / 2, y: canvas.height / 2, vx: 5 * dir, vy: (Math.random() * 4 - 2) };
  }

  modeBar.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => {
    modeBar.querySelectorAll('button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    vsBot = btn.dataset.mode === 'bot';
    scoreL = 0; scoreR = 0; api.setScore(0); resetBall();
  }));

  const onKeyDown = e => { keys[e.key] = true; };
  const onKeyUp = e => { keys[e.key] = false; };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  canvas.addEventListener('pointermove', (e) => {
    if (e.buttons === 0 && e.pointerType === 'mouse') return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    if (x < canvas.width / 2) leftY = Math.max(0, Math.min(canvas.height - paddleH, y - paddleH / 2));
    else if (!vsBot) rightY = Math.max(0, Math.min(canvas.height - paddleH, y - paddleH / 2));
  });

  let rafId;
  function loop() {
    if (keys['w'] || keys['W']) leftY = Math.max(0, leftY - 6.5);
    if (keys['s'] || keys['S']) leftY = Math.min(canvas.height - paddleH, leftY + 6.5);
    if (vsBot) {
      rightY += (ball.y - paddleH / 2 - rightY) * 0.1;
      rightY = Math.max(0, Math.min(canvas.height - paddleH, rightY));
    } else {
      if (keys['ArrowUp']) rightY = Math.max(0, rightY - 6.5);
      if (keys['ArrowDown']) rightY = Math.min(canvas.height - paddleH, rightY + 6.5);
    }

    ball.x += ball.vx; ball.y += ball.vy;
    trail.push({ x: ball.x, y: ball.y });
    if (trail.length > 14) trail.shift();

    if (ball.y < 8 || ball.y > canvas.height - 8) {
      ball.vy *= -1;
      SFX.play('hit');
      FX.spawnParticles(particles, ball.x, ball.y, '#94a3b8', 6, 3);
    }

    if (ball.x < 30 && ball.y > leftY && ball.y < leftY + paddleH && ball.vx < 0) {
      ball.vx = Math.min(11, Math.abs(ball.vx) * 1.07);
      ball.vy += ((ball.y - (leftY + paddleH / 2)) / (paddleH / 2)) * 2.8;
      SFX.play('hit');
      FX.spawnParticles(particles, 30, ball.y, '#22d3ee', 14, 4.5);
    }
    if (ball.x > canvas.width - 30 && ball.y > rightY && ball.y < rightY + paddleH && ball.vx > 0) {
      ball.vx = -Math.min(11, Math.abs(ball.vx) * 1.07);
      ball.vy += ((ball.y - (rightY + paddleH / 2)) / (paddleH / 2)) * 2.8;
      SFX.play('hit');
      FX.spawnParticles(particles, canvas.width - 30, ball.y, '#f43f5e', 14, 4.5);
    }

    if (ball.x < 0) { scoreR++; SFX.play('lose'); resetBall(1); }
    if (ball.x > canvas.width) { scoreL++; api.setScore(scoreL); SFX.play('score'); resetBall(-1); }

    // Arena gradient
    const bg = ctx.createRadialGradient(320, 190, 20, 320, 190, 360);
    bg.addColorStop(0, '#121c33'); bg.addColorStop(1, '#070b14');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.setLineDash([10, 10]); ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.moveTo(320, 0); ctx.lineTo(320, 380); ctx.stroke(); ctx.setLineDash([]);

    FX.drawBevelRect(ctx, 16, leftY, paddleW, paddleH, '#22d3ee', 6);
    FX.drawBevelRect(ctx, canvas.width - 16 - paddleW, rightY, paddleW, paddleH, '#f43f5e', 6);

    // Glowing ball trail
    trail.forEach((pt, idx) => {
      const a = (idx + 1) / trail.length;
      ctx.fillStyle = `rgba(255,255,255,${a * 0.35})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 7 * a, 0, Math.PI * 2); ctx.fill();
    });

    ctx.save();
    ctx.shadowColor = '#fff'; ctx.shadowBlur = 14; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(ball.x, ball.y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    FX.updateAndDrawParticles(ctx, particles);

    ctx.font = 'bold 38px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(scoreL, 160, 52); ctx.fillText(scoreR, 480, 52);
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  return () => { cancelAnimationFrame(rafId); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); };
}

/* =========================================================
   7. TUĞLA KIRMA PRO (3D Metalik Tuğlalar + Patlama Efekti)
   ========================================================= */
function mountBreakout(stage, api) {
  const canvas = document.createElement('canvas');
  canvas.width = 560; canvas.height = 400;
  canvas.className = 'game-canvas';
  stage.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let paddleX = 232, score = 0, status = 'playing';
  const paddleW = 100, paddleH = 14;
  let ball = { x: 280, y: 350, vx: 4.2, vy: -4.2 };
  const trail = [], particles = [];
  api.setScore(0);

  const rowColors = ['#f43f5e','#f97316','#facc15','#10b981','#22d3ee'];
  const bricks = [];
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 8; c++)
      bricks.push({ x: 20 + c * 65, y: 34 + r * 26, w: 58, h: 18, alive: true, color: rowColors[r] });

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    paddleX = Math.max(0, Math.min(canvas.width - paddleW, x - paddleW / 2));
  });

  let rafId;
  function loop() {
    if (status === 'playing') {
      ball.x += ball.vx; ball.y += ball.vy;
      trail.push({ x: ball.x, y: ball.y });
      if (trail.length > 12) trail.shift();

      if (ball.x < 8 || ball.x > canvas.width - 8) { ball.vx *= -1; SFX.play('hit'); }
      if (ball.y < 8) { ball.vy *= -1; SFX.play('hit'); }

      if (ball.y > canvas.height - 30 && ball.y < canvas.height - 12 && ball.x > paddleX && ball.x < paddleX + paddleW && ball.vy > 0) {
        ball.vy = -Math.abs(ball.vy);
        ball.vx = ((ball.x - (paddleX + paddleW / 2)) / (paddleW / 2)) * 5.8;
        SFX.play('hit');
        FX.spawnParticles(particles, ball.x, canvas.height - 26, '#22d3ee', 8, 3);
      }

      if (ball.y > canvas.height + 10) { status = 'lost'; SFX.play('lose'); }

      for (const b of bricks) {
        if (!b.alive) continue;
        if (ball.x > b.x && ball.x < b.x + b.w && ball.y > b.y && ball.y < b.y + b.h) {
          b.alive = false; ball.vy *= -1; score += 10; api.setScore(score);
          SFX.play('score');
          FX.spawnParticles(particles, b.x + b.w / 2, b.y + b.h / 2, b.color, 16, 4.5);
          break;
        }
      }
      if (bricks.every(b => !b.alive)) { status = 'won'; SFX.play('win'); }
    }

    const bg = ctx.createLinearGradient(0, 0, 0, 400);
    bg.addColorStop(0, '#0c1324'); bg.addColorStop(1, '#070a12');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (const b of bricks) if (b.alive) FX.drawBevelRect(ctx, b.x, b.y, b.w, b.h, b.color, 5);
    FX.drawBevelRect(ctx, paddleX, canvas.height - 26, paddleW, paddleH, '#22d3ee', 7);

    trail.forEach((pt, idx) => {
      const a = (idx + 1) / trail.length;
      ctx.fillStyle = `rgba(34,211,238,${a * 0.35})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 7 * a, 0, Math.PI * 2); ctx.fill();
    });

    ctx.save(); ctx.shadowColor = '#fff'; ctx.shadowBlur = 12; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(ball.x, ball.y, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();

    FX.updateAndDrawParticles(ctx, particles);

    if (status !== 'playing') {
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(status === 'won' ? '🎉 KAZANDIN!' : 'OYUN BİTTİ!', canvas.width / 2, canvas.height / 2);
    }
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(rafId);
}

/* =========================================================
   8. REFLEKS TESTİ
   ========================================================= */
function mountReflex(stage, api) {
  let state = 'idle', timeoutId = null, startTime = 0;
  api.setScore(0);
  const box = document.createElement('div');
  box.className = 'reflex-box idle';
  box.innerHTML = '⚡ Başlamak için dokun!<br><small style="font-size:15px;opacity:0.8;margin-top:8px">Ekran yeşile dönünce hemen bas</small>';
  stage.appendChild(box);

  box.addEventListener('pointerdown', () => {
    if (state === 'idle') {
      state = 'wait'; box.className = 'reflex-box wait'; box.textContent = '🔴 Bekle... Yeşil olunca dokun!';
      timeoutId = setTimeout(() => {
        state = 'go'; startTime = performance.now();
        SFX.play('score');
        box.className = 'reflex-box go'; box.textContent = '🟢 ŞİMDİ DOKUN!';
      }, 1500 + Math.random() * 2800);
    } else if (state === 'wait') {
      clearTimeout(timeoutId); state = 'idle'; SFX.play('lose');
      box.className = 'reflex-box idle'; box.textContent = '😅 Çok erken bastın! Tekrar denemek için dokun.';
    } else if (state === 'go') {
      const ms = Math.round(performance.now() - startTime);
      const pts = Math.max(10, 1000 - ms);
      api.setScore(pts); SFX.play('win');
      state = 'idle'; box.className = 'reflex-box idle';
      box.innerHTML = `⚡ ${ms} ms!<br><small style="font-size:16px;color:#22d3ee;margin-top:8px">Puan: ${pts} — Tekrar için dokun</small>`;
    }
  });
  return () => clearTimeout(timeoutId);
}

/* =========================================================
   9. FLAPPY CITY (Yıldızlı Gece + Şehir Silueti + 3D Boru)
   ========================================================= */
function mountFlappy(stage, api) {
  const canvas = document.createElement('canvas');
  canvas.width = 400; canvas.height = 500;
  canvas.className = 'game-canvas';
  stage.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const stars = Array.from({ length: 45 }, () => ({ x: Math.random() * 400, y: Math.random() * 320, r: 0.8 + Math.random() * 1.6 }));
  let bird = { x: 95, y: 220, vy: 0 }, pipes = [], particles = [], frame = 0, score = 0, started = false, dead = false;
  api.setScore(0);

  function flap() {
    if (dead) return;
    started = true; bird.vy = -6.8;
    SFX.play('jump');
    FX.spawnParticles(particles, bird.x - 10, bird.y + 4, '#fde047', 6, 2.5);
  }

  canvas.addEventListener('pointerdown', e => { e.preventDefault(); flap(); });
  const onKey = e => { if (e.code === 'Space' || e.key === 'ArrowUp') { e.preventDefault(); flap(); } };
  window.addEventListener('keydown', onKey);

  let rafId;
  function loop() {
    if (started && !dead) {
      frame++; bird.vy += 0.36; bird.y += bird.vy;
      if (frame % 95 === 0) {
        const gap = 136, topH = 60 + Math.random() * (canvas.height - gap - 150);
        pipes.push({ x: canvas.width, topH, gap, passed: false });
      }
      for (const p of pipes) {
        p.x -= 2.8;
        if (!p.passed && p.x + 54 < bird.x) { p.passed = true; score++; api.setScore(score); SFX.play('score'); }
        if (bird.x + 13 > p.x && bird.x - 13 < p.x + 54 && (bird.y - 13 < p.topH || bird.y + 13 > p.topH + p.gap)) {
          dead = true; SFX.play('boom'); FX.spawnParticles(particles, bird.x, bird.y, '#f43f5e', 24, 5);
        }
      }
      pipes = pipes.filter(p => p.x > -64);
      if (bird.y < 14 || bird.y > canvas.height - 14) { dead = true; SFX.play('boom'); }
    }

    // Night sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, 500);
    sky.addColorStop(0, '#091024'); sky.addColorStop(0.7, '#162447'); sky.addColorStop(1, '#1f335c');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 400, 500);

    // Stars
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    stars.forEach(s => { ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); });

    // City skyline silhouette
    ctx.fillStyle = '#0c152a';
    for (let i = 0; i < 10; i++) {
      const h = 50 + ((i * 37) % 85);
      ctx.fillRect(i * 44 - (frame * 0.4 % 44), 500 - h, 38, h);
    }

    // 3D metallic pipes
    for (const p of pipes) {
      const pg = ctx.createLinearGradient(p.x, 0, p.x + 54, 0);
      pg.addColorStop(0, '#065f46'); pg.addColorStop(0.35, '#34d399'); pg.addColorStop(1, '#064e3b');
      ctx.fillStyle = pg;
      ctx.fillRect(p.x, 0, 54, p.topH);
      ctx.fillRect(p.x - 4, p.topH - 16, 62, 16);
      ctx.fillRect(p.x, p.topH + p.gap, 54, 500 - p.topH - p.gap);
      ctx.fillRect(p.x - 4, p.topH + p.gap, 62, 16);
    }

    // Bird with wing & rotation
    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.rotate(Math.max(-0.5, Math.min(0.8, bird.vy * 0.08)));
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f97316'; // beak
    ctx.beginPath(); ctx.moveTo(12, -3); ctx.lineTo(22, 1); ctx.lineTo(12, 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(5, -5, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(6.5, -5, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    FX.updateAndDrawParticles(ctx, particles);

    if (!started) {
      ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Başlamak için dokun / Boşluk', 200, 300);
    } else if (dead) {
      ctx.fillStyle = 'rgba(0,0,0,0.68)'; ctx.fillRect(0, 0, 400, 500);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('OYUN BİTTİ!', 200, 235);
      ctx.font = '20px sans-serif'; ctx.fillStyle = '#22d3ee';
      ctx.fillText('Skor: ' + score, 200, 272);
    }
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(rafId); window.removeEventListener('keydown', onKey); };
}

/* =========================================================
   10. TETRIS PRO (3D Bloklar + Düşüş Gölgesi + Parçacık)
   ========================================================= */
function mountTetris(stage, api) {
  const COLS = 10, ROWS = 20, SZ = 22;
  const canvas = document.createElement('canvas');
  canvas.width = COLS * SZ; canvas.height = ROWS * SZ;
  canvas.className = 'game-canvas';
  stage.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const controls = document.createElement('div');
  controls.className = 'tetris-controls';
  controls.innerHTML = `<button data-act="left">◀</button><button data-act="rotate">⟳</button><button data-act="down">▼</button><button data-act="right">▶</button>`;
  stage.appendChild(controls);

  const SHAPES = [[[1,1,1,1]],[[1,1],[1,1]],[[0,1,0],[1,1,1]],[[1,0,0],[1,1,1]],[[0,0,1],[1,1,1]],[[0,1,1],[1,1,0]],[[1,1,0],[0,1,1]]];
  const COLORS = ['#22d3ee','#facc15','#a855f7','#3b82f6','#f97316','#10b981','#f43f5e'];
  let board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  let score = 0, over = false;
  const particles = [];
  api.setScore(0);

  function newPiece() {
    const i = Math.floor(Math.random() * SHAPES.length);
    return { shape: SHAPES[i].map(r => [...r]), color: COLORS[i], x: 3, y: 0 };
  }
  let piece = newPiece();

  function collide(px, py, shape) {
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const nx = px + c, ny = py + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS || (ny >= 0 && board[ny][nx])) return true;
      }
    return false;
  }

  function merge() {
    piece.shape.forEach((row, r) => row.forEach((v, c) => {
      if (v && piece.y + r >= 0) board[piece.y + r][piece.x + c] = piece.color;
    }));
    let cleared = 0;
    board = board.filter((row, idx) => {
      if (row.every(Boolean)) {
        cleared++;
        FX.spawnParticles(particles, canvas.width / 2, idx * SZ, '#22d3ee', 20, 5);
        return false;
      }
      return true;
    });
    while (board.length < ROWS) board.unshift(Array(COLS).fill(0));
    if (cleared) { score += cleared * 100; api.setScore(score); SFX.play('win'); }
    else SFX.play('hit');
    piece = newPiece();
    if (collide(piece.x, piece.y, piece.shape)) { over = true; SFX.play('lose'); }
  }

  function act(a) {
    if (over) return;
    if (a === 'left' && !collide(piece.x - 1, piece.y, piece.shape)) { piece.x--; SFX.play('click'); }
    if (a === 'right' && !collide(piece.x + 1, piece.y, piece.shape)) { piece.x++; SFX.play('click'); }
    if (a === 'rotate') {
      const rot = piece.shape[0].map((_, i) => piece.shape.map(r => r[i]).reverse());
      if (!collide(piece.x, piece.y, rot)) { piece.shape = rot; SFX.play('click'); }
    }
    if (a === 'down') {
      if (!collide(piece.x, piece.y + 1, piece.shape)) piece.y++;
      else merge();
    }
  }

  controls.querySelectorAll('button').forEach(btn => btn.addEventListener('pointerdown', e => { e.preventDefault(); act(btn.dataset.act); }));
  const onKey = e => {
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) e.preventDefault();
    if (e.key === 'ArrowLeft') act('left');
    if (e.key === 'ArrowRight') act('right');
    if (e.key === 'ArrowUp') act('rotate');
    if (e.key === 'ArrowDown') act('down');
  };
  window.addEventListener('keydown', onKey);

  let rafId;
  function render() {
    ctx.fillStyle = '#090d16'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    for (let c = 0; c <= COLS; c++) { ctx.beginPath(); ctx.moveTo(c * SZ, 0); ctx.lineTo(c * SZ, canvas.height); ctx.stroke(); }
    for (let r = 0; r <= ROWS; r++) { ctx.beginPath(); ctx.moveTo(0, r * SZ); ctx.lineTo(canvas.width, r * SZ); ctx.stroke(); }

    // Ghost drop preview
    let gy = piece.y;
    while (!collide(piece.x, gy + 1, piece.shape)) gy++;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    piece.shape.forEach((row, r) => row.forEach((v, c) => {
      if (v) ctx.fillRect((piece.x + c) * SZ + 2, (gy + r) * SZ + 2, SZ - 4, SZ - 4);
    }));

    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        if (board[r][c]) FX.drawBevelRect(ctx, c * SZ + 1, r * SZ + 1, SZ - 2, SZ - 2, board[r][c], 4);

    piece.shape.forEach((row, r) => row.forEach((v, c) => {
      if (v) FX.drawBevelRect(ctx, (piece.x + c) * SZ + 1, (piece.y + r) * SZ + 1, SZ - 2, SZ - 2, piece.color, 4);
    }));

    FX.updateAndDrawParticles(ctx, particles);

    if (over) {
      ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('OYUN BİTTİ!', canvas.width / 2, canvas.height / 2);
    }
    rafId = requestAnimationFrame(render);
  }

  const timer = setInterval(() => act('down'), 460);
  rafId = requestAnimationFrame(render);
  return () => { clearInterval(timer); cancelAnimationFrame(rafId); window.removeEventListener('keydown', onKey); };
}

/* =========================================================
   11. MAYIN TARLASI
   ========================================================= */
function mountMinesweeper(stage, api) {
  const N = 9, MINES = 10;
  let flagMode = false, over = false, revealedCount = 0;
  api.setScore(0);

  const modeBar = document.createElement('div');
  modeBar.className = 'mode-bar';
  modeBar.innerHTML = `<button class="mode-btn active" data-m="open">⛏️ Aç</button><button class="mode-btn" data-m="flag">🚩 Bayrak</button>`;
  stage.appendChild(modeBar);

  const banner = document.createElement('div');
  banner.className = 'game-status-banner';
  banner.textContent = '💣 10 Mayın Gizli';
  stage.appendChild(banner);

  const gridEl = document.createElement('div');
  gridEl.className = 'mine-grid';
  stage.appendChild(gridEl);

  const cells = Array.from({ length: N * N }, () => ({ mine: false, rev: false, flag: false, adj: 0 }));
  let placed = 0;
  while (placed < MINES) {
    const idx = Math.floor(Math.random() * cells.length);
    if (!cells[idx].mine) { cells[idx].mine = true; placed++; }
  }
  const dirs = [-1, 0, 1];
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      let cnt = 0;
      for (const dr of dirs) for (const dc of dirs) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < N && nc >= 0 && nc < N && cells[nr * N + nc].mine) cnt++;
      }
      cells[r * N + c].adj = cnt;
    }

  function reveal(r, c) {
    const cell = cells[r * N + c];
    if (cell.rev || cell.flag) return;
    cell.rev = true; revealedCount++;
    if (cell.mine) {
      over = true; SFX.play('boom'); banner.textContent = '💥 Mayına Bastın!';
      cells.forEach(x => { if (x.mine) x.rev = true; });
      return;
    }
    api.setScore(revealedCount * 10);
    if (cell.adj === 0) {
      for (const dr of dirs) for (const dc of dirs) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < N && nc >= 0 && nc < N) reveal(nr, nc);
      }
    }
    if (revealedCount === N * N - MINES) { over = true; SFX.play('win'); banner.textContent = '🎉 Tebrikler! Tüm mayınları temizledin!'; }
  }

  function render() {
    gridEl.innerHTML = '';
    cells.forEach((cell, idx) => {
      const btn = document.createElement('button');
      btn.className = 'mine-cell' + (cell.rev ? ' revealed' : '') + (cell.rev && cell.mine ? ' boom' : '');
      if (cell.rev) btn.textContent = cell.mine ? '💣' : (cell.adj || '');
      else if (cell.flag) btn.textContent = '🚩';
      btn.addEventListener('click', () => {
        if (over) return;
        SFX.play('click');
        if (flagMode) { if (!cell.rev) cell.flag = !cell.flag; }
        else reveal(Math.floor(idx / N), idx % N);
        render();
      });
      gridEl.appendChild(btn);
    });
  }

  modeBar.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => {
    modeBar.querySelectorAll('button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active'); flagMode = btn.dataset.m === 'flag';
  }));
  render();
  return () => {};
}

/* =========================================================
   12. UZAY SAVAŞÇISI PRO (Yıldız Tarlası + Çift Lazer + Patlama)
   ========================================================= */
function mountSpaceShooter(stage, api) {
  const canvas = document.createElement('canvas');
  canvas.width = 440; canvas.height = 500;
  canvas.className = 'game-canvas';
  stage.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const stars = Array.from({ length: 70 }, () => ({ x: Math.random() * 440, y: Math.random() * 500, s: 0.6 + Math.random() * 2.2 }));
  let shipX = 220, bullets = [], enemies = [], particles = [], frame = 0, score = 0, dead = false;
  api.setScore(0);

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    shipX = Math.max(26, Math.min(canvas.width - 26, (e.clientX - rect.left) * (canvas.width / rect.width)));
  });

  let rafId;
  function loop() {
    stars.forEach(s => { s.y += s.s; if (s.y > 500) { s.y = 0; s.x = Math.random() * 440; } });

    if (!dead) {
      frame++;
      if (frame % 13 === 0) {
        bullets.push({ x: shipX - 10, y: 448 }, { x: shipX + 10, y: 448 });
        SFX.play('laser');
      }
      if (frame % 32 === 0) enemies.push({ x: 26 + Math.random() * 388, y: -22, vy: 2.3 + Math.random() * 2, r: 15 + Math.random() * 6 });

      bullets.forEach(b => b.y -= 9);
      bullets = bullets.filter(b => b.y > -12);
      enemies.forEach(e => e.y += e.vy);

      for (const e of enemies) {
        if (Math.hypot(e.x - shipX, e.y - 462) < e.r + 14 || e.y > 515) {
          dead = true; SFX.play('boom'); FX.spawnParticles(particles, shipX, 462, '#f97316', 32, 6);
        }
        for (const b of bullets) {
          if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + 5) {
            e.hit = true; b.hit = true; score += 15; api.setScore(score);
            SFX.play('boom');
            FX.spawnParticles(particles, e.x, e.y, '#fb7185', 16, 4.5);
          }
        }
      }
      enemies = enemies.filter(e => !e.hit);
      bullets = bullets.filter(b => !b.hit);
    }

    ctx.fillStyle = '#050811'; ctx.fillRect(0, 0, 440, 500);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    stars.forEach(s => ctx.fillRect(s.x, s.y, s.s, s.s));

    // Glowing twin lasers
    ctx.save(); ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 10; ctx.fillStyle = '#22d3ee';
    bullets.forEach(b => ctx.fillRect(b.x - 1.5, b.y - 10, 3, 14));
    ctx.restore();

    // Shaded asteroids / enemies
    enemies.forEach(e => {
      const eg = ctx.createRadialGradient(e.x - 5, e.y - 5, 2, e.x, e.y, e.r);
      eg.addColorStop(0, '#fda4af'); eg.addColorStop(0.5, '#e11d48'); eg.addColorStop(1, '#4c0519');
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
    });

    // Detailed fighter jet + engine flame
    if (!dead) {
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.moveTo(shipX - 5, 480); ctx.lineTo(shipX + 5, 480); ctx.lineTo(shipX, 492 + Math.random() * 8); ctx.closePath(); ctx.fill();

      ctx.fillStyle = '#6366f1';
      ctx.beginPath(); ctx.moveTo(shipX, 442); ctx.lineTo(shipX - 22, 480); ctx.lineTo(shipX, 472); ctx.lineTo(shipX + 22, 480); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath(); ctx.ellipse(shipX, 460, 4, 8, 0, 0, Math.PI * 2); ctx.fill();
    }

    FX.updateAndDrawParticles(ctx, particles);

    if (dead) {
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(0, 0, 440, 500);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 28px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('GEMİ VURULDU!', 220, 240);
      ctx.font = '20px sans-serif'; ctx.fillStyle = '#22d3ee';
      ctx.fillText('Skor: ' + score, 220, 276);
    }
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(rafId);
}

/* =========================================================
   13. 4'LÜ SIRA (CONNECT FOUR)
   ========================================================= */
function mountConnect4(stage, api) {
  const ROWS = 6, COLS = 7;
  let vsBot = false, grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0)), turn = 1, over = false, wins = 0;
  api.setScore(0);

  const modeBar = document.createElement('div');
  modeBar.className = 'mode-bar';
  modeBar.innerHTML = `<button class="mode-btn active" data-mode="2p">👥 2 Kişilik</button><button class="mode-btn" data-mode="bot">🤖 Bota Karşı</button>`;
  stage.appendChild(modeBar);

  const banner = document.createElement('div');
  banner.className = 'game-status-banner';
  banner.textContent = 'Sıra: 🔴 Kırmızı';
  stage.appendChild(banner);

  const board = document.createElement('div');
  board.className = 'c4-board';
  stage.appendChild(board);

  function checkWin(p) {
    const dirs = [[0,1],[1,0],[1,1],[1,-1]];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c] !== p) continue;
        for (const [dr, dc] of dirs) {
          let ok = true;
          for (let k = 1; k < 4; k++) {
            const nr = r + dr * k, nc = c + dc * k;
            if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || grid[nr][nc] !== p) { ok = false; break; }
          }
          if (ok) return true;
        }
      }
    return false;
  }

  function drop(col) {
    if (over) return;
    let targetRow = -1;
    for (let r = ROWS - 1; r >= 0; r--) if (grid[r][col] === 0) { targetRow = r; break; }
    if (targetRow === -1) return;
    grid[targetRow][col] = turn;
    SFX.play('click');
    if (checkWin(turn)) {
      over = true; SFX.play('win');
      banner.textContent = turn === 1 ? '🏆 Kazanan: 🔴 Kırmızı!' : '🏆 Kazanan: 🟡 Sarı!';
      if (turn === 1) { wins++; api.setScore(wins); }
      render(); return;
    }
    if (grid[0].every(Boolean)) { over = true; banner.textContent = '🤝 Berabere!'; render(); return; }
    turn = turn === 1 ? 2 : 1;
    banner.textContent = turn === 1 ? 'Sıra: 🔴 Kırmızı' : 'Sıra: 🟡 Sarı';
    render();
    if (vsBot && turn === 2 && !over) {
      setTimeout(() => {
        const valid = [];
        for (let c = 0; c < COLS; c++) if (grid[0][c] === 0) valid.push(c);
        if (valid.length) drop(valid[Math.floor(Math.random() * valid.length)]);
      }, 300);
    }
  }

  function render() {
    board.innerHTML = '';
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const cell = document.createElement('div');
        cell.className = 'c4-cell' + (grid[r][c] === 1 ? ' p1' : grid[r][c] === 2 ? ' p2' : '');
        cell.addEventListener('click', () => drop(c));
        board.appendChild(cell);
      }
  }

  modeBar.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => {
    modeBar.querySelectorAll('button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active'); vsBot = btn.dataset.mode === 'bot';
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0)); turn = 1; over = false;
    banner.textContent = 'Sıra: 🔴 Kırmızı'; render();
  }));
  render();
  return () => {};
}

/* =========================================================
   14. HIZLI MATEMATİK
   ========================================================= */
function mountMathBlitz(stage, api) {
  let score = 0, streak = 0, timeLeft = 45, answer = 0;
  api.setScore(0);

  const banner = document.createElement('div');
  banner.className = 'game-status-banner';
  banner.textContent = '⏱️ Süre: 45s | 🔥 Kombo: 0';
  stage.appendChild(banner);

  const card = document.createElement('div');
  card.className = 'math-card';
  const qEl = document.createElement('div'); qEl.className = 'math-question';
  const optsEl = document.createElement('div'); optsEl.className = 'math-options';
  card.appendChild(qEl); card.appendChild(optsEl); stage.appendChild(card);

  function nextQuestion() {
    const ops = ['+','-','×'];
    const op = ops[Math.floor(Math.random() * ops.length)];
    let a, b;
    if (op === '×') { a = 2 + Math.floor(Math.random() * 10); b = 2 + Math.floor(Math.random() * 10); answer = a * b; }
    else if (op === '-') { a = 10 + Math.floor(Math.random() * 40); b = 1 + Math.floor(Math.random() * a); answer = a - b; }
    else { a = 5 + Math.floor(Math.random() * 45); b = 5 + Math.floor(Math.random() * 45); answer = a + b; }
    qEl.textContent = `${a} ${op} ${b} = ?`;

    const set = new Set([answer]);
    while (set.size < 4) { const f = answer + Math.floor(Math.random() * 15) - 7; if (f >= 0) set.add(f); }
    optsEl.innerHTML = '';
    [...set].sort(() => Math.random() - 0.5).forEach(val => {
      const btn = document.createElement('button');
      btn.className = 'math-opt'; btn.textContent = val;
      btn.addEventListener('click', () => {
        if (timeLeft <= 0) return;
        if (val === answer) { streak++; score += 10 + streak * 2; SFX.play('score'); }
        else { streak = 0; score = Math.max(0, score - 5); SFX.play('hit'); }
        api.setScore(score);
        banner.textContent = `⏱️ Süre: ${timeLeft}s | 🔥 Kombo: ${streak}`;
        nextQuestion();
      });
      optsEl.appendChild(btn);
    });
  }

  nextQuestion();
  const timer = setInterval(() => {
    timeLeft--;
    if (timeLeft <= 0) { clearInterval(timer); SFX.play('win'); banner.textContent = `🏁 Süre Bitti! Toplam Skor: ${score}`; qEl.textContent = 'Bitti!'; optsEl.innerHTML = ''; }
    else banner.textContent = `⏱️ Süre: ${timeLeft}s | 🔥 Kombo: ${streak}`;
  }, 1000);
  return () => clearInterval(timer);
}
