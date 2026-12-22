// shots.js — staged scenes for screenshots (?shot=cover|grid|gate|finish).
// Each is a real render of the game's own state machine, posed mid-action.
import { TRACK_LEN, MAX_SPEED } from './logic.js';

function place(s, z, x, speedPct) {
  s.player.z = z; s.player.x = x; s.player.speed = MAX_SPEED * speedPct;
}
function rivals(s, offsets) {
  // offsets: [zAhead, x] per AI in RACERS order (VESPERA first)
  s.racers.forEach((r, i) => {
    if (i === 0) return;
    const [dz, x] = offsets[i - 1];
    r.z = s.player.z + dz; r.x = x; r.speed = MAX_SPEED * 0.9;
  });
}

export function applyShot(s, name) {
  if (name === 'grid') {
    s.phase = 'countdown'; s.countT = 2.4; s.time = 0;
    place(s, 0, 0, 0);
    rivals(s, [[3100, -0.45], [2760, 0.45], [2420, -0.45], [2080, 0.45],
               [1740, -0.45], [1400, 0.45], [1060, -0.45]]);
    s.banner = ''; s.bannerT = 0;
  } else if (name === 'gate') {
    s.phase = 'race'; s.time = 74.6; s.lapStart = 38;
    // just threaded a gate on the lakeside straight, prism boost firing
    place(s, TRACK_LEN + 14 * 200 + 260, -0.05, 1.24);
    rivals(s, [[2450, 0.4], [1350, -0.5], [-900, 0.55], [-2100, -0.4],
               [-3400, 0.2], [-4800, -0.55], [-6200, 0.45]]);
    s.player.boost = 2.4; s.player.item = 'shield';
    s.prism = 12; s.gateStreak = 4; s.gatesHit = 9; s.gatesSeen = 10;
    s.bestLap = 36.4;
    s.comets.push({ z: s.player.z + 1750, x: 0.3, owner: 0, target: 1, life: 4 });
    s.slicks.push({ z: s.player.z + 1900, x: -0.35, owner: 2, life: 20 });
    s.banner = 'PRISM BOOST! FULL SUN POWER!'; s.bannerT = 2.4;
  } else if (name === 'finish') {
    s.phase = 'finished'; s.time = 112.4;
    place(s, 3 * TRACK_LEN + 900, 0.1, 0.72);
    rivals(s, [[-2600, -0.4], [-4300, 0.5], [-6100, -0.2], [-8200, 0.45],
               [-10500, -0.5], [-12900, 0.3], [-15400, -0.35]]);
    s.player.finishedAt = 112.4;
    s.racers[1].finishedAt = 114.9; s.racers[2].finishedAt = 117.2;
    s.lapTimes = [38.9, 36.8, 36.7]; s.bestLap = 36.7;
    s.gatesHit = 41; s.gatesSeen = 48; s.gateStreak = 6; s.prism = 64;
    s.topSpeedKmh = 184; s.banner = ''; s.bannerT = 0;
  } else { // cover — mid-race action, lap 2, hunting VESPERA through a gate
    s.phase = 'race'; s.time = 51.8; s.lapStart = 15.2;
    place(s, TRACK_LEN + 50 * 200 + 60, 0.18, 1.08);
    rivals(s, [[2150, -0.42], [1080, 0.48], [-750, -0.55], [-1900, 0.4],
               [-3200, -0.25], [-4600, 0.55], [-6000, -0.45]]);
    s.player.item = 'comet'; s.player.boost = 0.9;
    s.prism = 78; s.gateStreak = 3; s.gatesHit = 14; s.gatesSeen = 16;
    s.bestLap = 36.6; s.drifting = true; s.drift = 1.85; s.driftDir = 1;
    s.slicks.push({ z: s.player.z + 1900, x: 0.42, owner: 1, life: 20 });
    s.banner = 'SUN GATE THREADED ×3 — PRISM 78%'; s.bannerT = 2.4;
  }
  return s;
}
