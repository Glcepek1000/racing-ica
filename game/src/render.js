// Pseudo-3D road renderer: sky, parallax ridges, road segments,
// roadside sprites, rival cars, player car, particles, weather.
// Pure canvas 2D — no images, no external assets. Every sprite is
// drawn procedurally so the game loads with zero network requests.

import {
  VIEW, SEGMENT_LENGTH, ROAD_WIDTH, DRAW_DISTANCE, CAMERA_HEIGHT,
  CAMERA_DEPTH, PLAYER_Z, clamp, lerp,
} from './config.js';

// ---- particles (drift smoke, dust, sparks) ----
const particles = [];
export function spawnSmoke(x, y, n, color) {
  for (let i = 0; i < n; i += 1) {
    particles.push({
      x: x + (Math.random() - 0.5) * 60,
      y: y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 90,
      vy: -30 - Math.random() * 60,
      life: 0.7 + Math.random() * 0.6,
      max: 1.3,
      size: 14 + Math.random() * 26,
      color: color || 'rgba(230,230,230,0.55)',
    });
  }
  if (particles.length > 220) particles.splice(0, particles.length - 220);
}
export function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.size += 26 * dt;
  }
}
function drawParticles(ctx) {
  for (const p of particles) {
    const a = clamp(p.life / p.max, 0, 1) * 0.55;
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- projection ----
function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round((width / 2) - (p.screen.scale * p.camera.x * width / 2));
  p.screen.y = Math.round((height / 2) - (p.screen.scale * p.camera.y * height / 2));
  p.screen.w = Math.round((p.screen.scale * ROAD_WIDTH * width / 2));
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

// ---- sky + parallax ----
function drawSky(ctx, race, playerX, width, height) {
  const t = race.trackDef;
  const g = ctx.createLinearGradient(0, 0, 0, height * 0.55);
  g.addColorStop(0, t.sky[0]);
  g.addColorStop(0.6, t.sky[1]);
  g.addColorStop(1, t.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height * 0.55);
  // stars on night tracks
  if (t.stars) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 90; i += 1) {
      const sx = (i * 137.5 + playerX * 30) % width;
      const sy = (i * 71.3) % (height * 0.3);
      ctx.globalAlpha = 0.25 + ((i * 37) % 100) / 160;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // sun / moon
  const s = t.sun;
  const sx = s.x * width;
  const sy = s.y * height;
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, s.r * 3.2);
  glow.addColorStop(0, s.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - s.r * 3.2, sy - s.r * 3.2, s.r * 6.4, s.r * 6.4);
  ctx.fillStyle = s.color;
  ctx.beginPath();
  ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
  ctx.fill();
  // far ridges / skyline, parallaxed by player x and road curve
  drawRidge(ctx, race, width, height, 0.42, t.scenery === 'city' ? '#1a1a33' : '#241a3a', 0.22);
  drawRidge(ctx, race, width, height, 0.62, t.scenery === 'city' ? '#12122a' : '#1a1230', 0.34);
  if (t.scenery === 'city') drawSkyline(ctx, race, width, height);
}

function drawRidge(ctx, race, width, height, baseY, color, amp) {
  const horizon = height * 0.52;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  const drift = race.player.x * 40 + race.time * 2;
  for (let x = 0; x <= width; x += 32) {
    const y = horizon - Math.abs(Math.sin((x + drift) * 0.006 + amp * 9)) * height * 0.09 * amp * 3 - Math.abs(Math.sin((x + drift) * 0.0016)) * height * 0.05;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, horizon);
  ctx.closePath();
  ctx.fill();
}

function drawSkyline(ctx, race, width, height) {
  const horizon = height * 0.52;
  const drift = race.player.x * 60;
  ctx.fillStyle = '#0c0c20';
  for (let i = 0; i < 26; i += 1) {
    const bw = 26 + ((i * 53) % 40);
    const bh = 40 + ((i * 97) % 130);
    const bx = ((i * 173 + drift) % (width + 120)) - 60;
    ctx.fillRect(bx, horizon - bh, bw, bh);
    // lit windows
    ctx.fillStyle = 'rgba(120,200,255,0.75)';
    for (let w = 0; w < 4; w += 1) {
      if ((i + w) % 3 === 0) ctx.fillRect(bx + 5 + w * 8, horizon - bh + 8 + ((i * 7 + w * 13) % Math.max(8, bh - 16)), 4, 6);
    }
    ctx.fillStyle = '#0c0c20';
  }
}

// ---- roadside sprites (procedural) ----
function drawSprite(ctx, type, x, y, w, h, track, time) {
  switch (type) {
    case 'lamp': {
      ctx.strokeStyle = '#20242e';
      ctx.lineWidth = Math.max(2, w * 0.03);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - h);
      ctx.lineTo(x + w * 0.3, y - h);
      ctx.stroke();
      ctx.fillStyle = track.scenery === 'harbour' ? '#ffe9a8' : '#cfe8ff';
      ctx.beginPath();
      ctx.arc(x + w * 0.3, y - h, Math.max(3, w * 0.07), 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'container': {
      const cols = ['#c23b2e', '#2e6fc2', '#3d9b4f', '#d8a020'];
      ctx.fillStyle = cols[Math.abs(Math.floor(x + y)) % cols.length];
      ctx.fillRect(x - w / 2, y - h, w, h);
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 2;
      for (let i = 1; i < 5; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x - w / 2 + (w / 5) * i, y - h);
        ctx.lineTo(x - w / 2 + (w / 5) * i, y);
        ctx.stroke();
      }
      break;
    }
    case 'crane': {
      ctx.strokeStyle = '#d8a020';
      ctx.lineWidth = Math.max(3, w * 0.02);
      ctx.beginPath();
      ctx.moveTo(x - w * 0.3, y);
      ctx.lineTo(x - w * 0.3, y - h);
      ctx.lineTo(x + w * 0.45, y - h);
      ctx.moveTo(x - w * 0.3, y - h);
      ctx.lineTo(x + w * 0.1, y - h * 0.55);
      ctx.stroke();
      ctx.fillStyle = '#8a6d10';
      ctx.fillRect(x + w * 0.3, y - h - h * 0.08, w * 0.12, h * 0.08);
      break;
    }
    case 'billboard': {
      ctx.fillStyle = '#1c2030';
      ctx.fillRect(x - w * 0.08, y - h, w * 0.16, h);
      ctx.fillStyle = '#f2f2e8';
      ctx.fillRect(x - w / 2, y - h * 1.9, w, h * 0.9);
      ctx.fillStyle = '#10101e';
      ctx.font = `bold ${Math.max(10, h * 0.22)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('SOLSTICE GP', x, y - h * 1.45);
      ctx.fillStyle = '#c23b2e';
      ctx.font = `bold ${Math.max(8, h * 0.14)}px sans-serif`;
      ctx.fillText('3 TRACKS • 4 CARS • 9 RACERS', x, y - h * 1.15);
      break;
    }
    case 'tower':
    case 'tower2': {
      const c = type === 'tower' ? '#232a3d' : '#1a2033';
      ctx.fillStyle = c;
      ctx.fillRect(x - w * 0.32, y - h * 1.6, w * 0.64, h * 1.6);
      ctx.fillStyle = 'rgba(255,220,140,0.85)';
      for (let r = 0; r < 6; r += 1) {
        for (let cc = 0; cc < 3; cc += 1) {
          if ((r * 3 + cc + Math.floor(x)) % 4 === 0) ctx.fillRect(x - w * 0.24 + cc * w * 0.16, y - h * 1.5 + r * h * 0.22, w * 0.07, h * 0.09);
        }
      }
      break;
    }
    case 'neon': {
      ctx.fillStyle = '#141828';
      ctx.fillRect(x - w * 0.4, y - h * 1.3, w * 0.8, h * 1.3);
      ctx.fillStyle = (Math.floor(time * 2) + Math.floor(x)) % 2 === 0 ? '#ff2e88' : '#22d3ee';
      ctx.font = `bold ${Math.max(10, h * 0.2)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('NEON', x, y - h * 0.7);
      break;
    }
    case 'cactus': {
      ctx.fillStyle = '#3d8b4f';
      ctx.fillRect(x - w * 0.12, y - h, w * 0.24, h);
      ctx.fillRect(x - w * 0.42, y - h * 0.7, w * 0.18, h * 0.4);
      ctx.fillRect(x + w * 0.24, y - h * 0.8, w * 0.18, h * 0.45);
      break;
    }
    case 'rock': {
      ctx.fillStyle = '#7a3a22';
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y);
      ctx.lineTo(x - w * 0.2, y - h);
      ctx.lineTo(x + w * 0.3, y - h * 0.8);
      ctx.lineTo(x + w / 2, y);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'mesa': {
      ctx.fillStyle = '#8e4023';
      ctx.fillRect(x - w / 2, y - h * 0.7, w, h * 0.7);
      ctx.fillStyle = '#a34d2d';
      ctx.fillRect(x - w * 0.42, y - h, w * 0.84, h * 0.32);
      break;
    }
    case 'arch': {
      ctx.strokeStyle = '#9c4a26';
      ctx.lineWidth = Math.max(4, w * 0.06);
      ctx.beginPath();
      ctx.arc(x, y, w * 0.42, Math.PI, 0);
      ctx.stroke();
      break;
    }
    case 'shrub': {
      ctx.fillStyle = '#5d7a3a';
      ctx.beginPath();
      ctx.arc(x, y - h * 0.4, w * 0.32, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'buoy': {
      ctx.fillStyle = '#d8a020';
      ctx.beginPath();
      ctx.arc(x, y - h * 0.3, w * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c23b2e';
      ctx.fillRect(x - w * 0.08, y - h, w * 0.16, h * 0.7);
      break;
    }
    case 'hydrant': {
      ctx.fillStyle = '#c23b2e';
      ctx.fillRect(x - w * 0.2, y - h * 0.6, w * 0.4, h * 0.6);
      ctx.beginPath();
      ctx.arc(x, y - h * 0.6, w * 0.24, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'gantry': {
      ctx.fillStyle = '#20242e';
      ctx.fillRect(x - w / 2, y - h * 2.6, w * 0.03, h * 2.6);
      ctx.fillRect(x + w / 2 - w * 0.03, y - h * 2.6, w * 0.03, h * 2.6);
      ctx.fillStyle = '#f2f2e8';
      ctx.fillRect(x - w / 2, y - h * 2.9, w, h * 0.3);
      ctx.fillStyle = '#10101e';
      ctx.font = `bold ${Math.max(10, h * 0.18)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('SOLSTICE GP — START / FINISH', x, y - h * 2.62);
      break;
    }
    default:
      break;
  }
}

// ---- cars (rear view, procedural silhouettes) ----
export function drawCarSprite(ctx, x, y, w, h, car, opts = {}) {
  const { brake = false, drift = 0, nitro = false } = opts;
  const color = car.color || car.def?.color || '#ffb020';
  const dark = car.dark || car.def?.dark || '#333333';
  const glass = car.glass || car.def?.glass || '#101820';
  const shape = car.shape || car.def?.shape || 'wedge';
  const tilt = drift * 0.14;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 2, w * 0.52, h * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  // wheels
  ctx.fillStyle = '#0c0c0c';
  const wheelW = w * 0.13;
  const wheelH = h * 0.2;
  ctx.fillRect(-w * 0.48, -h * 0.2, wheelW, wheelH);
  ctx.fillRect(w * 0.48 - wheelW, -h * 0.2, wheelW, wheelH);
  ctx.fillRect(-w * 0.44, -h * 0.62, wheelW * 0.8, wheelH * 0.8);
  ctx.fillRect(w * 0.44 - wheelW * 0.8, -h * 0.62, wheelW * 0.8, wheelH * 0.8);
  // body by shape
  ctx.fillStyle = color;
  ctx.beginPath();
  if (shape === 'wedge') {
    ctx.moveTo(-w * 0.5, 0);
    ctx.lineTo(-w * 0.42, -h * 0.62);
    ctx.lineTo(-w * 0.3, -h * 0.78);
    ctx.lineTo(w * 0.3, -h * 0.78);
    ctx.lineTo(w * 0.42, -h * 0.62);
    ctx.lineTo(w * 0.5, 0);
  } else if (shape === 'coupe') {
    ctx.moveTo(-w * 0.5, 0);
    ctx.lineTo(-w * 0.46, -h * 0.5);
    ctx.lineTo(-w * 0.34, -h * 0.86);
    ctx.lineTo(w * 0.34, -h * 0.86);
    ctx.lineTo(w * 0.46, -h * 0.5);
    ctx.lineTo(w * 0.5, 0);
  } else if (shape === 'rally') {
    ctx.moveTo(-w * 0.5, 0);
    ctx.lineTo(-w * 0.48, -h * 0.72);
    ctx.lineTo(-w * 0.36, -h * 0.92);
    ctx.lineTo(w * 0.36, -h * 0.92);
    ctx.lineTo(w * 0.48, -h * 0.72);
    ctx.lineTo(w * 0.5, 0);
  } else {
    // open: narrow body, big wing
    ctx.moveTo(-w * 0.38, 0);
    ctx.lineTo(-w * 0.34, -h * 0.55);
    ctx.lineTo(-w * 0.26, -h * 0.72);
    ctx.lineTo(w * 0.26, -h * 0.72);
    ctx.lineTo(w * 0.34, -h * 0.55);
    ctx.lineTo(w * 0.38, 0);
  }
  ctx.closePath();
  ctx.fill();
  // rear window
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-w * 0.3, -h * 0.66);
  ctx.lineTo(-w * 0.24, -h * 0.8);
  ctx.lineTo(w * 0.24, -h * 0.8);
  ctx.lineTo(w * 0.3, -h * 0.66);
  ctx.closePath();
  ctx.fill();
  // spoiler / wing
  ctx.fillStyle = dark;
  if (shape === 'coupe' || shape === 'open') {
    ctx.fillRect(-w * 0.52, -h * 0.78, w * 1.04, h * 0.07);
    ctx.fillRect(-w * 0.4, -h * 0.72, w * 0.05, h * 0.08);
    ctx.fillRect(w * 0.35, -h * 0.72, w * 0.05, h * 0.08);
  } else if (shape === 'rally') {
    ctx.fillRect(-w * 0.3, -h * 0.98, w * 0.6, h * 0.06);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(-w * 0.22, -h * 0.98, w * 0.09, h * 0.06);
    ctx.fillRect(w * 0.13, -h * 0.98, w * 0.09, h * 0.06);
  }
  // taillights (brake = bright)
  ctx.fillStyle = brake ? '#ff2e2e' : '#a31616';
  ctx.fillRect(-w * 0.42, -h * 0.24, w * 0.2, h * 0.08);
  ctx.fillRect(w * 0.22, -h * 0.24, w * 0.2, h * 0.08);
  if (brake) {
    ctx.fillStyle = 'rgba(255,46,46,0.35)';
    ctx.fillRect(-w * 0.48, -h * 0.3, w * 0.96, h * 0.2);
  }
  // exhaust + nitro flame
  ctx.fillStyle = '#222';
  ctx.fillRect(-w * 0.12, -h * 0.04, w * 0.07, h * 0.05);
  ctx.fillRect(w * 0.05, -h * 0.04, w * 0.07, h * 0.05);
  if (nitro) {
    ctx.fillStyle = '#5ec8ff';
    ctx.beginPath();
    ctx.moveTo(-w * 0.08, 0);
    ctx.lineTo(0, h * 0.34);
    ctx.lineTo(w * 0.08, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffb020';
    ctx.beginPath();
    ctx.moveTo(-w * 0.04, 0);
    ctx.lineTo(0, h * 0.2);
    ctx.lineTo(w * 0.04, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ---- road segment ----
function renderSegment(ctx, width, segment, segIndex) {
  const t = segment.trackDef;
  const p1 = segment.p1.screen;
  const p2 = segment.p2.screen;
  const grass = segIndex % 2 === 0 ? t.ground : t.groundAlt;
  const road = segIndex % 2 === 0 ? t.road : t.roadAlt;
  // ground
  ctx.fillStyle = grass;
  ctx.fillRect(0, p2.y, width, p1.y - p2.y);
  // road
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, road);
  // rumble strips
  const r1 = p1.w / 5;
  const r2 = p2.w / 5;
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, t.rumble[segIndex % 2]);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, t.rumble[segIndex % 2]);
  // lane markers
  if (segIndex % 2 === 0) {
    const l1 = (p1.w * 2) / 3;
    const l2 = (p2.w * 2) / 3;
    const laneW1 = Math.max(1, p1.w / 48);
    const laneW2 = Math.max(1, p2.w / 48);
    ctx.fillStyle = t.lane;
    polygon(ctx, p1.x - l1 - laneW1, p1.y, p1.x - l1 + laneW1, p1.y, p2.x - l2 + laneW2, p2.y, p2.x - l2 - laneW2, p2.y, t.lane);
    polygon(ctx, p1.x + l1 - laneW1, p1.y, p1.x + l1 + laneW1, p1.y, p2.x + l2 + laneW2, p2.y, p2.x + l2 - laneW2, p2.y, t.lane);
  }
  // finish line: checkered band on segment 0
  if (segment.finish) {
    const rows = 2;
    for (let r = 0; r < rows; r += 1) {
      const yTop = lerp(p1.y, p2.y, r / rows);
      const yBot = lerp(p1.y, p2.y, (r + 1) / rows);
      const cols = 12;
      for (let c = 0; c < cols; c += 1) {
        const xL = lerp(p1.x - p1.w, p1.x + p1.w, c / cols);
        const xR = lerp(p1.x - p1.w, p1.x + p1.w, (c + 1) / cols);
        const xL2 = lerp(p2.x - p2.w, p2.x + p2.w, c / cols);
        const xR2 = lerp(p2.x - p2.w, p2.x + p2.w, (c + 1) / cols);
        polygon(ctx, xL, yTop, xR, yTop, xR2, yBot, xL2, yBot, (r + c) % 2 === 0 ? '#f2f2e8' : '#111111');
      }
    }
  }
}

// ---- main render ----
export function renderGame(ctx, race, ui) {
  const width = VIEW.width;
  const height = VIEW.height;
  const track = race.track;
  const player = race.player;
  const baseSegment = track.segments[Math.floor(player.z / SEGMENT_LENGTH) % track.segments.length];
  const basePercent = (player.z % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSegment = track.segments[Math.floor((player.z + PLAYER_Z) / SEGMENT_LENGTH) % track.segments.length];
  const playerPercent = ((player.z + PLAYER_Z) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
  const playerX = player.x * ROAD_WIDTH;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);

  drawSky(ctx, race, playerX, width, height);

  // project segments forward
  const maxy = height;
  let maxY = height;
  for (let n = 0; n < DRAW_DISTANCE; n += 1) {
    const segment = track.segments[(baseSegment.index + n) % track.segments.length];
    segment.looped = segment.index < baseSegment.index;
    segment.fog = 1 - n / DRAW_DISTANCE;
    segment.clip = maxY;
    segment.trackDef = race.trackDef;
    project(segment.p1, playerX - x, playerY + CAMERA_HEIGHT, player.z - (segment.looped ? track.length : 0), width, height);
    project(segment.p2, playerX - x - dx, playerY + CAMERA_HEIGHT, player.z - (segment.looped ? track.length : 0), width, height);
    x += dx;
    dx += segment.curve;
    if (segment.p1.camera.z <= CAMERA_DEPTH || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxY) continue;
    renderSegment(ctx, width, segment, segment.index);
    maxY = segment.p1.screen.y;
  }
  void maxy;

  // sprites + cars, far to near
  for (let n = DRAW_DISTANCE - 1; n > 0; n -= 1) {
    const segment = track.segments[(baseSegment.index + n) % track.segments.length];
    if (segment.p1.camera.z <= CAMERA_DEPTH) continue;
    for (const sprite of segment.sprites) {
      const spriteScale = segment.p1.screen.scale;
      const spriteX = segment.p1.screen.x + (spriteScale * sprite.offset * ROAD_WIDTH * width / 2);
      const spriteY = segment.p1.screen.y;
      const spriteW = sprite.w * spriteScale * width / 2;
      const spriteH = spriteW * 0.9;
      if (spriteY < segment.clip && spriteY > 0) {
        drawSprite(ctx, sprite.type, spriteX, spriteY, spriteW, spriteH, race.trackDef, race.time);
      }
    }
    // rivals on this segment
    for (const r of race.rivals) {
      const rel = (r.z - player.z + track.length) % track.length;
      if (rel < SEGMENT_LENGTH * n || rel >= SEGMENT_LENGTH * (n + 1)) continue;
      const carScale = segment.p1.screen.scale;
      const carX = segment.p1.screen.x + (carScale * r.offset * ROAD_WIDTH * width / 2);
      const carY = segment.p1.screen.y;
      const w = 200 * carScale * width / 2 * 1.15;
      const h = w * 0.62;
      if (carY < segment.clip) {
        drawCarSprite(ctx, carX, carY, w, h, r, { brake: r.braking });
      }
    }
  }

  // player car
  const bounce = Math.sin(race.time * 31) * Math.min(1, player.speed / player.def.topSpeed) * 2;
  const pw = 300;
  const ph = pw * 0.62;
  const px = width / 2 + player.steer * 12;
  const py = height - 24 + bounce;
  drawCarSprite(ctx, px, py, pw, ph, player, {
    brake: ui?.braking,
    drift: player.drifting ? player.drift : player.steer * 0.4,
    nitro: player.nitroActive,
  });

  // drift smoke at the player car
  if (player.drifting && player.speed > 800) {
    spawnSmoke(px - 90, py - 8, 2, 'rgba(235,235,235,0.6)');
    spawnSmoke(px + 90, py - 8, 2, 'rgba(235,235,235,0.6)');
  }
  if (player.offroad && player.speed > 600) {
    spawnSmoke(px, py - 4, 1, 'rgba(190,160,110,0.6)');
  }
  updateParticles(1 / 60);
  drawParticles(ctx);

  // weather overlays
  if (race.trackDef.weather === 'rain') drawRain(ctx, width, height, race.time);
  if (race.trackDef.weather === 'dust') drawDust(ctx, width, height, race.time);

  // speed lines at high speed / nitro
  const speedRatio = player.speed / player.def.topSpeed;
  if (speedRatio > 0.72 || player.nitroActive) drawSpeedLines(ctx, width, height, speedRatio, player.nitroActive);

  // fog wash at the horizon
  const fogGrad = ctx.createLinearGradient(0, height * 0.3, 0, height * 0.55);
  fogGrad.addColorStop(0, 'rgba(0,0,0,0)');
  fogGrad.addColorStop(1, race.trackDef.fog);
  ctx.fillStyle = fogGrad;
  ctx.fillRect(0, height * 0.3, width, height * 0.25);
}

function drawRain(ctx, width, height, time) {
  ctx.strokeStyle = 'rgba(180,210,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 90; i += 1) {
    const rx = (i * 97.3 + time * 320) % width;
    const ry = (i * 61.7 + time * 900) % height;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 6, ry + 18);
  }
  ctx.stroke();
}

function drawDust(ctx, width, height, time) {
  ctx.fillStyle = 'rgba(214,164,110,0.16)';
  for (let i = 0; i < 26; i += 1) {
    const dx = (i * 173.1 + time * 40) % width;
    const dy = (i * 89.7 + time * 12) % (height * 0.6) + height * 0.3;
    ctx.beginPath();
    ctx.arc(dx, dy, 3 + (i % 5), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSpeedLines(ctx, width, height, ratio, nitro) {
  const count = nitro ? 22 : Math.floor(8 + ratio * 8);
  ctx.strokeStyle = nitro ? 'rgba(140,220,255,0.5)' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < count; i += 1) {
    const side = i % 2 === 0 ? 0 : 1;
    const sx = side === 0 ? (i * 53) % 110 : width - ((i * 47) % 110);
    const sy = (i * 131) % height;
    const len = 26 + ratio * 46;
    // diagonal streaks, confined to the outer edges of the frame
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (side === 0 ? -10 : 10), sy + len);
  }
  ctx.stroke();
}
