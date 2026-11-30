# EMBERFALL — Survive the Long Dark

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![make.fun rank](https://make.fun/badge/best-survival-game-20261130-2200/cervus-snoopy/ashen-lantern-9x2m/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![make.fun reward](https://make.fun/badge/best-survival-game-20261130-2200/cervus-snoopy/ashen-lantern-9x2m/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A survival game for the [make.fun bounty](https://make.fun/bounty/best-survival-game-20261130-2200): **EMBERFALL**. One resource rules everything — ember is your lantern light, your life, and your currency. Gather by day, craft by dusk, and hold the firelight against the wraiths by night.

## Play

Serve it and open it in a desktop browser:

```sh
node serve.ts
# → http://localhost:8080
```

| Action | Key |
|---|---|
| Move | W / A / S / D |
| Swing axe / attack | Click or Space |
| Craft campfire / fence / ember spear | 1 / 2 / 3 |
| Eat berry | Q |
| Stoke lantern (burn 5 ember → +35 light) | E |
| Craft menu | C |
| Mute | M |
| Start / restart | Enter / R |

## The loop

- **Gather** — wood from trees, stone from rocks, ember shards from crystals, berries from bushes.
- **Craft** — campfire (safe zone that repels wraiths and refills your lantern), fence (blocks wraiths), ember spear (banish a wraith, refund 2 ember).
- **Survive** — a 120-second day/night cycle (75s day / 45s night). Hunger drains health; darkness without light drains health. At dawn the nodes regrow.
- **Score** — days × 100 + wraiths banished × 25 + resources gathered. Health 0 → "THE DARK TOOK YOU".

## What is in the game

- A seeded 2400×1800 ash island (seed 20261130): 64 trees, 42 rocks, 26 ember crystals, 34 berry bushes, ash rain, ember particles.
- Health, hunger, and ember meters; a 4-slot inventory; a day/night cycle; wraiths with violet eyes that hunt your lantern light — with off-screen edge indicators.
- All art, names, and sounds are original; sounds are synthesized with WebAudio. No network requests, no external assets.

## Files

- `main.ts` — the program entrypoint (Node 22), builds the dossier.
- `vendor/makefun-game.ts` — copied from the make.fun kit, unchanged.
- `game/` — the playable game as static files (`index.html` + `src/`).
- `screenshots/` — 4 real renders of the game's own code: night cover, day gathering, craft menu, title screen.
