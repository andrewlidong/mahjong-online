import { NUM_TILE_TYPES, TileIndex } from './tiles'
import { HandConfig, RIICHI_CONFIG, shanten } from './shanten'

export interface Ukeire {
  shanten: number
  /** tile types that advance the hand (reduce shanten) */
  tiles: TileIndex[]
  /** total number of such tiles remaining, assuming only our own hand is visible */
  count: number
}

/** Acceptance of a hand one tile short of full: which draws reduce shanten, and how many remain. */
export function ukeire13(counts: number[], cfg: HandConfig = RIICHI_CONFIG): Ukeire {
  const base = shanten(counts, cfg)
  const tiles: TileIndex[] = []
  let count = 0
  for (let t = 0; t < NUM_TILE_TYPES; t++) {
    if (counts[t] >= 4) continue
    counts[t]++
    if (shanten(counts, cfg) < base) {
      tiles.push(t)
      count += 4 - (counts[t] - 1)
    }
    counts[t]--
  }
  return { shanten: base, tiles, count }
}

export interface DiscardOption {
  discard: TileIndex
  /** shanten of the remaining hand after this discard */
  shanten: number
  /** acceptance after this discard */
  ukeire: Ukeire
}

/** Evaluate every distinct discard from a full (drawn) hand, best first. */
export function evaluateDiscards(
  counts: number[],
  cfg: HandConfig = RIICHI_CONFIG,
): DiscardOption[] {
  const options: DiscardOption[] = []
  for (let t = 0; t < NUM_TILE_TYPES; t++) {
    if (counts[t] === 0) continue
    counts[t]--
    const uk = ukeire13(counts, cfg)
    options.push({ discard: t, shanten: uk.shanten, ukeire: uk })
    counts[t]++
  }
  options.sort((a, b) => a.shanten - b.shanten || b.ukeire.count - a.ukeire.count)
  return options
}
