// All sound is synthesized with WebAudio. No audio files are used.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try { this.muted = localStorage.getItem('shuttleSprint.muted') === '1'; } catch { /* ignore */ }
  }

  /** Must be called from a user gesture at least once. */
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.85;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }

  setMuted(m) {
    this.muted = m;
    try { localStorage.setItem('shuttleSprint.muted', m ? '1' : '0'); } catch { /* ignore */ }
    if (this.master) this.master.gain.value = m ? 0 : 0.85;
  }

  _env(gain, t, peak, dur, attack = 0.004) {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  _noise(dur, { f = 3000, f2 = null, q = 1, gain = 0.5, type = 'bandpass', delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = type; flt.Q.value = q;
    flt.frequency.setValueAtTime(f, t);
    if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = this.ctx.createGain();
    this._env(g, t, gain, dur, 0.002);
    src.connect(flt); flt.connect(g); g.connect(this.master);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  _tone(freq, dur, { f2 = null, type = 'sine', gain = 0.25, delay = 0, attack = 0.004 } = {}) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = this.ctx.createGain();
    this._env(g, t, gain, dur, attack);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  /** Player racket hit. shot: clear|smash|drop, quality: perfect|good|ok. */
  hit(shot, quality, matched) {
    this._noise(0.07, { f: shot === 'smash' ? 4200 : 3200, q: 1.4, gain: 0.7 });
    if (shot === 'smash') {
      this._tone(260, 0.22, { f2: 70, type: 'triangle', gain: 0.5 });
      this._noise(0.18, { f: 1200, f2: 300, type: 'lowpass', gain: 0.5 });
    } else if (shot === 'clear') {
      this._tone(520, 0.12, { f2: 760, type: 'triangle', gain: 0.25 });
    } else {
      this._tone(760, 0.09, { f2: 520, type: 'triangle', gain: 0.22 });
    }
    if (quality === 'perfect') {
      this._tone(1320, 0.18, { gain: 0.16, delay: 0.02 });
      this._tone(1980, 0.22, { gain: 0.12, delay: 0.05 });
    } else if (quality === 'good') {
      this._tone(990, 0.12, { gain: 0.12, delay: 0.02 });
    }
    if (matched) this._tone(660, 0.1, { f2: 1320, type: 'square', gain: 0.07, delay: 0.04 });
  }

  cpuHit() {
    this._noise(0.08, { f: 1900, q: 1.2, gain: 0.35 });
    this._tone(380, 0.1, { f2: 300, type: 'triangle', gain: 0.12 });
  }

  whiff() { this._noise(0.16, { f: 800, f2: 4500, q: 0.8, gain: 0.25, type: 'highpass' }); }

  miss() {
    this._tone(330, 0.4, { f2: 90, type: 'sawtooth', gain: 0.18 });
    this._noise(0.25, { f: 900, f2: 200, type: 'lowpass', gain: 0.25 });
  }

  winner() {
    [660, 880, 1320, 1760].forEach((f, i) => this._tone(f, 0.16, { gain: 0.14, delay: i * 0.055 }));
  }

  land() { this._noise(0.09, { f: 700, f2: 200, type: 'lowpass', gain: 0.3 }); }

  combo(level) {
    const base = 520 * Math.pow(1.122, Math.min(level, 8));
    [1, 1.26, 1.5].forEach((m, i) => this._tone(base * m, 0.11, { type: 'square', gain: 0.07, delay: i * 0.05 }));
  }

  beep(high = false) {
    this._tone(high ? 1040 : 620, high ? 0.32 : 0.14, { type: 'triangle', gain: 0.25 });
  }

  tick() { this._tone(900, 0.05, { type: 'square', gain: 0.07 }); }

  click() { this._tone(700, 0.05, { f2: 900, type: 'triangle', gain: 0.15 }); }

  end() {
    [523, 659, 784, 1046].forEach((f, i) => this._tone(f, 0.28, { type: 'triangle', gain: 0.2, delay: i * 0.11 }));
    this._noise(0.5, { f: 6000, f2: 1500, q: 0.6, gain: 0.12, type: 'highpass', delay: 0.4 });
  }

  save() {
    [784, 988, 1175, 1568].forEach((f, i) => this._tone(f, 0.18, { gain: 0.14, delay: i * 0.07 }));
  }
}
