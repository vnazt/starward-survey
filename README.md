# STARWARD SURVEY

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/vnazt/starward-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/vnazt/starward-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An entry for [make.fun's best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

Pilot the survey ship **Kestrel's Wake** across a seeded star chart of **5 sectors** and ~35 stars. Every jump burns fuel and sols, so the route is the decision: outer sectors hold rarer planets and richer sites, but their lanes run long. **Scan** a planet to reveal its sites, **land** the rover to gather sample crystals, and log discoveries that change your next move — a volatile ice pocket refuels you, a derelict beacon charts hidden stars, a solar storm makes the next jump cost an extra sol. Spend samples at relay stations on an aux tank, deep scanner, plated hull or ion sails. You have **40 sols**; the survey grade (S/A/B/C/D) is filed when the window closes or the hull gives out.

## Play

Open `game/index.html` in a desktop browser — no build step, no network.

- **Mouse:** click a star to plot a route, use the SCAN / LAND / JUMP buttons, click a crystal to drive the rover to it.
- **Keys:** Space = scan, Enter = jump / return to orbit, ← → or A/D = drive rover, M = mute.

## Structure

- `game/src/galaxy.js` — seeded chart generation: sectors, stars, lanes, planets, sites.
- `game/src/state.js` — expedition rules: jumps, scans, landings, discoveries, upgrades, grade.
- `game/src/render-map.js` — star chart, lanes with fuel costs, the ship, the scan pulse.
- `game/src/render-surface.js` — landing view: terrain, rover, sample crystals.
- `game/src/hud.js` — resource bar, planet card, survey log, grade screen.
- `game/src/input.js` / `audio.js` / `shots.js` / `main.js` — controls, WebAudio blips, screenshot scenes, boot loop.
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.

## License

MIT — see `LICENSE`.
