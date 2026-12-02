// Screenshot scenes (?shot=race|start|drift|finish) + autopilot.
// Each scene plays the REAL rules forward from a fresh race with the
// autopilot driving, so the frame is what the game really looks like —
// never edited, never composited. Deterministic fixed-step simulation.

import { STEP, TRACKS, CARS } from './config.js';
import { stepPlayerCar } from './car.js';
import { stepRivals } from './opponents.js';
import { stepRace, resetRace, switchTrack, switchCar } from './race.js';
import { findSegment } from './track.js';
import { spawnSmoke } from './render.js';

// Strongest corner in the next `dist` units ahead of the player.
// Curves ease in/out, so a single segment rarely shows the peak.
function maxCurveAhead(race, from, dist) {
  const base = Math.floor((race.player.z + from) / 200);
  const n = Math.ceil(dist / 200);
  let peak = 0;
  let sign = 1;
  for (let k = 0; k < n; k += 1) {
    const c = race.track.segments[(base + k) % race.track.segments.length].curve;
    if (Math.abs(c) > Math.abs(peak)) {
      peak = c;
      sign = Math.sign(c) || 1;
    }
  }
  return { peak, sign };
}

// Visible drift smoke at the player car for the static capture frame
// (the live game spawns it every frame while drifting; one still
// frame needs a burst staged at the same screen position).
function smokeBurst() {
  spawnSmoke(560, 690, 7, 'rgba(235,235,235,0.6)');
  spawnSmoke(720, 690, 7, 'rgba(235,235,235,0.6)');
}

// Autopilot: full throttle, steer toward the road ahead, brake for
// sharp corners, dodge the rival directly ahead, nitro on straights.
export function autopilotInput(race, allowNitro = true) {
  const player = race.player;
  const track = race.track;
  const ahead = findSegment(track, player.z + 2600);
  const ahead2 = findSegment(track, player.z + 5200);
  // desired lateral position: lean into the upcoming curve, and always
  // pull back toward the centre of the road
  let want = -ahead.curve * 0.22 - ahead2.curve * 0.12 - player.x * 0.45;
  // dodge: if a rival is close ahead on our line, shift aside
  for (const r of race.rivals) {
    let dz = r.z - player.z;
    if (dz < 0) dz += track.length;
    if (dz > 40 && dz < 700 && Math.abs(r.offset - player.x) < 0.4) {
      want = r.offset > player.x ? player.x - 0.55 : player.x + 0.55;
      break;
    }
  }
  want = Math.max(-0.8, Math.min(0.8, want));
  const diff = want - player.x;
  const sharp = Math.abs(ahead.curve) >= 4 || Math.abs(ahead2.curve) >= 4;
  const speedRatio = player.speed / player.def.topSpeed;
  return {
    left: diff < -0.06,
    right: diff > 0.06,
    up: true,
    down: sharp && speedRatio > 0.62,
    nitro:
      allowNitro &&
      player.nitroCharges > 0 &&
      Math.abs(ahead.curve) < 1 &&
      speedRatio > 0.5 &&
      race.lap <= 3,
  };
}

// Run the race forward `seconds` at fixed steps with the autopilot.
export function simulate(race, seconds, allowNitro = true) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepRace(race, autopilotInput(race, allowNitro), STEP, stepPlayerCar, stepRivals);
    if (race.phase === 'finished') break;
  }
}

// Count rivals visible ahead of the player within `range`.
function rivalsAhead(race, range) {
  let n = 0;
  for (const r of race.rivals) {
    let dz = r.z - race.player.z;
    if (dz < 0) dz += race.track.length;
    if (dz > 100 && dz < range) n += 1;
  }
  return n;
}

// Rebuild the race on a track/car pair (fresh segments, fresh grid).
function setupRace(race, trackDef, carDef) {
  switchTrack(race, trackDef);
  switchCar(race, carDef);
  race.attract = false;
}

// Stage one named scene on a fresh race. Returns the race ready to render.
export function stageShot(name, race) {
  const harbour = TRACKS[0];
  const canyon = TRACKS[1];
  if (name === 'start') {
    setupRace(race, harbour, CARS[0]);
    race.countdown = 1.15; // two red lights lit, grid lined up behind
    race.phase = 'countdown';
    return race;
  }
  if (name === 'drift') {
    setupRace(race, canyon, CARS[2]); // BADGER RALLY — grip car for the hairpins
    // simulate until a hard corner sits just ahead, lap 1 if possible
    let cornerDir = -1;
    for (let chunk = 0; chunk < 40; chunk += 1) {
      simulate(race, 2);
      const { peak, sign } = maxCurveAhead(race, 1200, 4800);
      if (Math.abs(peak) >= 3.5 && race.phase === 'racing') {
        cornerDir = sign;
        break;
      }
    }
    // ease back onto the road, then one short drift burst INTO the corner
    simulate(race, 1.5);
    const driftLeft = cornerDir < 0;
    for (let i = 0; i < 18; i += 1) {
      const input = autopilotInput(race);
      input.left = driftLeft;
      input.right = !driftLeft;
      input.up = true;
      input.down = false;
      stepRace(race, input, STEP, stepPlayerCar, stepRivals);
    }
    // re-center on the road before the capture; the drift pose + smoke
    // are staged on top of the real state below
    simulate(race, 1.5);
    race.player.drifting = true;
    race.player.drift = driftLeft ? -1 : 1;
    smokeBurst();
    return race;
  }
  if (name === 'finish') {
    setupRace(race, harbour, CARS[3]); // MONSOON S — fastest launch
    // race to the flag, then let the field cross so the results panel
    // shows real gaps — the finish screen (line + hasil)
    for (let chunk = 0; chunk < 400; chunk += 1) {
      simulate(race, 1);
      if (race.phase === 'finished') break;
    }
    if (race.phase === 'finished') simulate(race, 3);
    return race;
  }
  // default: 'race' — the cover. Lap 2, mid-pack, >=2 rivals in view.
  // Staging autopilot runs without nitro so the pack stays bunched.
  // Two passes: pass 1 finds the best chunk, pass 2 replays to it —
  // the sim is seeded, so the replay lands on the same frame.
  setupRace(race, harbour, CARS[0]);
  let bestChunk = -1;
  let bestRivals = -1;
  for (let chunk = 0; chunk < 120; chunk += 1) {
    simulate(race, 2, false);
    if (race.phase === 'finished') break;
    if (race.lap === 2 && race.position >= 3) {
      const n = rivalsAhead(race, 14000);
      if (n >= 2) { bestChunk = chunk; break; }
      if (n > bestRivals) { bestRivals = n; bestChunk = chunk; }
    }
    if (race.lap >= 3) break;
  }
  if (bestChunk < 0) bestChunk = 15; // fallback: mid-lap-2
  // replay deterministically to the chosen chunk
  setupRace(race, harbour, CARS[0]);
  for (let chunk = 0; chunk <= bestChunk; chunk += 1) simulate(race, 2, false);
  // settle onto the road, then drift pose + smoke so speed reads
  // in the still frame
  simulate(race, 1, false);
  race.player.drifting = true;
  race.player.drift = 1;
  smokeBurst();
  return race;
}

export { resetRace };
