# Emberfall — Survive the Ashen Wilds

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/zavonlame/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/zavonlame/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

An entry for the [make.fun "Make the best survival game" bounty](https://make.fun/bounty/best-survival-game-20261130-2200) — a complete, original top-down 2D survival game that runs offline in a desktop browser from static files, played with keyboard and mouse.

## The game

You wake in the Ashen Wilds, a seeded valley of pines, rocks, berry bushes and one stone circle. By day the valley is quiet: gather **wood**, **stone**, **berries** and **flint**. By night the **ashwraiths** walk — smoke creatures with glowing eyes that hunt your warmth and cannot cross campfire light.

- **Gather** — hold `E` beside a tree, rock, bush or flint seam. Berry bushes regrow.
- **Craft** (`C`, then `1`–`6`) — Stone Axe (chop and fight twice as fast), Resin Torch (carry light), Campfire (warmth, light, cooking — wraiths will not enter its glow), Lean-to (rest beside it to heal), Cooked Meal (berries + a lit fire), and the **Beacon** (wood + stone + flint, at the stone circle).
- **Survive** — hunger drains; eat berries or cooked meals. Night cold bites away from any warmth. A campfire's fuel burns down — feed it wood (`R`).
- **Win** — survive 5 dawns, or light the beacon at the stone circle and be rescued.
- **Weather** — rain showers roll in and make fires burn down faster.
- **Sound** — every effect is synthesized with WebAudio; no audio files. `M` mutes.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Controls: `WASD` / arrows to move, `E` gather, click to strike, `C` crafting, `F` eat berries, `Q` eat a meal, `R` feed the fire, `T` torch, `P` pause, `M` mute.

## Layout

- `game/` — the playable game: `index.html` + `src/` (one file per job: `config`, `random`, `world`, `player`, `enemies`, `crafting`, `render`, `input`, `audio`, `shots`, `main`).
- `screenshots/` — four real renders of the game's own code: day one, gathering and crafting, the night threat, and the lit beacon.
- `main.ts` — the entrypoint: copies `game/` + `screenshots/` to the output directory and writes `dossier.json` with the kit's vendored library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `serve.ts` — a tiny local static server for play-testing.
- `shots.json` — the four staged screenshot recipes.

## License

MIT — see [LICENSE](LICENSE).
