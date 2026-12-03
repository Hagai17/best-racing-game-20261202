# Tidebreak GP

[![Tidebreak GP on make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![Tidebreak GP rank](https://make.fun/badge/best-racing-game-20261202-2000/Hagai17/best-racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![Tidebreak GP reward](https://make.fun/badge/best-racing-game-20261202-2000/Hagai17/best-racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Six cars. Three coasts. One checkered flag.** Tidebreak GP is a top-down
racing game that runs offline in a desktop browser from static files — no
network, no build step. Open `game/index.html` and race.

## How to play

- **Pick your car** — four originals, each with its own feel: KOMET (top
  speed), BANTENG (balanced), GARUDA (grip for the hairpins), KOMODO
  (launches off the line).
- **Pick your track** — three coastal circuits with shapes you can recognise
  at a glance: Tidebreak Loop, Lantern Ridge and Dune Chicane.
- **Race** — 3 laps against five named rivals (Mira, Dara, Bimo, Sari,
  Raka). Brake early for the corners, drift the S-curves, hit the glowing
  BOOST gates, and spend your boost meter with SPACE.
- **Championship** — race all three tracks back to back for points
  (25-18-15-12-10-8). The results table shows every driver's real time,
  gap and points.

## Controls

| Key | Action |
| --- | --- |
| Arrow keys / WASD | Steer, accelerate, brake |
| SPACE | Boost (uses the boost meter) |
| P | Pause |
| M | Mute |
| ENTER | Confirm / next race |
| BACKSPACE | Back |

The HUD shows the lap counter, live position out of 6, race time, best
lap, speed in km/h, the boost meter and the full live standings — all drawn
by the game itself, never clipped.

## Screenshots

The four screenshots in `screenshots/` are real renders of this game's own
code, staged deterministically with `?shot=cover|start|drift|finish&seed=7`:
the grid at the GO lights, lap 2 through the hairpin, a boost through the
chicane, and the results table with every driver's time.

## Tech

- Plain ES modules + canvas 2D, zero dependencies, zero network requests.
- Fixed-step simulation (60 Hz) with a seeded RNG, so a recorded input
  stream always replays the same race.
- Synthesised WebAudio sound: engine hum, countdown beeps, lap chime,
  boost whoosh. No audio files.
- `main.ts` (Node 22, standard library only) hands the game in with the
  vendored `vendor/makefun-game.ts` dossier builder.

## License

MIT — see [LICENSE](LICENSE).
