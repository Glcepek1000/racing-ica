**Live Demo:** https://glcepek1000.github.io/racing-ica/game/
# SOLSTICE GP — night harbour circuit, 3 tracks, 4 cars, 8 rivals, slipstream + nitro

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Glcepek1000/racing-ica/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Glcepek1000/racing-ica/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A complete pseudo-3D road racer in pure canvas 2D — no engine, no network, no build step. Open `game/index.html` and you are racing within seconds: the countdown runs on load and the autopilot drives until you take the wheel.

## Play

| Key | Action |
|---|---|
| Arrow keys / WASD | Steer, accelerate, brake |
| Space | Nitro (1 charge per lap, refills at the line) |
| 1 / 2 / 3 | Harbour Night / Canyon Switchbacks / Rain City |
| C | Change car |
| P | Pause, R restart, M mute |

## What is in the game

- **3 tracks that play differently** — Harbour Night (grip 1.0, lamps, containers, cranes, moon), Canyon Switchbacks (grip 0.94, sunset, mesas, tight S-curves that reward braking early), Rain City (grip 0.9, neon, rain, skyline).
- **4 cars with distinct handling + silhouettes** — VELDT COMET (balanced), KESTREL GT (fastest, loose), BADGER RALLY (grippy), MONSOON S (best launch).
- **8 rival AI + rubber-banding** — a tight ±900-unit window keeps the field close for the whole race; staggered grid, you start P9.
- **3 laps, countdown start, slipstream (+9%), drift with smoke, off-road slowdown, collisions, best lap, results table with real finish gaps.**
- **Feel** — speed lines at pace, nitro flames, drift smoke, WebAudio synth (engine, skid, countdown beeps, nitro whoosh, finish fanfare). No audio files.
- **Structure** — one job per file: `config.js` (tracks/cars/rules), `rng.js`, `track.js` (segment builder + dressing), `car.js` (player physics), `opponents.js` (rival AI), `race.js` (countdown/laps/positions/finish), `render.js` (pseudo-3D renderer + procedural sprites), `hud.js`, `audio.js`, `shots.js` (deterministic screenshot staging), `main.js` (loop/input/attract).

## Run it

```sh
./setup.sh        # serves game/ at http://localhost:8080
```

No dependencies, no build step, no network requests — every asset is procedural canvas drawing.

## Screenshots

Real renders of the game's own code (`game/?shot=race|start|drift|finish&clean=1`):

- `screenshots/1-race.jpg` — cover: lap 2/3, mid-pack, 6 rivals in view, drift smoke.
- `screenshots/2-start.jpg` — countdown lights, grid, checkered line.
- `screenshots/3-drift.jpg` — canyon hairpin, drift + slipstream.
- `screenshots/4-finish.jpg` — race-complete results with real gaps.

## Verification

See [TEST_RESULTS.md](TEST_RESULTS.md) — 22/22 logic tests pass, headless-Chromium render proof, clean-directory simulation with zero errors.

## Entry

Built for the make.fun bounty **best-racing-game-20261202-2000** ("Make the best racing game", $100). Original game, art, sounds and names — no commercial copy.
