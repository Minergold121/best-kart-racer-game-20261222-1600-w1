// logic.js — PRISM PEAK GP race simulation (no DOM, headless-testable).
// Original mechanic: SUN GATE THREADING. Glowing gates stand on the track;
// driving through a gate's sun-disc window charges your PRISM meter, and a
// full meter fires a Prism Boost. Drifting (Shift + steer) also charges it.
// Rival: VESPERA, the Dusk Champion, leads a field of seven AI karts.

export const SEG_LEN = 200;
export const N_SEG = 260;
export const TRACK_LEN = SEG_LEN * N_SEG;
export const ROAD_W = 2100;
export const LAPS = 3;
export const MAX_SPEED = 1480;

export const RACERS = [
  { name: 'YOU',     color: '#ffcf3f', suit: '#1d7fe0', skill: 1.00 },
  { name: 'VESPERA', color: '#7b3ff2', suit: '#2b1055', skill: 1.015 },
  { name: 'MARIGOLD',color: '#ff8a2a', suit: '#b83a1e', skill: 0.99 },
  { name: 'PIP',     color: '#2fd67a', suit: '#0d6e4f', skill: 0.975 },
  { name: 'SOLENE',  color: '#ff5d8f', suit: '#8f1d4e', skill: 0.985 },
  { name: 'BRAMBLE', color: '#3fb6ff', suit: '#144a7a', skill: 0.965 },
  { name: 'TANSY',   color: '#ffe45e', suit: '#7a5b00', skill: 0.955 },
  { name: 'ORLO',    color: '#ff4b4b', suit: '#6e1414', skill: 0.945 },
];

export const ITEMS = {
  sunburst: { label: 'SUNBURST', icon: '', blurb: 'instant boost' },
  comet:    { label: 'COMET',    icon: '★', blurb: 'homes on the kart ahead' },
  honey:    { label: 'HONEY SLICK', icon: '●', blurb: 'dropped behind you' },
  shield:   { label: 'PRISM SHIELD', icon: '◆', blurb: 'blocks one hit' },
  starfruit:{ label: 'STARFRUIT', icon: '★', blurb: 'invincible + fast' },
};

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function fmtTime(s) {
  if (!isFinite(s) || s < 0) return '--:--.-';
  const m = Math.floor(s / 60), sec = s - m * 60;
  return `${m}:${sec < 10 ? '0' : ''}${sec.toFixed(1)}`;
}

// ---- track -------------------------------------------------------------
// Curve control points around the loop (cosine-interpolated, so the loop
// closes smoothly); hills are summed sines, periodic by construction.
const CURVE_PTS = [0, 0, 1.6, 2.6, 1.2, -1.4, -2.8, -1.6, 0.4, 2.2, 3.0, 1.4,
  -0.8, -2.4, -3.0, -1.2, 0.8, 2.0, 0.6, -1.8, -2.6, -0.6, 0, 0, 0, 0];
export function buildTrack() {
  const segs = [];
  for (let i = 0; i < N_SEG; i++) {
    const f = (i / N_SEG) * CURVE_PTS.length;
    const i0 = Math.floor(f) % CURVE_PTS.length;
    const i1 = (i0 + 1) % CURVE_PTS.length;
    const t = f - Math.floor(f);
    const curve = lerp(CURVE_PTS[i0], CURVE_PTS[i1], 0.5 - 0.5 * Math.cos(t * Math.PI));
    const a = (i / N_SEG) * Math.PI * 2;
    const y = 950 * Math.sin(a * 3 + 0.6) + 520 * Math.sin(a * 7 + 1.7) + 240 * Math.sin(a * 13);
    const rnd = mulberry(1234 + i * 77);
    segs.push({
      index: i, curve, y,
      decoL: rnd(), decoR: rnd(), decoKind: Math.floor(rnd() * 4),
      gate: null, boxes: [], pad: false,
    });
  }
  // Sun Gates every 16 segments, window centre wandering across the road.
  for (let i = 14, k = 0; i < N_SEG; i += 16, k++) {
    segs[i].gate = { x: [0, -0.45, 0.45, -0.2, 0.25, 0, 0.5, -0.5][k % 8], id: k };
  }
  // Item boxes in rows of three, boost pads on corner exits.
  for (let i = 30; i < N_SEG; i += 34) {
    segs[i].boxes = [-0.55, 0, 0.55].map((x) => ({ x, taken: 0 }));
  }
  for (const i of [52, 96, 140, 184, 228]) segs[i].pad = true;
  return segs;
}
export const segAt = (segs, z) => segs[Math.floor(((z % TRACK_LEN) + TRACK_LEN) % TRACK_LEN / SEG_LEN) % N_SEG];

// ---- state -------------------------------------------------------------
export function newGame(seed = 20261222) {
  const segs = buildTrack();
  const racers = RACERS.map((r, i) => ({
    ...r, id: i, isPlayer: i === 0,
    z: i === 0 ? 0 : 720 + (7 - i) * 340,      // grid: player at the back
    x: i === 0 ? 0 : (i % 2 ? -0.45 : 0.45),
    speed: 0, spin: 0, shield: 0, star: 0, boost: 0,
    item: null, finishedAt: null, wob: i * 1.7, aiItemT: 6 + i * 3,
  }));
  return {
    segs, racers, player: racers[0], rng: mulberry(seed),
    phase: 'menu',           // menu | countdown | race | finished
    countT: 0, time: 0, lapStart: 0, lapTimes: [], bestLap: Infinity,
    prism: 0, gateStreak: 0, gatesHit: 0, gatesSeen: 0,
    drift: 0, drifting: false, driftDir: 0,
    banner: '', bannerT: 0, events: [], slicks: [], comets: [],
    shake: 0, paused: false, muted: false, message: '',
    lastGateSeg: -1, lastBoxSeg: -1, position: 8, topSpeedKmh: 0,
  };
}

export function rankings(s) {
  return [...s.racers].sort((a, b) =>
    (b.finishedAt !== null) - (a.finishedAt !== null) ||
    (a.finishedAt ?? 1e9) - (b.finishedAt ?? 1e9) || b.z - a.z);
}
export const lapOf = (r) => clamp(Math.floor(r.z / TRACK_LEN) + 1, 1, LAPS);
const say = (s, text, ev) => { s.banner = text; s.bannerT = 2.4; if (ev) s.events.push(ev); };

export function startRace(s) {
  const fresh = newGame(20261222);
  Object.assign(s, fresh, { phase: 'countdown', countT: 3.6, muted: s.muted });
  s.events.push('count');
}

function grantItem(s, r) {
  const pos = rankings(s).indexOf(r) + 1;
  const pool = pos <= 2 ? ['honey', 'shield', 'sunburst', 'comet']
    : pos <= 5 ? ['comet', 'sunburst', 'shield', 'honey', 'starfruit']
    : ['starfruit', 'sunburst', 'comet', 'sunburst'];
  r.item = pool[Math.floor(s.rng() * pool.length)];
  if (r.isPlayer) { say(s, `${ITEMS[r.item].icon} ${ITEMS[r.item].label} — SPACE to use`, 'item'); }
}

export function useItem(s, r) {
  if (!r.item || r.spin > 0) return;
  const kind = r.item; r.item = null;
  if (kind === 'sunburst') { r.boost = Math.max(r.boost, 1.8); if (r.isPlayer) say(s, 'SUNBURST!', 'boost'); }
  if (kind === 'starfruit') { r.star = 5; r.boost = Math.max(r.boost, 5); if (r.isPlayer) say(s, 'STARFRUIT — UNTOUCHABLE!', 'star'); }
  if (kind === 'shield') { r.shield = 12; if (r.isPlayer) say(s, 'PRISM SHIELD UP', 'shield'); }
  if (kind === 'honey') {
    s.slicks.push({ z: r.z - 280, x: r.x, owner: r.id, life: 25 });
    if (r.isPlayer) say(s, 'HONEY SLICK DROPPED', 'drop');
  }
  if (kind === 'comet') {
    const ahead = rankings(s).filter((o) => o !== r && o.z > r.z && !o.finishedAt)
      .sort((a, b) => a.z - b.z)[0];
    s.comets.push({ z: r.z + 320, x: r.x, owner: r.id, target: ahead ? ahead.id : -1, life: 6 });
    if (r.isPlayer) say(s, ahead ? `COMET AWAY — hunting ${ahead.name}!` : 'COMET AWAY!', 'comet');
  }
}

function hitRacer(s, r, cause) {
  if (r.star > 0 || r.finishedAt) return;
  if (r.shield > 0) {
    r.shield = 0;
    if (r.isPlayer) say(s, 'SHIELD ATE THE HIT!', 'shieldblock');
    return;
  }
  r.spin = 1.6; r.speed *= 0.25;
  if (r.isPlayer) { say(s, cause === 'honey' ? 'HONEY! YOU SPUN OUT' : 'COMET HIT! YOU SPUN OUT', 'spin'); s.shake = 0.7; }
  else if (cause === 'comet') say(s, `${r.name} SPUN OUT!`, 'hit');
}

// ---- one simulation step ----------------------------------------------
export function step(s, input, dt) {
  if (s.paused) return;
  s.bannerT = Math.max(0, s.bannerT - dt);
  if (s.phase === 'countdown') {
    const before = Math.ceil(s.countT);
    s.countT -= dt;
    if (Math.ceil(s.countT) !== before && s.countT > 0) s.events.push('count');
    if (s.countT <= 0) { s.phase = 'race'; s.lapStart = 0; say(s, 'GO! Thread the Sun Gates!', 'go'); }
    return;
  }
  if (s.phase !== 'race' && s.phase !== 'finished') return;
  s.time += dt;
  const p = s.player;

  // --- player driving
  const seg = segAt(s.segs, p.z);
  const speedPct = p.speed / MAX_SPEED;
  const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const wantDrift = input.drift && steer !== 0 && speedPct > 0.45 && p.spin <= 0;
  if (wantDrift && !s.drifting) { s.drifting = true; s.driftDir = steer; s.drift = 0; }
  if (s.drifting) {
    if (!input.drift || speedPct < 0.3) {
      // release: convert drift charge into boost + prism
      if (s.drift > 0.35) {
        p.boost = Math.max(p.boost, 0.7 + s.drift * 0.9);
        s.prism = clamp(s.prism + s.drift * 14, 0, 100);
        say(s, s.drift > 1.6 ? 'PRISM DRIFT — MAX BOOST!' : 'DRIFT BOOST!', 'driftboost');
      }
      s.drifting = false; s.drift = 0;
    } else {
      s.drift += dt;
      p.x += s.driftDir * dt * 1.55;
    }
  }
  if (!s.drifting) p.x += steer * dt * (1.15 + speedPct * 1.5);
  p.x -= seg.curve * speedPct * dt * 0.62;          // centrifugal push
  p.x = clamp(p.x, -2.3, 2.3);
  const offroad = Math.abs(p.x) > 1.05;
  let cap = MAX_SPEED * (offroad ? 0.42 : 1);
  if (p.boost > 0) cap = MAX_SPEED * 1.24;
  if (p.spin > 0) { p.spin -= dt; cap = MAX_SPEED * 0.18; }
  if (input.up && p.speed < cap) p.speed += (p.boost > 0 ? 1250 : 800) * dt;
  else if (!input.up) p.speed -= 340 * dt;
  if (input.down) p.speed -= 1650 * dt;
  if (p.speed > cap) p.speed = Math.max(cap, p.speed - 2400 * dt);
  p.speed = clamp(p.speed, 0, MAX_SPEED * 1.45);
  if (offroad && speedPct > 0.3) s.shake = Math.max(s.shake, 0.25);
  s.shake = Math.max(0, s.shake - dt * 1.6);
  const prevZ = p.z;
  p.z += p.speed * dt;
  s.topSpeedKmh = Math.max(s.topSpeedKmh, Math.round(p.speed / MAX_SPEED * 148));
  if (input.item) useItem(s, p);

  // --- Sun Gates / item boxes / boost pads crossed this step
  const crossed = [];
  for (let z = Math.floor(prevZ / SEG_LEN) * SEG_LEN + SEG_LEN; z <= p.z; z += SEG_LEN) crossed.push(z);
  for (const z of crossed) {
    const sg = segAt(s.segs, z);
    if (sg.gate && sg.index !== s.lastGateSeg) {
      s.lastGateSeg = sg.index; s.gatesSeen++;
      if (Math.abs(p.x - sg.gate.x) < 0.48) {
        s.gatesHit++; s.gateStreak++;
        s.prism = clamp(s.prism + 14, 0, 100);
        say(s, `SUN GATE THREADED ×${s.gateStreak} — PRISM ${Math.round(s.prism)}%`, 'gate');
        if (s.prism >= 100) {
          s.prism = 0; p.boost = Math.max(p.boost, 2.4);
          say(s, 'PRISM BOOST! FULL SUN POWER!', 'prismboost');
        }
      } else if (s.gateStreak >= 2) { say(s, 'Gate missed — streak lost', 'miss'); s.gateStreak = 0; }
      else s.gateStreak = 0;
    }
    if (sg.boxes.length && sg.index !== s.lastBoxSeg) {
      for (const b of sg.boxes) {
        if (b.taken <= 0 && Math.abs(p.x - b.x) < 0.42 && !p.item) {
          b.taken = 6; s.lastBoxSeg = sg.index; grantItem(s, p);
        }
      }
    }
    if (sg.pad && Math.abs(p.x) < 0.85) { p.boost = Math.max(p.boost, 1.1); s.events.push('pad'); }
  }
  for (const sg of s.segs) for (const b of sg.boxes) b.taken = Math.max(0, b.taken - dt);

  // --- laps / finish (player)
  if (Math.floor(prevZ / TRACK_LEN) < Math.floor(p.z / TRACK_LEN)) {
    const lapT = s.time - s.lapStart; s.lapStart = s.time;
    if (p.z >= TRACK_LEN) { s.lapTimes.push(lapT); s.bestLap = Math.min(s.bestLap, lapT); }
    if (p.z >= LAPS * TRACK_LEN && !p.finishedAt) {
      p.finishedAt = s.time; s.phase = 'finished';
      say(s, 'FINISH!', 'finish');
    } else if (p.z < LAPS * TRACK_LEN) {
      say(s, p.z >= (LAPS - 1) * TRACK_LEN ? 'FINAL LAP!' : `LAP ${lapOf(p)} / ${LAPS}`, 'lap');
    }
  }

  // --- AI racers
  for (const r of s.racers) {
    if (r.isPlayer) continue;
    const rseg = segAt(s.segs, r.z);
    const rubber = clamp(1 + (p.z - r.z) / 9000, 0.90, 1.12);
    let target = MAX_SPEED * 1.0 * r.skill * rubber;
    target *= 1 - Math.min(0.22, Math.abs(rseg.curve) * 0.055);
    if (r.boost > 0) target = MAX_SPEED * 1.25;
    if (r.spin > 0) { r.spin -= dt; target = MAX_SPEED * 0.15; }
    r.speed += clamp(target - r.speed, -1050 * dt, 540 * dt);
    r.z += r.speed * dt;
    const line = Math.sin(r.z / 900 + r.wob) * 0.55 - rseg.curve * 0.10;
    r.x += clamp(line - r.x, -dt * 0.9, dt * 0.9);
    if (!r.finishedAt && r.z >= LAPS * TRACK_LEN) r.finishedAt = s.time;
    // AI picks up / uses items so the field feels alive
    r.aiItemT -= dt;
    if (r.aiItemT <= 0) {
      r.aiItemT = 9 + s.rng() * 10;
      if (!r.item && s.rng() < 0.75) grantItem(s, r);
      else if (r.item) useItem(s, r);
    }
    // bump with the player
    if (Math.abs(r.z - p.z) < 190 && Math.abs(r.x - p.x) < 0.34 && p.star <= 0 && r.spin <= 0) {
      if (p.speed > r.speed) { p.speed = r.speed * 0.92; s.shake = Math.max(s.shake, 0.35); s.events.push('bump'); }
      p.x += (p.x < r.x ? -1 : 1) * dt * 1.4;
    } else if (Math.abs(r.z - p.z) < 190 && Math.abs(r.x - p.x) < 0.34 && p.star > 0 && r.spin <= 0) {
      hitRacer(s, r, 'star');
    }
  }
  for (const r of s.racers) {
    r.boost = Math.max(0, r.boost - dt);
    r.shield = Math.max(0, r.shield - dt);
    r.star = Math.max(0, r.star - dt);
  }

  // --- slicks & comets
  for (const sl of s.slicks) {
    sl.life -= dt;
    for (const r of s.racers) {
      if (r.id !== sl.owner && Math.abs(r.z - sl.z) < 150 && Math.abs(r.x - sl.x) < 0.34 && r.spin <= 0) {
        hitRacer(s, r, 'honey'); sl.life = 0;
      }
    }
  }
  s.slicks = s.slicks.filter((sl) => sl.life > 0);
  for (const c of s.comets) {
    c.life -= dt; c.z += MAX_SPEED * 1.55 * dt;
    const t = s.racers[c.target];
    if (t) c.x += clamp(t.x - c.x, -dt * 2.2, dt * 2.2);
    for (const r of s.racers) {
      if (r.id !== c.owner && Math.abs(r.z - c.z) < 170 && Math.abs(r.x - c.x) < 0.4 && r.spin <= 0) {
        hitRacer(s, r, 'comet'); c.life = 0;
      }
    }
    if (c.z > Math.max(...s.racers.map((r) => r.z)) + 2600) c.life = 0;
  }
  s.comets = s.comets.filter((c) => c.life > 0);

  const pos = rankings(s).indexOf(p) + 1;
  if (pos < s.position && s.phase === 'race' && s.time > 4) s.events.push('overtake');
  s.position = pos;
}

// Headless autopilot playtest: steer for gates/boxes, hold the throttle,
// use items, drift on curves. Returns the finished state for assertions.
export function runAutopilot(maxSeconds = 420) {
  const s = newGame();
  startRace(s);
  const dt = 1 / 30;
  let itemT = 0;
  for (let t = 0; t < maxSeconds && s.phase !== 'finished'; t += dt) {
    const p = s.player;
    // aim at the next gate window, else the racing line
    let targetX = -segAt(s.segs, p.z + 500).curve * 0.16;
    for (let d = 200; d < 3400; d += SEG_LEN) {
      const sg = segAt(s.segs, p.z + d);
      if (sg.gate) { targetX = sg.gate.x; break; }
    }
    itemT -= dt;
    const useIt = !!p.item && itemT <= 0;
    if (useIt) itemT = 5;
    step(s, {
      up: true, down: false,
      left: p.x > targetX + 0.06, right: p.x < targetX - 0.06,
      drift: Math.abs(segAt(s.segs, p.z).curve) > 2.1 && Math.abs(p.x - targetX) > 0.25,
      item: useIt,
    }, dt);
  }
  return s;
}
