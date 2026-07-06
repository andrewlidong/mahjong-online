# Mahjong Trainer

A riichi mahjong practice app with two training modes:

- **Discard Trainer** — you're dealt a realistic mid-game 14-tile hand and pick a
  discard. The app grades your choice against every alternative using tile
  efficiency (ukeire): how many tiles improve the hand after each discard, and
  which ones. A "Why?" panel explains the reasoning — the shape role of the
  recommended cut, exactly which draws your choice gave up, and any yaku
  implications (tanyao, yakuhai pairs, flushes). Tracks accuracy and streaks
  locally.
- **Scoring Drills** — you're shown a complete winning hand with full context
  (seat/round wind, tsumo or ron, riichi, dora indicator) and answer the han,
  fu, and total points. The app then shows the full yaku list, the fu
  breakdown item by item, and the payment formula.

## Running

```sh
pnpm install
pnpm dev        # local dev server
pnpm test       # engine tests (shanten, ukeire, scoring, explanations)
pnpm build      # production build in dist/
```

## Deployment

Pushes to the default branch (or `main`) run `.github/workflows/deploy.yml`,
which tests, builds, and publishes `dist/` to GitHub Pages.

## Rules notes

Closed hands only (no calls, no kans). Scoring follows Tenhou-style
conventions: double-wind pair = 4 fu, no kiriage mangan. Drills exclude
ippatsu, ura dora, and honba to keep answers deterministic.

## Architecture

The UI (React + Vite) sits on a self-contained rules engine in
`src/engine/`:

| Module | Purpose |
| --- | --- |
| `tiles.ts` | tile encoding (0–33), hand notation parsing (`123m456p11z`), dora |
| `shanten.ts` | shanten calculation: standard hands, seven pairs, thirteen orphans |
| `ukeire.ts` | tile acceptance and per-discard evaluation |
| `decompose.ts` | enumerate all pair + 4 melds decompositions of a complete hand |
| `score.ts` | yaku detection, fu counting, limit tiers, payments |
| `explain.ts` | natural-language reasoning for discard decisions |
| `generate.ts` | problem generators (simulated-play discard hands, biased winning hands) |

The engine has no UI dependencies, so it can be reused for future modes
(e.g. hint overlays in an online game, replay analysis).
