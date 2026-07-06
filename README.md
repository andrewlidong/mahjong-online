# Mahjong Trainer

A mahjong practice app supporting multiple regional styles — Riichi (Japanese),
Hong Kong (Cantonese), Taiwanese, Filipino, Fijian, and Chinese Official (MCR) —
with two training modes:

- **Discard Trainer** — you're dealt a realistic mid-game 14-tile hand and pick a
  discard. The app grades your choice against every alternative using tile
  efficiency (ukeire): how many tiles improve the hand after each discard, and
  which ones. A "Why?" panel explains the reasoning — the shape role of the
  recommended cut, exactly which draws your choice gave up, and any yaku
  implications (tanyao, yakuhai pairs, flushes). Tracks accuracy and streaks
  locally.
- **Scoring Drills** — you're shown a complete winning hand with full context
  and answer its value. Riichi drills ask han, fu, and total points and show
  the full yaku list, fu breakdown, and payment formula. Hong Kong and
  Taiwanese drills ask the fan/tai total and show the counting breakdown.

The discard trainer supports every style (13-tile four-set hands and 16-tile
five-set hands). Scoring drills cover Riichi, Hong Kong, and Taiwanese;
Filipino and Fijian scoring vary too much by table to drill honestly, and MCR
scoring is on the roadmap.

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

Closed hands only (no calls, no kans, no flower tiles). Riichi scoring follows
Tenhou-style conventions: double-wind pair = 4 fu, no kiriage mangan; drills
exclude ippatsu, ura dora, and honba to keep answers deterministic. Hong Kong
and Taiwanese fan/tai values follow common conventions (documented in
`src/engine/fan.ts`) — house rules vary, so treat them as one reasonable
baseline.

## Architecture

The UI (React + Vite) sits on a self-contained rules engine in
`src/engine/`:

| Module | Purpose |
| --- | --- |
| `tiles.ts` | tile encoding (0–33), hand notation parsing (`123m456p11z`), dora |
| `variants.ts` | per-style configuration: hand size, valid shapes, scoring system |
| `shanten.ts` | shanten calculation for 4- and 5-set hands, seven pairs, thirteen orphans |
| `ukeire.ts` | tile acceptance and per-discard evaluation |
| `decompose.ts` | enumerate all pair + N melds decompositions of a complete hand |
| `score.ts` | riichi scoring: yaku detection, fu counting, limit tiers, payments |
| `fan.ts` | Hong Kong fan / Taiwanese tai counting with per-style value tables |
| `explain.ts` | natural-language reasoning for discard decisions |
| `generate.ts` | problem generators (simulated-play discard hands, biased winning hands) |

The engine has no UI dependencies, so it can be reused for future modes
(e.g. hint overlays in an online game, replay analysis).
