// ArcadeBox — Procedural Web Audio SFX & Visual FX Engine (Sıfır dış dosya, anında çalışır)

window.SFX = (() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
    const c = ensure();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + dur);
    }
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  }

  return {
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
    play(name) {
      if (muted) return;
      if (name === 'click') tone(520, 0.05, 'triangle', 0.08, 680);
      else if (name === 'score') {
        tone(587, 0.09, 'sine', 0.12);
        setTimeout(() => tone(880, 0.14, 'sine', 0.12), 65);
      } else if (name === 'jump') tone(260, 0.12, 'sine', 0.11, 560);
      else if (name === 'hit') tone(220, 0.07, 'square', 0.08, 120);
      else if (name === 'laser') tone(820, 0.08, 'sawtooth', 0.05, 220);
      else if (name === 'boom') tone(120, 0.28, 'sawtooth', 0.14, 35);
      else if (name === 'win') {
        [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.12), i * 85));
      } else if (name === 'lose') {
        [340, 260, 180].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'sawtooth', 0.1), i * 100));
      }
    }
  };
})();

window.FX = {
  spawnParticles(list, x, y, color, count = 14, speed = 4) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.9) * speed;
      list.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1,
        decay: 0.025 + Math.random() * 0.03,
        size: 2 + Math.random() * 3.5,
        color
      });
    }
  },
  updateAndDrawParticles(ctx, list) {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= p.decay;
      if (p.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  },
  drawBevelRect(ctx, x, y, w, h, color, radius = 4) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();

    // Top-left specular shine
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, 'rgba(255,255,255,0.38)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.06)');
    grad.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
};
