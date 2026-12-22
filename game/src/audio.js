// audio.js — procedural WebAudio: engine hum, gate chimes, item jingles.
// Created lazily on first user gesture; silent (and harmless) headless.
let ctx = null, engine = null, engineGain = null, muted = false;

export function setMuted(m) {
  muted = m;
  if (engineGain) engineGain.gain.value = m ? 0 : 0.035;
}
export function ensureAudio() {
  if (ctx || typeof AudioContext === 'undefined') return;
  try {
    ctx = new AudioContext();
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 70;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520;
    engineGain = ctx.createGain(); engineGain.gain.value = muted ? 0 : 0.035;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  } catch { ctx = null; }
}
export function engineSpeed(pct, boosting) {
  if (!ctx || !engine) return;
  engine.frequency.setTargetAtTime(65 + pct * 165 + (boosting ? 45 : 0), ctx.currentTime, 0.08);
}
function tone(freq, t0, dur, type = 'sine', vol = 0.16, slide = 0) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, ctx.currentTime + t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + t0 + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime + t0);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t0 + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + t0); o.stop(ctx.currentTime + t0 + dur + 0.02);
}
const JINGLES = {
  count: () => tone(440, 0, 0.16, 'square', 0.10),
  go: () => { tone(880, 0, 0.4, 'square', 0.14); tone(1320, 0.05, 0.4, 'sine', 0.12); },
  gate: () => { tone(1046, 0, 0.18, 'sine', 0.16); tone(1568, 0.07, 0.24, 'sine', 0.16); },
  prismboost: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.07, 0.32, 'triangle', 0.17)),
  driftboost: () => tone(392, 0, 0.3, 'sawtooth', 0.10, 520),
  boost: () => tone(523, 0, 0.34, 'sawtooth', 0.10, 660),
  pad: () => tone(784, 0, 0.2, 'sine', 0.10, 420),
  item: () => { tone(988, 0, 0.12, 'triangle', 0.15); tone(1318, 0.09, 0.2, 'triangle', 0.15); },
  comet: () => tone(1400, 0, 0.4, 'sine', 0.12, -950),
  drop: () => tone(300, 0, 0.22, 'sine', 0.12, -140),
  shield: () => tone(659, 0, 0.3, 'triangle', 0.14),
  shieldblock: () => tone(1175, 0, 0.25, 'square', 0.10),
  star: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.06, 0.26, 'triangle', 0.15)),
  spin: () => tone(700, 0, 0.55, 'sawtooth', 0.12, -520),
  hit: () => tone(220, 0, 0.25, 'square', 0.12, -90),
  bump: () => tone(140, 0, 0.14, 'square', 0.12),
  miss: () => tone(330, 0, 0.2, 'sine', 0.09, -80),
  overtake: () => { tone(784, 0, 0.14, 'triangle', 0.13); tone(1046, 0.08, 0.2, 'triangle', 0.13); },
  lap: () => [659, 784, 1046].forEach((f, i) => tone(f, i * 0.09, 0.3, 'triangle', 0.15)),
  finish: () => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.13, 0.42, 'triangle', 0.17)),
};
export function playEvent(ev) { if (ctx && JINGLES[ev]) JINGLES[ev](); }
