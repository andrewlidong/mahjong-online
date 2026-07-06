import { NUM_TILE_TYPES, isTerminalOrHonor } from './tiles'

// Shanten number: -1 = complete winning hand, 0 = tenpai, 1+ = tiles away from tenpai.
// Works on counts[34] for a closed hand one tile short of complete, or with the draw.
// `sets` is the number of melds a winning hand needs: 4 for 13-tile variants
// (riichi, Hong Kong, ...), 5 for 16-tile variants (Taiwanese, Filipino).

export interface HandConfig {
  sets: number
  sevenPairs: boolean
  thirteenOrphans: boolean
}

export const RIICHI_CONFIG: HandConfig = { sets: 4, sevenPairs: true, thirteenOrphans: true }

export function shantenStandard(counts: number[], sets = 4): number {
  const c = counts.slice()
  let best = 2 * sets

  function evaluate(melds: number, tatsu: number, hasPair: boolean) {
    if (melds + tatsu > sets) tatsu = sets - melds
    const s = 2 * sets - 2 * melds - tatsu - (hasPair ? 1 : 0)
    if (s < best) best = s
  }

  function dfs(start: number, melds: number, tatsu: number, hasPair: boolean) {
    let i = start
    while (i < NUM_TILE_TYPES && c[i] === 0) i++
    if (i >= NUM_TILE_TYPES) {
      evaluate(melds, tatsu, hasPair)
      return
    }

    // triplet
    if (c[i] >= 3) {
      c[i] -= 3
      dfs(i, melds + 1, tatsu, hasPair)
      c[i] += 3
    }
    // run
    if (i < 27 && i % 9 <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
      c[i]--; c[i + 1]--; c[i + 2]--
      dfs(i, melds + 1, tatsu, hasPair)
      c[i]++; c[i + 1]++; c[i + 2]++
    }
    // pair: either the reserved pair, or a partial set (toitsu -> triplet)
    if (c[i] >= 2) {
      c[i] -= 2
      if (!hasPair) dfs(i, melds, tatsu, true)
      if (melds + tatsu < sets) dfs(i, melds, tatsu + 1, hasPair)
      c[i] += 2
    }
    // partial run: adjacent
    if (i < 27 && i % 9 <= 7 && c[i + 1] > 0 && melds + tatsu < sets) {
      c[i]--; c[i + 1]--
      dfs(i, melds, tatsu + 1, hasPair)
      c[i]++; c[i + 1]++
    }
    // partial run: gap (kanchan)
    if (i < 27 && i % 9 <= 6 && c[i + 2] > 0 && melds + tatsu < sets) {
      c[i]--; c[i + 2]--
      dfs(i, melds, tatsu + 1, hasPair)
      c[i]++; c[i + 2]++
    }
    // leave remaining copies of this tile as floaters
    const saved = c[i]
    c[i] = 0
    dfs(i + 1, melds, tatsu, hasPair)
    c[i] = saved
  }

  dfs(0, 0, 0, false)
  return best
}

export function shantenChiitoitsu(counts: number[]): number {
  let pairs = 0
  let kinds = 0
  for (let i = 0; i < NUM_TILE_TYPES; i++) {
    if (counts[i] > 0) kinds++
    if (counts[i] >= 2) pairs++
  }
  return 6 - pairs + Math.max(0, 7 - kinds)
}

export function shantenKokushi(counts: number[]): number {
  let kinds = 0
  let hasPair = false
  for (let i = 0; i < NUM_TILE_TYPES; i++) {
    if (!isTerminalOrHonor(i)) continue
    if (counts[i] > 0) kinds++
    if (counts[i] >= 2) hasPair = true
  }
  return 13 - kinds - (hasPair ? 1 : 0)
}

/** Minimum shanten across the hand shapes the variant recognizes. */
export function shanten(counts: number[], cfg: HandConfig = RIICHI_CONFIG): number {
  let s = shantenStandard(counts, cfg.sets)
  if (cfg.sevenPairs) s = Math.min(s, shantenChiitoitsu(counts))
  if (cfg.thirteenOrphans) s = Math.min(s, shantenKokushi(counts))
  return s
}

export function isWinningHand(counts: number[], cfg: HandConfig = RIICHI_CONFIG): boolean {
  return shanten(counts, cfg) === -1
}
