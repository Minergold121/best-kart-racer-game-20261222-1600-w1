// render.js — PRISM PEAK GP pseudo-3D canvas renderer (1280x720).
// Bright dawn coast: turquoise sea, sunflowers, balloons, grandstands.
import { SEG_LEN, N_SEG, TRACK_LEN, ROAD_W, LAPS, MAX_SPEED, ITEMS, segAt, rankings, lapOf, clamp, lerp, fmtTime } from './logic.js';

export const W = 1280, H = 720;
const CAM_H = 1080, CAM_DEPTH = 0.84, PLAYER_Z = CAM_H * CAM_DEPTH, DRAW = 150;
const FONT = '"Trebuchet MS","Segoe UI",system-ui,sans-serif';

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}
function rr(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}
function text(ctx, str, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function outlined(ctx, str, x, y, size, fill, align = 'center') {
  ctx.font = `900 ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(4, size / 7); ctx.strokeStyle = 'rgba(38,24,80,0.85)';
  ctx.strokeText(str, x, y); ctx.fillStyle = fill; ctx.fillText(str, x, y);
}

function project(p, camX, camY, camZ) {
  const cz = p.z - camZ;
  p.scale = CAM_DEPTH / Math.max(1, cz);
  p.sx = W / 2 + (p.scale * (p.x - camX) * W) / 2;
  p.sy = H / 2 - (p.scale * (p.y - camY) * H) / 2;
  p.sw = (p.scale * ROAD_W * W) / 2;
}

// ---- scenery sprites ----------------------------------------------------
function tree(ctx, x, y, s, kind, t) {
  ctx.fillStyle = 'rgba(60,40,20,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y, s * 0.42, s * 0.10, 0, 0, 7); ctx.fill();
  if (kind === 0) {           // round leafy tree
    ctx.fillStyle = '#7a4a21'; ctx.fillRect(x - s * 0.05, y - s * 0.55, s * 0.1, s * 0.55);
    for (const [dx, dy, r, c] of [[0, -0.95, 0.52, '#2fae4e'], [-0.34, -0.72, 0.36, '#43c75f'], [0.34, -0.72, 0.36, '#37b856'], [0, -0.66, 0.4, '#55d672']]) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#ff5d8f';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x + Math.sin(i * 2.4 + t) * s * 0.34, y - s * (0.72 + (i % 3) * 0.16), s * 0.05, 0, 7); ctx.fill(); }
  } else if (kind === 1) {    // palm
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = Math.max(2, s * 0.07);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + s * 0.12, y - s * 0.6, x + s * 0.3, y - s * 1.05); ctx.stroke();
    ctx.strokeStyle = '#1fae62'; ctx.lineWidth = Math.max(2, s * 0.06);
    for (let i = 0; i < 6; i++) {
      const a = -0.4 - i * 0.5;
      ctx.beginPath(); ctx.moveTo(x + s * 0.3, y - s * 1.05);
      ctx.quadraticCurveTo(x + s * 0.3 + Math.cos(a) * s * 0.55, y - s * 1.05 + Math.sin(a) * s * 0.4 - s * 0.18,
        x + s * 0.3 + Math.cos(a) * s * 0.8, y - s * 1.05 + Math.sin(a) * s * 0.55 + s * 0.22);
      ctx.stroke();
    }
  } else if (kind === 2) {    // sunflower cluster
    for (let i = -1; i <= 1; i++) {
      const fx = x + i * s * 0.34, fy = y - s * (0.62 + (i === 0 ? 0.22 : 0));
      ctx.strokeStyle = '#2e8f47'; ctx.lineWidth = Math.max(2, s * 0.045);
      ctx.beginPath(); ctx.moveTo(fx, y); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.fillStyle = '#ffc21c';
      for (let k = 0; k < 8; k++) {
        const a = k / 8 * Math.PI * 2;
        ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * s * 0.15, fy + Math.sin(a) * s * 0.15, s * 0.1, s * 0.055, a, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#6e4210'; ctx.beginPath(); ctx.arc(fx, fy, s * 0.11, 0, 7); ctx.fill();
    }
  } else {                    // prism crystal
    const cols = ['#ff5d8f', '#ffb02e', '#3fd6ff'];
    for (let i = 0; i < 3; i++) {
      const cx = x + (i - 1) * s * 0.26, hgt = s * (0.85 - Math.abs(i - 1) * 0.28);
      ctx.fillStyle = cols[i]; ctx.globalAlpha = 0.88;
      ctx.beginPath(); ctx.moveTo(cx - s * 0.15, y); ctx.lineTo(cx, y - hgt); ctx.lineTo(cx + s * 0.15, y); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}
function billboard(ctx, x, y, s, label, bg) {
  ctx.fillStyle = '#5b4632'; ctx.fillRect(x - s * 0.04, y - s * 0.62, s * 0.08, s * 0.62);
  rr(ctx, x - s * 0.72, y - s * 1.28, s * 1.44, s * 0.68, s * 0.08, bg, '#ffffff');
  if (s > 26) text(ctx, label, x, y - s * 0.94, Math.min(30, s * 0.34), '#ffffff', 'center', 900);
}
function grandstand(ctx, x, y, s) {
  const w = s * 4.6, h = s * 1.9;
  rr(ctx, x - w / 2, y - h, w, h, 6, '#fdf6e9', '#d9c9a8');
  const cols = ['#ff5d8f', '#ffb02e', '#3fd6ff', '#2fd67a', '#7b3ff2', '#ff4b4b'];
  for (let row = 0; row < 4; row++) for (let i = 0; i < 26; i++) {
    ctx.fillStyle = cols[(i * 7 + row * 3) % 6];
    ctx.beginPath(); ctx.arc(x - w / 2 + 14 + i * (w - 28) / 25, y - h + 22 + row * (h - 40) / 3.4, Math.max(2, s * 0.055), 0, 7); ctx.fill();
  }
  poly(ctx, x - w / 2 - 12, y - h, x + w / 2 + 12, y - h, x + w / 2 - 30, y - h - s * 0.42, x - w / 2 + 30, y - h - s * 0.42, '#ff8a2a');
  if (s > 40) text(ctx, 'PRISM PEAK', x, y - h - s * 0.2, Math.min(34, s * 0.3), '#ffffff', 'center', 900);
}

// ---- kart sprite (rear view) -------------------------------------------
export function drawKart(ctx, x, y, w, r, opts = {}) {
  const h = w * 0.72, tilt = opts.tilt || 0;
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  ctx.fillStyle = 'rgba(40,30,60,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.52, w * 0.10, 0, 0, 7); ctx.fill();
  if (opts.flames) {
    for (const sx of [-0.34, 0.34]) {
      const fl = w * (0.42 + 0.18 * Math.sin(opts.t * 40 + sx * 20));
      const g = ctx.createLinearGradient(0, -h * 0.16, 0, -h * 0.16 + fl);
      g.addColorStop(0, '#fff6b0'); g.addColorStop(0.4, '#ffb02e'); g.addColorStop(1, 'rgba(255,80,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(sx * w - w * 0.07, -h * 0.16); ctx.lineTo(sx * w + w * 0.07, -h * 0.16);
      ctx.lineTo(sx * w, -h * 0.16 + fl); ctx.closePath(); ctx.fill();
    }
  }
  // wheels
  for (const sx of [-0.44, 0.44]) {
    ctx.fillStyle = '#23202e'; rr(ctx, sx * w - w * 0.10, -h * 0.34, w * 0.20, h * 0.36, w * 0.06, '#23202e');
    ctx.fillStyle = '#cfd6e4'; ctx.beginPath(); ctx.arc(sx * w, -h * 0.16, w * 0.055, 0, 7); ctx.fill();
  }
  // body
  poly(ctx, -w * 0.40, -h * 0.10, w * 0.40, -h * 0.10, w * 0.30, -h * 0.46, -w * 0.30, -h * 0.46, r.color);
  poly(ctx, -w * 0.40, -h * 0.10, w * 0.40, -h * 0.10, w * 0.38, -h * 0.22, -w * 0.38, -h * 0.22, 'rgba(0,0,0,0.18)');
  // side pods + stripe
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-w * 0.035, -h * 0.46, w * 0.07, h * 0.34);
  // spoiler
  ctx.fillStyle = '#2b2440';
  ctx.fillRect(-w * 0.34, -h * 0.52, w * 0.055, h * 0.16); ctx.fillRect(w * 0.285, -h * 0.52, w * 0.055, h * 0.16);
  rr(ctx, -w * 0.44, -h * 0.60, w * 0.88, h * 0.10, w * 0.04, r.color);
  ctx.fillStyle = r.suit; ctx.fillRect(-w * 0.44, -h * 0.545, w * 0.88, h * 0.028);
  // driver: suit torso, arms, helmet
  rr(ctx, -w * 0.20, -h * 0.82, w * 0.40, h * 0.46, w * 0.07, '#2b2440');
  poly(ctx, -w * 0.16, -h * 0.40, w * 0.16, -h * 0.40, w * 0.11, -h * 0.80, -w * 0.11, -h * 0.80, r.suit);
  ctx.strokeStyle = r.suit; ctx.lineWidth = w * 0.062; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-w * 0.12, -h * 0.74); ctx.lineTo(-w * 0.23, -h * 0.55); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.12, -h * 0.74); ctx.lineTo(w * 0.23, -h * 0.55); ctx.stroke();
  ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(0, -h * 0.94, w * 0.135, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-w * 0.026, -h * 1.07, w * 0.052, h * 0.24);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-w * 0.05, -h * 1.0, w * 0.035, w * 0.06, -0.5, 0, 7); ctx.fill();
  // exhausts
  ctx.fillStyle = '#8d94a8';
  ctx.beginPath(); ctx.arc(-w * 0.20, -h * 0.16, w * 0.045, 0, 7); ctx.arc(w * 0.20, -h * 0.16, w * 0.045, 0, 7); ctx.fill();
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(63,214,255,0.85)'; ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.beginPath(); ctx.ellipse(0, -h * 0.5, w * 0.58, h * 0.66, 0, 0, 7); ctx.stroke();
  }
  if (opts.star) {
    ctx.fillStyle = '#ffe45e';
    for (let i = 0; i < 6; i++) {
      const a = opts.t * 5 + i * Math.PI / 3;
      const sx = Math.cos(a) * w * 0.55, sy = -h * 0.5 + Math.sin(a) * h * 0.55;
      ctx.beginPath(); ctx.arc(sx, sy, w * 0.035, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

// ---- main draw ----------------------------------------------------------
export function draw(ctx, s, now) {
  const p = s.player;
  const shakeX = s.shake > 0 ? (Math.sin(now * 90) * s.shake * 7) : 0;
  const shakeY = s.shake > 0 ? (Math.cos(now * 110) * s.shake * 5) : 0;
  ctx.save(); ctx.translate(shakeX, shakeY);
  drawSky(ctx, s, now);
  const position = (((p.z - PLAYER_Z) % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
  const base = segAt(s.segs, position);
  const basePct = (((position % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
  const playerSeg = segAt(s.segs, p.z);
  const playerPct = (p.z % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSeg.y, s.segs[(playerSeg.index + 1) % N_SEG].y, playerPct);
  // project the visible strip
  const strip = [];
  let x = 0, dx = -(base.curve * basePct), maxy = H;
  for (let n = 0; n < DRAW; n++) {
    const seg = s.segs[(base.index + n) % N_SEG];
    const looped = seg.index < base.index;
    const p1 = { x: 0, y: seg.y, z: seg.index * SEG_LEN + (looped ? TRACK_LEN : 0) };
    const p2 = { x: 0, y: s.segs[(seg.index + 1) % N_SEG].y, z: p1.z + SEG_LEN };
    // p1.z/p2.z already carry the loop offset; camera z is raw position.
    project(p1, p.x * ROAD_W - x, playerY + CAM_H, position);
    project(p2, p.x * ROAD_W - x - dx, playerY + CAM_H, position);
    x += dx; dx += seg.curve;
    seg._p1 = p1; seg._p2 = p2; seg._clip = maxy; seg._fog = Math.pow(n / DRAW, 2.2) * 0.75;
    // classic pseudo-3D clipping: skip segments behind the camera or
    // already covered by a nearer hill crest (maxy).
    if (p1.z - position <= CAM_DEPTH || p2.sy >= p1.sy || p2.sy >= maxy) seg._hidden = true;
    else { seg._hidden = false; maxy = p1.sy; }
    strip.push(seg);
  }
  // road, far to near
  for (let n = strip.length - 1; n >= 0; n--) {
    const seg = strip[n];
    if (seg._hidden) continue;
    drawSegment(ctx, s, seg, now);
  }
  // sprites, far to near
  for (let n = strip.length - 1; n >= 0; n--) {
    const seg = strip[n];
    if (seg._hidden) continue;
    drawSegSprites(ctx, s, seg, now);
  }
  // comets + slicks in view
  drawProjectiles(ctx, s, position, playerY, now);
  ctx.restore();
  drawPlayerKart(ctx, s, now);
  drawHUD(ctx, s, now);
  if (s.phase === 'menu') drawMenu(ctx, s, now);
  if (s.phase === 'countdown') drawCountdown(ctx, s);
  if (s.phase === 'finished') drawFinish(ctx, s, now);
  if (s.paused) {
    ctx.fillStyle = 'rgba(30,20,70,0.45)'; ctx.fillRect(0, 0, W, H);
    outlined(ctx, 'PAUSED', W / 2, H / 2 - 20, 64, '#ffffff');
    text(ctx, 'P to resume · R to restart', W / 2, H / 2 + 40, 24, '#ffe9b0', 'center');
  }
}

function drawSky(ctx, s, now) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, '#5ec8ff'); g.addColorStop(0.55, '#a8e6ff'); g.addColorStop(1, '#fff3c9');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // sun with rays
  const sunX = 1085, sunY = 105;
  ctx.save(); ctx.translate(sunX, sunY); ctx.rotate(now * 0.05);
  ctx.fillStyle = 'rgba(255,214,64,0.35)';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(13, -96); ctx.lineTo(-13, -96); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#ffd83d'; ctx.beginPath(); ctx.arc(sunX, sunY, 50, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff3a6'; ctx.beginPath(); ctx.arc(sunX, sunY, 38, 0, 7); ctx.fill();
  // clouds
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 213 + now * (6 + i * 2)) % (W + 260)) - 130;
    const cy = 52 + (i % 3) * 46, cs = 34 + (i % 4) * 13;
    for (const [dx, dy, r] of [[0, 0, 1], [-0.9, 0.18, 0.7], [0.9, 0.18, 0.75], [0.2, -0.35, 0.72]]) {
      ctx.beginPath(); ctx.ellipse(cx + dx * cs, cy + dy * cs, cs * r, cs * r * 0.55, 0, 0, 7); ctx.fill();
    }
  }
  // distant prism peaks + sea band (parallax by player curve accumulation)
  const shift = -((s.player.z / 90) % 640);
  for (let layer = 0; layer < 2; layer++) {
    const baseY = 400 - layer * 46, amp = 150 - layer * 42;
    ctx.fillStyle = layer ? '#7fc7e8' : '#a5dcf2';
    ctx.beginPath(); ctx.moveTo(0, baseY);
    for (let px = 0; px <= W; px += 40) {
      const ph = (px - shift * (layer ? 1.6 : 1)) / 190;
      ctx.lineTo(px, baseY - Math.abs(Math.sin(ph)) * amp - Math.sin(ph * 2.7) * 22);
    }
    ctx.lineTo(W, baseY); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let px = 95; px <= W; px += 190) {
      const ph = (px - shift * (layer ? 1.6 : 1)) / 190;
      const py = baseY - Math.abs(Math.sin(ph)) * amp - Math.sin(ph * 2.7) * 22;
      if (Math.abs(Math.sin(ph)) > 0.86) {
        ctx.beginPath(); ctx.moveTo(px - 26, py + 30); ctx.lineTo(px, py); ctx.lineTo(px + 26, py + 30);
        ctx.lineTo(px + 9, py + 22); ctx.lineTo(px, py + 32); ctx.lineTo(px - 9, py + 22); ctx.closePath(); ctx.fill();
      }
    }
  }
  // balloons
  const bcols = ['#ff5d8f', '#ffb02e', '#3fd6ff'];
  for (let i = 0; i < 3; i++) {
    const bx = 190 + i * 330 + Math.sin(now * 0.4 + i * 2) * 22;
    const by = 120 + i * 34 + Math.cos(now * 0.55 + i) * 12;
    for (let k = 0; k < 5; k++) {
      ctx.fillStyle = k % 2 ? '#ffffff' : bcols[i];
      ctx.beginPath(); ctx.ellipse(bx, by, 34 - Math.abs(k - 2) * 9, 40, 0, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = '#7a5b3a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx - 14, by + 36); ctx.lineTo(bx - 9, by + 58);
    ctx.moveTo(bx + 14, by + 36); ctx.lineTo(bx + 9, by + 58); ctx.stroke();
    ctx.fillStyle = '#a9743f'; ctx.fillRect(bx - 11, by + 58, 22, 15);
  }
  // ground base (grass) below horizon
  const gg = ctx.createLinearGradient(0, H * 0.5, 0, H);
  gg.addColorStop(0, '#8fe388'); gg.addColorStop(1, '#4fbf57');
  ctx.fillStyle = gg; ctx.fillRect(0, H * 0.52, W, H * 0.48);
}

function drawSegment(ctx, s, seg, now) {
  const p1 = seg._p1, p2 = seg._p2;
  if (p2.sy >= p1.sy) return;
  const alt = Math.floor(seg.index / 3) % 2 === 0;
  const y1 = Math.min(p1.sy, seg._clip), y2 = p2.sy;
  // grass strip
  ctx.fillStyle = alt ? '#63cf63' : '#57c258';
  ctx.fillRect(0, y2, W, Math.max(1, y1 - y2));
  const r1 = p1.sw * 0.14, r2 = p2.sw * 0.14;
  const l1 = p1.sw * 0.035, l2 = p2.sw * 0.035;
  // rumble strips
  poly(ctx, p1.sx - p1.sw - r1, y1, p1.sx - p1.sw, y1, p2.sx - p2.sw, y2, p2.sx - p2.sw - r2, y2, alt ? '#ff5d5d' : '#ffffff');
  poly(ctx, p1.sx + p1.sw + r1, y1, p1.sx + p1.sw, y1, p2.sx + p2.sw, y2, p2.sx + p2.sw + r2, y2, alt ? '#ff5d5d' : '#ffffff');
  // asphalt (warm dawn grey) / start checker
  const isStart = seg.index < 3;
  poly(ctx, p1.sx - p1.sw, y1, p1.sx + p1.sw, y1, p2.sx + p2.sw, y2, p2.sx - p2.sw, y2,
    isStart ? (alt ? '#3a3550' : '#f4f1e8') : (alt ? '#6b6f82' : '#64687c'));
  if (isStart) {
    for (let i = 0; i < 8; i++) {
      const fx1 = p1.sx - p1.sw + (2 * p1.sw * i) / 8, fx2 = p1.sx - p1.sw + (2 * p1.sw * (i + 1)) / 8;
      const gx1 = p2.sx - p2.sw + (2 * p2.sw * i) / 8, gx2 = p2.sx - p2.sw + (2 * p2.sw * (i + 1)) / 8;
      poly(ctx, fx1, y1, fx2, y1, gx2, y2, gx1, y2, (i + Math.floor(seg.index)) % 2 ? '#3a3550' : '#f4f1e8');
    }
  }
  // lane lines
  if (alt && !isStart) {
    for (const lane of [-1 / 3, 1 / 3]) {
      poly(ctx, p1.sx + lane * p1.sw - l1, y1, p1.sx + lane * p1.sw + l1, y1,
        p2.sx + lane * p2.sw + l2, y2, p2.sx + lane * p2.sw - l2, y2, 'rgba(255,255,255,0.85)');
    }
  }
  // boost pad chevrons
  if (seg.pad) {
    ctx.fillStyle = 'rgba(63,214,255,0.75)';
    poly(ctx, p1.sx - p1.sw * 0.7, y1, p1.sx + p1.sw * 0.7, y1, p2.sx + p2.sw * 0.7, y2, p2.sx - p2.sw * 0.7, y2, 'rgba(63,214,255,0.55)');
    poly(ctx, p1.sx - p1.sw * 0.4, y1, p1.sx, (y1 + y2) / 2 - (y1 - y2), p1.sx + p1.sw * 0.4, y1,
      p1.sx, (y1 + y2) / 2, 'rgba(255,255,255,0.9)');
  }
  // honey slicks lying on this segment
  for (const sl of s.slicks) {
    if (segAt(s.segs, sl.z).index === seg.index) {
      const cx = p1.sx + sl.x * p1.sw, cy = y1;
      ctx.fillStyle = 'rgba(255,176,32,0.92)';
      ctx.beginPath(); ctx.ellipse(cx, cy, p1.sw * 0.30, Math.max(2, p1.sw * 0.07), 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,224,120,0.95)';
      ctx.beginPath(); ctx.ellipse(cx - p1.sw * 0.08, cy - 1, p1.sw * 0.14, Math.max(1, p1.sw * 0.03), 0, 0, 7); ctx.fill();
    }
  }
  if (seg._fog > 0.03) {
    ctx.fillStyle = `rgba(190,232,255,${seg._fog * 0.55})`;
    ctx.fillRect(0, y2, W, Math.max(1, y1 - y2));
  }
}

function drawSegSprites(ctx, s, seg, now) {
  const p1 = seg._p1;
  if (p1.sw < 2) return;
  ctx.save();
  ctx.beginPath(); ctx.rect(-600, 0, W + 1200, seg._clip); ctx.clip();
  const unit = p1.sw;                       // road half-width in px
  const baseY = p1.sy;
  // decorations (skip the very start row so the grid reads clean)
  const place = (off, fn) => { const sx = p1.sx + off * unit; if (sx > -500 && sx < W + 500) fn(sx); };
  if (seg.index % 2 === 0 && unit < 430) {
    place(-(1.75 + seg.decoL * 1.5), (sx) => tree(ctx, sx, baseY, unit * 0.5, seg.decoKind, now + seg.index));
    place(1.75 + seg.decoR * 1.5, (sx) => tree(ctx, sx, baseY, unit * 0.5, (seg.decoKind + 2) % 4, now + seg.index * 2));
  }
  if (seg.index % 26 === 8 && unit < 340) place(-2.2, (sx) => { if (sx > 250 + unit * 0.45 && sx < W - 250 - unit * 0.45) billboard(ctx, sx, baseY, unit * 0.6, 'SUN GATE', '#ff8a2a'); });
  if (seg.index % 26 === 21 && unit < 340) place(2.2, (sx) => { if (sx > 250 + unit * 0.45 && sx < W - 250 - unit * 0.45) billboard(ctx, sx, baseY, unit * 0.6, 'PRISM PEAK GP', '#7b3ff2'); });
  if ((seg.index === 6 || seg.index === N_SEG - 8) && unit < 380) place(-3.4, (sx) => grandstand(ctx, sx, baseY, unit * 0.9));
  if (seg.index === 4 && unit < 380) place(3.2, (sx) => grandstand(ctx, sx, baseY, unit * 0.9));
  // start gantry
  if (seg.index === 0) drawGantry(ctx, p1, 'PRISM PEAK GP', '#2b2440');
  // Sun Gate arch
  if (seg.gate) drawGate(ctx, s, seg, now);
  // item boxes: floating prism cubes
  for (const b of seg.boxes) {
    if (b.taken > 0) continue;
    const cx = p1.sx + b.x * unit;
    const bob = Math.sin(now * 3.2 + seg.index + b.x * 5) * unit * 0.05;
    const cy = baseY - unit * 0.26 + bob, r = unit * 0.105;
    if (r < 2) continue;
    ctx.fillStyle = 'rgba(40,30,60,0.25)';
    ctx.beginPath(); ctx.ellipse(cx, baseY, r * 0.9, r * 0.22, 0, 0, 7); ctx.fill();
    const cols = ['#ff5d8f', '#ffb02e', '#3fd6ff', '#2fd67a'];
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = cols[k]; ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * (k % 2 ? 1 : 0.35), cy - r * 0.2 + k * r * 0.12);
      ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * (k % 2 ? 0.35 : 1), cy - r * 0.2 + k * r * 0.12);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.30, 0, 7); ctx.fill();
    if (r > 14) text(ctx, '?', cx, cy + 1, r * 0.62, '#7b3ff2', 'center', 900);
  }
  // AI karts on this segment
  for (const r of s.racers) {
    if (r.isPlayer) continue;
    if (segAt(s.segs, r.z).index !== seg.index) continue;
    const pct = ((r.z % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
    const scale = lerp(seg._p1.scale, seg._p2.scale, pct);
    const sx = lerp(seg._p1.sx, seg._p2.sx, pct) + scale * r.x * ROAD_W * W / 2;
    const sy = lerp(seg._p1.sy, seg._p2.sy, pct);
    const kw = scale * ROAD_W * W / 2 * 0.40;
    if (kw < 4 || sy < 0 || sy > H + 160) continue;
    const spinTilt = r.spin > 0 ? Math.sin(now * 22 + r.id) * 0.5 : clamp(-seg.curve * 0.03, -0.12, 0.12);
    drawKart(ctx, sx, sy, kw, r, { tilt: spinTilt, flames: r.boost > 0, shield: r.shield > 0, star: r.star > 0, t: now });
    if (kw > 62) {
      const pos = rankings(s).indexOf(r) + 1;
      rr(ctx, sx - 52, sy - kw * 0.92, 104, 24, 12, 'rgba(30,20,70,0.72)');
      text(ctx, `${pos} ${r.name}`, sx, sy - kw * 0.92 + 13, 15, '#ffffff', 'center', 900);
    }
  }
  ctx.restore();
}

function drawGantry(ctx, p1, label, bg) {
  const unit = p1.sw, y = p1.sy, hgt = unit * 1.05;
  if (unit < 8) return;
  ctx.fillStyle = '#4a4266';
  ctx.fillRect(p1.sx - unit * 1.22, y - hgt, unit * 0.09, hgt);
  ctx.fillRect(p1.sx + unit * 1.13, y - hgt, unit * 0.09, hgt);
  rr(ctx, p1.sx - unit * 1.3, y - hgt - unit * 0.34, unit * 2.6, unit * 0.36, unit * 0.06, bg, '#ffd83d');
  if (unit > 40) text(ctx, `🏁 ${label} 🏁`, p1.sx, y - hgt - unit * 0.16, Math.min(40, unit * 0.24), '#ffd83d', 'center', 900);
  // bunting
  const cols = ['#ff5d8f', '#ffb02e', '#3fd6ff', '#2fd67a', '#7b3ff2'];
  for (let i = 0; i < 14; i++) {
    const fx = p1.sx - unit * 1.2 + (i / 13) * unit * 2.4;
    const fy = y - hgt + Math.sin(i / 13 * Math.PI) * unit * 0.10;
    ctx.fillStyle = cols[i % 5];
    ctx.beginPath(); ctx.moveTo(fx - unit * 0.07, fy); ctx.lineTo(fx + unit * 0.07, fy); ctx.lineTo(fx, fy + unit * 0.16); ctx.closePath(); ctx.fill();
  }
}

function drawGate(ctx, s, seg, now) {
  const p1 = seg._p1, unit = p1.sw, y = p1.sy;
  if (unit < 6) return;
  const gx = seg.gate.x, cx = p1.sx + gx * unit;
  const half = unit * 0.52, hgt = unit * 0.64;
  const pulse = 0.75 + 0.25 * Math.sin(now * 5 + seg.index);
  // light window
  const g = ctx.createLinearGradient(0, y - hgt, 0, y);
  g.addColorStop(0, `rgba(255,216,61,${0.30 * pulse})`);
  g.addColorStop(1, `rgba(255,138,42,${0.10 * pulse})`);
  ctx.fillStyle = g; ctx.fillRect(cx - half, y - hgt, half * 2, hgt);
  // pillars
  for (const sx of [cx - half, cx + half]) {
    poly(ctx, sx - unit * 0.07, y, sx + unit * 0.07, y, sx + unit * 0.05, y - hgt, sx - unit * 0.05, y - hgt, '#fff7e0');
    ctx.fillStyle = '#ffb02e'; ctx.fillRect(sx - unit * 0.075, y - hgt * 0.55, unit * 0.15, unit * 0.09);
    ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.arc(sx, y - hgt, unit * 0.085, 0, 7); ctx.fill();
  }
  // beam + sun disc (the window you thread)
  rr(ctx, cx - half - unit * 0.1, y - hgt - unit * 0.13, half * 2 + unit * 0.2, unit * 0.15, unit * 0.05, '#ffb02e', '#fff7e0');
  const sr = unit * 0.21 * pulse;
  ctx.fillStyle = 'rgba(255,216,61,0.35)'; ctx.beginPath(); ctx.arc(cx, y - hgt - unit * 0.05, sr * 1.7, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd83d'; ctx.beginPath(); ctx.arc(cx, y - hgt - unit * 0.05, sr, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff3a6'; ctx.beginPath(); ctx.arc(cx, y - hgt - unit * 0.05, sr * 0.62, 0, 7); ctx.fill();
  if (unit > 90) text(ctx, 'SUN GATE', cx, y - hgt - unit * 0.30, Math.min(26, unit * 0.16), '#ffffff', 'center', 900);
  // road marker showing the window on the tarmac
  ctx.fillStyle = `rgba(255,216,61,${0.55 * pulse})`;
  ctx.beginPath(); ctx.ellipse(cx, y, half, Math.max(2, unit * 0.09), 0, 0, 7); ctx.fill();
}

function drawProjectiles(ctx, s, position, playerY, now) {
  for (const c of s.comets) {
    const rel = c.z - s.player.z;
    if (rel < -200 || rel > 9000) continue;
    const seg = segAt(s.segs, c.z);
    if (!seg._p1) continue;
    const pct = ((c.z % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
    const scale = lerp(seg._p1.scale, seg._p2.scale, pct);
    const sx = lerp(seg._p1.sx, seg._p2.sx, pct) + scale * c.x * ROAD_W * W / 2;
    const sy = lerp(seg._p1.sy, seg._p2.sy, pct) - scale * ROAD_W * W / 2 * 0.30;
    const r = Math.max(4, scale * ROAD_W * W / 2 * 0.07);
    const g = ctx.createLinearGradient(sx, sy, sx, sy + r * 4.2);
    g.addColorStop(0, 'rgba(255,120,60,0.95)'); g.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(sx - r * 0.7, sy); ctx.lineTo(sx + r * 0.7, sy); ctx.lineTo(sx, sy + r * 4.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3a6'; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.arc(sx, sy, r * 0.62, 0, 7); ctx.fill();
    if (r > 12) text(ctx, '★', sx, sy + 1, r * 1.1, '#ffffff', 'center', 900);
  }
}

function drawPlayerKart(ctx, s, now) {
  const p = s.player;
  const speedPct = p.speed / MAX_SPEED;
  const bounce = Math.sin(now * 26) * 2.2 * speedPct + (Math.abs(p.x) > 1.05 ? Math.sin(now * 60) * 3 : 0);
  const steerTilt = clamp((s.drifting ? s.driftDir * 0.10 : 0), -0.14, 0.14);
  const spinTilt = p.spin > 0 ? Math.sin(now * 20) * 0.55 : 0;
  // drift sparks
  if (s.drifting) {
    const cols = s.drift > 1.6 ? ['#ff5d8f', '#ffb02e', '#ffffff'] : s.drift > 0.7 ? ['#3fd6ff', '#ffffff'] : ['#ffe45e'];
    for (let i = 0; i < 26; i++) {
      const a = now * 30 + i * 2.4;
      const sx = W / 2 + (i % 2 ? 118 : -118) + Math.sin(a) * 46 - s.driftDir * (i * 3);
      const sy = H - 66 + Math.cos(a * 1.3) * 16 + (i % 5) * 6;
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath(); ctx.arc(sx, sy, 3 + (i % 4), 0, 7); ctx.fill();
    }
  }
  // speed lines while boosting
  if (p.boost > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const lx = (i * 173 + now * 1400) % W;
      const ly = 90 + (i * 97) % 480;
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + (lx < W / 2 ? -70 : 70), ly + 14); ctx.stroke();
    }
  }
  drawKart(ctx, W / 2, H - 66 + bounce, 332, p, {
    tilt: steerTilt + spinTilt, flames: p.boost > 0,
    shield: p.shield > 0, star: p.star > 0, t: now,
  });
}

// ---- HUD ----------------------------------------------------------------
function drawHUD(ctx, s, now) {
  const p = s.player;
  const order = rankings(s);
  const pos = order.indexOf(p) + 1;
  // top-left: position / lap / time
  rr(ctx, 16, 14, 252, 118, 16, 'rgba(30,20,70,0.78)', 'rgba(255,255,255,0.35)');
  outlined(ctx, `${pos}`, 62, 58, 58, pos === 1 ? '#ffd83d' : '#ffffff');
  text(ctx, `/ 8`, 104, 72, 24, '#cfe6ff', 'left', 900);
  text(ctx, `LAP ${lapOf(p)} / ${LAPS}`, 150, 40, 25, '#ffffff', 'left', 900);
  text(ctx, `⏱ ${fmtTime(s.time)}`, 150, 70, 21, '#ffe9b0', 'left', 800);
  text(ctx, `BEST ${fmtTime(s.bestLap)}`, 150, 98, 17, '#a8e6ff', 'left', 800);
  text(ctx, `SUN GATES ${s.gatesHit}/${s.gatesSeen} · streak ×${s.gateStreak}`, 34, 118, 16, '#ffd83d', 'left', 800);
  // top-right: leaderboard tower
  rr(ctx, W - 224, 14, 208, 40 + 8 * 27, 16, 'rgba(30,20,70,0.78)', 'rgba(255,255,255,0.35)');
  text(ctx, '🏁 PRISM PEAK GP', W - 120, 36, 17, '#ffd83d', 'center', 900);
  order.forEach((r, i) => {
    const y = 66 + i * 27;
    if (r.isPlayer) rr(ctx, W - 214, y - 12, 188, 24, 8, 'rgba(255,216,61,0.30)');
    ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(W - 196, y, 8, 0, 7); ctx.fill();
    text(ctx, `${i + 1}`, W - 196, y + 1, 12, '#2b2440', 'center', 900);
    text(ctx, r.name, W - 182, y + 1, 17, r.isPlayer ? '#ffd83d' : '#ffffff', 'left', 900);
    const gap = r.isPlayer ? '—' : `${((r.z - p.z) / MAX_SPEED).toFixed(1)}s`;
    text(ctx, r.finishedAt ? 'FIN' : gap, W - 34, y + 1, 15, '#a8e6ff', 'right', 800);
  });
  // banner
  if (s.bannerT > 0 && s.banner && s.phase !== 'menu') {
    const a = clamp(s.bannerT, 0, 1);
    ctx.globalAlpha = a;
    rr(ctx, W / 2 - 330, 92, 660, 52, 26, 'rgba(30,20,70,0.82)', '#ffd83d');
    text(ctx, s.banner, W / 2, 119, 25, '#ffffff', 'center', 900);
    ctx.globalAlpha = 1;
  }
  // bottom-left: minimap
  const mx = 118, my = H - 104;
  rr(ctx, 16, H - 196, 204, 182, 16, 'rgba(30,20,70,0.72)', 'rgba(255,255,255,0.35)');
  text(ctx, 'PRISM PEAK CIRCUIT', mx, H - 178, 14, '#a8e6ff', 'center', 900);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.ellipse(mx, my + 8, 72, 52, -0.25, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#6b6f82'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.ellipse(mx, my + 8, 72, 52, -0.25, 0, 7); ctx.stroke();
  for (const r of s.racers) {
    const a = (r.z / TRACK_LEN) * Math.PI * 2 - Math.PI / 2;
    const dx = Math.cos(a) * 72, dy = Math.sin(a) * 52;
    const rx = dx * Math.cos(-0.25) - dy * Math.sin(-0.25);
    const ry = dx * Math.sin(-0.25) + dy * Math.cos(-0.25);
    ctx.fillStyle = r.color;
    ctx.beginPath(); ctx.arc(mx + rx, my + 8 + ry, r.isPlayer ? 8 : 5.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2b2440'; ctx.lineWidth = 2; ctx.stroke();
  }
  text(ctx, `VESPERA ${order[0].name === 'VESPERA' ? 'leads!' : 'is P' + (order.findIndex(r => r.name === 'VESPERA') + 1)}`, mx, H - 30, 15, '#d9c2ff', 'center', 800);
  // bottom-right: speed + prism + item
  const kmh = Math.round(p.speed / MAX_SPEED * 148);
  rr(ctx, W - 300, H - 196, 284, 182, 16, 'rgba(30,20,70,0.78)', 'rgba(255,255,255,0.35)');
  outlined(ctx, `${kmh}`, W - 196, H - 146, 56, p.boost > 0 ? '#ffd83d' : '#ffffff');
  text(ctx, 'km/h', W - 118, H - 128, 20, '#a8e6ff', 'left', 900);
  // prism meter
  text(ctx, 'PRISM', W - 282, H - 104, 16, '#ffffff', 'left', 900);
  rr(ctx, W - 282, H - 94, 248, 20, 10, 'rgba(255,255,255,0.18)');
  const pw = 248 * clamp(s.prism / 100, 0, 1);
  if (pw > 4) {
    const g = ctx.createLinearGradient(W - 282, 0, W - 34, 0);
    g.addColorStop(0, '#ff5d8f'); g.addColorStop(0.35, '#ffb02e'); g.addColorStop(0.65, '#2fd67a'); g.addColorStop(1, '#3fd6ff');
    rr(ctx, W - 282, H - 94, pw, 20, 10, g);
  }
  text(ctx, `${Math.round(s.prism)}%`, W - 158, H - 83, 15, '#2b2440', 'center', 900);
  // item slot
  rr(ctx, W - 282, H - 64, 248, 44, 12, p.item ? 'rgba(255,216,61,0.92)' : 'rgba(255,255,255,0.14)', '#ffffff');
  if (p.item) {
    const it = ITEMS[p.item];
    text(ctx, `${it.icon} ${it.label}`, W - 158, H - 48, 21, '#2b2440', 'center', 900);
    text(ctx, 'SPACE — ' + it.blurb, W - 158, H - 28, 13, '#5b4a1e', 'center', 800);
  } else {
    text(ctx, '◇ item slot empty', W - 158, H - 50, 16, '#cfe6ff', 'center', 800);
    text(ctx, 'hit a prism cube', W - 158, H - 30, 13, '#8fb8d8', 'center', 700);
  }
  if (s.drifting) {
    text(ctx, s.drift > 1.6 ? 'DRIFT MAX — RELEASE!' : 'DRIFTING…', W / 2, H - 196, 24, '#ffd83d', 'center', 900);
  }
  // controls footer
  rr(ctx, W / 2 - 360, H - 34, 720, 26, 13, 'rgba(30,20,70,0.62)');
  text(ctx, '↑/W accelerate · ←→/AD steer · SHIFT drift · SPACE item · ↓/S brake · P pause · R restart · M mute',
    W / 2, H - 20, 15, '#eaf6ff', 'center', 700);
}

function drawMenu(ctx, s, now) {
  ctx.fillStyle = 'rgba(43,20,90,0.28)'; ctx.fillRect(0, 0, W, H);
  rr(ctx, W / 2 - 430, 60, 860, 312, 28, 'rgba(255,250,235,0.94)', '#ffb02e');
  outlined(ctx, 'PRISM PEAK GP', W / 2, 128, 72, '#ff8a2a');
  text(ctx, 'Thread the Sun Gates. Drift the prism. Dethrone VESPERA, the Dusk Champion. ',
    W / 2, 178, 21, '#4a3566', 'center', 800);
  const lines = [
    'SUN GATE THREADING — fly through each gate window to charge your PRISM meter;',
    'a full meter fires a Prism Boost. Drift (SHIFT + steer) charges it too.',
    'Prism cubes grant Sunburst, Comet, Honey Slick, Prism Shield or Starfruit.',
    '3 laps · 8 karts · boost pads on corner exits · honey is sticky, comets hunt.',
  ];
  lines.forEach((ln, i) => text(ctx, ln, W / 2, 206 + i * 27, 19, '#3a2c55', 'center', 700));
  const pulse = 1 + Math.sin(now * 4) * 0.03;
  ctx.save(); ctx.translate(W / 2, 330); ctx.scale(pulse, pulse);
  rr(ctx, -190, -26, 380, 52, 26, '#2fd67a', '#ffffff');
  text(ctx, '▶  PRESS ENTER / CLICK TO RACE', 0, 1, 22, '#ffffff', 'center', 900);
  ctx.restore();
  // grid preview names
  text(ctx, 'GRID:  VESPERA · MARIGOLD · SOLENE · PIP · BRAMBLE · TANSY · ORLO · YOU',
    W / 2, 398, 18, '#ffffff', 'center', 900);
}

function drawCountdown(ctx, s) {
  const n = Math.ceil(s.countT);
  // start lights
  rr(ctx, W / 2 - 130, 120, 260, 84, 20, 'rgba(30,20,70,0.88)', '#ffffff');
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < 4 - n ? '#ff4b4b' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(W / 2 - 72 + i * 72, 162, 27, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(W / 2 - 80 + i * 72, 152, 8, 0, 7); ctx.fill();
  }
  outlined(ctx, `${n}`, W / 2, 300, 150, '#ffd83d');
  rr(ctx, W / 2 - 360, 388, 720, 46, 23, 'rgba(30,20,70,0.85)', '#ffd83d');
  text(ctx, 'Hold ↑ — thread the first Sun Gate to charge your Prism!',
    W / 2, 412, 23, '#ffffff', 'center', 900);
}

function drawFinish(ctx, s, now) {
  // confetti
  const cols = ['#ff5d8f', '#ffb02e', '#3fd6ff', '#2fd67a', '#7b3ff2', '#ffd83d'];
  for (let i = 0; i < 130; i++) {
    const fx = (i * 97 + Math.sin(now * 2 + i) * 30 + W) % W;
    const fy = ((i * 61 + now * (70 + (i % 5) * 22)) % (H + 40)) - 20;
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(now * 3 + i);
    ctx.fillStyle = cols[i % 6]; ctx.fillRect(-6, -3, 12, 6); ctx.restore();
  }
  const order = rankings(s);
  const pos = order.indexOf(s.player) + 1;
  rr(ctx, W / 2 - 330, 74, 660, 470, 26, 'rgba(255,250,235,0.96)', '#ffb02e');
  outlined(ctx, pos === 1 ? '🏆 YOU WIN THE PRISM PEAK GP!' : `FINISHED P${pos}`,
    W / 2, 122, pos === 1 ? 42 : 48, pos === 1 ? '#ff8a2a' : '#4a3566');
  text(ctx, pos === 1 ? 'VESPERA bows to the new Sun Champion.' :
    `VESPERA ${order[0].name === 'VESPERA' ? 'keeps the crown' : 'finished P' + (order.findIndex(r => r.name === 'VESPERA') + 1)} — thread more gates next time.`,
    W / 2, 162, 20, '#6b5a8a', 'center', 800);
  order.forEach((r, i) => {
    const y = 202 + i * 36;
    if (r.isPlayer) rr(ctx, W / 2 - 290, y - 16, 580, 33, 10, 'rgba(255,216,61,0.45)');
    ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(W / 2 - 252, y, 12, 0, 7); ctx.fill();
    text(ctx, `${i + 1}`, W / 2 - 252, y + 1, 15, '#2b2440', 'center', 900);
    text(ctx, r.name + (r.name === 'VESPERA' ? ' 👑' : ''), W / 2 - 228, y + 1, 21, '#3a2c55', 'left', 900);
    text(ctx, r.finishedAt ? fmtTime(r.finishedAt) : `+${((s.player.z - r.z) / MAX_SPEED).toFixed(1)}s`, W / 2 + 268, y + 1, 19, '#6b5a8a', 'right', 800);
  });
  text(ctx, `Your time ${fmtTime(s.player.finishedAt)} · best lap ${fmtTime(s.bestLap)} · gates ${s.gatesHit}/${s.gatesSeen} · top ${s.topSpeedKmh} km/h`,
    W / 2, 502, 19, '#4a3566', 'center', 800);
  rr(ctx, W / 2 - 170, 560, 340, 50, 25, '#2fd67a', '#ffffff');
  text(ctx, '↻  ENTER / CLICK — RACE AGAIN', W / 2, 586, 20, '#ffffff', 'center', 900);
}
