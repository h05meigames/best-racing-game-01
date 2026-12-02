# DUSTLINE RUSH

[![Bounty](https://make.fun/api/competitions/best-racing-game-20261202-2000/badge.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/api/competitions/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/api/competitions/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A complete, original top-down racing game that plays offline in a desktop browser from static files — no network, no build step. Built for the [Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000) bounty.

**Play it:** open `game/index.html` (or `node serve.ts`, then http://localhost:8080).

## The race

Three laps around the Dustline desert circuit — a closed loop of sweepers, hairpins and two long straights with amber boost pads. You start last on a four-car grid against three rivals (Vex, Mira, Kobo) and chase them down.

- **Pick your car** (click a card or press 1 / 2 / 3): Comet GT (balanced), Dune Viper (fastest top speed, slides wide), Iron Tortoise (grips hard, brakes latest). Each one drives differently.
- **Drive:** W / A / S / D or arrow keys, Space to handbrake. Brake early for the hairpins — carry too much speed and you slide into the dust. S from a standstill reverses, so a car nosed into a wall can back out instead of sitting stuck.
- **Off-track** costs you speed and kicks up dust; **boost pads** on the straights give you a surge.
- **HUD:** lap counter (LAP 1/3), live speed in km/h, race position, race time, best lap, and a minimap showing all four cars. The checkered start/finish line only counts a lap after you pass every gate in order, so there is no shortcutting.
- **Feel:** countdown lights, drift smoke, synthesized engine hum and skid sounds (WebAudio, no audio files), dust particles, and a results screen with the full standings and your best lap.

## How it is built

Plain HTML5 canvas + ES modules, no libraries, no assets — every sound is synthesized and every sprite is drawn in code.

| File | Job |
| --- | --- |
| `game/index.html` | The page: full-screen canvas, status line |
| `game/src/config.js` | Constants: laps, cars, track size |
| `game/src/track.js` | The circuit: Catmull-Rom centreline, gates, boost pads, scenery |
| `game/src/physics.js` | Cars, arcade driving, AI rivals, laps, collisions, dust |
| `game/src/input.js` | Keyboard driving + mouse clicks on menus |
| `game/src/audio.js` | Synthesized engine, skid and beeps (WebAudio) |
| `game/src/render.js` | The desert, the cars, the HUD, title and results screens |
| `game/src/shots.js` | Screenshot scenes, driven by a real autopilot |
| `game/src/main.js` | Boot, the fixed-step loop, screens |
| `main.ts` | Hands the game in: copies `game/` + `screenshots/` and writes `dossier.json` |
| `vendor/makefun-game.ts` | The kit's dossier library, unchanged |

## Screenshots

Real renders of the game's own code: `1-start.png` (the grid at the lights), `2-play.png` (mid-race on lap 2), `3-finish.png` (crossing the line). Reproduce them with `?shot=start|play|finish&seed=1`.

## Referral

Play more make.fun games: https://make.fun/r/0ene8b3q

## License

MIT — see [LICENSE](LICENSE).
