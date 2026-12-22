// main.js — input, game loop, shot staging for PRISM PEAK GP.
import { newGame, startRace, step, MAX_SPEED } from './logic.js';
import { draw, W, H } from './render.js';
import { applyShot } from './shots.js';
import { ensureAudio, playEvent, engineSpeed, setMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const s = newGame();
const input = { up: false, down: false, left: false, right: false, drift: false, item: false };
let itemQueued = false;

const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShot(s, shot);

const KEYS = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'drift', ShiftRight: 'drift',
};
addEventListener('keydown', (e) => {
  ensureAudio();
  if (KEYS[e.code]) { input[KEYS[e.code]] = true; e.preventDefault(); }
  if (e.code === 'Space') { itemQueued = true; e.preventDefault(); }
  if (e.code === 'Enter' && (s.phase === 'menu' || s.phase === 'finished')) startRace(s);
  if (e.code === 'KeyR' && s.phase !== 'menu') startRace(s);
  if (e.code === 'KeyP' && (s.phase === 'race' || s.phase === 'countdown')) s.paused = !s.paused;
  if (e.code === 'KeyM') { s.muted = !s.muted; setMuted(s.muted); }
});
addEventListener('keyup', (e) => { if (KEYS[e.code]) input[KEYS[e.code]] = false; });

// mouse / touch: click to start, hold left/right thirds to steer, tap centre for item
let pointerSteer = 0;
canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  const r = canvas.getBoundingClientRect();
  const fx = (e.clientX - r.left) / r.width;
  if (s.phase === 'menu' || s.phase === 'finished') { startRace(s); return; }
  if (fx < 0.36) pointerSteer = -1;
  else if (fx > 0.64) pointerSteer = 1;
  else itemQueued = true;
  input.up = true;
});
addEventListener('pointerup', () => { pointerSteer = 0; if (!keysHeld()) input.up = false; });
function keysHeld() { return false; }

let last = performance.now(), statusT = 0;
function frame(nowMs) {
  const now = nowMs / 1000;
  let dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot) {
    // fixed substeps keep collisions/gates stable at any refresh rate
    const steps = Math.max(1, Math.round(dt / (1 / 120)));
    const sub = dt / steps;
    for (let i = 0; i < steps; i++) {
      step(s, {
        ...input,
        left: input.left || pointerSteer < 0,
        right: input.right || pointerSteer > 0,
        item: itemQueued,
      }, sub);
      itemQueued = false;
    }
    for (const ev of s.events.splice(0)) playEvent(ev);
    engineSpeed(s.player.speed / MAX_SPEED, s.player.boost > 0);
    statusT -= dt;
    if (statusT <= 0) {
      statusT = 1;
      status.textContent = s.phase === 'menu'
        ? 'PRISM PEAK GP. Press Enter to race VESPERA over three laps.'
        : `Position ${s.position} of 8, lap time ${s.time.toFixed(0)} seconds, prism ${Math.round(s.prism)} percent.`;
    }
  }
  draw(ctx, s, shot ? 12.34 : now);
  requestAnimationFrame(frame);
}
draw(ctx, s, 12.34);           // first paint synchronously (screenshot-safe)
requestAnimationFrame(frame);
window.__prismPeak = s;        // handy for local playtests
