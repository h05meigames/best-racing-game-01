# DUSTLINE RUSH

[![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![make.fun rank](https://make.fun/badge/best-racing-game-20261202-2000/h05meigames/best-racing-game-01/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![make.fun reward](https://make.fun/badge/best-racing-game-20261202-2000/h05meigames/best-racing-game-01/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down desert circuit racer built for the [make.fun bounty "Make the best racing game"](https://make.fun/bounty/best-racing-game-20261202-2000). Three laps around a dusty closed loop, four cars on the grid, and a finish line that means something. It plays offline in a desktop browser from its own files — no libraries, no external assets, no network requests.

![DUSTLINE RUSH title screen](screenshots/1-start.png)

## How to play

Open `game/index.html` in a desktop browser, or serve the folder locally:

```sh
node serve.ts --port 8080
# then open http://localhost:8080/
```

Pick a car on the title screen (click a card or press `1`–`3`), then hit **START RACE**.

| Key | Action |
| --- | --- |
| `W` / `↑` | Accelerate |
| `S` / `↓` | Brake — from a standstill, reverse |
| `Space` | Handbrake drift (dust and smoke included) |
| `A` / `D` or `←` / `→` | Steer |
| `P` | Pause / resume |
| `M` | Mute |
| `R` | Restart the race |

## The cars

- **Comet GT** — highest top speed, demands braking into corners.
- **Dune Viper** — fierce acceleration, nimble through the sweepers.
- **Iron Tortoise** — heavy grip, steady on sand and through the hairpin.

You start last on the grid against three AI rivals — **Vex**, **Mira** and **Kobo** — each with their own line and pace.

## The circuit

A closed Catmull-Rom spline loop with a hairpin, fast sweepers, two long straights and two boost pads. Sixteen gates must be crossed in order before a lap counts, so there is no shortcut to a fast time. Cacti, rocks, an oasis and drifting dust dress the desert around the asphalt.

The HUD shows lap (`LAP x/3`), position (`POS x/4`), race time, best lap, a big km/h speedometer, `ON TRACK` / `OFF TRACK` / `BOOST` status and a live minimap with every car.

## Tech notes

- `game/src/` is plain ES modules: `config.js` (tuning + roster), `track.js` (spline, gates, boost pads, scenery), `physics.js` (cars, AI, laps, collisions, dust), `render.js` (canvas drawing, HUD, screens), `input.js`, `audio.js` (synthesized WebAudio engine/skid/beeps), `shots.js` (deterministic staged screenshots), `main.js` (boot + fixed-step loop).
- `main.ts` is the hand-in program: it stages all three screenshots headlessly, verifies the game reaches lap 2 and finishes, then writes a deterministic `dossier.json` with `MAKEFUN_OUTPUT_DIR=out node main.ts`.
- Screenshots are staged from the game itself (`?shot=start|play|finish&seed=1`).

## Referral

Built with [make.fun](https://make.fun/r/0ene8b3q) — try it and build your own entry.

## License

MIT — see [LICENSE](LICENSE).
