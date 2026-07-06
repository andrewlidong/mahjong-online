import { NUM_TILE_TYPES, TileIndex } from './tiles'

export interface Meld {
  kind: 'run' | 'triplet'
  /** lowest tile of a run, or the tile of a triplet */
  tile: TileIndex
}

export interface Decomposition {
  pair: TileIndex
  melds: Meld[] // `sets` entries (4 for 13-tile variants, 5 for 16-tile)
}

/** All ways to split a complete hand (counts[34]) into a pair + `sets` melds. */
export function decompose(counts: number[], sets = 4): Decomposition[] {
  const c = counts.slice()
  const results: Decomposition[] = []

  for (let p = 0; p < NUM_TILE_TYPES; p++) {
    if (c[p] < 2) continue
    c[p] -= 2
    const melds: Meld[] = []
    extractMelds(c, 0, melds, p, results, sets)
    c[p] += 2
  }
  return results
}

function extractMelds(
  c: number[],
  start: number,
  melds: Meld[],
  pair: TileIndex,
  results: Decomposition[],
  sets: number,
) {
  let i = start
  while (i < NUM_TILE_TYPES && c[i] === 0) i++
  if (i >= NUM_TILE_TYPES) {
    if (melds.length === sets) {
      results.push({ pair, melds: [...melds] })
    }
    return
  }
  if (melds.length >= sets) return

  // triplet first, then runs; trying triplet before run at the same index is
  // sufficient to enumerate all distinct decompositions
  if (c[i] >= 3) {
    c[i] -= 3
    melds.push({ kind: 'triplet', tile: i })
    extractMelds(c, i, melds, pair, results, sets)
    melds.pop()
    c[i] += 3
  }
  if (i < 27 && i % 9 <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
    c[i]--; c[i + 1]--; c[i + 2]--
    melds.push({ kind: 'run', tile: i })
    extractMelds(c, i, melds, pair, results, sets)
    melds.pop()
    c[i]++; c[i + 1]++; c[i + 2]++
  }
}
