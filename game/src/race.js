// Race state: countdown, lap counting (idempotent), positions,
// timing, finish + results. Owns the rules; rendering lives in render.js,
// physics in car.js / opponents.js.

import { TOTAL_LAPS, RACE_RULES, formatTime } from './config.js';
import { createPlayerCar, resetPlayerCar, refillNitro, applyCollision } from './car.js';
import { createRivals, resetRivals } from './opponents.js';
import { buildTrack } from './track.js';

export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

export function createRace(trackDef, carDef) {
  const track = buildTrack(trackDef);
  const player = createPlayerCar(carDef, track);
  const rivals = createRivals(track.length);
  const race = {
    trackDef,
    track,
    player,
    rivals,
    carDef,
    phase: PHASE_COUNTDOWN,
    countdown: RACE_RULES.countdownSeconds,
    time: 0,
    lap: 1,
    lapStartTime: 0,
    lapTimes: [],
    bestLap: 0,
    // first start-line crossing only arms lap 1 (grid starts behind it)
    startCrossed: false,
    position: 9,
    totalCars: 9,
    finished: false,
    finishTime: 0,
    results: null,
    messages: [],
    driftScore: 0,
    collisions: 0,
    topSpeedReached: 0,
    attract: true,
    // clock that keeps running after the player finishes, so rivals
    // crossing later get real (not frozen) finish times
    afterFinish: 0,
  };
  resetRace(race);
  return race;
}

export function resetRace(race) {
  resetPlayerCar(race.player, race.carDef, race.track);
  resetRivals(race.rivals, race.track.length, race.carDef.topSpeed);
  // Player starts on the last grid row (P9), rivals ahead.
  race.player.z = race.track.length - 5 * 260;
  race.phase = PHASE_COUNTDOWN;
  race.countdown = RACE_RULES.countdownSeconds;
  race.time = 0;
  race.lap = 1;
  race.lapStartTime = 0;
  race.lapTimes = [];
  race.bestLap = 0;
  race.startCrossed = false;
  race.position = 9;
  race.finished = false;
  race.finishTime = 0;
  race.results = null;
  race.messages = [];
  race.driftScore = 0;
  race.collisions = 0;
  race.topSpeedReached = 0;
  race.afterFinish = 0;
}

export function switchTrack(race, trackDef) {
  race.trackDef = trackDef;
  race.track = buildTrack(trackDef);
  resetRace(race);
}

export function switchCar(race, carDef) {
  race.carDef = carDef;
  resetRace(race);
}

function pushMessage(race, text, ttl = 2.2) {
  // identical message already showing: refresh it instead of stacking
  const last = race.messages[race.messages.length - 1];
  if (last && last.text === text && last.ttl > 0.5) {
    last.ttl = ttl;
    return;
  }
  race.messages.push({ text, ttl });
}

// Idempotent lap crossing: only when z wraps past the track length,
// exactly once per wrap. Called with the player's pre/post z.
export function checkLapCrossing(race, prevZ) {
  const length = race.track.length;
  if (prevZ < length && race.player.z >= length) {
    race.player.z -= length;
    // The grid sits behind the line: the first crossing only arms lap 1.
    if (!race.startCrossed) {
      race.startCrossed = true;
      race.lapStartTime = race.time;
      return;
    }
    const lapTime = race.time - race.lapStartTime;
    if (race.lap >= 1 && lapTime > 5) {
      race.lapTimes.push(lapTime);
      if (!race.bestLap || lapTime < race.bestLap) race.bestLap = lapTime;
    }
    race.lap += 1;
    race.lapStartTime = race.time;
    refillNitro(race.player);
    if (race.lap > TOTAL_LAPS) {
      finishRace(race);
    } else if (race.lap === TOTAL_LAPS) {
      pushMessage(race, 'FINAL LAP — NITRO REFILLED', 2.6);
    } else {
      pushMessage(race, `LAP ${race.lap}/${TOTAL_LAPS} — NITRO REFILLED`, 2.2);
    }
  }
}

function finishRace(race) {
  race.phase = PHASE_FINISHED;
  race.finished = true;
  race.finishTime = race.time;
  race.player.finished = true;
  // recompute position now: finished rivals rank by finish time, and a
  // rival may have crossed a fraction before the player did
  computePosition(race);
  const order = standings(race);
  race.results = order.map((entry, i) => ({
    pos: i + 1,
    name: entry.name,
    isPlayer: entry.isPlayer,
    color: entry.color,
    gap: i === 0 ? 0 : entry.time - order[0].time,
    time: entry.time,
  }));
  pushMessage(race, 'FINISH!', 4);
}

// Full standings by total race distance (player + rivals).
export function standings(race) {
  const entries = race.rivals.map((r) => ({
    name: r.name,
    color: r.color,
    isPlayer: false,
    finished: r.finished,
    distance: r.distance,
    time: r.finished ? r.finishTime : race.time + Math.max(0, (race.track.length * TOTAL_LAPS - r.distance) / Math.max(1, r.speed)),
  }));
  entries.push({
    name: 'YOU',
    color: race.carDef.color,
    isPlayer: true,
    finished: race.finished,
    distance: race.player.distance,
    time: race.finished ? race.finishTime : race.time + Math.max(0, (race.track.length * TOTAL_LAPS - race.player.distance) / Math.max(1, race.player.speed)),
  });
  // Finished cars rank by finish time; the rest by distance.
  entries.sort((a, b) => {
    if (a.finished && b.finished) return a.time - b.time;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.distance - a.distance;
  });
  return entries;
}

export function computePosition(race) {
  const order = standings(race);
  const idx = order.findIndex((e) => e.isPlayer);
  race.position = idx + 1;
  return race.position;
}

// Rival finish: when a rival completes 3 laps, stamp its finish time.
// After the player finishes, the clock is race.time + afterFinish.
function checkRivalFinish(race) {
  for (const r of race.rivals) {
    if (!r.finished && r.lap > TOTAL_LAPS) {
      r.finished = true;
      r.finishTime = race.time + (race.afterFinish || 0);
    }
  }
}

// Player-vs-rival collision: overlapping z + lateral offset.
function checkCollisions(race) {
  const p = race.player;
  if (p.bumped > 0) return;
  for (const r of race.rivals) {
    if (r.finished) continue;
    let dz = r.z - p.z;
    if (dz < 0) dz += race.track.length;
    if (dz < 0) dz = 0;
    const ahead = dz < 220 && dz >= 0;
    const behind = r.z < p.z && p.z - r.z < 220;
    const near = ahead || behind;
    if (near && Math.abs(r.offset - p.x) < 0.32) {
      applyCollision(p, r.offset > p.x ? -1 : 1);
      race.collisions += 1;
      pushMessage(race, 'CONTACT!', 1.2);
      return;
    }
  }
}

// One race tick. `input` is the control state; `stepCar`/`stepRivals`
// are injected so shots.js can drive the same simulation deterministically.
export function stepRace(race, input, dt, stepCar, stepRivalsFn) {
  // countdown phase: cars held, lights tick
  if (race.phase === PHASE_COUNTDOWN) {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = PHASE_RACING;
      race.lapStartTime = 0;
      pushMessage(race, 'GO!', 1.4);
    }
    return;
  }
  if (race.phase === PHASE_FINISHED) {
    // let the field roll on behind the results panel; the after-finish
    // clock keeps rival finish times real, and the position tracks the
    // live table (a rival crossing after the player can move the player)
    race.afterFinish += dt;
    stepRivalsFn(race.rivals, dt, race.track, race.player.distance, race.lap, race.time);
    checkRivalFinish(race);
    computePosition(race);
    return;
  }

  race.time += dt;
  // messages decay
  for (const m of race.messages) m.ttl -= dt;
  race.messages = race.messages.filter((m) => m.ttl > 0);

  // slipstream: a rival 60..900 units ahead, laterally close
  let slipstream = false;
  for (const r of race.rivals) {
    let dz = r.z - race.player.z;
    if (dz < 0) dz += race.track.length;
    if (dz > 60 && dz < 900 && Math.abs(r.offset - race.player.x) < 0.4) {
      slipstream = true;
      break;
    }
  }

  const prevZ = race.player.z;
  const seg = race.track.segments[Math.floor(race.player.z / 200) % race.track.segments.length];
  const events = stepCar(race.player, input, dt, seg.curve, race.trackDef.grip, slipstream);
  // drift time accumulates while the car holds a drift (seconds, 1 decimal in the HUD)
  if (race.player.drifting) race.driftScore += dt;
  if (events.nitroUsed) pushMessage(race, 'NITRO!', 1.4);
  race.topSpeedReached = Math.max(race.topSpeedReached, race.player.speed);

  checkLapCrossing(race, prevZ);
  stepRivalsFn(race.rivals, dt, race.track, race.player.distance, race.lap, race.time);
  checkRivalFinish(race);
  checkCollisions(race);
  computePosition(race);
}

export function raceSummary(race) {
  return {
    track: race.trackDef.name,
    car: race.carDef.name,
    phase: race.phase,
    time: race.time,
    lap: Math.min(race.lap, TOTAL_LAPS),
    laps: TOTAL_LAPS,
    position: race.position,
    bestLap: race.bestLap ? formatTime(race.bestLap) : '--:--.---',
    lapTimes: race.lapTimes.map((t) => formatTime(t)),
    drifts: Number(race.driftScore.toFixed(1)),
    collisions: race.collisions,
    topKmh: Math.round((race.topSpeedReached / 4720) * 312),
  };
}
