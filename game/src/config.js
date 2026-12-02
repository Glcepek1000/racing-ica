// SOLSTICE GP — configuration: tracks, cars, race rules, palettes.
// Pure data + constants. No DOM, no network, no imports.

export const VIEW = { width: 1280, height: 720 };
export const SEGMENT_LENGTH = 200;
export const ROAD_WIDTH = 2100;
export const DRAW_DISTANCE = 220;
export const CAMERA_HEIGHT = 1080;
export const CAMERA_DEPTH = 0.84;
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const CENTRIFUGAL = 0.31;
export const TOTAL_LAPS = 3;
export const RIVAL_COUNT = 8;
export const STEP = 1 / 60;

export const TRACKS = [
  {
    id: 'harbour',
    name: 'HARBOUR NIGHT',
    sub: 'Solstice Port Circuit — 5.4 km',
    sky: ['#0b1030', '#1b2a5e', '#3a2a6e'],
    sun: { x: 0.72, y: 0.16, r: 42, color: '#ffd9a0', glow: '#ff9d5c', kind: 'moon' },
    stars: true,
    ground: '#0d1a2e',
    groundAlt: '#0a1524',
    road: '#2e3440',
    roadAlt: '#2a303c',
    lane: '#e8e8d8',
    rumble: ['#d8372e', '#f2f2e8'],
    edge: '#1c2436',
    fog: 'rgba(11,16,48,0.55)',
    weather: 'clear',
    scenery: 'harbour',
    grip: 1.0,
    sections: [
      { curve: 0, hill: 0, len: 25 },
      { curve: 2, hill: 0, len: 40 },
      { curve: 0, hill: 6, len: 30 },
      { curve: -3, hill: -4, len: 45 },
      { curve: 0, hill: 0, len: 20 },
      { curve: 4, hill: 0, len: 35 },
      { curve: 0, hill: -6, len: 30 },
      { curve: -2, hill: 4, len: 40 },
      { curve: 0, hill: 0, len: 25 },
      { curve: -4, hill: 0, len: 35 },
      { curve: 2, hill: 8, len: 30 },
      { curve: 0, hill: -8, len: 30 },
      { curve: 3, hill: 0, len: 40 },
      { curve: 0, hill: 0, len: 20 },
      { curve: -2, hill: 0, len: 35 },
      { curve: 0, hill: 0, len: 25 },
    ],
  },
  {
    id: 'canyon',
    name: 'CANYON SWITCHBACKS',
    sub: 'Redstone Canyon Climb — 6.1 km',
    sky: ['#f7b267', '#e07a4e', '#8e3b4e'],
    sun: { x: 0.24, y: 0.2, r: 56, color: '#fff3c4', glow: '#ff9d5c', kind: 'sun' },
    stars: false,
    ground: '#a34d2d',
    groundAlt: '#93452a',
    road: '#3a3a42',
    roadAlt: '#36363e',
    lane: '#f2d38a',
    rumble: ['#f2f2e8', '#c23b2e'],
    edge: '#6e2f1d',
    fog: 'rgba(224,122,78,0.35)',
    weather: 'dust',
    scenery: 'canyon',
    grip: 0.94,
    sections: [
      { curve: 0, hill: 10, len: 30 },
      { curve: 4, hill: 8, len: 35 },
      { curve: -5, hill: 6, len: 40 },
      { curve: 0, hill: 12, len: 25 },
      { curve: 5, hill: 4, len: 30 },
      { curve: -4, hill: -6, len: 35 },
      { curve: 0, hill: -10, len: 30 },
      { curve: -5, hill: 2, len: 40 },
      { curve: 4, hill: 10, len: 35 },
      { curve: 0, hill: 0, len: 20 },
      { curve: -3, hill: -8, len: 35 },
      { curve: 3, hill: 6, len: 30 },
      { curve: 0, hill: -4, len: 25 },
      { curve: 5, hill: 0, len: 30 },
      { curve: 0, hill: 0, len: 20 },
    ],
  },
  {
    id: 'city',
    name: 'RAIN CITY',
    sub: 'Neon Downtown Loop — 4.8 km',
    sky: ['#10101e', '#232344', '#3c2a5e'],
    sun: { x: 0.5, y: 0.12, r: 34, color: '#cfe8ff', glow: '#7fb2ff', kind: 'moon' },
    stars: false,
    ground: '#171a26',
    groundAlt: '#141724',
    road: '#23242e',
    roadAlt: '#20212b',
    lane: '#9fd8ff',
    rumble: ['#22d3ee', '#f2f2e8'],
    edge: '#0e0f18',
    fog: 'rgba(16,16,30,0.5)',
    weather: 'rain',
    scenery: 'city',
    grip: 0.9,
    sections: [
      { curve: 0, hill: 0, len: 30 },
      { curve: -3, hill: 0, len: 35 },
      { curve: 0, hill: 4, len: 25 },
      { curve: 3, hill: 0, len: 40 },
      { curve: 0, hill: 0, len: 20 },
      { curve: -4, hill: -4, len: 35 },
      { curve: 4, hill: 0, len: 35 },
      { curve: 0, hill: 6, len: 30 },
      { curve: 2, hill: 0, len: 40 },
      { curve: -2, hill: 0, len: 40 },
      { curve: 0, hill: -6, len: 25 },
      { curve: -3, hill: 0, len: 35 },
      { curve: 0, hill: 0, len: 30 },
    ],
  },
];

export const CARS = [
  {
    id: 'comet',
    name: 'VELDT COMET',
    color: '#ffb020',
    dark: '#8a5c00',
    glass: '#1b2a44',
    shape: 'wedge',
    topSpeed: 4720,
    accel: 2500,
    brake: 3900,
    grip: 1.0,
    steer: 1.0,
    blurb: 'Balanced grand tourer — forgiving everywhere.',
  },
  {
    id: 'kestrel',
    name: 'KESTREL GT',
    color: '#e83a3a',
    dark: '#6e0f0f',
    glass: '#101820',
    shape: 'coupe',
    topSpeed: 5320,
    accel: 2250,
    brake: 3700,
    grip: 0.9,
    steer: 0.92,
    blurb: 'Fastest on the straight, loose in the hairpins.',
  },
  {
    id: 'badger',
    name: 'BADGER RALLY',
    color: '#37b24d',
    dark: '#0d4d1c',
    glass: '#22303a',
    shape: 'rally',
    topSpeed: 4360,
    accel: 2650,
    brake: 4150,
    grip: 1.14,
    steer: 1.12,
    blurb: 'Grips like glue — brakes late, turns early.',
  },
  {
    id: 'monsoon',
    name: 'MONSOON S',
    color: '#2fb8ff',
    dark: '#074a75',
    glass: '#0d2233',
    shape: 'open',
    topSpeed: 4960,
    accel: 2950,
    brake: 3850,
    grip: 0.97,
    steer: 1.05,
    blurb: 'Rocket launches — mind the rear end.',
  },
];

export const RIVAL_NAMES = [
  'ORIN', 'VEXA', 'MARLOWE', 'JUNO', 'KIP', 'SABLE', 'REN', 'TAMSIN',
];
export const RIVAL_COLORS = ['#ff5c8a', '#9b5cff', '#3ddc97', '#ff7a1a', '#e8e8e8', '#ffd23d', '#4dd0e1', '#ff4d4d'];

export const RACE_RULES = {
  laps: TOTAL_LAPS,
  nitroPerLap: 1,
  nitroDuration: 2.6,
  nitroBoost: 1.38,
  slipstreamRange: 900,
  slipstreamBoost: 1.09,
  offroadFactor: 0.42,
  collisionSlow: 0.62,
  rubberBandNear: 0.95,
  rubberBandFar: 1.06,
  countdownSeconds: 3,
};

export function kmh(speed) {
  return Math.round((speed / 4720) * 312);
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
