import {
  EAST,
  NUM_TILE_TYPES,
  TileIndex,
  fromCounts,
  toCounts,
} from './tiles'
import { HandConfig, RIICHI_CONFIG, shanten } from './shanten'
import { evaluateDiscards } from './ukeire'
import { WinContext, ScoreResult, scoreHand } from './score'
import { FanContext, FanResult, FanTable, fanScore } from './fan'

function randInt(n: number): number {
  return Math.floor(Math.random() * n)
}

function pick<T>(arr: T[]): T {
  return arr[randInt(arr.length)]
}

function freshWall(): TileIndex[] {
  const wall: TileIndex[] = []
  for (let t = 0; t < NUM_TILE_TYPES; t++) {
    for (let k = 0; k < 4; k++) wall.push(t)
  }
  for (let i = wall.length - 1; i > 0; i--) {
    const j = randInt(i + 1)
    ;[wall[i], wall[j]] = [wall[j], wall[i]]
  }
  return wall
}

/**
 * Generate a full-hand discard problem at the target shanten by simulating a
 * player who draws and discards greedily. This produces realistic mid-game
 * hand shapes rather than uniformly random noise.
 */
export function generateDiscardProblem(
  targetShanten: number,
  cfg: HandConfig = RIICHI_CONFIG,
): number[] {
  const baseTiles = cfg.sets * 3 + 1 // 13 or 16
  for (let attempt = 0; attempt < 50; attempt++) {
    const wall = freshWall()
    const hand = toCounts(wall.splice(0, baseTiles))

    for (let turn = 0; turn < 40 && wall.length > 0; turn++) {
      hand[wall.pop()!]++
      const s = shanten(hand, cfg)
      if (s <= targetShanten) {
        // stop only if the problem is non-trivial: several discards keep the
        // same shanten but with different acceptance
        const opts = evaluateDiscards(hand, cfg)
        const atBest = opts.filter((o) => o.shanten === opts[0].shanten)
        const counts = new Set(atBest.map((o) => o.ukeire.count))
        if (s === targetShanten && atBest.length >= 2 && counts.size >= 2) {
          return hand
        }
        if (s < targetShanten) break // overshot; try a new deal
      }
      // greedy discard: keep the best remaining hand
      const opts = evaluateDiscards(hand, cfg)
      hand[opts[0].discard]--
    }
  }
  // fallback: return whatever the last simulation produced (extremely unlikely)
  const wall = freshWall()
  return toCounts(wall.splice(0, baseTiles + 1))
}

type SetChoice = { kind: 'run' | 'triplet'; tile: TileIndex }

function tryBuildWinningHand(
  bias: 'normal' | 'triplets' | 'flush' | 'chiitoi',
  sets: number,
): number[] | null {
  const counts = new Array(NUM_TILE_TYPES).fill(0)

  const canAdd = (t: TileIndex, n: number) => counts[t] + n <= 4

  if (bias === 'chiitoi') {
    const kinds: TileIndex[] = []
    while (kinds.length < 7) {
      const t = randInt(NUM_TILE_TYPES)
      if (!kinds.includes(t)) kinds.push(t)
    }
    for (const t of kinds) counts[t] += 2
    return counts
  }

  const suitFilter = bias === 'flush' ? randInt(3) : -1

  const randomSet = (): SetChoice => {
    const wantTriplet = bias === 'triplets' ? Math.random() < 0.85 : Math.random() < 0.3
    if (wantTriplet) {
      let t = randInt(NUM_TILE_TYPES)
      if (suitFilter >= 0) {
        // flush: suit tiles or honors
        t = Math.random() < 0.75 ? suitFilter * 9 + randInt(9) : 27 + randInt(7)
      }
      return { kind: 'triplet', tile: t }
    }
    const suit = suitFilter >= 0 ? suitFilter : randInt(3)
    return { kind: 'run', tile: suit * 9 + randInt(7) }
  }

  for (let i = 0; i < sets; i++) {
    let placed = false
    for (let tries = 0; tries < 30 && !placed; tries++) {
      const s = randomSet()
      if (s.kind === 'triplet') {
        if (canAdd(s.tile, 3)) { counts[s.tile] += 3; placed = true }
      } else if (canAdd(s.tile, 1) && canAdd(s.tile + 1, 1) && canAdd(s.tile + 2, 1)) {
        counts[s.tile]++; counts[s.tile + 1]++; counts[s.tile + 2]++
        placed = true
      }
    }
    if (!placed) return null
  }

  for (let tries = 0; tries < 30; tries++) {
    let p = randInt(NUM_TILE_TYPES)
    if (suitFilter >= 0) {
      p = Math.random() < 0.75 ? suitFilter * 9 + randInt(9) : 27 + randInt(7)
    }
    if (canAdd(p, 2)) {
      counts[p] += 2
      return counts
    }
  }
  return null
}

function randomBias(allowChiitoi: boolean): 'normal' | 'triplets' | 'flush' | 'chiitoi' {
  const roll = Math.random()
  if (roll < 0.6) return 'normal'
  if (roll < 0.75) return 'triplets'
  if (roll < 0.92) return 'flush'
  return allowChiitoi ? 'chiitoi' : 'flush'
}

export interface ScoringProblem {
  counts: number[]
  tiles: TileIndex[]
  ctx: WinContext
  result: ScoreResult
}

/** Generate a random riichi scoring drill, guaranteed to have yaku. */
export function generateScoringProblem(): ScoringProblem {
  for (;;) {
    const counts = tryBuildWinningHand(randomBias(true), 4)
    if (!counts) continue

    const tiles = fromCounts(counts)
    const winTile = pick(tiles)
    const ctx: WinContext = {
      roundWind: Math.random() < 0.7 ? EAST : EAST + 1,
      seatWind: EAST + randInt(4),
      winTile,
      tsumo: Math.random() < 0.45,
      riichi: Math.random() < 0.5,
      doraIndicators: [randInt(NUM_TILE_TYPES)],
    }

    const result = scoreHand(counts, ctx)
    if (!result) continue // no yaku — not a legal win, redeal

    // keep drills mostly in the instructive range; allow big hands sometimes
    if (result.isYakuman && Math.random() < 0.7) continue

    return { counts, tiles, ctx, result }
  }
}

export interface FanProblem {
  counts: number[]
  tiles: TileIndex[]
  ctx: FanContext
  winTile: TileIndex
  result: FanResult
}

/** Generate a fan/tai counting drill for Hong Kong or Taiwanese scoring. */
export function generateFanProblem(table: FanTable, sets: number): FanProblem {
  for (;;) {
    const counts = tryBuildWinningHand(randomBias(false), sets)
    if (!counts) continue

    const tiles = fromCounts(counts)
    const winTile = pick(tiles)
    const ctx: FanContext = {
      roundWind: EAST + randInt(2),
      seatWind: EAST + randInt(4),
      tsumo: Math.random() < 0.45,
    }

    const result = fanScore(counts, ctx, table, sets)
    if (!result) continue

    // avoid a stream of monster hands; keep most drills instructive
    if (result.capped && Math.random() < 0.6) continue

    return { counts, tiles, ctx, winTile, result }
  }
}
