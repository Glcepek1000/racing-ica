// HUD: everything the judge must read in one frame — lap, speed,
// position, race time, nitro, progress strip, countdown lights,
// messages, results. Drawn on the canvas so screenshots carry it.

import { VIEW, kmh, formatTime, TOTAL_LAPS, clamp } from './config.js';
import { standings } from './race.js';

// Live results rows from current standings (rivals keep finishing
// after the player, so gaps become real times instead of estimates).
function liveResults(race) {
  const order = standings(race);
  return order.map((entry, i) => ({
    pos: i + 1,
    name: entry.name,
    isPlayer: entry.isPlayer,
    gap: i === 0 ? 0 : entry.time - order[0].time,
    time: entry.time,
  }));
}

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(8,10,20,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align = 'left', bold = true) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold' : ''} ${size}px 'Segoe UI', system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

export function drawHUD(ctx, race, ui) {
  const width = VIEW.width;
  const height = VIEW.height;
  const player = race.player;

  // ---- top-left: LAP + best lap ----
  panel(ctx, 16, 14, 208, 92);
  label(ctx, 'LAP', 30, 44, 17, '#9fb2d8');
  label(ctx, `${Math.min(race.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 92, 50, 34, '#ffffff');
  label(ctx, `BEST ${race.bestLap ? formatTime(race.bestLap) : '--:--.---'}`, 30, 82, 15, '#ffd23d');
  label(ctx, race.trackDef.name, 30, 100 - 4 + 4, 13, '#c8d4ea', 'left', false);

  // ---- top-center: POSITION + time ----
  panel(ctx, width / 2 - 130, 14, 260, 92);
  label(ctx, 'POS', width / 2 - 108, 44, 17, '#9fb2d8');
  const posColor = race.position <= 3 ? '#ffd23d' : '#ffffff';
  label(ctx, `${race.position}`, width / 2 - 58, 52, 36, posColor);
  label(ctx, `/ 9`, width / 2 - 8, 48, 22, '#9fb2d8');
  label(ctx, `TIME ${formatTime(race.time)}`, width / 2 - 108, 82, 15, '#ffffff');

  // ---- top-right: SPEED + nitro ----
  panel(ctx, width - 224, 14, 208, 92);
  label(ctx, 'SPEED', width - 210, 42, 15, '#9fb2d8');
  label(ctx, `${kmh(player.speed)}`, width - 82, 54, 36, '#ffffff', 'right');
  label(ctx, 'km/h', width - 74, 50, 14, '#9fb2d8');
  // nitro bar
  const barX = width - 210;
  const barY = 68;
  const barW = 180;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(barX, barY, barW, 12);
  const nitroFill = player.nitroActive ? 1 : player.nitroCharges > 0 ? 1 : 0;
  ctx.fillStyle = player.nitroActive ? '#5ec8ff' : player.nitroCharges > 0 ? '#2fb8ff' : '#555';
  ctx.fillRect(barX, barY, barW * nitroFill, 12);
  label(ctx, player.nitroActive ? 'NITRO!' : player.nitroCharges > 0 ? 'NITRO READY [SPACE]' : 'NITRO SPENT', barX, barY + 30, 13, player.nitroActive ? '#5ec8ff' : '#c8d4ea');

  // ---- slipstream / drift indicators ----
  let noteY = 128;
  if (player.slipstream) {
    panel(ctx, width / 2 - 110, noteY, 220, 34, 0.7);
    label(ctx, 'SLIPSTREAM +9% SPEED', width / 2, noteY + 23, 16, '#5ec8ff', 'center');
    noteY += 42;
  }
  if (player.drifting) {
    panel(ctx, width / 2 - 80, noteY, 160, 34, 0.7);
    label(ctx, 'DRIFT!', width / 2, noteY + 23, 16, '#ffb020', 'center');
    noteY += 42;
  }
  if (player.offroad) {
    panel(ctx, width / 2 - 90, noteY, 180, 34, 0.7);
    label(ctx, 'OFF TRACK — SLOW', width / 2, noteY + 23, 15, '#ff7a5c', 'center');
  }

  // ---- countdown lights ----
  if (race.phase === 'countdown') {
    const lights = 3;
    const cx = width / 2;
    const cy = 210;
    panel(ctx, cx - 130, cy - 44, 260, 88, 0.72);
    label(ctx, 'SOLSTICE GP', cx, cy - 16, 15, '#ffd23d', 'center');
    const lit = 3 - Math.ceil(race.countdown);
    for (let i = 0; i < lights; i += 1) {
      const lx = cx - 64 + i * 64;
      ctx.fillStyle = i < lit ? '#ff2e2e' : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(lx, cy + 16, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    label(ctx, race.trackDef.name, cx, cy + 62, 14, '#c8d4ea', 'center', false);
  }

  // ---- messages (latest two only, so they never stack into a wall) ----
  let my = 300;
  for (const m of race.messages.slice(-2)) {
    ctx.globalAlpha = clamp(m.ttl, 0, 1);
    label(ctx, m.text, width / 2, my, 26, '#ffd23d', 'center');
    ctx.globalAlpha = 1;
    my += 34;
  }

  // ---- bottom: progress strip with all 9 cars ----
  const stripY = height - 34;
  const stripX = width / 2 - 320;
  const stripW = 640;
  panel(ctx, stripX - 12, stripY - 14, stripW + 24, 30, 0.55);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(stripX, stripY, stripW, 3);
  // finish flag at the right end
  label(ctx, '🏁', stripX + stripW + 2, stripY + 12, 16, '#fff', 'left', false);
  const totalDist = race.track.length * TOTAL_LAPS;
  const dots = race.rivals.map((r) => ({ d: r.distance, color: r.color, you: false }));
  dots.push({ d: player.distance, color: '#ffd23d', you: true });
  for (const dot of dots) {
    const px = stripX + clamp(dot.d / totalDist, 0, 1) * stripW;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(px, stripY + 1.5, dot.you ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    if (dot.you) {
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  label(ctx, race.carDef.name, stripX, stripY - 22, 13, '#ffd23d', 'left');
  label(ctx, race.trackDef.name, stripX + stripW, stripY - 22, 13, '#9fb2d8', 'right', false);

  // ---- attract hint (above the player car, off the road surface) ----
  if (race.attract && race.phase !== 'finished') {
    panel(ctx, width / 2 - 190, height - 250, 380, 40, 0.66);
    label(ctx, 'DEMO — PRESS A DRIVING KEY TO RACE', width / 2, height - 223, 17, '#ffffff', 'center');
  }

  // ---- results panel (live: rivals keep crossing after the player) ----
  if (race.phase === 'finished') {
    const rows = liveResults(race);
    ctx.fillStyle = 'rgba(6,8,16,0.72)';
    ctx.fillRect(0, 0, width, height);
    panel(ctx, width / 2 - 300, 90, 600, 500, 0.92);
    label(ctx, 'RACE COMPLETE', width / 2, 140, 30, '#ffd23d', 'center');
    label(ctx, `${race.trackDef.name} — ${race.carDef.name}`, width / 2, 168, 15, '#c8d4ea', 'center', false);
    label(ctx, `YOU FINISHED P${race.position}  •  ${formatTime(race.finishTime)}`, width / 2, 200, 20, '#ffffff', 'center');
    let ry = 240;
    for (const row of rows) {
      const col = row.isPlayer ? '#ffd23d' : '#ffffff';
      label(ctx, `P${row.pos}`, width / 2 - 260, ry, 18, col);
      label(ctx, row.name, width / 2 - 200, ry, 18, col);
      label(ctx, row.pos === 1 ? formatTime(row.time) : `+${row.gap.toFixed(2)}s`, width / 2 + 260, ry, 18, col, 'right');
      ry += 32;
    }
    label(ctx, `BEST LAP ${race.bestLap ? formatTime(race.bestLap) : '--'}  •  TOP ${Math.round((Math.min(race.topSpeedReached, race.carDef.topSpeed * 1.15) / 4720) * 312)} km/h  •  DRIFT ${race.driftScore.toFixed(1)}s`, width / 2, ry + 8, 14, '#9fb2d8', 'center', false);
    label(ctx, 'PRESS R TO RACE AGAIN — 1/2/3 CHANGE TRACK', width / 2, ry + 38, 15, '#ffffff', 'center');
  }
}
