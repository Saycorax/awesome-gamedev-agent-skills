// Procedural audio: three synthwave radio stations + gameplay SFX.
// Everything is synthesised with WebAudio so the game ships with zero audio files.

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI -> Hz

const STATIONS = [
  {
    name: 'SUNSET FM',
    bpm: 96,
    // Am - F - C - G, warm and slow
    chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
    bassPattern: [0, 0, 12, 0, 0, 7, 0, 0],
    arp: [0, 2, 4, 2],
    drumStyle: 'soft',
    lead: 'pad',
  },
  {
    name: 'NEON DRIVE',
    bpm: 118,
    // F#m - D - A - E, pumping
    chords: [[54, 57, 61], [50, 54, 57], [45, 49, 52], [52, 56, 59]],
    bassPattern: [0, 0, 0, 0, 12, 12, 7, 7],
    arp: [0, 1, 2, 1],
    drumStyle: 'four',
    lead: 'pluck',
  },
  {
    name: 'K-BLOOD 88.8',
    bpm: 132,
    // Cm - Ab - Bb - Gm, darker
    chords: [[51, 54, 58], [48, 51, 55], [50, 53, 57], [46, 50, 53]],
    bassPattern: [0, 0, 0, 0, 0, 3, 7, 10],
    arp: [0, 2, 1, 2],
    drumStyle: 'hard',
    lead: 'saw',
  },
];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.enabled = true;
    this.stationIndex = 0;
    this.playing = false;
    this.sirenTimer = 0;
    this.sirenOn = false;
    this.engine = null;
    this.horn = null;
    this._s = 0; // step counter
    this._nextNoteTime = 0;
    this._timer = null;
    this.volume = 0.7;
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.master = this.master || this.ctx.createGain();
    this.master.gain.value = this.volume;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 22;
    comp.ratio.value = 6;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    this.master.connect(comp).connect(this.ctx.destination);

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.0;
    this.musicBus.connect(this.master);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = 0.85;
    this.sfxBus.connect(this.master);

    // reverb-ish send using a short convolver with generated noise tail
    this.reverb = this.ctx.createConvolver();
    this.reverb.buffer = this._impulse(2.4, 2.6);
    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 0.5;
    this.reverbSend.connect(this.reverb).connect(this.master);

    this._buildEngine();
  }

  _impulse(seconds, decay) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.enabled = !m;
    if (!this.master) return;
    this.master.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.1);
  }

  // ---------------------------------------------------------------- music
  startMusic(stationIndex = this.stationIndex) {
    if (!this.ctx) return;
    this.stationIndex = stationIndex;
    this.playing = true;
    const st = STATIONS[stationIndex];
    this.bpm = st.bpm;
    this._stepDur = 60 / st.bpm / 2; // eighth notes
    this._s = 0;
    this._nextNoteTime = this.ctx.currentTime + 0.1;
    this.musicBus.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicBus.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.8);
    if (this._timer) clearInterval(this._timer);
    this._timer = setInterval(() => this._schedule(), 25);
    window.dispatchEvent(new CustomEvent('radio-change', { detail: st.name }));
  }

  nextStation(dir = 1) {
    const idx = (this.stationIndex + dir + STATIONS.length) % STATIONS.length;
    this.startMusic(idx);
    this.sfx('blip');
    return STATIONS[idx].name;
  }

  stationName() {
    return STATIONS[this.stationIndex].name;
  }

  setMusicIntensity(v) {
    // used when the siren wants the radio to duck
    if (!this.musicBus) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(0.42 * v, t, 0.4);
  }

  _schedule() {
    if (!this.playing || !this.ctx) return;
    const st = STATIONS[this.stationIndex];
    while (this._nextNoteTime < this.ctx.currentTime + 0.15) {
      this._playStep(st, this._s, this._nextNoteTime);
      this._nextNoteTime += this._stepDur;
      this._s++;
    }
  }

  _playStep(st, step, t) {
    const bar = Math.floor(step / 8) % st.chords.length;
    const chord = st.chords[bar];
    const beat = step % 8;
    const root = chord[0] - 12;

    // ---- bass
    const bPat = st.bassPattern[beat % st.bassPattern.length];
    if (beat % 2 === 0 || st.drumStyle === 'hard') {
      this._bass(NOTE(root + bPat), t, this._stepDur * (st.drumStyle === 'soft' ? 1.8 : 1.1), st.drumStyle === 'soft' ? 0.22 : 0.3);
    }

    // ---- pad on bar start
    if (beat === 0) {
      const dur = this._stepDur * 8;
      chord.forEach((n) => this._pad(NOTE(n), t, dur));
      this._pad(NOTE(chord[0] + 12), t, dur, 0.05);
    }

    // ---- arpeggio
    const arpNote = chord[st.arp[beat % st.arp.length]] + (beat > 3 ? 12 : 0);
    this._pluck(NOTE(arpNote), t, st.lead === 'pluck' ? 0.10 : 0.06, st.lead);

    // ---- drums
    const style = st.drumStyle;
    if (style === 'four') {
      if (beat % 2 === 0) this._kick(t, 0.55);
      if (beat === 2 || beat === 6) this._snare(t, 0.28);
      this._hat(t, beat % 2 === 0 ? 0.10 : 0.05);
    } else if (style === 'hard') {
      this._kick(t, 0.62);
      if (beat % 4 === 2) this._snare(t, 0.34);
      this._hat(t, 0.09);
      if (beat === 7) this._hat(t, 0.16, true);
    } else {
      if (beat === 0 || beat === 4) this._kick(t, 0.42);
      if (beat === 4) this._snare(t, 0.16);
      if (beat % 2 === 1) this._hat(t, 0.045);
    }

    // ---- sparse lead melody for drive station
    if (st.lead === 'saw' && step % 16 === 13) {
      this._lead(NOTE(chord[2] + 12), t, 0.22);
    }
  }

  _bass(freq, t, dur, gain) {
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = freq;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(220, t);
    f.frequency.exponentialRampToValueAtTime(90, t + dur);
    f.Q.value = 6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(f).connect(g).connect(this.musicBus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  _pad(freq, t, dur, gain = 0.05) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.35);
    g.gain.linearRampToValueAtTime(0.001, t + dur);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1400;
    f.Q.value = 0.7;
    f.connect(g);
    for (const detune of [-7, 7]) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = freq;
      o.detune.value = detune;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    g.connect(this.musicBus);
    g.connect(this.reverbSend);
  }

  _pluck(freq, t, gain, kind = 'pluck') {
    const o = this.ctx.createOscillator();
    o.type = kind === 'saw' ? 'square' : 'triangle';
    o.frequency.value = freq;
    const g = this.ctx.createGain();
    const dur = this._stepDur * 0.9;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = kind === 'saw' ? 2600 : 1900;
    o.connect(f).connect(g).connect(this.musicBus);
    g.connect(this.reverbSend);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  _lead(freq, t, gain) {
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = freq;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(3400, t);
    f.frequency.exponentialRampToValueAtTime(900, t + 1.2);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    o.connect(f).connect(g).connect(this.musicBus);
    g.connect(this.reverbSend);
    o.start(t);
    o.stop(t + 1.5);
  }

  _kick(t, gain) {
    const o = this.ctx.createOscillator();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    o.connect(g).connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.3);
  }

  _snare(t, gain) {
    const n = this._noise(0.18);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1900;
    f.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    n.connect(f).connect(g).connect(this.musicBus);
    g.connect(this.reverbSend);
    n.start(t);
  }

  _hat(t, gain, open = false) {
    const dur = open ? 0.16 : 0.05;
    const n = this._noise(dur);
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    n.connect(f).connect(g).connect(this.musicBus);
    n.start(t);
  }

  _noise(dur) {
    const rate = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(rate * dur));
    const buf = this.ctx.createBuffer(1, len, rate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    return src;
  }

  // ---------------------------------------------------------------- engine
  _buildEngine() {
    const ctx = this.ctx;
    const o1 = ctx.createOscillator();
    o1.type = 'sawtooth';
    const o2 = ctx.createOscillator();
    o2.type = 'square';
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    f.Q.value = 5;
    const g = ctx.createGain();
    g.gain.value = 0;
    o1.frequency.value = 55;
    o2.frequency.value = 27.5;
    o1.connect(f);
    o2.connect(f);
    f.connect(g).connect(this.sfxBus);
    o1.start();
    o2.start();
    this.engine = { o1, o2, f, g };

    // horn
    const hg = ctx.createGain();
    hg.gain.value = 0;
    const hf = ctx.createBiquadFilter();
    hf.type = 'lowpass';
    hf.frequency.value = 1800;
    hf.connect(hg).connect(this.sfxBus);
    const h1 = ctx.createOscillator();
    h1.type = 'sawtooth';
    h1.frequency.value = 330;
    const h2 = ctx.createOscillator();
    h2.type = 'sawtooth';
    h2.frequency.value = 415;
    h1.connect(hf);
    h2.connect(hf);
    h1.start();
    h2.start();
    this.horn = { g: hg };
  }

  updateEngine(speed01, throttle, running) {
    if (!this.engine) return;
    const t = this.ctx.currentTime;
    const base = 42 + speed01 * 150;
    this.engine.o1.frequency.setTargetAtTime(base, t, 0.08);
    this.engine.o2.frequency.setTargetAtTime(base * 0.5, t, 0.08);
    this.engine.f.frequency.setTargetAtTime(280 + speed01 * 1500 + throttle * 400, t, 0.1);
    const vol = running ? 0.035 + speed01 * 0.075 + throttle * 0.02 : 0;
    this.engine.g.gain.setTargetAtTime(vol, t, 0.12);
  }

  hornOn(on) {
    if (!this.horn) return;
    this.horn.g.gain.setTargetAtTime(on ? 0.13 : 0, this.ctx.currentTime, 0.03);
  }

  siren() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(760, t);
    for (let i = 0; i < 4; i++) {
      o.frequency.linearRampToValueAtTime(i % 2 ? 760 : 1040, t + 0.35 * (i + 1));
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.05);
    g.gain.setValueAtTime(0.05, t + 1.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + 1.55);
  }

  // ---------------------------------------------------------------- sfx
  sfx(kind, opt = {}) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    switch (kind) {
      case 'shot': {
        const n = this._noise(0.22);
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(5200, t);
        f.frequency.exponentialRampToValueAtTime(500, t + 0.18);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.5, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        n.connect(f).connect(g).connect(this.sfxBus);
        g.connect(this.reverbSend);
        n.start(t);
        // thump
        const o = this.ctx.createOscillator();
        o.frequency.setValueAtTime(120, t);
        o.frequency.exponentialRampToValueAtTime(50, t + 0.1);
        const og = this.ctx.createGain();
        og.gain.setValueAtTime(0.35, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        o.connect(og).connect(this.sfxBus);
        o.start(t);
        o.stop(t + 0.14);
        break;
      }
      case 'hit':
        this._noiseBurst(t, 0.06, 900, 0.25);
        break;
      case 'crash': {
        const n = this._noise(0.5);
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(1200, t);
        f.frequency.exponentialRampToValueAtTime(260, t + 0.45);
        f.Q.value = 0.6;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(Math.min(0.7, 0.2 + (opt.force || 0.3) * 0.6), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
        n.connect(f).connect(g).connect(this.sfxBus);
        g.connect(this.reverbSend);
        n.start(t);
        break;
      }
      case 'horn':
        this.hornOn(true);
        setTimeout(() => this.hornOn(false), 420);
        break;
      case 'pickup':
        [880, 1320].forEach((fr, i) => {
          const o = this.ctx.createOscillator();
          o.type = 'triangle';
          o.frequency.value = fr;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0, t + i * 0.07);
          g.gain.linearRampToValueAtTime(0.11, t + i * 0.07 + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.18);
          o.connect(g).connect(this.sfxBus);
          o.start(t + i * 0.07);
          o.stop(t + i * 0.07 + 0.2);
        });
        break;
      case 'cash':
        [523, 659, 784, 1046].forEach((fr, i) => {
          const o = this.ctx.createOscillator();
          o.type = 'sine';
          o.frequency.value = fr;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0, t + i * 0.06);
          g.gain.linearRampToValueAtTime(0.09, t + i * 0.06 + 0.008);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.3);
          o.connect(g).connect(this.sfxBus);
          o.start(t + i * 0.06);
          o.stop(t + i * 0.06 + 0.32);
        });
        break;
      case 'deny':
        {
          const o = this.ctx.createOscillator();
          o.type = 'square';
          o.frequency.value = 180;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.09, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
          o.connect(g).connect(this.sfxBus);
          o.start(t);
          o.stop(t + 0.18);
        }
        break;
      case 'blip':
        this._noiseBurst(t, 0.03, 2400, 0.07);
        break;
      case 'star':
        [1046, 1318, 1568].forEach((fr, i) => {
          const o = this.ctx.createOscillator();
          o.type = 'triangle';
          o.frequency.value = fr;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0, t + i * 0.05);
          g.gain.linearRampToValueAtTime(0.08, t + i * 0.05 + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.05 + 0.2);
          o.connect(g).connect(this.sfxBus);
          o.start(t + i * 0.05);
          o.stop(t + i * 0.05 + 0.22);
        });
        break;
      case 'step':
        this._noiseBurst(t, 0.045, 380, 0.05);
        break;
      case 'door':
        this._noiseBurst(t, 0.09, 520, 0.14);
        break;
      case 'hurt': {
        const o = this.ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(220, t);
        o.frequency.exponentialRampToValueAtTime(70, t + 0.25);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.16, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        o.connect(g).connect(this.sfxBus);
        o.start(t);
        o.stop(t + 0.3);
        break;
      }
      case 'fail':
        [440, 349, 261].forEach((fr, i) => {
          const o = this.ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = fr;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0, t + i * 0.16);
          g.gain.linearRampToValueAtTime(0.1, t + i * 0.16 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.16 + 0.42);
          const f = this.ctx.createBiquadFilter();
          f.type = 'lowpass';
          f.frequency.value = 1400;
          o.connect(f).connect(g).connect(this.sfxBus);
          g.connect(this.reverbSend);
          o.start(t + i * 0.16);
          o.stop(t + i * 0.16 + 0.45);
        });
        break;
      default:
        break;
    }
  }

  _noiseBurst(t, dur, freq, gain) {
    const n = this._noise(dur);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    n.connect(f).connect(g).connect(this.sfxBus);
    n.start(t);
  }
}
