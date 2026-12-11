// Bootstrap: canvas scaling, input wiring, main loop.
import { Game, W, H } from './game.js';
import { Sfx } from './audio.js';
import { draw } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sfx = new Sfx();
const params = new URLSearchParams(location.search);
const seed = params.has('seed') ? Number(params.get('seed')) : undefined;
const game = new Game(sfx, { seed });

let scale = 1;
function resize() {
  const vw = window.innerWidth, vh = window.innerHeight;
  scale = Math.min(vw / W, vh / H);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = Math.floor(W * scale) + 'px';
  canvas.style.height = Math.floor(H * scale) + 'px';
  canvas.width = Math.floor(W * scale * dpr);
  canvas.height = Math.floor(H * scale * dpr);
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function toggleFullscreen() {
  const el = document.documentElement;
  if (document.fullscreenElement) document.exitFullscreen?.();
  else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el).catch?.(() => {});
}

function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sfx.ensure();
  const p = toGame(e);
  if (game.touch()) return;
  const hit = game.buttons().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) {
    if (hit.id === 'fs') { game.pressedUntil.fs = game.clock + 0.14; toggleFullscreen(); }
    else if (hit.id === 'mute') { game.pressedUntil.mute = game.clock + 0.14; sfx.setMuted(!sfx.muted); sfx.click(); }
    else game.activate(hit.id);
  } else {
    game.tapBackground(p.x, p.y);
  }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  sfx.ensure();
  if (e.ctrlKey && e.altKey && e.shiftKey && (e.code === 'KeyX')) {
    e.preventDefault();
    game.staffComboPressed();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'm' || e.key === 'M') { sfx.setMuted(!sfx.muted); game.touch(); return; }
  if (e.key === 'f' || e.key === 'F') { toggleFullscreen(); return; }
  if (game.onKey(e)) {
    if (e.key === ' ' || e.key.startsWith('Arrow') || e.key === 'Backspace') e.preventDefault();
  }
});

let last = performance.now();
function frame(now) {
  const dt = (now - last) / 1000;
  last = now;
  game.update(dt);
  draw(ctx, game, sfx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Read-only debug/test hook (used by tools/smoke.py). Not needed for play.
window.__shuttle = () => game.snapshot();
