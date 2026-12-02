// Player car: physics, steering, drift, nitro, slipstream, off-road.
// Pure state + step function — no rendering, no input polling here;
// main.js feeds it { left, right, up, down, nitro } each tick.

import { clamp, RACE_RULES } from './config.js';
import { SEGMENT_LENGTH, ROAD_WIDTH } from './config.js';

export function createPlayerCar(carDef, track) {
  return {
    def: carDef,
    // x: lateral position in road-width units (-1..1 on road, beyond = off-road)
    x: 0,
    z: 0,
    speed: 0,
    // steering + drift state
    steer: 0,
    drift: 0, // -1..1, nonzero while drifting
    drifting: false,
    driftTime: 0,
    // nitro: charges refill to nitroPerLap at every lap line
    nitroCharges: RACE_RULES.nitroPerLap,
    nitroTime: 0,
    nitroActive: false,
    // slipstream: true while tucked behind a rival
    slipstream: false,
    // off-road + collision flags for HUD/audio
    offroad: false,
    bumped: 0,
    // lap bookkeeping lives in race.js; car only reports distance
    distance: 0,
    finished: false,
  };
}

export function resetPlayerCar(car, carDef, track) {
  car.def = carDef;
  car.x = 0;
  car.z = 0;
  car.speed = 0;
  car.steer = 0;
  car.drift = 0;
  car.drifting = false;
  car.driftTime = 0;
  car.nitroCharges = RACE_RULES.nitroPerLap;
  car.nitroTime = 0;
  car.nitroActive = false;
  car.slipstream = false;
  car.offroad = false;
  car.bumped = 0;
  car.distance = 0;
  car.finished = false;
}

// One physics tick. `roadCurve` is the curve of the segment under the car.
// Returns events for the frame: { driftStarted, nitroUsed, offroad }.
export function stepPlayerCar(car, input, dt, roadCurve, trackGrip, slipstream) {
  const events = { driftStarted: false, nitroUsed: false };
  const def = car.def;
  const maxSpeed = def.topSpeed * trackGrip;
  const speedPercent = car.speed / maxSpeed;

  // --- nitro: one charge per lap, Space, only while moving ---
  car.nitroActive = false;
  if (input.nitro && car.nitroCharges > 0 && car.nitroTime <= 0 && car.speed > maxSpeed * 0.25) {
    car.nitroCharges -= 1;
    car.nitroTime = RACE_RULES.nitroDuration;
    events.nitroUsed = true;
  }
  if (car.nitroTime > 0) {
    car.nitroTime -= dt;
    car.nitroActive = true;
  }
  const nitroFactor = car.nitroActive ? RACE_RULES.nitroBoost : 1;
  const slipFactor = slipstream ? RACE_RULES.slipstreamBoost : 1;
  car.slipstream = slipstream;
  const effectiveMax = maxSpeed * nitroFactor * slipFactor;

  // --- longitudinal ---
  if (input.up) {
    car.speed += def.accel * dt;
  } else if (input.down) {
    car.speed -= def.brake * dt;
  } else {
    car.speed -= maxSpeed * 0.12 * dt;
  }
  // off-road drag
  car.offroad = Math.abs(car.x) > 1;
  if (car.offroad) car.speed -= maxSpeed * 0.55 * dt;
  // collisions are applied by race.js via applyCollision()
  if (car.bumped > 0) car.bumped -= dt;
  car.speed = clamp(car.speed, 0, effectiveMax * 1.02);
  // light engine braking when over the non-nitro max and nitro ends
  if (!car.nitroActive && !slipstream && car.speed > maxSpeed) {
    car.speed -= (car.speed - maxSpeed) * 1.6 * dt;
  }

  // --- lateral: steering scales with speed; centrifugal push from curve ---
  const steerTarget = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const steerRate = 2.6 * def.steer;
  car.steer += (steerTarget - car.steer) * Math.min(1, steerRate * dt * 3);
  const dx = dt * 2.4 * speedPercent * car.steer * def.grip;
  car.x += dx;
  // curve pushes the car outward (centrifugal force)
  car.x -= dt * speedPercent * roadCurve * 0.28;

  // --- drift: hard steer at speed, or steer + brake ---
  const wantDrift = Math.abs(car.steer) > 0.75 && speedPercent > 0.55;
  if (wantDrift && !car.drifting) {
    car.drifting = true;
    car.driftTime = 0;
    car.drift = Math.sign(car.steer);
    events.driftStarted = true;
  }
  if (car.drifting) {
    car.driftTime += dt;
    // drift holds lateral slide but scrubs real speed (10% of top speed
    // per second): a drift rotates the car through a corner, it never
    // preserves or adds pace — braking early beats sliding every time
    car.x += car.drift * dt * 0.55 * speedPercent;
    car.speed -= maxSpeed * 0.10 * dt;
    // counter-steering (or slowing down) ends the drift at once, so the
    // car can recover instead of sliding off the road
    if (!wantDrift || speedPercent < 0.4 || Math.sign(car.steer) !== car.drift) {
      car.drifting = false;
      car.drift = 0;
    }
  }

  // soft walls: the world ends at |x| = 2.2
  car.x = clamp(car.x, -2.2, 2.2);
  car.z += car.speed * dt;
  car.distance += car.speed * dt;
  return events;
}

// Called by race.js when the player clips a rival: speed penalty + shove.
export function applyCollision(car, direction) {
  car.speed *= RACE_RULES.collisionSlow;
  car.x = clamp(car.x + direction * 0.22, -2.2, 2.2);
  car.bumped = 0.35;
}

// Refill nitro at the lap line (idempotent: race.js calls once per crossing).
export function refillNitro(car) {
  car.nitroCharges = RACE_RULES.nitroPerLap;
}
