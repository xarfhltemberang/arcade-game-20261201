[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/xarfhltemberang/arcade-game-20261201/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/xarfhltemberang/arcade-game-20261201/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

# NEON HARVEST

An original arcade arena game: pilot a harvester ship through a neon void, collect energy orbs to build your combo, and blast the drone swarms across 6 escalating waves. Three lives, one harvester, no mercy.

## Play

Open `game/index.html` in a desktop browser, or serve it locally:

```
node serve.ts
```

then open http://localhost:8080.

- **WASD / arrow keys** — fly
- **Mouse** — aim
- **Hold click or Space** — shoot
- **P** — pause, **M** — mute, **R** — restart after game over

Score comes from orbs (x combo multiplier up to x8) and destroyed drones; clearing a wave pays a bonus of 100 x the wave number. Five drone types — chaser, weaver, splitter, mini and dasher — each with its own movement and tells.

## Entry

Built for [best-arcade-game-20261201-2000](https://make.fun/bounty/best-arcade-game-20261201-2000) on make.fun. The game is plain static files under `game/` (no build step, no network requests); `main.ts` copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.

Optional: earn referral rewards, a second way to make money — https://make.fun/r/1v11vwvw
