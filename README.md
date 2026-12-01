# EMBERFALL — 餘燼求生

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/cassim1030/emberfall/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/cassim1030/emberfall/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete, original survival game that plays offline in a desktop browser
from its own static files. No libraries, no network requests, no build step —
just a canvas game written for this competition.

## The game

You wake in a forest clearing at dawn. One day lasts 90 seconds; at night the
wolves come out. How many days can you last?

- **Gather** — walk up to a pine, a rock, a berry bush or a grass tuft and
  press E once: you keep chopping until it is done. Wood, stone, berries,
  fibre.
- **Eat or starve** — hunger drains over about four minutes. Press F to eat
  a berry (+30) or wolf meat (+35). At zero hunger your health drains.
- **Build a camp** — press B, pick 1 campfire (5 wood + 3 stone), 2 wooden
  wall (4 wood) or 3 spike trap (3 wood + 2 stone), click to place. The fire
  heals you and lights the night; walls block the pack; spikes wound wolves
  that step on them.
- **Fight** — Space swings the axe (15 damage, 3 hits kill a wolf). A kill
  drops meat. Wolves spawn at dusk, hunt all night, and flee at dawn.
- **Day and night** — the sun dial up top shows the hour; dusk turns the
  world orange, night darkens everything except your firelight.

Score is days survived, shown with gathered / kills / built counts. Best days
are kept in this browser only. Space starts, P pauses, R restarts.

## How it works

- `game/src/world.js` — the survival loop: seeded world (26 pines, 14 rocks,
  10 berry bushes, 22 grass tufts, a pond), gathering, hunger and health,
  wolf AI, wall blocking, spike traps, campfire healing, day/night cycle.
- `game/src/render.js` — all drawing: the clearing, the pond, the camp, the
  wolves, the player, night darkening with fire glow, and the HUD (health,
  hunger, day clock, inventory, build palette).
- `game/src/input.js` — keyboard and mouse: WASD/arrows, E gather, Space
  swing, F eat, B build mode, 1/2/3 pick a building, P pause, R restart.
- `game/src/sound.js` — synthesised sounds (WebAudio, no files).
- `game/src/shots.js` — the four screenshot scenes, staged from seed
  20261201: morning gathering, the camp under construction, the night attack,
  and dawn of day 2.
- `game/src/config.js` — every tuning number in one place.
- `game/src/random.js` — seeded RNG so the world is reproducible.
- `game/src/main.js` — the fixed-step loop and screenshot mode.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game in a headless browser, staged by
`shots.json`: morning gathering by a pine, the campfire camp with a wall
ghost preview, three wolves closing in on the fire at night, and dawn of
day 2 with a wolf fleeing.

## Verified numbers (local playtest, 2026-12-01, Node v24.22.1)

- Screenshots: 4 files, 41,920 / 46,761 / 42,867 / 44,936 bytes — all under
  the 256 KiB cap; 0 page errors in the screenshot and playtest runs.
- Live playtest: Space starts the game; walking right for 0.9 s moved the
  player from x=960 to x=1199 (265 px/s); one E press chopped a pine to
  +2 wood; build mode + click placed a campfire, wood 10→5, stone 10→7.
- `main.ts` run: dossier.json written, 292,024 bytes, 9 source files
  (53,838 bytes).

## License

MIT. See `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=st267bax&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
