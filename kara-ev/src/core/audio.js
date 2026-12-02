/**
 * Ses: Web Audio ile tamamen kodla üretilir — hiçbir .mp3/.ogg dosyası yok.
 * Böylece tek HTML dosyasında da ses çalışır.
 */

export class AudioFx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.heartTimer = 0;
    this.breathTimer = 0;
    this.stepTimer = 0;
    this.ambience = null;
  }

  /** İlk kullanıcı tıklamasından sonra çağrılmalı (tarayıcı kuralı). */
  init() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(this.ctx.destination);
    this.startAmbience();
    return this.ctx;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.85;
  }

  get t() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  /** Basit osilatör sesi. */
  tone({ freq = 440, to = null, dur = 0.15, type = 'sine', gain = 0.2, delay = 0, attack = 0.005 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.t + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /** Filtreli gürültü patlaması (rüzgâr, kapı, ayak, nefes). */
  noise({ dur = 0.2, gain = 0.2, type = 'lowpass', freq = 800, q = 0.7, delay = 0, sweepTo = null }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.t + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t0);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  /** Uzak, düşük uğultu: evin ambiyansı. */
  startAmbience() {
    if (!this.ctx || this.ambience) return;
    const g = this.ctx.createGain();
    g.gain.value = 0.05;
    g.connect(this.master);
    const len = Math.floor(this.ctx.sampleRate * 4);
    const buf = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let last = 0;
      for (let i = 0; i < len; i++) {
        last = (last + 0.004 * (Math.random() * 2 - 1)) / 1.004;
        d[i] = last * 3;
      }
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 320;
    src.connect(f).connect(g);
    src.start();
    this.ambience = g;
  }

  /* ---------------- oyun olayları ---------------- */

  step(onWood = true) {
    this.noise({ dur: 0.09, gain: 0.075, type: 'bandpass', freq: onWood ? 340 : 520, q: 1.1 });
    this.tone({ freq: onWood ? 95 : 120, to: 60, dur: 0.07, gain: 0.05 });
  }

  doorCreak() {
    this.noise({ dur: 0.55, gain: 0.11, type: 'bandpass', freq: 420, sweepTo: 900, q: 4 });
    this.tone({ freq: 180, to: 240, dur: 0.5, type: 'sawtooth', gain: 0.018 });
  }

  doorSlam() {
    this.noise({ dur: 0.28, gain: 0.3, type: 'lowpass', freq: 500 });
    this.tone({ freq: 70, to: 40, dur: 0.25, gain: 0.22 });
  }

  pickup(kind = 'item') {
    if (kind === 'key') {
      this.tone({ freq: 880, dur: 0.1, gain: 0.12 });
      this.tone({ freq: 1320, dur: 0.16, gain: 0.1, delay: 0.08 });
    } else if (kind === 'note') {
      this.noise({ dur: 0.18, gain: 0.08, type: 'highpass', freq: 2200 });
    } else {
      this.tone({ freq: 520, to: 700, dur: 0.12, gain: 0.1 });
    }
  }

  lockClick() {
    this.tone({ freq: 160, dur: 0.05, type: 'square', gain: 0.1 });
    this.tone({ freq: 110, dur: 0.08, type: 'square', gain: 0.08, delay: 0.06 });
  }

  heartbeat(strength = 1) {
    this.tone({ freq: 58, to: 40, dur: 0.13, gain: 0.16 * strength });
    this.tone({ freq: 52, to: 36, dur: 0.13, gain: 0.12 * strength, delay: 0.22 });
  }

  breathPanic() {
    this.noise({ dur: 0.36, gain: 0.06, type: 'bandpass', freq: 900, q: 0.8 });
  }

  grannyStep(volume = 1) {
    this.tone({ freq: 70, to: 45, dur: 0.14, gain: 0.2 * volume });
    this.noise({ dur: 0.08, gain: 0.06 * volume, type: 'lowpass', freq: 300 });
  }

  /** Pompalı: patlama + pompalama. */
  shotgun() {
    this.noise({ dur: 0.22, gain: 0.62, type: 'lowpass', freq: 2200, sweepTo: 260, q: 0.8 });
    this.tone({ freq: 120, to: 38, dur: 0.34, gain: 0.34, type: 'square' });
    this.tone({ freq: 2100, to: 700, dur: 0.12, gain: 0.1, type: 'sawtooth' });
    // pompalama (gecikmeli)
    this.noise({ dur: 0.07, gain: 0.16, type: 'bandpass', freq: 1800, q: 4, delay: 0.34 });
    this.noise({ dur: 0.07, gain: 0.13, type: 'bandpass', freq: 1200, q: 4, delay: 0.5 });
  }

  /** Ragdoll gövde yere çarpma. */
  bodyThud() {
    this.noise({ dur: 0.24, gain: 0.28, type: 'lowpass', freq: 240, q: 1 });
    this.tone({ freq: 62, to: 34, dur: 0.3, gain: 0.2 });
  }

  grannyScream() {
    this.tone({ freq: 320, to: 180, dur: 1.1, type: 'sawtooth', gain: 0.11 });
    this.tone({ freq: 470, to: 240, dur: 1.0, type: 'square', gain: 0.04 });
    this.noise({ dur: 1.0, gain: 0.16, type: 'bandpass', freq: 700, sweepTo: 300, q: 3 });
  }

  grannyAlert() {
    this.tone({ freq: 120, to: 300, dur: 0.7, type: 'sawtooth', gain: 0.05 });
    this.noise({ dur: 0.6, gain: 0.06, type: 'bandpass', freq: 600, q: 5 });
  }

  hiddenBreath() {
    this.noise({ dur: 1.1, gain: 0.035, type: 'lowpass', freq: 480 });
  }

  win() {
    [523, 659, 784, 1046].forEach((f, i) =>
      this.tone({ freq: f, dur: 0.5, gain: 0.12, delay: i * 0.13, type: 'triangle' }));
  }

  lose() {
    [196, 165, 130, 98].forEach((f, i) =>
      this.tone({ freq: f, dur: 0.7, gain: 0.14, delay: i * 0.18, type: 'sawtooth' }));
    this.noise({ dur: 1.6, gain: 0.1, type: 'lowpass', freq: 400 });
  }

  thunder() {
    this.noise({ dur: 2.2, gain: 0.16, type: 'lowpass', freq: 220, sweepTo: 90 });
    this.noise({ dur: 0.4, gain: 0.1, type: 'highpass', freq: 1800 });
  }
}
