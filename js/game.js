// Game rules and state machine. No drawing in here (see render.js).
import { clamp, lerp, makeRng, easeOutCubic } from './util.js';
import * as LB from './leaderboard.js';

export const W = 1280;
export const H = 720;
export const ROUND_SECONDS = 60;
export const GROUND = 592;
export const DEMO_SECONDS = 28;

// Timing windows around the moment the shuttle reaches the hit spot (seconds).
export const WIN = 0.30;
export const PERFECT = 0.07;
export const GOOD = 0.16;

export const SHOTS = {
  clear: { label: 'CLEAR', color: '#3da5ff', flight: 1.45, apex: 290, ty: 400, hint: 'UP' },
  smash: { label: 'SMASH', color: '#ff5a3c', flight: 0.74, apex: 24, ty: 520, hint: 'SPACE' },
  drop: { label: 'DROP', color: '#2fe0a5', flight: 1.1, apex: 105, ty: 500, hint: 'DOWN' },
};
export const SHOT_KEYS = ['clear', 'smash', 'drop'];
// Rock-paper-scissors: the best answer to each incoming shot.
export const BEST_REPLY = { clear: 'smash', drop: 'clear', smash: 'drop' };

// Avatar geometry. Shoulder = where the arm starts, tx = where the shuttle is met.
export const PL = { x: 280, sx: 288, sy: 474, tx: 380 };
export const CP = { x: 1000, sx: 992, sy: 474, tx: 900 };

const BASE_POINTS = { perfect: 100, good: 60, ok: 25 };
const GRAVITY = 1600;

export class Game {
  constructor(sfx, opts = {}) {
    this.sfx = sfx;
    this.rng = makeRng(opts.seed);
    this.clock = 0;
    this.parts = [];
    this.pops = [];
    this.trail = [];
    this.shake = 0;
    this.flash = 0;
    this.toast = null;
    this.state = 'title';
    this.attract = false;
    this.idle = 0;
    this.lockUntil = 0;
    this.pressedUntil = {};
    this.lb = LB.load();
    this.newIdx = -1;
    this.initials = ['A', 'A', 'A'];
    this.slot = 0;
    this.cornerTaps = [];
    this.resetArmedUntil = 0;
    this.player = { swing: null, a: -1.1, lock: 0 };
    this.cpu = { swing: null, a: -1.1, pending: null };
    this.fullscreenRequested = false;
    this.resetRound();
  }

  resetRound() {
    this.score = 0;
    this.shown = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.returns = 0;
    this.perfects = 0;
    this.winners = 0;
    this.misses = 0;
    this.timeLeft = ROUND_SECONDS;
    this.roundT = 0;
    this.flight = null;
    this.shuttle = null;
    this.dead = null;
    this.pointTimer = 0;
    this.serveTimer = 0;
    this.trail = [];
    this.cdT = 0;
    this.cdStage = -1;
    this.overT = 0;
    this.boardT = 0;
    this.lastTick = -1;
  }

  // ------------------------------------------------------------ flow
  startCountdown() {
    this.attract = false;
    this.resetRound();
    this.state = 'countdown';
    this.lockUntil = this.clock + 0.15;
  }

  startAttract() {
    this.attract = true;
    this.resetRound();
    this.state = 'play';
    this.serveTimer = 0.5;
  }

  goTitle() {
    this.attract = false;
    this.state = 'title';
    this.idle = 0;
    this.resetRound();
    this.lb = LB.load();
  }

  endRound() {
    if (this.flight) this.kill();
    this.state = 'over';
    this.overT = 0;
    if (!this.attract) this.sfx.end();
  }

  afterOver() {
    if (this.attract) { this.showBoard(-1); return; }
    if (LB.qualifies(this.score)) {
      this.state = 'entry';
      this.initials = ['A', 'A', 'A'];
      this.slot = 0;
      this.idle = 0;
      this.lockUntil = this.clock + 0.9;
    } else {
      this.showBoard(-1);
    }
  }

  showBoard(idx) {
    this.lb = LB.load();
    this.newIdx = idx;
    this.state = 'board';
    this.boardT = 0;
    this.idle = 0;
    this.lockUntil = this.clock + 0.9;
  }

  saveInitials() {
    const idx = LB.add(this.initials.join(''), this.score);
    this.sfx.save();
    this.showBoard(idx);
  }

  // ------------------------------------------------------------ input
  /** Any user input calls this first. Returns true if the input was consumed (attract exit). */
  touch() {
    this.idle = 0;
    if (this.attract) {
      this.attract = false;
      this.startCountdown();
      return true;
    }
    return false;
  }

  buttons() {
    const b = [
      { id: 'mute', x: 1128, y: 16, w: 56, h: 56 },
      { id: 'fs', x: 1198, y: 16, w: 56, h: 56 },
    ];
    if (this.attract) return b;
    if (this.state === 'play') {
      SHOT_KEYS.forEach((k, i) => b.push({ id: 'shot:' + k, shot: k, x: 106 + i * 364, y: 638, w: 340, h: 74 }));
    } else if (this.state === 'title') {
      b.push({ id: 'start', x: 440, y: 420, w: 400, h: 110 });
    } else if (this.state === 'board') {
      b.push({ id: 'again', x: 440, y: 618, w: 400, h: 84 });
    } else if (this.state === 'entry') {
      for (let i = 0; i < 3; i++) {
        const x = 475 + i * 150;
        b.push({ id: 'up:' + i, x, y: 232, w: 130, h: 52 });
        b.push({ id: 'slot:' + i, x, y: 292, w: 130, h: 150 });
        b.push({ id: 'down:' + i, x, y: 450, w: 130, h: 52 });
      }
      b.push({ id: 'ok', x: 490, y: 540, w: 300, h: 84 });
    }
    return b;
  }

  activate(id) {
    if (this.clock < this.lockUntil && id !== 'mute' && id !== 'fs') return;
    this.pressedUntil[id] = this.clock + 0.14;
    if (id.startsWith('shot:')) { this.press(id.slice(5)); return; }
    if (id === 'start' || id === 'again') { this.sfx.click(); this.startCountdown(); return; }
    if (id === 'ok') { this.saveInitials(); return; }
    const m = id.match(/^(up|down|slot):(\d)$/);
    if (m) {
      const i = +m[2];
      this.slot = i;
      if (m[1] !== 'slot') this.cycleLetter(i, m[1] === 'up' ? 1 : -1);
      this.sfx.click();
    }
  }

  /** Tap on empty background. */
  tapBackground(x, y) {
    if (x < 90 && y < 90 && (this.state === 'title' || this.state === 'board')) {
      this.cornerTaps = this.cornerTaps.filter((t) => this.clock - t < 5);
      this.cornerTaps.push(this.clock);
      if (this.cornerTaps.length >= 7) { this.cornerTaps = []; this.staffReset(); }
      return;
    }
    if (this.clock < this.lockUntil) return;
    if (this.state === 'title') { this.sfx.click(); this.startCountdown(); }
    else if (this.state === 'board') { this.sfx.click(); this.startCountdown(); }
  }

  cycleLetter(i, d) {
    const c = this.initials[i].charCodeAt(0) - 65;
    this.initials[i] = String.fromCharCode(65 + ((c + d + 26) % 26));
  }

  /** Returns true when the key was handled. */
  onKey(e) {
    const k = e.key;
    if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(k)) return false;
    const wasAttract = this.touch();
    if (wasAttract) return true;
    const locked = this.clock < this.lockUntil;
    switch (this.state) {
      case 'title':
        if (!locked && (k === ' ' || k === 'Enter' || k.startsWith('Arrow'))) { this.sfx.click(); this.startCountdown(); }
        return true;
      case 'play':
        if (e.repeat) return true;
        if (k === 'ArrowUp' || k === 'w' || k === 'W') this.press('clear');
        else if (k === ' ' || k === 'ArrowRight' || k === 'd' || k === 'D') this.press('smash');
        else if (k === 'ArrowDown' || k === 's' || k === 'S') this.press('drop');
        return true;
      case 'board':
        if (!locked && (k === ' ' || k === 'Enter')) { this.sfx.click(); this.startCountdown(); }
        return true;
      case 'entry':
        if (locked) return true;
        if (/^[a-zA-Z]$/.test(k)) {
          this.initials[this.slot] = k.toUpperCase();
          this.sfx.click();
          if (this.slot < 2) this.slot++;
        } else if (k === 'Backspace') { this.slot = Math.max(0, this.slot - 1); this.sfx.click(); }
        else if (k === 'ArrowLeft') this.slot = Math.max(0, this.slot - 1);
        else if (k === 'ArrowRight') this.slot = Math.min(2, this.slot + 1);
        else if (k === 'ArrowUp') this.cycleLetter(this.slot, 1);
        else if (k === 'ArrowDown') this.cycleLetter(this.slot, -1);
        else if (k === 'Enter') this.saveInitials();
        return true;
      default:
        return true;
    }
  }

  /** Called for the hidden staff key combo (Ctrl+Alt+Shift+X). Needs two presses. */
  staffComboPressed() {
    if (this.clock < this.resetArmedUntil) { this.staffReset(); this.resetArmedUntil = 0; }
    else {
      this.resetArmedUntil = this.clock + 4;
      this.setToast('Staff: press the combo again to clear the leaderboard');
    }
  }

  staffReset() {
    LB.reset();
    this.lb = [];
    this.newIdx = -1;
    this.setToast('Leaderboard cleared');
    this.sfx.click();
  }

  setToast(text) { this.toast = { text, until: this.clock + 3 }; }

  // ------------------------------------------------------------ rally logic
  pathPos(f, t) {
    const u = t / f.dur;
    const x = lerp(f.x0, f.x1, u);
    const y = lerp(f.y0, f.y1, u) - 4 * f.apex * u * (1 - u);
    const vx = (f.x1 - f.x0) / f.dur;
    const vy = ((f.y1 - f.y0) - 4 * f.apex * (1 - 2 * u)) / f.dur;
    return { x, y, vx, vy, ang: Math.atan2(vy, vx) };
  }

  launch(hitter, type, from, extra = {}) {
    const s = SHOTS[type];
    this.flight = {
      hitter, type, x0: from.x, y0: from.y,
      x1: hitter === 'c' ? PL.tx : CP.tx, y1: s.ty,
      t: 0, dur: s.flight, apex: s.apex,
      ...extra,
    };
    this.trail = [];
  }

  serve() {
    const type = this.rng() < 0.65 ? 'clear' : 'drop';
    this.launch('c', type, { x: CP.tx + 10, y: 450 });
    this.swingAvatar(this.cpu, CP, 1);
    this.sfx.cpuHit();
    this.popup('SERVE', 900, 360, '#ffffff', 30, 0.9);
  }

  pickCpuShot() {
    const r = this.rng();
    return r < 0.38 ? 'clear' : r < 0.68 ? 'drop' : 'smash';
  }

  swingAvatar(av, geo, dir, ty = 450, tx = null) {
    // Work in the avatar's own (right-facing) coordinates.
    const targetX = tx ?? (dir === 1 ? CP.tx : PL.tx);
    const dx = Math.abs(targetX - geo.sx);
    const dy = ty - geo.sy;
    av.swing = { t: 0, dur: 0.24, aEnd: Math.atan2(dy, dx) };
  }

  press(shot) {
    if (this.state !== 'play') return;
    const p = this.player;
    if (p.lock > 0) return;
    const f = this.flight;
    const incoming = f && f.hitter === 'c' && !f.hit;
    const e = incoming ? f.t - f.dur : 99;
    if (incoming && Math.abs(e) <= WIN) {
      this.playerHit(f, e, shot);
    } else {
      this.swingAvatar(p, PL, 0, SHOTS[shot].ty, CP.tx);
      p.swing.aEnd = Math.atan2(SHOTS[shot].ty - PL.sy, PL.tx - PL.sx);
      p.lock = 0.3;
      if (!this.attract) this.sfx.whiff();
    }
  }

  mult() { return Math.min(5, 1 + Math.floor(this.combo / 3)); }

  playerHit(f, e, shot) {
    const q = Math.abs(e) <= PERFECT ? 'perfect' : Math.abs(e) <= GOOD ? 'good' : 'ok';
    const pos = this.pathPos(f, f.t);
    const matched = BEST_REPLY[f.type] === shot;
    const prevMult = this.mult();
    if (q !== 'ok') {
      this.combo++;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
    }
    if (q === 'perfect') this.perfects++;
    this.returns++;
    const m = this.mult();
    const pts = BASE_POINTS[q] * (matched ? 2 : 1) * m;
    this.score += pts;

    // How the CPU answers: depends on timing, matching and the shot type.
    const pMiss = Math.min(0.8, { perfect: 0.3, good: 0.15, ok: 0.03 }[q] + (matched ? 0.22 : 0) + (shot === 'smash' ? 0.08 : 0));
    const cpuReturns = this.rng() >= pMiss;

    this.swingAvatar(this.player, PL, 0, pos.y, pos.x);
    this.player.swing.aEnd = Math.atan2(pos.y - PL.sy, Math.max(30, pos.x - PL.sx));
    this.player.lock = 0.12;
    f.hit = true;
    this.launch('p', shot, { x: pos.x, y: pos.y }, { cpuReturns, q, matched });

    // Feedback
    const col = SHOTS[shot].color;
    const label = q === 'perfect' ? 'PERFECT!' : q === 'good' ? 'GOOD' : e < 0 ? 'EARLY' : 'LATE';
    const lc = q === 'perfect' ? '#ffd23f' : q === 'good' ? '#ffffff' : '#b8c4dd';
    this.popup(label, pos.x + 10, pos.y - 70, lc, q === 'perfect' ? 46 : 36, 0.9);
    this.popup('+' + pts + (matched ? '  BEST REPLY' : ''), pos.x + 10, pos.y - 28, matched ? '#7dffb3' : '#dfe9ff', 28, 0.9);
    this.burst(pos.x, pos.y, shot === 'smash' ? 26 : 14, col, { speed: shot === 'smash' ? 520 : 320, life: 0.5 });
    if (q === 'perfect') {
      this.ring(pos.x, pos.y, '#ffd23f', { r1: 120, life: 0.45, w: 6 });
      this.burst(pos.x, pos.y, 14, '#ffd23f', { speed: 420, life: 0.6 });
    }
    this.ring(pos.x, pos.y, '#ffffff', { r1: 60, life: 0.25, w: 4 });
    this.shake = Math.max(this.shake, shot === 'smash' ? (q === 'perfect' ? 9 : 6) : q === 'perfect' ? 3.5 : 2);
    this.flash = shot === 'smash' ? 0.18 : 0.08;
    if (!this.attract) {
      this.sfx.hit(shot, q, matched);
      if (m > prevMult) {
        this.sfx.combo(m);
        this.popup('MULTIPLIER x' + m + '!', 640, 250, '#ffd23f', 44, 1.2);
      }
    }
  }

  resolveCpu(f) {
    const pos = this.pathPos(f, f.dur);
    if (f.cpuReturns) {
      const type = this.pickCpuShot();
      this.swingAvatar(this.cpu, CP, 1, pos.y, CP.tx);
      this.cpu.swing.aEnd = Math.atan2(pos.y - CP.sy, Math.max(30, CP.sx - pos.x));
      this.launch('c', type, { x: pos.x, y: pos.y });
      if (!this.attract) this.sfx.cpuHit();
      this.burst(pos.x, pos.y, 8, SHOTS[type].color, { speed: 240, life: 0.4 });
      this.ring(pos.x, pos.y, SHOTS[type].color, { r1: 55, life: 0.25, w: 3 });
      this.popup(SHOTS[type].label + '!', CP.x + 10, 350, SHOTS[type].color, 40, 0.9);
    } else {
      // CPU swings late and misses: winner for the player.
      this.cpu.pending = { at: this.clock + 0.1, y: pos.y };
      this.kill();
      this.winners++;
      const bonus = 150 * this.mult();
      this.score += bonus;
      this.popup('WINNER!  +' + bonus, 900, 330, '#ffd23f', 52, 1.3);
      this.burst(900, 400, 30, '#ffd23f', { speed: 480, life: 0.9, g: 600 });
      this.ring(900, 440, '#ffd23f', { r1: 150, life: 0.6, w: 6 });
      this.shake = Math.max(this.shake, 4);
      if (!this.attract) this.sfx.winner();
    }
  }

  playerMiss() {
    this.kill();
    this.misses++;
    this.combo = 0;
    this.popup('MISS', PL.tx, 360, '#ff5470', 56, 1.1);
    this.shake = Math.max(this.shake, 3);
    if (!this.attract) this.sfx.miss();
  }

  /** Turns the flying shuttle into a falling one. */
  kill() {
    const f = this.flight;
    if (!f) return;
    const p = this.pathPos(f, f.t);
    this.dead = { x: p.x, y: p.y, vx: p.vx * 0.45, vy: Math.max(p.vy, 0) * 0.6, ang: p.ang, landed: false, col: SHOTS[f.type].color };
    this.shuttle = { x: p.x, y: p.y, ang: p.ang };
    this.flight = null;
    this.pointTimer = 1.5;
  }

  // ------------------------------------------------------------ fx helpers
  burst(x, y, n, col, { speed = 300, life = 0.5, r = 3.5, g = 700 } = {}) {
    if (this.parts.length > 700) return;
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const s = speed * (0.35 + this.rng() * 0.65);
      this.parts.push({ k: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: life * (0.6 + this.rng() * 0.4), max: life, r: r * (0.5 + this.rng()), col, g });
    }
  }

  ring(x, y, col, { r0 = 8, r1 = 90, life = 0.4, w = 4 } = {}) {
    this.parts.push({ k: 'ring', x, y, r0, r1, life, max: life, w, col });
  }

  popup(text, x, y, col, size = 34, life = 1) {
    this.pops.push({ text, x, y, col, size, life, max: life });
  }

  // ------------------------------------------------------------ update
  update(rawDt) {
    const dt = Math.min(rawDt, 0.05);
    this.clock += dt;
    this.shown += (this.score - this.shown) * Math.min(1, dt * 10);
    if (Math.abs(this.score - this.shown) < 1) this.shown = this.score;
    this.shake *= Math.pow(0.001, dt);
    if (this.shake < 0.05) this.shake = 0;
    this.flash = Math.max(0, this.flash - dt);
    if (this.toast && this.clock > this.toast.until) this.toast = null;
    this.updateFx(dt);
    this.updateAvatars(dt);

    switch (this.state) {
      case 'title':
        this.idle += dt;
        if (this.idle >= 20) this.startAttract();
        break;
      case 'countdown': {
        this.cdT += dt;
        const stage = Math.floor(this.cdT);
        if (stage !== this.cdStage) {
          this.cdStage = stage;
          if (stage <= 2) this.sfx.beep(false);
          else if (stage === 3) this.sfx.beep(true);
        }
        if (this.cdT >= 3.7) { this.state = 'play'; this.serveTimer = 0.3; }
        break;
      }
      case 'play': this.updatePlay(dt); break;
      case 'over':
        this.overT += dt;
        this.updateShuttle(dt);
        if (this.overT >= (this.attract ? 1.6 : 2.6)) this.afterOver();
        break;
      case 'entry':
        this.idle += dt;
        if (this.idle >= 45) this.saveInitials();
        break;
      case 'board':
        this.boardT += dt;
        this.idle += dt;
        if (this.attract) { if (this.boardT >= 7) this.startAttract(); }
        else if (this.idle >= 25) this.goTitle();
        break;
      default: break;
    }
  }

  updatePlay(dt) {
    this.roundT += dt;
    this.timeLeft -= dt;
    if (this.player.lock > 0) this.player.lock -= dt;
    if (!this.attract && this.timeLeft <= 5 && Math.ceil(this.timeLeft) !== this.lastTick && this.timeLeft > 0) {
      this.lastTick = Math.ceil(this.timeLeft);
      this.sfx.tick();
    }
    if (this.timeLeft <= 0 || (this.attract && this.roundT >= DEMO_SECONDS)) {
      this.timeLeft = Math.max(0, this.timeLeft);
      this.endRound();
      return;
    }

    if (this.cpu.pending && this.clock >= this.cpu.pending.at) {
      this.swingAvatar(this.cpu, CP, 1, this.cpu.pending.y, CP.tx);
      this.cpu.pending = null;
      if (!this.attract) this.sfx.whiff();
    }

    const f = this.flight;
    if (f) {
      f.t += dt;
      const p = this.pathPos(f, f.t);
      this.shuttle = { x: p.x, y: p.y, ang: p.ang };
      this.pushTrail(p.x, p.y, SHOTS[f.type].color, f.type === 'smash');
      if (f.hitter === 'c') {
        if (this.attract) this.runBot(f);
        if (f.t > f.dur + WIN) this.playerMiss();
      } else {
        if (!f.cpuSwung && f.cpuReturns && f.t >= f.dur - 0.07) {
          f.cpuSwung = true;
          this.swingAvatar(this.cpu, CP, 1, f.y1, CP.tx);
        }
        if (f.t >= f.dur) this.resolveCpu(f);
      }
    } else {
      this.updateShuttle(dt);
      if (this.dead && this.dead.landed || !this.dead) {
        this.pointTimer -= dt;
        if (this.serveTimer > 0) {
          this.serveTimer -= dt;
          if (this.serveTimer <= 0) this.serve();
        } else if (this.pointTimer <= 0) {
          this.dead = null;
          this.serve();
        }
      }
    }
  }

  runBot(f) {
    if (f.botAt === undefined) {
      const r = this.rng();
      let err = (this.rng() + this.rng() + this.rng() - 1.5) * 0.1;
      if (r < 0.12) err += (this.rng() < 0.5 ? -1 : 1) * 0.2;
      f.botAt = r > 0.95 ? f.dur + 0.6 : f.dur + err;
      f.botShot = this.rng() < 0.75 ? BEST_REPLY[f.type] : SHOT_KEYS[Math.floor(this.rng() * 3)];
    }
    if (f.botAt !== null && f.t >= f.botAt && !f.hit) {
      f.botAt = null;
      this.press(f.botShot);
    }
  }

  updateShuttle(dt) {
    const d = this.dead;
    if (!d || d.landed) return;
    d.vy += GRAVITY * dt;
    d.vx *= 1 - 1.2 * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.ang = Math.atan2(d.vy, d.vx);
    this.shuttle = { x: d.x, y: d.y, ang: d.ang };
    this.pushTrail(d.x, d.y, d.col, false);
    if (d.y >= GROUND - 6) {
      d.y = GROUND - 6;
      d.landed = true;
      this.shuttle = { x: d.x, y: d.y, ang: Math.PI / 2 + 0.4 };
      this.burst(d.x, GROUND - 4, 8, '#ffffff', { speed: 160, life: 0.4, r: 2.5, g: 400 });
      if (!this.attract) this.sfx.land();
    }
  }

  pushTrail(x, y, col, heavy) {
    this.trail.push({ x, y, t: this.clock, col, heavy });
    if (this.trail.length > 40) this.trail.shift();
  }

  updateFx(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) { this.parts.splice(i, 1); continue; }
      if (p.k === 'dot') { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    }
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i];
      p.life -= dt;
      p.y -= 26 * dt;
      if (p.life <= 0) this.pops.splice(i, 1);
    }
  }

  updateAvatars(dt) {
    for (const av of [this.player, this.cpu]) {
      const s = av.swing;
      if (s) {
        s.t += dt;
        const u = clamp(s.t / s.dur, 0, 1);
        av.a = lerp(s.aEnd - 1.5, s.aEnd + 0.3, easeOutCubic(u));
        if (s.t > s.dur + 0.05) av.swing = null;
      } else {
        av.a += (-1.1 - av.a) * Math.min(1, dt * 7);
      }
    }
  }

  // ------------------------------------------------------------ queries for the renderer
  /** Shot name that is the best reply to the shuttle currently coming at the player. */
  hintShot() {
    const f = this.flight;
    if (this.state === 'play' && f && f.hitter === 'c' && !f.hit) return BEST_REPLY[f.type];
    return null;
  }

  snapshot() {
    const f = this.flight;
    const inc = f && f.hitter === 'c' && !f.hit;
    return {
      state: this.state, attract: this.attract, score: this.score, combo: this.combo,
      timeLeft: this.timeLeft, returns: this.returns, winners: this.winners, misses: this.misses,
      hitIn: inc ? f.dur - f.t : null, incoming: inc ? f.type : null,
      board: this.lb.length,
    };
  }
}
