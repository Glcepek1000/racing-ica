// Track building: turns a track definition (sections of curve/hill)
// into a flat list of road segments with world coordinates, plus
// deterministic roadside dressing (sprites) per segment.
//
// Coordinate model (classic pseudo-3D road):
// - each segment is SEGMENT_LENGTH long along z
// - segment.p1/p2 hold world x,y,z; curve accumulates into x
// - segment.sprites: roadside objects with lateral offset + type
// - segment.clip: set at render time for hill occlusion

import { SEGMENT_LENGTH, ROAD_WIDTH } from './config.js';
import { makeRng, hashSeed } from './rng.js';

const EASY = 2;
const MEDIUM = 4;
const HARD = 6;

function addSegment(segments, curve, y, index) {
  const n = segments.length;
  const lastY = n === 0 ? 0 : segments[n - 1].p2.world.y;
  segments.push({
    index: n,
    curve,
    p1: { world: { x: 0, y: lastY, z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
    sprites: [],
    cars: [],
    clip: 0,
    fog: 0,
    looped: false,
  });
}

function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
  const endY = startY + y * SEGMENT_LENGTH;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n += 1) {
    addSegment(segments, easeIn(0, curve, n / enter), lerpY(startY, endY, n / total), segments.length);
  }
  for (let n = 0; n < hold; n += 1) {
    addSegment(segments, curve, lerpY(startY, endY, (enter + n) / total), segments.length);
  }
  for (let n = 0; n < leave; n += 1) {
    addSegment(segments, easeInOut(curve, 0, n / leave), lerpY(startY, endY, (enter + hold + n) / total), segments.length);
  }
}

function easeIn(a, b, t) {
  return a + (b - a) * t * t;
}

function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

function lerpY(a, b, t) {
  return a + (b - a) * t;
}

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

// Roadside dressing sets per scenery theme. Each entry: { type, w (world width), minGap }.
const SCENERY = {
  harbour: [
    { type: 'lamp', w: 60, gap: 6 },
    { type: 'container', w: 420, gap: 14 },
    { type: 'crane', w: 900, gap: 40 },
    { type: 'billboard', w: 700, gap: 26 },
    { type: 'buoy', w: 120, gap: 22 },
    { type: 'tower', w: 500, gap: 34 },
  ],
  canyon: [
    { type: 'cactus', w: 120, gap: 5 },
    { type: 'rock', w: 300, gap: 4 },
    { type: 'mesa', w: 1600, gap: 30 },
    { type: 'arch', w: 1200, gap: 60 },
    { type: 'shrub', w: 90, gap: 3 },
    { type: 'billboard', w: 700, gap: 30 },
  ],
  city: [
    { type: 'lamp', w: 60, gap: 5 },
    { type: 'tower', w: 520, gap: 8 },
    { type: 'neon', w: 640, gap: 18 },
    { type: 'billboard', w: 700, gap: 22 },
    { type: 'hydrant', w: 80, gap: 16 },
    { type: 'tower2', w: 460, gap: 12 },
  ],
};

function dressTrack(segments, track) {
  const rng = makeRng(hashSeed(`solstice-${track.id}`));
  const set = SCENERY[track.scenery] || SCENERY.harbour;
  const total = segments.length;
  for (let n = 10; n < total - 10; n += 1) {
    const seg = segments[n];
    const side = rng.chance(0.5) ? -1 : 1;
    const roll = rng.next();
    let placed = false;
    for (const item of set) {
      if (roll < 0.16 && n % item.gap === 0) {
        seg.sprites.push({ type: item.type, offset: side * rng.range(1.6, 3.4), w: item.w });
        placed = true;
        break;
      }
    }
    if (!placed && n % 7 === 0) {
      seg.sprites.push({ type: set[0].type, offset: -side * rng.range(1.7, 2.2), w: set[0].w });
    }
    // Start/finish gantry on the first segment and the lap line.
    if (n === 0) seg.sprites.push({ type: 'gantry', offset: 0, w: ROAD_WIDTH * 2.4 });
  }
  // Finish-line paint on segment 0.
  segments[0].finish = true;
}

export function buildTrack(trackDef) {
  const segments = [];
  const sections = trackDef.sections;
  for (const s of sections) {
    const difficulty = Math.abs(s.curve) >= HARD ? HARD : Math.abs(s.curve) >= MEDIUM ? MEDIUM : EASY;
    const enter = Math.max(8, Math.floor(20 - difficulty * 2));
    const hold = Math.max(10, s.len - enter * 2);
    const leave = enter;
    void difficulty;
    addRoad(segments, enter, hold, leave, s.curve, s.hill);
  }
  // Close the loop: world x accumulates from curves.
  let x = 0;
  let dx = 0;
  for (const seg of segments) {
    seg.p1.world.x = x;
    dx += seg.curve;
    x += dx;
    seg.p2.world.x = x;
  }
  dressTrack(segments, trackDef);
  return {
    def: trackDef,
    segments,
    length: segments.length * SEGMENT_LENGTH,
    segmentCount: segments.length,
  };
}

export function findSegment(track, z) {
  const n = Math.floor(z / SEGMENT_LENGTH) % track.segments.length;
  return track.segments[(n + track.segments.length) % track.segments.length];
}

export function segmentAt(track, z) {
  return findSegment(track, z);
}
