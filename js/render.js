// All drawing. Everything is procedural: shapes, gradients, particles.
import { W, H, GROUND, SHOTS, PL, CP, WIN, PERFECT, ROUND_SECONDS, BEST_REPLY } from './game.js';
import { fmtTime, clamp } from './util.js';

const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif';

function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, { size = 32, color = '#fff', align = 'center', weight = 800, stroke = null, sw = 6, italic = false, base = 'alphabetic' } = {}) {
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.lineJoin = 'round';
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = sw; ctx.strokeText(str, x, y); }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// Deterministic scenery.
const CLOUDS = [];
for (let i = 0; i < 14; i++) {
  const layer = i % 3;
  CLOUDS.push({
    x: (i * 337) % 1700, y: 120 + ((i * 97) % 330) * (layer === 0 ? 1 : 0.9) + layer * 20,
    s: 0.6 + layer * 0.35 + ((i * 13) % 5) * 0.06, v: 4 + layer * 6, layer,
  });
}
const NEAR_CLOUDS = [];
for (let i = 0; i < 7; i++) NEAR_CLOUDS.push({ x: i * 260, y: 745 + ((i * 41) % 30), s: 1.3 + (i % 3) * 0.25, v: 14 + (i % 3) * 4 });
const STARS = [];
for (let i = 0; i < 60; i++) STARS.push({ x: (i * 211) % W, y: (i * 53) % 230, r: 0.8 + (i % 3) * 0.5, p: i * 0.7 });

function cloudPath(ctx, x, y, s) {
  const puffs = [[0, 0, 46], [52, -14, 56], [112, 0, 44], [30, 12, 40], [82, 14, 42]];
  ctx.beginPath();
  for (const [px, py, pr] of puffs) {
    ctx.moveTo(x + (px + pr) * s, y + py * s);
    ctx.arc(x + px * s, y + py * s, pr * s, 0, Math.PI * 2);
  }
}

function drawSky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#06173f');
  g.addColorStop(0.4, '#16509f');
  g.addColorStop(0.72, '#5bb6f5');
  g.addColorStop(1, '#bfe6ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (const s of STARS) {
    ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.5 + s.p);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const sun = ctx.createRadialGradient(1010, 330, 10, 1010, 330, 360);
  sun.addColorStop(0, 'rgba(255,240,200,0.55)');
  sun.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, H);
  for (const c of CLOUDS) {
    const x = ((c.x + t * c.v) % (W + 500)) - 250;
    ctx.globalAlpha = c.layer === 0 ? 0.28 : c.layer === 1 ? 0.45 : 0.7;
    ctx.fillStyle = '#eaf6ff';
    cloudPath(ctx, x, c.y, c.s);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawCourt(ctx) {
  // Platform slab under the floor
  const slab = ctx.createLinearGradient(0, 612, 0, 640);
  slab.addColorStop(0, '#2c5db5');
  slab.addColorStop(1, '#0b2158');
  ctx.fillStyle = slab;
  ctx.beginPath();
  ctx.moveTo(30, 614); ctx.lineTo(1250, 614); ctx.lineTo(1226, 636); ctx.lineTo(54, 636); ctx.closePath();
  ctx.fill();
  // Floor trapezoid
  const fl = ctx.createLinearGradient(0, 556, 0, 614);
  fl.addColorStop(0, '#1d4ea3');
  fl.addColorStop(1, '#0f3478');
  ctx.fillStyle = fl;
  ctx.beginPath();
  ctx.moveTo(120, 556); ctx.lineTo(1160, 556); ctx.lineTo(1250, 614); ctx.lineTo(30, 614); ctx.closePath();
  ctx.fill();
  // Lines
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(120, 556); ctx.lineTo(1160, 556); ctx.lineTo(1250, 614); ctx.lineTo(30, 614); ctx.closePath();
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  for (const f of [0, 0.3, 0.72]) {
    for (const sg of f === 0 ? [1] : [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(640 + sg * f * 520, 556);
      ctx.lineTo(640 + sg * f * 610, 614);
      ctx.stroke();
    }
  }
  ctx.beginPath(); ctx.moveTo(76, 585); ctx.lineTo(1204, 585); ctx.stroke();
}

function drawNet(ctx) {
  const x = 640;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.fillStyle = 'rgba(10,25,70,0.35)';
  ctx.beginPath();
  ctx.moveTo(x - 16, 462); ctx.lineTo(x + 16, 440); ctx.lineTo(x + 16, 592); ctx.lineTo(x - 16, 600); ctx.closePath();
  ctx.fill();
  for (let i = 0; i <= 8; i++) {
    const yy = 450 + i * 18;
    ctx.beginPath(); ctx.moveTo(x - 16, yy + 12); ctx.lineTo(x + 16, yy - 10); ctx.stroke();
  }
  for (let i = 0; i <= 4; i++) {
    const xx = x - 16 + i * 8;
    ctx.beginPath(); ctx.moveTo(xx, 462 - (i * 22) / 4); ctx.lineTo(xx, 596 - i * 2); ctx.stroke();
  }
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x - 16, 462); ctx.lineTo(x + 16, 440); ctx.stroke();
  ctx.strokeStyle = '#cfd9ee';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x - 16, 462); ctx.lineTo(x - 16, 602); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 16, 440); ctx.lineTo(x + 16, 594); ctx.stroke();
}

function drawNearClouds(ctx, t) {
  ctx.fillStyle = '#f4fbff';
  for (const c of NEAR_CLOUDS) {
    const x = ((c.x + t * c.v) % (W + 400)) - 200;
    ctx.globalAlpha = 0.95;
    cloudPath(ctx, x, c.y, c.s);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------ characters
const TEAM = {
  player: { shirt: '#19c9c0', shirt2: '#0e8f9e', shorts: '#12306b', band: '#ffd23f', hair: '#1b1b2f', skin: '#e8b48f' },
  cpu: { shirt: '#ff5a7a', shirt2: '#c43361', shorts: '#2a1442', band: '#ffffff', hair: '#2b1b12', skin: '#c98c64' },
};

function drawAvatar(ctx, av, geo, side, t, label) {
  const pal = TEAM[side];
  const dir = side === 'player' ? 1 : -1;
  const bob = Math.sin(t * 6 + (side === 'cpu' ? 2 : 0)) * 2.2;
  ctx.save();
  ctx.translate(geo.x, 0);
  ctx.scale(dir, 1);
  // shadow
  ctx.fillStyle = 'rgba(5,15,50,0.4)';
  ctx.beginPath(); ctx.ellipse(0, 590, 52, 11, 0, 0, 7); ctx.fill();
  const lean = av.swing ? 5 : 0;
  ctx.translate(lean * 0.5, bob * 0.5);
  // legs
  ctx.lineCap = 'round';
  ctx.strokeStyle = pal.skin; ctx.lineWidth = 12;
  const stride = Math.sin(t * 6) * 3;
  ctx.beginPath(); ctx.moveTo(-8, 536); ctx.lineTo(-24 - stride, 584); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, 536); ctx.lineTo(26 + stride, 582); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(-24 - stride - 3, 586); ctx.lineTo(-24 - stride + 9, 586); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(26 + stride - 3, 584); ctx.lineTo(26 + stride + 11, 584); ctx.stroke();
  // shorts
  ctx.fillStyle = pal.shorts;
  rr(ctx, -22, 520, 44, 28, 8); ctx.fill();
  // back arm
  ctx.strokeStyle = pal.skin; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(-6, 476); ctx.lineTo(-30, 506 + bob); ctx.stroke();
  // torso
  const tg = ctx.createLinearGradient(-22, 460, 22, 530);
  tg.addColorStop(0, pal.shirt); tg.addColorStop(1, pal.shirt2);
  ctx.fillStyle = tg;
  rr(ctx, -23, 458, 46, 72, 16); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  rr(ctx, -23, 486, 46, 7, 3); ctx.fill();
  // head
  ctx.fillStyle = pal.skin;
  ctx.beginPath(); ctx.arc(3, 434, 21, 0, 7); ctx.fill();
  ctx.fillStyle = pal.hair;
  ctx.beginPath(); ctx.arc(1, 430, 22, Math.PI * 1.02, Math.PI * 2.0); ctx.fill();
  ctx.fillStyle = pal.band;
  rr(ctx, -19, 424, 44, 7, 3); ctx.fill();
  ctx.fillStyle = '#12203f';
  ctx.beginPath(); ctx.arc(12, 438, 2.6, 0, 7); ctx.fill();
  // racket arm (rotates around the shoulder, which sits 8px in front of the body centre)
  ctx.save();
  ctx.translate(8, geo.sy);
  ctx.rotate(av.a);
  ctx.strokeStyle = pal.skin; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(54, 0); ctx.stroke();
  ctx.strokeStyle = '#2b2f3f'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(48, 0); ctx.lineTo(86, 0); ctx.stroke();
  ctx.strokeStyle = '#9fb0d4'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(86, 0); ctx.lineTo(98, 0); ctx.stroke();
  // frame
  ctx.strokeStyle = side === 'player' ? '#ffd23f' : '#ffffff'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(120, 0, 26, 20, 0, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath(); ctx.moveTo(120 + i * 7, -17); ctx.lineTo(120 + i * 7, 17); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(98, i * 5); ctx.lineTo(142, i * 5); ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
  if (label) text(ctx, label, geo.x, 404, { size: 22, color: '#fff', stroke: 'rgba(5,15,50,0.7)', sw: 5, weight: 900 });
}

function drawShuttle(ctx, s, color) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.ang + Math.PI); // cork leads the flight direction
  // feathers (skirt)
  const g = ctx.createLinearGradient(0, 0, 26, 0);
  g.addColorStop(0, '#f2f6ff'); g.addColorStop(1, '#ffffff');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(6, -2); ctx.lineTo(30, -13); ctx.quadraticCurveTo(34, 0, 30, 13); ctx.lineTo(6, 2); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(80,110,170,0.6)'; ctx.lineWidth = 1;
  for (const a of [-9, -4.5, 0, 4.5, 9]) { ctx.beginPath(); ctx.moveTo(6, a * 0.2); ctx.lineTo(31, a * 1.4); ctx.stroke(); }
  ctx.strokeStyle = color; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(28, -12); ctx.quadraticCurveTo(33, 0, 28, 12); ctx.stroke();
  // cork
  ctx.fillStyle = '#ffe9b8';
  ctx.beginPath(); ctx.arc(2, 0, 8, 0, 7); ctx.fill();
  ctx.strokeStyle = '#c99a4a'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
}

function drawTrail(ctx, g) {
  const now = g.clock;
  const tr = g.trail;
  for (let i = 1; i < tr.length; i++) {
    const a = tr[i - 1], b = tr[i];
    const age = now - b.t;
    const life = b.heavy ? 0.45 : 0.3;
    if (age > life) continue;
    const k = 1 - age / life;
    ctx.globalAlpha = k * 0.85;
    ctx.strokeStyle = b.col;
    ctx.lineWidth = (b.heavy ? 14 : 8) * k + 1;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    if (b.heavy) {
      ctx.globalAlpha = k * 0.6;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4 * k;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawParts(ctx, g) {
  for (const p of g.parts) {
    const k = clamp(p.life / p.max, 0, 1);
    if (p.k === 'ring') {
      const r = p.r0 + (p.r1 - p.r0) * (1 - k);
      ctx.globalAlpha = k;
      ctx.strokeStyle = p.col; ctx.lineWidth = p.w * k + 1;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke();
    } else {
      ctx.globalAlpha = k;
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.4 + k * 0.6), 0, 7); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawPops(ctx, g) {
  for (const p of g.pops) {
    const k = clamp(p.life / p.max, 0, 1);
    const pop = 1 + 0.35 * Math.max(0, (k - 0.8) / 0.2);
    ctx.globalAlpha = Math.min(1, k * 2.2);
    text(ctx, p.text, p.x, p.y, { size: p.size * pop, color: p.col, stroke: 'rgba(6,16,50,0.85)', sw: 7, weight: 900 });
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------ timing ring
function drawRing(ctx, g) {
  const f = g.flight;
  if (g.state !== 'play' || !f || f.hitter !== 'c' || f.hit) return;
  const rem = f.dur - f.t;
  const col = SHOTS[f.type].color;
  const tx = PL.tx, ty = f.y1;
  const perfect = Math.abs(rem) <= PERFECT;
  const open = rem > 0 ? clamp(rem, 0, 1.6) : 0;
  const radius = 30 + open * 62;
  const pulse = 0.5 + 0.5 * Math.sin(g.clock * 14);
  // sweet spot
  const sg = ctx.createRadialGradient(tx, ty, 4, tx, ty, 36);
  sg.addColorStop(0, perfect ? 'rgba(255,210,63,0.9)' : 'rgba(255,255,255,0.35)');
  sg.addColorStop(1, 'rgba(255,255,255,0.05)');
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.arc(tx, ty, 36, 0, 7); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(tx, ty, 30, 0, 7); ctx.stroke();
  // closing ring
  if (rem > -WIN) {
    ctx.globalAlpha = rem < 0 ? clamp(1 + rem / WIN, 0, 1) : 1;
    ctx.lineWidth = perfect ? 9 : 7;
    ctx.strokeStyle = perfect ? '#ffd23f' : col;
    ctx.beginPath(); ctx.arc(tx, ty, radius, 0, 7); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (rem > 0.15) text(ctx, SHOTS[f.type].label, tx, ty - radius - 14, { size: 26, color: col, stroke: 'rgba(5,15,50,0.8)', sw: 6, weight: 900 });
  if (perfect) text(ctx, 'NOW!', tx, ty - 46 - pulse * 4, { size: 30, color: '#ffd23f', stroke: 'rgba(5,15,50,0.85)', sw: 6, weight: 900 });
}

// ------------------------------------------------------------ HUD and buttons
function drawIcon(ctx, id, b, muted) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (id === 'mute') {
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy - 6); ctx.lineTo(cx - 6, cy - 6); ctx.lineTo(cx + 3, cy - 14); ctx.lineTo(cx + 3, cy + 14); ctx.lineTo(cx - 6, cy + 6); ctx.lineTo(cx - 14, cy + 6);
    ctx.closePath(); ctx.fill();
    if (muted) {
      ctx.beginPath(); ctx.moveTo(cx + 10, cy - 8); ctx.lineTo(cx + 22, cy + 8); ctx.moveTo(cx + 22, cy - 8); ctx.lineTo(cx + 10, cy + 8); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(cx + 4, cy, 10, -0.9, 0.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + 4, cy, 18, -0.9, 0.9); ctx.stroke();
    }
  } else {
    const d = 14, l = 8;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * d, cy + sy * (d - l)); ctx.lineTo(cx + sx * d, cy + sy * d); ctx.lineTo(cx + sx * (d - l), cy + sy * d);
      ctx.stroke();
    }
  }
}

function drawButtons(ctx, g, sfx) {
  const hint = g.hintShot();
  for (const b of g.buttons()) {
    const pressed = (g.pressedUntil[b.id] || 0) > g.clock;
    if (b.id === 'mute' || b.id === 'fs') {
      ctx.fillStyle = pressed ? 'rgba(255,255,255,0.35)' : 'rgba(6,18,55,0.55)';
      rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
      drawIcon(ctx, b.id, b, sfx.muted);
    } else if (b.shot) {
      const s = SHOTS[b.shot];
      const best = hint === b.shot;
      const gp = 0.5 + 0.5 * Math.sin(g.clock * 9);
      const dy = pressed ? 4 : 0;
      ctx.fillStyle = 'rgba(4,12,40,0.7)';
      rr(ctx, b.x, b.y + 6, b.w, b.h, 20); ctx.fill();
      const bg = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
      bg.addColorStop(0, s.color); bg.addColorStop(1, '#0d2a63');
      ctx.fillStyle = bg;
      rr(ctx, b.x, b.y + dy, b.w, b.h, 20); ctx.fill();
      ctx.strokeStyle = best ? `rgba(255,255,255,${0.7 + gp * 0.3})` : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = best ? 6 : 2.5; ctx.stroke();
      text(ctx, s.label, b.x + b.w / 2, b.y + dy + 47, { size: 44, stroke: 'rgba(5,15,50,0.55)', sw: 6, weight: 900 });
      text(ctx, s.hint, b.x + b.w / 2, b.y + dy + 68, { size: 17, color: 'rgba(255,255,255,0.8)', weight: 700 });
      if (best) {
        ctx.fillStyle = '#ffd23f';
        rr(ctx, b.x + b.w / 2 - 44, b.y - 18, 88, 28, 14); ctx.fill();
        text(ctx, 'BEST', b.x + b.w / 2, b.y + 3, { size: 20, color: '#0b1f4a', weight: 900 });
      }
    } else if (b.id === 'start' || b.id === 'again' || b.id === 'ok') {
      const label = b.id === 'start' ? 'START' : b.id === 'again' ? 'PLAY AGAIN' : 'SAVE';
      const pulse = 1 + Math.sin(g.clock * 4) * 0.025;
      const dy = pressed ? 4 : 0;
      ctx.save();
      ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(4,12,40,0.6)';
      rr(ctx, -b.w / 2, -b.h / 2 + 8, b.w, b.h, b.h / 2); ctx.fill();
      const bg = ctx.createLinearGradient(0, -b.h / 2, 0, b.h / 2);
      bg.addColorStop(0, '#ffe066'); bg.addColorStop(1, '#ff9d2e');
      ctx.fillStyle = bg;
      rr(ctx, -b.w / 2, -b.h / 2 + dy, b.w, b.h, b.h / 2); ctx.fill();
      text(ctx, label, 0, b.h * 0.18 + dy, { size: b.h * 0.5, color: '#3a1d00', weight: 900 });
      ctx.restore();
    }
  }
}

function drawHud(ctx, g) {
  // thin time bar
  const frac = clamp(g.timeLeft / ROUND_SECONDS, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(0, 0, W, 8);
  const low = g.timeLeft <= 10;
  ctx.fillStyle = low ? '#ff5470' : '#ffd23f';
  ctx.fillRect(0, 0, W * frac, 8);
  // score
  text(ctx, 'SCORE', 640, 40, { size: 20, color: 'rgba(255,255,255,0.8)', weight: 800 });
  text(ctx, String(Math.round(g.shown)), 640, 116, { size: 84, stroke: 'rgba(5,15,50,0.65)', sw: 10, weight: 900 });
  // timer
  text(ctx, 'TIME', 48, 42, { size: 20, color: 'rgba(255,255,255,0.8)', align: 'left' });
  const pulse = low ? 1 + 0.06 * Math.abs(Math.sin(g.clock * 6)) : 1;
  ctx.save(); ctx.translate(48, 108); ctx.scale(pulse, pulse);
  text(ctx, fmtTime(g.timeLeft), 0, 0, { size: 68, align: 'left', color: low ? '#ff8aa0' : '#fff', stroke: 'rgba(5,15,50,0.65)', sw: 9, weight: 900 });
  ctx.restore();
  // combo
  if (g.combo >= 2) {
    const m = g.mult();
    text(ctx, 'COMBO ' + g.combo, 48, 160, { size: 30, align: 'left', color: '#fff', stroke: 'rgba(5,15,50,0.65)', sw: 6, weight: 900 });
    text(ctx, 'x' + m, 48, 214, { size: 58 + m * 2, align: 'left', color: m >= 3 ? '#ffd23f' : '#9fe3ff', stroke: 'rgba(5,15,50,0.65)', sw: 8, weight: 900, italic: true });
  }
}

// ------------------------------------------------------------ screens
function dim(ctx, a) { ctx.fillStyle = `rgba(4,12,40,${a})`; ctx.fillRect(0, 0, W, H); }

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(5,16,52,0.84)';
  rr(ctx, x, y, w, h, 28); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2; ctx.stroke();
}

function drawTitle(ctx, g) {
  dim(ctx, 0.28);
  const bob = Math.sin(g.clock * 2) * 4;
  text(ctx, 'SHUTTLE', 640, 190 + bob, { size: 150, italic: true, weight: 900, stroke: '#0a2060', sw: 20 });
  text(ctx, 'SHUTTLE', 640, 190 + bob, { size: 150, italic: true, weight: 900, color: '#ffffff' });
  text(ctx, 'SPRINT', 640, 318 + bob, { size: 150, italic: true, weight: 900, stroke: '#0a2060', sw: 20 });
  text(ctx, 'SPRINT', 640, 318 + bob, { size: 150, italic: true, weight: 900, color: '#ffd23f' });
  text(ctx, '60 seconds. Time your swing. Beat the CPU.', 640, 384, { size: 32, color: '#e8f3ff', stroke: 'rgba(5,15,50,0.7)', sw: 6, weight: 700 });
  const top = g.lb[0];
  if (top) text(ctx, `TOP SCORE  ${top.i}  ${top.s}`, 640, 612, { size: 30, color: '#ffd23f', stroke: 'rgba(5,15,50,0.8)', sw: 6, weight: 900 });
  // how to play strip
  ctx.fillStyle = 'rgba(4,12,40,0.72)';
  rr(ctx, 80, 640, 1120, 66, 18); ctx.fill();
  text(ctx, 'Watch the ring close  -  pick a shot  -  swing when it hits the dot', 640, 668, { size: 26, weight: 800 });
  text(ctx, 'SMASH beats CLEAR   -   CLEAR beats DROP   -   DROP beats SMASH', 640, 696, { size: 20, color: '#ffd23f', weight: 800 });
  text(ctx, 'Press SPACE or tap START', 640, 566, { size: 26, color: '#fff', stroke: 'rgba(5,15,50,0.7)', sw: 6, weight: 700 });
}

function drawCountdown(ctx, g) {
  dim(ctx, 0.2);
  const stage = Math.min(3, Math.floor(g.cdT));
  const frac = g.cdT - Math.floor(g.cdT);
  const label = stage === 3 ? 'GO!' : String(3 - stage);
  const s = 1 + (1 - clamp(frac * 3, 0, 1)) * 0.6;
  ctx.save(); ctx.translate(640, 330); ctx.scale(s, s);
  ctx.globalAlpha = stage === 3 ? 1 - clamp((frac - 0.4) * 2, 0, 1) : 1;
  text(ctx, label, 0, 60, { size: 240, italic: true, weight: 900, color: stage === 3 ? '#7dffb3' : '#ffd23f', stroke: '#0a2060', sw: 22 });
  ctx.restore();
  text(ctx, 'Get ready!', 640, 130, { size: 40, stroke: 'rgba(5,15,50,0.7)', sw: 7 });
  text(ctx, 'UP = CLEAR    SPACE = SMASH    DOWN = DROP', 640, 650, { size: 28, color: '#fff', stroke: 'rgba(5,15,50,0.8)', sw: 6 });
}

function drawOver(ctx, g) {
  dim(ctx, clamp(g.overT * 0.6, 0, 0.5));
  const s = 1 + Math.max(0, 0.5 - g.overT * 2);
  ctx.save(); ctx.translate(640, 310); ctx.scale(s, s);
  text(ctx, "TIME!", 0, 40, { size: 190, italic: true, weight: 900, color: '#ffd23f', stroke: '#0a2060', sw: 20 });
  ctx.restore();
  if (g.overT > 0.5) text(ctx, 'FINAL SCORE  ' + g.score, 640, 420, { size: 54, stroke: 'rgba(5,15,50,0.8)', sw: 9, weight: 900 });
  if (g.overT > 0.9) text(ctx, `${g.returns} returns  -  ${g.perfects} perfect  -  ${g.winners} winners  -  best combo ${g.bestCombo}`, 640, 475, { size: 26, color: '#dfe9ff', stroke: 'rgba(5,15,50,0.8)', sw: 6, weight: 700 });
}

function drawEntry(ctx, g) {
  dim(ctx, 0.45);
  panel(ctx, 340, 70, 600, 580);
  text(ctx, 'NEW HIGH SCORE!', 640, 135, { size: 54, color: '#ffd23f', weight: 900 });
  text(ctx, String(g.score), 640, 192, { size: 52, weight: 900 });
  text(ctx, 'Enter your initials', 640, 222, { size: 22, color: 'rgba(255,255,255,0.75)', weight: 700 });
  for (let i = 0; i < 3; i++) {
    const x = 475 + i * 150;
    const sel = g.slot === i;
    for (const [dir, y] of [['up', 232], ['down', 450]]) {
      const pressed = (g.pressedUntil[dir + ':' + i] || 0) > g.clock;
      ctx.fillStyle = pressed ? 'rgba(255,255,255,0.4)' : 'rgba(61,165,255,0.35)';
      rr(ctx, x, y, 130, 52, 14); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      if (dir === 'up') { ctx.moveTo(x + 65, y + 14); ctx.lineTo(x + 87, y + 38); ctx.lineTo(x + 43, y + 38); }
      else { ctx.moveTo(x + 65, y + 38); ctx.lineTo(x + 87, y + 14); ctx.lineTo(x + 43, y + 14); }
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = sel ? 'rgba(255,210,63,0.22)' : 'rgba(255,255,255,0.08)';
    rr(ctx, x, 292, 130, 150, 18); ctx.fill();
    ctx.strokeStyle = sel ? '#ffd23f' : 'rgba(255,255,255,0.3)'; ctx.lineWidth = sel ? 5 : 2; ctx.stroke();
    text(ctx, g.initials[i], x + 65, 400, { size: 112, weight: 900 });
  }
  text(ctx, 'Type letters, or use the arrows', 640, 520, { size: 20, color: 'rgba(255,255,255,0.6)', weight: 700 });
}

function drawBoard(ctx, g) {
  dim(ctx, 0.5);
  panel(ctx, 340, 56, 600, 548);
  text(ctx, 'TOP 10', 640, 118, { size: 62, color: '#ffd23f', italic: true, weight: 900 });
  for (let i = 0; i < 10; i++) {
    const y = 160 + i * 42;
    const e = g.lb[i];
    const isNew = i === g.newIdx;
    if (isNew) {
      ctx.fillStyle = `rgba(255,210,63,${0.18 + 0.12 * Math.sin(g.clock * 6)})`;
      rr(ctx, 366, y - 4, 548, 40, 12); ctx.fill();
    }
    const col = isNew ? '#ffd23f' : i < 3 ? '#fff' : '#cfe0ff';
    text(ctx, String(i + 1) + '.', 420, y + 28, { size: 30, color: col, align: 'right', weight: 900 });
    text(ctx, e ? e.i : '---', 470, y + 28, { size: 30, color: e ? col : 'rgba(255,255,255,0.3)', align: 'left', weight: 900 });
    text(ctx, e ? String(e.s) : '-', 900, y + 28, { size: 30, color: e ? col : 'rgba(255,255,255,0.3)', align: 'right', weight: 900 });
  }
  if (!g.attract) text(ctx, 'YOUR SCORE  ' + g.score, 90, 672, { size: 30, align: 'left', color: '#fff', stroke: 'rgba(5,15,50,0.8)', sw: 6, weight: 900 });
}

function drawAttractBanner(ctx, g) {
  const p = 0.5 + 0.5 * Math.sin(g.clock * 4);
  ctx.fillStyle = 'rgba(4,12,40,0.7)';
  rr(ctx, 250, 628, 780, 84, 24); ctx.fill();
  ctx.strokeStyle = `rgba(255,210,63,${0.5 + p * 0.5})`; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, 'TAP ANYWHERE TO PLAY', 640, 686, { size: 50, color: '#ffd23f', weight: 900 });
  text(ctx, 'DEMO', 640, 160, { size: 36, color: 'rgba(255,255,255,0.75)', weight: 900 });
}

// ------------------------------------------------------------ main entry
export function draw(ctx, g, sfx) {
  const t = g.clock;
  ctx.save();
  if (g.shake > 0) ctx.translate((Math.random() - 0.5) * 2 * g.shake, (Math.random() - 0.5) * 2 * g.shake);
  drawSky(ctx, t);
  drawCourt(ctx);
  drawNet(ctx);
  // shuttle ground shadow
  const s = g.shuttle;
  if (s && g.state !== 'title') {
    const h = clamp((GROUND - s.y) / 400, 0, 1);
    ctx.fillStyle = `rgba(5,15,50,${0.35 - h * 0.2})`;
    ctx.beginPath(); ctx.ellipse(s.x, GROUND + 2, 16 - h * 6, 4, 0, 0, 7); ctx.fill();
  }
  const inGame = g.state === 'play' || g.state === 'over' || g.state === 'countdown';
  drawAvatar(ctx, g.player, PL, 'player', t, inGame && !g.attract ? 'YOU' : null);
  drawAvatar(ctx, g.cpu, CP, 'cpu', t, inGame ? 'CPU' : null);
  drawTrail(ctx, g);
  drawRing(ctx, g);
  if (s && g.state !== 'title' && g.state !== 'countdown') {
    const col = g.flight ? SHOTS[g.flight.type].color : '#ffffff';
    drawShuttle(ctx, s, col);
  }
  drawParts(ctx, g);
  drawNearClouds(ctx, t);
  drawPops(ctx, g);
  ctx.restore();

  if (g.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${g.flash})`; ctx.fillRect(0, 0, W, H); }

  if (g.state === 'play' || g.state === 'over' || g.state === 'countdown') drawHud(ctx, g);
  if (g.state === 'title') drawTitle(ctx, g);
  if (g.state === 'countdown') drawCountdown(ctx, g);
  if (g.state === 'over') drawOver(ctx, g);
  if (g.state === 'entry') drawEntry(ctx, g);
  if (g.state === 'board') drawBoard(ctx, g);
  drawButtons(ctx, g, sfx);
  if (g.attract && g.state === 'play') drawAttractBanner(ctx, g);
  if (g.attract && g.state === 'board') drawAttractBanner(ctx, g);
  if (g.state === 'play' && g.combo === 0 && g.roundT < 6 && !g.attract) {
    text(ctx, 'Swing when the ring reaches the dot!', 640, 250, { size: 34, color: '#fff', stroke: 'rgba(5,15,50,0.8)', sw: 7, weight: 800 });
  }
  if (g.toast) {
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    rr(ctx, 320, 560, 640, 56, 14); ctx.fill();
    text(ctx, g.toast.text, 640, 596, { size: 26, weight: 700 });
  }
}

export { BEST_REPLY };
