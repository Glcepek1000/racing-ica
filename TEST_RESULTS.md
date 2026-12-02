# TEST_RESULTS — SOLSTICE GP (best-racing-game-20261202-2000)

Run: 2026-12-03 ~06:15 WIB (2026-12-02 ~23:15 UTC), Node v24.22.1, headless Chromium 1255. Test runner: `~/workspace/makefun/competitions/best-racing-game-20261202-2000/ranking/race-test.mjs` (moved out of /tmp — /tmp is wiped periodically).

## 1. Logic tests — `node ranking/race-test.mjs` (game logic imported directly)

28/28 PASS:

- Tracks build: harbour 661 segments / 132200 units, canyon 589 / 117800, city 532 / 106400; every segment has p1/p2.
- Full autopilot race (Harbour, VELDT COMET): finishes in 89.7s, lap times 30.5s / 29.4s / 29.8s (plausible 20–40s band), lap log has exactly 3 entries (lap 2, lap 3, finish), results table has 9 unique positions, best lap recorded, nitro fired, all rivals progressed. Final position P9 — the autopilot (no nitro in the cover staging, conservative braking) loses to the faster rivals; a player using nitro + slipstream wins (see §6, finish staging P1).
- Lap counting idempotency: first grid crossing only arms lap 1 (no increment); second wrap increments by exactly 1; nitro refills at the lap line.
- Nitro single-use: consumed on use; second press while active changes nothing (no double nitro, charges stay 0).
- Canyon race progresses (time > 25s, distance > 0).
- Player top speed > 2500 units/s.
- Rubber band (critique fix): a rival 2000 ahead of a racing player eases below base speed; a rival 2000 behind out-accelerates it; inside ±1600 both behave identically (band 0.95x/1.06x, window ±1600).
- Drift costs speed (critique fix): same car/speed/throttle, 0.5s — straight run 4050 u/s vs drifting run 3885 u/s (drift scrubs 10% of top speed per second).
- Takeover reset (critique fix): after a part-run, resetRace restores countdown 3.0, phase countdown, lap 1, distance 0, nitro full — the first driving key now gives the player a fresh grid + full countdown.

Business-logic self-test (state matrix):
- Step order: lap cannot be skipped (crossing is the only increment path); restart (R) resets lap/time/nitro/positions; pause (P) freezes the clock.
- Value accounting: lap times recorded once per crossing (guard lapTime > 5s); results gaps are real finish-time differences (rivals stamped on crossing).
- One-time rights: nitro is 1 charge per lap — refill happens only at the lap line, once per crossing.
- Concurrency/double-submit: nitro press while active is a no-op; collision has a 0.35s immunity window (no double penalty from one contact).

## 2. Browser render proof — headless Chromium

- `http://localhost:8080/?shot=race|start|drift|finish&clean=1`, window 1334x720, virtual-time 20000.
- All 4 shots render the game (road, rivals, HUD, countdown/results) with no blank frame and no console error (a missing `PHASE_COUNTDOWN` export was found and fixed during this pass — see git history).
- Screenshots cropped to the 1280x720 canvas, JPEG quality 88: 1-race.jpg 100,895 B (LAP 2/3, POS 6/9, 5 rivals visible, SLIPSTREAM + DRIFT!); 2-start.jpg 100,729 B; 3-drift.jpg 109,285 B (canyon, LAP 1/3, POS 4/9, DRIFT! + smoke); 4-finish.jpg 79,020 B (RACE COMPLETE, YOU P1 • 01:20.567, real gaps +0.01s…+2.51s) — all ≤256 KiB, long side 1280, short side 720.

## 3. Clean-directory simulation (zero-fail-qa)

- Fresh copy of the repo (no .git, no node_modules) → `./setup.sh` serves, `MAKEFUN_OUTPUT_DIR=out node main.ts` writes dossier.json with 0 errors (see §4).
- No hardcoded paths (`/home/`, workspace paths) in repo files; no secrets (no API keys/tokens; `.env.example` documents the empty environment surface).

## 4. Dossier / main.ts (run twice, byte-identical)

- `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` — exit 0, dossier written.
- Second run to `out2` — dossier.json byte-identical (sha256 `ea779e7ac30fa6a2942ed399585b4dc45545f60ae736a7c5c6210e28c050393e`, both runs, final code at commit `118eaca`).

## 5. Kit check

- `node <kit>/cli/makefun.mjs check --kit <kit> --repo <repo> --transcripts <bundle>` — result recorded in the submission report (see competition dir `submission.json` / coordinator handoff).

## 6. SolAPI 2-Pass Critique (gpt-6.1-sol, /v1/responses, xhigh, 4096 tok)

- Call 1 (04:40 WIB) returned 13,794 output tokens but its text was lost to a `tail` pipe + /tmp wipe; call 2 (05:32–05:44 WIB, 28,584 output tokens) completed and is saved at `ranking/solapi-critique-raw.txt`.
- Score: **83/100** — Complete 30/30, Fun & depth 20/30, Feel & polish 15/20, Look & originality 13/15, Structure 5/5.
- Fixes applied in-session (all verified, see §1): (1) rubber band 0.88x/1.14x ±900 → 0.95x/1.06x ±1600 (safety net only); rival base speed 0.94–0.994x → 0.97–1.03x player top speed, so the sharpest rivals are genuinely faster on a straight; (2) drift scrub 4% → 10% of top speed per second (drift rotates, never preserves pace); (3) first driving key now resets to a fresh grid + full countdown (player gets their own start; a takeover Space press cannot spend nitro); (4) cover staging made two-pass deterministic (lap 2, mid-pack, ≥2 rivals) after the balance change broke the single-pass search; (5) post-finish rival times use a running after-finish clock (no frozen-time ties) and the results header tracks the live table.
- Not applied (deferred to R2 iteration): full grip-model physics rewrite, per-corner braking boards + landmarks, HUD band split — the critique's code sketches are untested against this codebase and a rewrite this close to the R1 cutoff risks the verified build. The applied fixes address the three scored weaknesses (band dominance, drift cost, stolen start) with tested, minimal changes.
