# Nova Harvest

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/zaizai73637/arcade-game-01/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/zaizai73637/arcade-game-01/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

An original arcade arena shooter. You fly a salvage tug through a drone-infested
asteroid field: blast rogue drones, collect the nova shards they drop, and chain
kills into a combo multiplier. Each wave throws more — and meaner — drones at you.
Three ships. No continues.

## How to play

- **WASD / arrows** — fly
- **Mouse** — aim
- **Click / hold** — fire
- **SHIFT** — dash (brief invulnerability, 2.2 s cooldown)
- **P** — pause, **M** — mute

Kills build a combo up to x8 (it decays after 3 s without a kill). Shards are
worth +25 and drift toward your ship when close. Clearing a wave pays +250.
Wrecked drones sometimes drop a powerup: **S** shield, **R** rapid fire,
**W** spread shot, each lasting 8 s.

Drone field guide: **drifters** chase slowly, **darters** weave in fast,
**spinners** orbit and close in, **splitters** break into two darters,
**brutes** are big, slow and take five hits.

## Run it

Static files, no build step, no network requests:

```sh
node serve.ts
# open http://localhost:8080
```

Sounds are synthesized in the browser with WebAudio. Best score is kept in
localStorage. Screenshots are staged from the game's own code with
`?shot=cover|action|over|title` (see `shots.json`).
