// Rival AI: 8 opponents with distinct skill, pace and racing lines.
// Each rival follows the road and holds a lateral offset. A mild
// rubber-band (0.95x ahead / 1.06x behind, only outside ±1600) keeps a
// broken field from spreading out — skill and driving decide the race.

import { clamp, RIVAL_NAMES, RIVAL_COLORS, RACE_RULES } from './config.js';
import { makeRng, hashSeed } from './rng.js';

export function createRivals(trackLength) {
  const rivals = [];
  for (let i = 0; i < 8; i += 1) {
    const rng = makeRng(hashSeed(`rival-${i}-solstice`));
    rivals.push({
      id: i,
      name: RIVAL_NAMES[i],
      color: RIVAL_COLORS[i],
      // skill 0..1: pace, cornering, aggression
      skill: 0.62 + rng.range(-0.12, 0.22),
      baseSpeed: 0,
      // lateral offset on the road (-0.8..0.8), drifts slowly
      offset: rng.range(-0.7, 0.7),
      offsetTarget: rng.range(-0.7, 0.7),
      offsetTimer: rng.range(2, 6),
      z: 0,
      speed: 0,
      lap: 1,
      distance: 0,
      // staggered grid slots behind the start line
      gridSlot: i,
      wobble: rng.range(0.5, 1.5),
      finished: false,
      finishTime: 0,
      // first start-line crossing only arms lap 1 (see stepRivals)
      started: false,
      braking: false,
      // per-rival seeded rng: deterministic wandering (no Math.random)
      rng,
    });
  }
  return rivals;
}

// Grid: player starts P9 (last); rivals staggered ahead in two columns.
export function resetRivals(rivals, trackLength, playerTopSpeed) {
  rivals.forEach((r, i) => {
    const row = Math.floor(i / 2);
    const col = i % 2 === 0 ? -0.42 : 0.42;
    r.z = trackLength - (row + 1) * 260;
    r.offset = col;
    r.offsetTarget = col;
    r.speed = 0;
    r.lap = 1;
    r.distance = 0;
    r.baseSpeed = playerTopSpeed * (0.88 + r.skill * 0.18); // 0.97x..1.03x:
    // the sharpest rivals are genuinely faster than the player on a
    // straight — winning takes nitro, slipstream and clean corners,
    // not just holding the throttle (the mild band cannot gift it)
    r.finished = false;
    r.finishTime = 0;
    r.started = false;
    r.braking = false;
  });
}

// One AI tick. `playerDistance` is the player's total race distance.
// Returns nothing; mutates rivals in place.
export function stepRivals(rivals, dt, track, playerDistance, playerLap, raceTime) {
  const trackLength = track.length;
  for (const r of rivals) {
    if (r.finished) continue;
    // --- rubber-banding (safety net only, not the race): a rival far
    // ahead eases off slightly, a rival far behind catches up slightly.
    // The window is wide (±1600) and the factors mild (0.95x / 1.06x),
    // so car skill and driving — not the band — decide the result.
    const gap = r.distance - playerDistance;
    let target = r.baseSpeed;
    if (gap > 1600) target *= RACE_RULES.rubberBandNear; // far ahead: ease off
    else if (gap < -1600) target *= RACE_RULES.rubberBandFar; // far behind: catch up
    // early-race pack behaviour: rivals bunch for the first 20 seconds
    if (raceTime < 20) target *= 0.94;
    // --- accelerate toward target, ease in corners ---
    const seg = track.segments[Math.floor(r.z / 200) % track.segments.length];
    const corner = Math.min(1, Math.abs(seg.curve) / 4);
    const cornerFactor = 1 - corner * 0.24 * (1.15 - r.skill);
    const want = target * cornerFactor;
    r.braking = r.speed > want;
    if (r.speed < want) r.speed += 2100 * dt * (0.8 + r.skill * 0.4);
    else r.speed -= 2800 * dt;
    r.speed = clamp(r.speed, 0, want * 1.05);

    // --- lateral: wander toward offsetTarget, avoid neighbours ---
    r.offsetTimer -= dt;
    if (r.offsetTimer <= 0) {
      r.offsetTarget = clamp(r.offsetTarget + (r.rng.next() - 0.5) * 0.9, -0.8, 0.8);
      r.offsetTimer = 3 + r.rng.next() * 5;
    }
    r.offset += (r.offsetTarget - r.offset) * Math.min(1, dt * 0.8);

    r.z += r.speed * dt;
    r.distance += r.speed * dt;
    if (r.z >= trackLength) {
      r.z -= trackLength;
      // first crossing only arms lap 1 (grid starts behind the line)
      if (r.started) r.lap += 1;
      else r.started = true;
    }
  }
  // --- separation: rivals never overlap each other ---
  for (let i = 0; i < rivals.length; i += 1) {
    for (let j = i + 1; j < rivals.length; j += 1) {
      const a = rivals[i];
      const b = rivals[j];
      if (a.finished || b.finished) continue;
      const dz = Math.abs(a.z - b.z);
      if (dz < 160 && Math.abs(a.offset - b.offset) < 0.35) {
        const push = a.offset <= b.offset ? -1 : 1;
        a.offset = clamp(a.offset + push * 0.12, -0.85, 0.85);
        b.offset = clamp(b.offset - push * 0.12, -0.85, 0.85);
      }
    }
  }
}

// Total race distance (laps completed * length + z) for ranking.
export function rivalDistance(r) {
  return r.distance;
}
