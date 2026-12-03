// ArcadeBox — Özel Gelişmiş Oyunlar (Elon Musk'ın Parasını Harca 100 Eşya + Otoban Yarışı + Basketbol)

(function () {
  const EXTRA_GAMES = [
    {
      id: 'spend-elon',
      title: "Elon Musk'ın Parasını Harca",
      emoji: '💸',
      category: 'puzzle',
      badge: '100 Eşya • 3D',
      desc: '400 Milyar Doları bitirebilir misin? 100 farklı 3D eşya, araç, ada ve uzay projesi!',
      hint: 'Al / Sat butonlarıyla 400 Milyar Doları sıfırlamaya çalış',
      mount: mountSpendElon
    },
    {
      id: 'highway',
      title: 'Otoban Yarışı Pro',
      emoji: '🏎️',
      category: 'reflex',
      badge: 'Aksiyon',
      desc: 'Gece otobanında makas at, turbo bas ve trafikteki araçlara çarpmadan rekor kır!',
      hint: 'Parmağınla/fareyle aracı kaydır veya ← / → ok tuşları',
      mount: mountHighway
    },
    {
      id: 'basketball',
      title: 'Basketbol Atışı Pro',
      emoji: '🏀',
      category: 'classic',
      badge: 'Fizik',
      desc: 'Gerçekçi yerçekimi ve panya fiziğiyle potaya basket at, seri (kombo) yap!',
      hint: 'Topu geriye doğru çekip bırakarak şut at!',
      mount: mountBasketball
    }
  ];

  window.ARCADE_GAMES.unshift(...EXTRA_GAMES);

  /* =========================================================
     15. ELON MUSK'IN PARASINI HARCA (100 EŞYA, 3D KARTLAR)
     ========================================================= */
  function mountSpendElon(stage, api) {
    const START_MONEY = 400_000_000_000; // $400 Milyar
    let money = START_MONEY;
    const owned = {};
    let activeCat = 'Tümü';

    // 100 benzersiz eşya (5 kategori x 20 eşya)
    const ITEMS = [
      // Yiyecek & Günlük (20)
      ['☕', 'Sıcak Kahve', 4, 'Günlük'],
      ['🍔', 'Cheeseburger Menü', 12, 'Günlük'],
      ['🍕', 'Dev İtalyan Pizza', 25, 'Günlük'],
      ['🍣', 'Lüks Suşi Tabağı', 85, 'Günlük'],
      ['🥩', 'Altın Kaplama Biftek', 1200, 'Günlük'],
      ['🎂', '5 Katlı Düğün Pastası', 2500, 'Günlük'],
      ['🍾', '100 Yıllık Koleksiyon İçecek', 15000, 'Günlük'],
      ['👟', 'Özel Seri Spor Ayakkabı', 450, 'Günlük'],
      ['🧥', 'Tasarım Deri Ceket', 3200, 'Günlük'],
      ['👜', 'Lüks Moda Çanta', 28000, 'Günlük'],
      ['⌚', 'İsviçre Altın Saat', 95000, 'Günlük'],
      ['💍', 'Pırlanta Yüzük', 250000, 'Günlük'],
      ['👑', 'Kraliyet Tacı', 4500000, 'Günlük'],
      ['🎸', 'Efsane Sanatçı Gitarı', 850000, 'Günlük'],
      ['🖼️', 'Ünlü Yağlıboya Tablo', 45000000, 'Günlük'],
      ['🦖', 'Gerçek T-Rex Fosili', 32000000, 'Günlük'],
      ['💎', 'Dev Mavi Elmas', 60000000, 'Günlük'],
      ['📚', 'Tüm Okula Kitap Bağışı', 120000, 'Günlük'],
      ['🎪', 'Dev Konser Organizasyonu', 2500000, 'Günlük'],
      ['🎆', 'Şehir Çapında Havai Fişek', 750000, 'Günlük'],

      // Teknoloji (20)
      ['🎧', 'Kablosuz Kulaklık', 250, 'Teknoloji'],
      ['🎮', 'Yeni Nesil Oyun Konsolu', 600, 'Teknoloji'],
      ['📱', 'Amiral Gemisi Telefon', 1500, 'Teknoloji'],
      ['💻', 'Pro Oyuncu Laptopu', 3800, 'Teknoloji'],
      ['🖥️', '3 Ekranlı Yayın Odası', 14000, 'Teknoloji'],
      ['🥽', 'VR Gözlük Seti', 3500, 'Teknoloji'],
      ['📷', 'Sinema Kamerası', 48000, 'Teknoloji'],
      ['🛸', 'Profesyonel Çekim Dronu', 18000, 'Teknoloji'],
      ['🤖', 'Ev Asistanı Robot', 35000, 'Teknoloji'],
      ['🦾', 'İnsansı Robot (Optimus)', 120000, 'Teknoloji'],
      ['📺', 'Dev 120 İnç MicroLED TV', 180000, 'Teknoloji'],
      ['🖨️', '3D Ev Basan Yazıcı', 650000, 'Teknoloji'],
      ['⚡', 'Güneş Enerjisi Çiftliği', 12000000, 'Teknoloji'],
      ['🖥️', 'Yapay Zeka Süper Bilgisayarı', 85000000, 'Teknoloji'],
      ['📡', 'Küresel Uydu İnternet Ağı', 450000000, 'Teknoloji'],
      ['🧬', 'Biyoteknoloji Laboratuvarı', 180000000, 'Teknoloji'],
      ['🏭', 'Tam Otomatik Çip Fabrikası', 3500000000, 'Teknoloji'],
      ['📱', 'Kendi Sosyal Medya Uygulaman', 250000000, 'Teknoloji'],
      ['🎮', 'AAA Oyun Stüdyosu Kur', 400000000, 'Teknoloji'],
      ['🧠', 'Nöroteknoloji Araştırma Merkezi', 950000000, 'Teknoloji'],

      // Araçlar (20)
      ['🚲', 'Karbon Yarış Bisikleti', 6500, 'Araçlar'],
      ['🛵', 'Elektrikli Scooter Filosu', 25000, 'Araçlar'],
      ['🏍️', 'Süper Spor Motosiklet', 42000, 'Araçlar'],
      ['🚗', 'Elektrikli Sedan', 55000, 'Araçlar'],
      ['🚙', 'Zırhlı Lüks SUV', 280000, 'Araçlar'],
      ['🏎️', 'İtalyan Süper Spor Araba', 450000, 'Araçlar'],
      ['🏁', 'Hiper Araba (300+ km/s)', 3800000, 'Araçlar'],
      ['🏎️', 'Formula 1 Yarış Aracı', 15000000, 'Araçlar'],
      ['🚌', 'Lüks VIP Karavan', 1800000, 'Araçlar'],
      ['🚤', 'Süper Hız Teknesi', 950000, 'Araçlar'],
      ['⛵', 'Lüks Katamaran', 4200000, 'Araçlar'],
      ['🛥️', '100 Metrelik Mega Yat', 280000000, 'Araçlar'],
      ['🚢', 'Dev Yolcu Gemisi', 1200000000, 'Araçlar'],
      ['🚁', 'Özel VIP Helikopter', 12000000, 'Araçlar'],
      ['🛩️', 'Özel İş Jeti', 75000000, 'Araçlar'],
      ['✈️', 'Özel Jumbo Yolcu Uçağı', 420000000, 'Araçlar'],
      ['🚄', 'Hızlı Tren Hattı', 2200000000, 'Araçlar'],
      ['🚜', 'Dev Maden Kamyonu', 6000000, 'Araçlar'],
      ['🤿', 'Özel Lüks Denizaltı', 35000000, 'Araçlar'],
      ['🏁', 'Kendi F1 Yarış Takımın', 1400000000, 'Araçlar'],

      // Lüks & Emlak (20)
      ['🏕️', 'Orman İçi Cam Bungalov', 180000, 'Emlak'],
      ['🏠', 'Akıllı Müstakil Ev', 650000, 'Emlak'],
      ['🏡', 'Havuzlu Sahil Villası', 3500000, 'Emlak'],
      ['🏙️', 'Gökdelen Çatı Katı (Penthouse)', 28000000, 'Emlak'],
      ['🏰', 'Tarihi Avrupa Şatosu', 45000000, 'Emlak'],
      ['🏝️', 'Tropikal Özel Ada', 85000000, 'Emlak'],
      ['🏨', '7 Yıldızlı Lüks Otel', 320000000, 'Emlak'],
      ['🏬', 'Dev Alışveriş Merkezi', 550000000, 'Emlak'],
      ['🏟️', '80.000 Kişilik Stadyum', 1100000000, 'Emlak'],
      ['🎢', 'Dev Eğlence & Tema Parkı', 1800000000, 'Emlak'],
      ['🏙️', 'Dünyanın En Yüksek Gökdeleni', 2500000000, 'Emlak'],
      ['⚽', 'Şampiyonlar Ligi Futbol Kulübü', 4200000000, 'Emlak'],
      ['🏀', 'NBA Basketbol Takımı', 5000000000, 'Emlak'],
      ['🎬', 'Hollywood Film Stüdyosu', 3800000000, 'Emlak'],
      ['🏫', '100 Modern Teknoloji Okulu', 900000000, 'Emlak'],
      ['🏥', 'Tam Donanımlı Şehir Hastanesi', 1200000000, 'Emlak'],
      ['🌳', '1 Milyar Ağaçlık Orman Projesi', 1500000000, 'Emlak'],
      ['🌉', 'Dev Asma Köprü İnşaatı', 3200000000, 'Emlak'],
      ['✈️', 'Uluslararası Havalimanı', 6500000000, 'Emlak'],
      ['🌆', 'Sıfırdan Gelecek Şehri Kur', 25000000000, 'Emlak'],

      // Uzay & Dev Projeler (20)
      ['🔭', 'Dev Uzay Gözlemevi', 140000000, 'Uzay'],
      ['🛰️', 'Özel Haberleşme Uydusu', 220000000, 'Uzay'],
      ['🚀', 'Yeniden Kullanılabilir Roket', 95000000, 'Uzay'],
      ['🧑‍🚀', 'Özel Uzay Turizmi Bileti', 55000000, 'Uzay'],
      ['🌕', 'Ay Yüzeyi Keşif Aracı', 380000000, 'Uzay'],
      ['🚀', 'Dev Yıldız Gemisi (Starship)', 1200000000, 'Uzay'],
      ['🛰️', 'Özel Uzay İstasyonu', 8500000000, 'Uzay'],
      ['🌕', 'Ay\'da Kalıcı Bilim Üssü', 18000000000, 'Uzay'],
      ['🔴', 'Mars\'a İnsansız Kargo Filosu', 12000000000, 'Uzay'],
      ['🔴', 'Mars İlk İnsanlı Koloni', 45000000000, 'Uzay'],
      ['☀️', 'Yörüngede Güneş Enerjisi İstasyonu', 22000000000, 'Uzay'],
      ['☄️', 'Asteroit Madenciliği Projesi', 30000000000, 'Uzay'],
      ['🌌', 'Derin Uzay Teleskobu', 9500000000, 'Uzay'],
      ['⚛️', 'Temiz Füzyon Enerji Santrali', 16000000000, 'Uzay'],
      ['🌊', 'Okyanus Temizleme Mega Filosu', 7500000000, 'Uzay'],
      ['🌍', 'Küresel Hızlı İnternet Ağı', 14000000000, 'Uzay'],
      ['🧬', 'Küresel Sağlık Araştırma Fonu', 20000000000, 'Uzay'],
      ['🚀', 'Jüpiter Uydusu Keşif Görevi', 11000000000, 'Uzay'],
      ['🪐', 'Satürn Halkaları Araştırma Gemisi', 15000000000, 'Uzay'],
      ['🌟', 'Yıldızlararası Sonda Projesi', 50000000000, 'Uzay']
    ];

    const fmt = (n) => '$' + n.toLocaleString('en-US');

    const wrap = document.createElement('div');
    wrap.className = 'elon-wrap';
    wrap.innerHTML = `
      <div class="elon-header">
        <div class="elon-money" id="elon-money">${fmt(money)}</div>
        <div class="elon-bar-bg"><div class="elon-bar-fill" id="elon-bar"></div></div>
        <div class="elon-sub" id="elon-sub">Harcanan: $0 (%0.00) • 100 Eşya Mevcut</div>
      </div>
      <div class="elon-cats" id="elon-cats">
        <button class="mode-btn active" data-c="Tümü">Tümü (100)</button>
        <button class="mode-btn" data-c="Günlük">🍔 Günlük</button>
        <button class="mode-btn" data-c="Teknoloji">🤖 Teknoloji</button>
        <button class="mode-btn" data-c="Araçlar">🏎️ Araçlar</button>
        <button class="mode-btn" data-c="Emlak">🏝️ Emlak</button>
        <button class="mode-btn" data-c="Uzay">🚀 Uzay</button>
        <button class="mode-btn" data-c="Sepet">🧾 Fatura</button>
      </div>
      <div class="elon-grid" id="elon-grid"></div>
    `;
    stage.appendChild(wrap);

    const moneyEl = wrap.querySelector('#elon-money');
    const barEl = wrap.querySelector('#elon-bar');
    const subEl = wrap.querySelector('#elon-sub');
    const gridEl = wrap.querySelector('#elon-grid');

    function updateHeader() {
      const spent = START_MONEY - money;
      const pct = (spent / START_MONEY) * 100;
      moneyEl.textContent = fmt(money);
      barEl.style.width = Math.min(100, pct) + '%';
      subEl.textContent = `Harcanan: ${fmt(spent)} (%${pct.toFixed(2)})`;
      api.setScore(Math.round(pct * 100));
    }

    function buy(idx, qty) {
      const price = ITEMS[idx][2];
      const maxAfford = Math.floor(money / price);
      const actual = Math.min(qty, maxAfford);
      if (actual <= 0) { SFX.play('hit'); return; }
      money -= price * actual;
      owned[idx] = (owned[idx] || 0) + actual;
      SFX.play(price >= 1_000_000_000 ? 'win' : 'score');
      updateHeader();
      renderGrid();
    }

    function sell(idx) {
      if (!owned[idx]) return;
      money += ITEMS[idx][2];
      owned[idx]--;
      SFX.play('click');
      updateHeader();
      renderGrid();
    }

    function renderGrid() {
      gridEl.innerHTML = '';
      if (activeCat === 'Sepet') {
        const bought = Object.entries(owned).filter(([, q]) => q > 0);
        if (!bought.length) {
          gridEl.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:#94a3b8;padding:40px;font-size:18px;">Henüz hiçbir şey almadın! 💸</div>';
          return;
        }
        const rec = document.createElement('div');
        rec.className = 'elon-receipt';
        let html = '<h3>🧾 Alışveriş Faturan</h3>';
        bought.forEach(([idx, q]) => {
          const [em, name, price] = ITEMS[idx];
          html += `<div class="rec-row"><span>${em} ${name} <b>x${q}</b></span><span>${fmt(price * q)}</span></div>`;
        });
        html += `<div class="rec-total"><span>TOPLAM HARCANAN</span><span>${fmt(START_MONEY - money)}</span></div>`;
        rec.innerHTML = html;
        gridEl.appendChild(rec);
        return;
      }

      ITEMS.forEach((item, idx) => {
        const [emoji, name, price, cat] = item;
        if (activeCat !== 'Tümü' && cat !== activeCat) return;
        const count = owned[idx] || 0;
        const canBuy = money >= price;

        const card = document.createElement('div');
        card.className = 'elon-card';
        card.innerHTML = `
          <div class="elon-3d-icon">${emoji}</div>
          <div class="elon-name">${name}</div>
          <div class="elon-price">${fmt(price)}</div>
          <div class="elon-controls">
            <button class="ebtn sell" ${count ? '' : 'disabled'}>Sat</button>
            <span class="elon-qty">${count}</span>
            <button class="ebtn buy" ${canBuy ? '' : 'disabled'}>Al</button>
            <button class="ebtn buy10" ${money >= price * 10 ? '' : 'disabled'}>x10</button>
          </div>
        `;
        card.querySelector('.sell').addEventListener('click', () => sell(idx));
        card.querySelector('.buy').addEventListener('click', () => buy(idx, 1));
        card.querySelector('.buy10').addEventListener('click', () => buy(idx, 10));
        gridEl.appendChild(card);
      });
    }

    wrap.querySelector('#elon-cats').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-c]');
      if (!btn) return;
      wrap.querySelectorAll('#elon-cats button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeCat = btn.dataset.c;
      renderGrid();
    });

    updateHeader();
    renderGrid();
    return () => {};
  }

  /* =========================================================
     16. OTOBAN YARIŞI PRO (Gece Otobanı + Far Işığı + Makas)
     ========================================================= */
  function mountHighway(stage, api) {
    const canvas = document.createElement('canvas');
    canvas.width = 400; canvas.height = 520;
    canvas.className = 'game-canvas';
    stage.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    let playerX = 200, speed = 6, score = 0, roadOffset = 0, frame = 0, dead = false;
    let cars = [], particles = [];
    const keys = {};
    api.setScore(0);

    const onKeyDown = e => { keys[e.key] = true; };
    const onKeyUp = e => { keys[e.key] = false; };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    canvas.addEventListener('pointermove', e => {
      const rect = canvas.getBoundingClientRect();
      playerX = Math.max(66, Math.min(334, (e.clientX - rect.left) * (canvas.width / rect.width)));
    });

    function drawCar(x, y, w, h, color, isPlayer) {
      ctx.save();
      if (isPlayer) {
        // Headlight beams
        const beam = ctx.createLinearGradient(x, y - 130, x, y);
        beam.addColorStop(0, 'rgba(254,240,138,0)');
        beam.addColorStop(1, 'rgba(254,240,138,0.32)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(x - 16, y); ctx.lineTo(x - 42, y - 130); ctx.lineTo(x + 42, y - 130); ctx.lineTo(x + 16, y);
        ctx.closePath(); ctx.fill();
      }
      FX.drawBevelRect(ctx, x - w / 2, y - h / 2, w, h, color, 8);
      // Windshield
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - w / 2 + 5, y - h / 2 + 12, w - 10, 14);
      // Taillights
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x - w / 2 + 4, y + h / 2 - 4, 8, 4);
      ctx.fillRect(x + w / 2 - 12, y + h / 2 - 4, 8, 4);
      ctx.restore();
    }

    let rafId;
    function loop() {
      if (!dead) {
        frame++;
        speed = Math.min(13, 6 + score / 400);
        roadOffset = (roadOffset + speed * 1.6) % 60;
        if (keys['ArrowLeft'] || keys['a']) playerX = Math.max(66, playerX - 6.5);
        if (keys['ArrowRight'] || keys['d']) playerX = Math.min(334, playerX + 6.5);

        if (frame % Math.max(22, Math.floor(46 - speed * 2)) === 0) {
          const lanes = [88, 162, 238, 312];
          const colors = ['#f43f5e', '#f59e0b', '#10b981', '#a855f7', '#e2e8f0'];
          cars.push({ x: lanes[Math.floor(Math.random() * 4)], y: -50, vy: speed * (0.55 + Math.random() * 0.35), color: colors[Math.floor(Math.random() * colors.length)] });
        }

        cars.forEach(c => c.y += c.vy);
        cars = cars.filter(c => {
          if (c.y > 570) { score += 10; api.setScore(score); return false; }
          return true;
        });

        for (const c of cars) {
          if (Math.abs(c.x - playerX) < 32 && Math.abs(c.y - 430) < 56) {
            dead = true; SFX.play('boom');
            FX.spawnParticles(particles, playerX, 430, '#f97316', 32, 6);
          }
        }
      }

      // Grass + Asphalt
      ctx.fillStyle = '#0f291e'; ctx.fillRect(0, 0, 400, 520);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(46, 0, 308, 520);
      ctx.fillStyle = '#facc15'; ctx.fillRect(46, 0, 4, 520); ctx.fillRect(350, 0, 4, 520);

      // Dashed lanes
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      [125, 200, 275].forEach(lx => {
        for (let y = -60; y < 560; y += 60) ctx.fillRect(lx - 2, y + roadOffset, 4, 30);
      });

      cars.forEach(c => drawCar(c.x, c.y, 38, 66, c.color, false));
      drawCar(playerX, 430, 38, 68, '#22d3ee', true);
      FX.updateAndDrawParticles(ctx, particles);

      if (dead) {
        ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(0, 0, 400, 520);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('KAZA YAPTIN!', 200, 240);
        ctx.font = '20px sans-serif'; ctx.fillStyle = '#22d3ee';
        ctx.fillText('Skor: ' + score, 200, 278);
      }
      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(rafId); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); };
  }

  /* =========================================================
     17. BASKETBOL ATIŞI PRO (Fizik + Panya + Kombo)
     ========================================================= */
  function mountBasketball(stage, api) {
    const canvas = document.createElement('canvas');
    canvas.width = 460; canvas.height = 500;
    canvas.className = 'game-canvas';
    stage.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    let ball = { x: 230, y: 420, vx: 0, vy: 0, flying: false, scored: false };
    let hoopX = 230, hoopDir = 1.6, score = 0, streak = 0;
    let dragging = false, dragX = 230, dragY = 420;
    const particles = [];
    api.setScore(0);

    function resetBall() {
      ball = { x: 120 + Math.random() * 220, y: 425, vx: 0, vy: 0, flying: false, scored: false };
    }

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: (e.clientX - rect.left) * (canvas.width / rect.width), y: (e.clientY - rect.top) * (canvas.height / rect.height) };
    }

    canvas.addEventListener('pointerdown', e => {
      if (ball.flying) return;
      const p = getPos(e);
      if (Math.hypot(p.x - ball.x, p.y - ball.y) < 55) { dragging = true; dragX = p.x; dragY = p.y; }
    });
    canvas.addEventListener('pointermove', e => { if (dragging) { const p = getPos(e); dragX = p.x; dragY = p.y; } });
    canvas.addEventListener('pointerup', () => {
      if (!dragging) return;
      dragging = false;
      ball.vx = (ball.x - dragX) * 0.16;
      ball.vy = (ball.y - dragY) * 0.19;
      if (Math.hypot(ball.vx, ball.vy) > 3) { ball.flying = true; SFX.play('jump'); }
    });

    let rafId;
    function loop() {
      hoopX += hoopDir;
      if (hoopX < 90 || hoopX > 370) hoopDir *= -1;

      if (ball.flying) {
        ball.vy += 0.38;
        ball.x += ball.vx;
        ball.y += ball.vy;

        // Score check through rim
        if (!ball.scored && ball.vy > 0 && Math.abs(ball.x - hoopX) < 28 && Math.abs(ball.y - 140) < 14) {
          ball.scored = true;
          streak++;
          score += 2 + streak;
          api.setScore(score);
          SFX.play('win');
          FX.spawnParticles(particles, hoopX, 145, '#facc15', 22, 5);
        }

        if (ball.y > 540 || ball.x < -40 || ball.x > 500) {
          if (!ball.scored) { streak = 0; SFX.play('hit'); }
          resetBall();
        }
      }

      const bg = ctx.createLinearGradient(0, 0, 0, 500);
      bg.addColorStop(0, '#131d36'); bg.addColorStop(1, '#090d16');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 460, 500);

      // Backboard & Hoop
      FX.drawBevelRect(ctx, hoopX - 48, 86, 96, 62, '#e2e8f0', 6);
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3;
      ctx.strokeRect(hoopX - 22, 110, 44, 30);
      // Net
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
      for (let i = -24; i <= 24; i += 12) {
        ctx.beginPath(); ctx.moveTo(hoopX + i, 140); ctx.lineTo(hoopX + i * 0.65, 182); ctx.stroke();
      }
      // Rim
      ctx.strokeStyle = '#f97316'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(hoopX - 30, 140); ctx.lineTo(hoopX + 30, 140); ctx.stroke();

      // Aim line
      if (dragging) {
        ctx.setLineDash([6, 6]); ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(ball.x + (ball.x - dragX) * 1.4, ball.y + (ball.y - dragY) * 1.4); ctx.stroke();
        ctx.setLineDash([]);
      }

      // 3D shaded basketball
      const bgBall = ctx.createRadialGradient(ball.x - 6, ball.y - 6, 2, ball.x, ball.y, 20);
      bgBall.addColorStop(0, '#fdba74'); bgBall.addColorStop(0.5, '#ea580c'); bgBall.addColorStop(1, '#7c2d12');
      ctx.fillStyle = bgBall;
      ctx.beginPath(); ctx.arc(ball.x, ball.y, 20, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ball.x - 19, ball.y); ctx.lineTo(ball.x + 19, ball.y); ctx.stroke();

      FX.updateAndDrawParticles(ctx, particles);

      ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(`🔥 Seri: ${streak}`, 16, 30);
      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }
})();
