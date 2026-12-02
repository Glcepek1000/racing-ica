// SOLSTICE GP — entry point: game loop, input, attract mode,
// track/car switching, pause/restart, screenshot mode (?shot=).
// Boots straight into gameplay: the countdown runs on load and the
// autopilot demos the race until the player takes the wheel — the first
// driving key resets to a fresh grid + full countdown (the player gets
// their own start, not an inherited moving race).

import { VIEW, STEP, TRACKS, CARS } from './config.js';
import { createRace, stepRace, resetRace, switchTrack, switchCar, PHASE_FINISHED, PHASE_COUNTDOWN } from './race.js';
import { stepPlayerCar } from './car.js';
import { stepRivals } from './opponents.js';
import { renderGame } from './render.js';
import { drawHUD } from './hud.js';
import { createAudio, ensureAudio, setEngine, countdownBeep, skid, nitroWhoosh, fanfare, toggleMute } from './audio.js';
import { autopilotInput, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const audio = createAudio();

// Clean capture mode (?clean=1): hide the page help text and padding so
// the canvas fills the viewport exactly — screenshots are the game only.
if (params.get('clean')) {
  const help = document.getElementById('help');
  if (help) help.remove();
  const wrap = document.getElementById('wrap');
  if (wrap) {
    wrap.style.padding = '0';
    wrap.style.justifyContent = 'flex-start';
    wrap.style.minHeight = '0';
  }
}
const race = createRace(TRACKS[0], CARS[0]);
let paused = false;
let lastCountdownStep = 3;
let accumulator = 0;
let lastTime = performance.now();
let ui = { braking: false };

const keys = {
  left: false, right: false, up: false, down: false, nitro: false,
};

function readInput() {
  return {
    left: keys.left,
    right: keys.right,
    up: keys.up,
    down: keys.down,
    nitro: keys.nitro,
  };
}

function takeWheel() {
  // First driving input ends the attract demo and gives the player
  // their own start: fresh grid + full 3-2-1 countdown, not an
  // inherited moving race. Returns true when it took over on this press.
  if (!race.attract) return false;
  race.attract = false;
  resetRace(race);
  lastCountdownStep = 3;
  accumulator = 0;
  ensureAudio(audio);
  return true;
}

function onKeyDown(e) {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'arrowleft' || k === 'a') { keys.left = true; takeWheel(); }
  if (k === 'arrowright' || k === 'd') { keys.right = true; takeWheel(); }
  if (k === 'arrowup' || k === 'w') { keys.up = true; takeWheel(); }
  if (k === 'arrowdown' || k === 's') { keys.down = true; takeWheel(); }
  if (k === ' ') {
    // a takeover Space press must not spend nitro: a fresh press is needed
    if (!takeWheel()) keys.nitro = true;
  }
  if (k === 'p') paused = !paused;
  if (k === 'm') toggleMute(audio);
  if (k === 'r') { resetRace(race); paused = false; }
  if (k === '1' || k === '2' || k === '3') {
    switchTrack(race, TRACKS[Number(k) - 1]);
    paused = false;
  }
  if (k === 'c') {
    const idx = CARS.findIndex((c) => c.id === race.carDef.id);
    switchCar(race, CARS[(idx + 1) % CARS.length]);
    paused = false;
  }
}

function onKeyUp(e) {
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') keys.left = false;
  if (k === 'arrowright' || k === 'd') keys.right = false;
  if (k === 'arrowup' || k === 'w') keys.up = false;
  if (k === 'arrowdown' || k === 's') keys.down = false;
  if (k === ' ') keys.nitro = false;
}

window.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', onKeyUp);
canvas.addEventListener('pointerdown', () => {
  takeWheel();
  keys.up = true;
  setTimeout(() => { keys.up = false; }, 120);
});

function drawFrame() {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  renderGame(ctx, race, ui);
  drawHUD(ctx, race, ui);
  if (paused) {
    ctx.fillStyle = 'rgba(6,8,16,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffd23d';
    ctx.font = "bold 44px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = "18px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText('P resume — R restart — 1/2/3 track — C car', VIEW.width / 2, VIEW.height / 2 + 26);
  }
}

function tick(now) {
  requestAnimationFrame(tick);
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (dt > 0.25) dt = 0.25;
  if (paused) {
    drawFrame();
    return;
  }
  accumulator += dt;
  let prevNitro = false;
  while (accumulator >= STEP) {
    accumulator -= STEP;
    const input = race.attract ? autopilotInput(race) : readInput();
    const wasCountdown = race.phase === PHASE_COUNTDOWN;
    const prevPhase = race.phase;
    stepRace(race, input, STEP, stepPlayerCar, stepRivals);
    // countdown beeps on light changes
    const step = Math.ceil(race.countdown);
    if (wasCountdown && step !== lastCountdownStep && step >= 0) {
      countdownBeep(audio, step);
      lastCountdownStep = step;
    }
    if (prevPhase === PHASE_COUNTDOWN && race.phase !== PHASE_COUNTDOWN) {
      countdownBeep(audio, 0);
      lastCountdownStep = 3;
    }
    if (race.player.nitroActive && !prevNitro) nitroWhoosh(audio);
    prevNitro = race.player.nitroActive;
    if (race.phase === PHASE_FINISHED && prevPhase !== PHASE_FINISHED) fanfare(audio);
    ui.braking = input.down;
  }
  const speedRatio = race.player.speed / race.player.def.topSpeed;
  setEngine(audio, speedRatio, race.player.drifting, race.player.nitroActive);
  skid(audio, race.player.drifting && speedRatio > 0.4);
  drawFrame();
}

// ---- screenshot mode: stage one deterministic scene, render once ----
if (shotName) {
  stageShot(shotName, race);
  ui.braking = false;
  drawFrame();
  document.title = `SOLSTICE GP — shot ${shotName}`;
  window.__solsticeShot = shotName;
} else {
  document.title = 'SOLSTICE GP — night harbour circuit, 3 tracks, 4 cars, 8 rivals';
  requestAnimationFrame(tick);
}

// Debug handle for play-testing (not a cheat: same state the HUD shows).
window.__solstice = { race, TRACKS, CARS };
