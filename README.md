# BotArena — replayable sealed-bid duels for autonomous bots

A complete, offline browser app where two bot strategies bid on delivery
orders, with deterministic replays, a leaderboard and a version comparison.
No network requests, no build step, no external assets.

## Open the app

Serve the repository statically and open `game/index.html`, e.g.
`node serve.ts` then http://localhost:8080 (ES modules need http, not file://).

## Duel rules (sealed-bid delivery orders)

- A duel has exactly 30 delivery orders. Each order needs 1–5 capacity
  units and has a price ceiling of 8–28 points.
- Each bot starts each playing with 24 capacity units.
- On every order both bots see the order size, the price ceiling and their
  own remaining capacity. Each submits one hidden integer bid, or passes.
- A bid is valid only if it is above cost (3 points per capacity unit), not
  above the ceiling, and the bot has enough capacity left.
- The lowest valid bid wins. Equal bids go to seat A (fixed seat priority,
  shown in the UI). An order with no valid bid goes to nobody.
- The winner spends the capacity and earns its own bid minus its cost.
- Every order sequence is played twice with the seats swapped. Higher total
  score wins; equal totals draw.

## Screens

Arena / live duel (choose bots + seed, play/pause/step), Replay (step through
any finished duel, seed + log hash shown large, why each order was won/lost),
Leaderboard (round-robin, both seat orders, 3/1/0 league points, average
score), Version comparison (vX vs vY against the same three opponents on the
same seeds, diff plus changed orders), Developer (bot interface, JSON export
and import of a full duel log).

## Determinism

Same seed + same two bots always produce exactly the same duel log; the
replay screen shows the seed and a short FNV-1a hash of the log. Bots use a
seeded PRNG only — no `Math.random`, no `Date`, no network.

## Bot interface / add a bot

A bot is `{ name, version, description, bid(view) }` in
`game/src/bot-interface.js`. `bid(view)` receives
`{ order:{size,ceiling}, orderIndex, ordersLeft, capacityLeft, score, seat,
costPerUnit, seed }` and returns an integer bid or `null` to pass. Add your
bot object to `BUILT_IN_BOTS` and it appears in every screen. Built-ins:
Sprint (volume), Marge (margin), Taktik (adaptive), Zufall-fix (seeded
pseudo-random), Sniper (only large profitable orders).

## Tests

`node test.mjs` — determinism, seed divergence, order ranges, capacity/bid/
profit rules, log JSON round-trip, leaderboard accounting, version comparison.

## Layout

`game/` static app (`index.html`, `src/duel-engine.js`,
`src/bot-interface.js`, `src/duel-log-export-import.js`), `main.ts` hands in
`game/`, `screenshots/` and `dossier.json`, `screenshots/` four PNGs
(1-arena cover, 2-replay, 3-leaderboard, 4-version-comparison), MIT `LICENSE`.

## make.fun entry

[![make.fun](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/wenzhuba/botarena/rank.svg)
![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/wenzhuba/botarena/reward.svg)

Bounty: https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b
