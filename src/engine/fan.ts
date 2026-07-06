import {
  EAST,
  HAKU,
  NORTH,
  NUM_TILE_TYPES,
  TileIndex,
  isHonor,
  isTerminal,
  isTerminalOrHonor,
  suitOf,
} from './tiles'
import { decompose } from './decompose'

// Categorical fan/tai scorer for Hong Kong and Taiwanese styles.
// All drill hands are closed and flower tiles are not dealt, so flower fans
// are out of scope. Values follow common conventions; houses vary.

export interface FanContext {
  roundWind: TileIndex
  seatWind: TileIndex
  tsumo: boolean
}

export interface FanItem {
  name: string
  value: number
}

export interface FanResult {
  items: FanItem[]
  /** total before the cap */
  raw: number
  /** total after the cap (what the drill asks for) */
  total: number
  capped: boolean
  unit: string
}

export interface FanTable {
  unit: string
  /** maximum counted total; null = no cap */
  cap: number | null
  selfDraw: number
  concealedHand: number
  allSequences: number
  allTriplets: number
  halfFlush: number
  fullFlush: number
  dragonTriplet: number
  seatWindTriplet: number
  roundWindTriplet: number
  /** totals that REPLACE the individual dragon/wind triplet values */
  littleDragons: number
  bigDragons: number
  littleWinds: number
  bigWinds: number
  allHonors: number
  allTerminals: number
  thirteenOrphans: number | null
}

export const HK_TABLE: FanTable = {
  unit: 'fan',
  cap: 13,
  selfDraw: 1,
  concealedHand: 1,
  allSequences: 1,
  allTriplets: 3,
  halfFlush: 3,
  fullFlush: 7,
  dragonTriplet: 1,
  seatWindTriplet: 1,
  roundWindTriplet: 1,
  littleDragons: 5,
  bigDragons: 8,
  littleWinds: 13,
  bigWinds: 13,
  allHonors: 13,
  allTerminals: 13,
  thirteenOrphans: 13,
}

export const TW_TABLE: FanTable = {
  unit: 'tai',
  cap: null,
  selfDraw: 1,
  concealedHand: 1,
  allSequences: 2,
  allTriplets: 4,
  halfFlush: 4,
  fullFlush: 8,
  dragonTriplet: 1,
  seatWindTriplet: 1,
  roundWindTriplet: 1,
  littleDragons: 4,
  bigDragons: 8,
  littleWinds: 8,
  bigWinds: 16,
  allHonors: 8,
  allTerminals: 8,
  thirteenOrphans: null,
}

function isThirteenOrphans(counts: number[]): boolean {
  let pair = false
  let total = 0
  for (let i = 0; i < NUM_TILE_TYPES; i++) {
    if (counts[i] === 0) continue
    if (!isTerminalOrHonor(i)) return false
    if (counts[i] > 2) return false
    if (counts[i] === 2) {
      if (pair) return false
      pair = true
    }
    total += counts[i]
  }
  return pair && total === 14
}

/**
 * Score a complete closed hand in a fan/tai system. Returns the highest-total
 * interpretation. A zero-fan result ("chicken hand") is legal.
 */
export function fanScore(
  counts: number[],
  ctx: FanContext,
  table: FanTable,
  sets: number,
): FanResult | null {
  if (sets === 4 && table.thirteenOrphans !== null && isThirteenOrphans(counts)) {
    return finish(
      [{ name: 'Thirteen orphans (十三么)', value: table.thirteenOrphans }],
      table,
    )
  }

  const decomps = decompose(counts, sets)
  if (decomps.length === 0) return null

  let best: FanResult | null = null
  for (const d of decomps) {
    const items: FanItem[] = []

    if (table.concealedHand > 0)
      items.push({ name: 'Concealed hand (門前清)', value: table.concealedHand })
    if (ctx.tsumo && table.selfDraw > 0)
      items.push({ name: 'Self-draw (自摸)', value: table.selfDraw })

    const runs = d.melds.filter((m) => m.kind === 'run')
    const triplets = d.melds.filter((m) => m.kind === 'triplet')

    if (runs.length === sets && !isHonor(d.pair))
      items.push({ name: 'All sequences (平糊)', value: table.allSequences })
    if (triplets.length === sets)
      items.push({ name: 'All triplets (對對糊)', value: table.allTriplets })

    // flush
    {
      const suits = new Set<string>()
      let hasHonor = false
      for (let i = 0; i < NUM_TILE_TYPES; i++) {
        if (counts[i] === 0) continue
        if (isHonor(i)) hasHonor = true
        else suits.add(suitOf(i))
      }
      if (suits.size === 1) {
        items.push(
          hasHonor
            ? { name: 'Half flush (混一色)', value: table.halfFlush }
            : { name: 'Full flush (清一色)', value: table.fullFlush },
        )
      }
    }

    // dragons: big/little totals replace per-triplet values
    {
      const dragonTrips = triplets.filter((m) => m.tile >= HAKU).length
      const dragonPair = d.pair >= HAKU
      if (dragonTrips === 3) {
        items.push({ name: 'Big three dragons (大三元)', value: table.bigDragons })
      } else if (dragonTrips === 2 && dragonPair) {
        items.push({ name: 'Little three dragons (小三元)', value: table.littleDragons })
      } else if (dragonTrips > 0) {
        for (let k = 0; k < dragonTrips; k++)
          items.push({ name: 'Dragon triplet (番子)', value: table.dragonTriplet })
      }
    }

    // winds
    {
      const windTrips = triplets.filter((m) => m.tile >= EAST && m.tile <= NORTH)
      const windPair = d.pair >= EAST && d.pair <= NORTH
      if (windTrips.length === 4) {
        items.push({ name: 'Big four winds (大四喜)', value: table.bigWinds })
      } else if (windTrips.length === 3 && windPair) {
        items.push({ name: 'Little four winds (小四喜)', value: table.littleWinds })
      } else {
        for (const m of windTrips) {
          if (m.tile === ctx.seatWind)
            items.push({ name: 'Seat wind triplet', value: table.seatWindTriplet })
          if (m.tile === ctx.roundWind)
            items.push({ name: 'Round wind triplet', value: table.roundWindTriplet })
        }
      }
    }

    // whole-hand tile classes
    {
      let allHonor = true
      let allTerminal = true
      for (let i = 0; i < NUM_TILE_TYPES; i++) {
        if (counts[i] === 0) continue
        if (!isHonor(i)) allHonor = false
        if (!isTerminal(i)) allTerminal = false
      }
      if (allHonor) items.push({ name: 'All honors (字一色)', value: table.allHonors })
      if (allTerminal) items.push({ name: 'All terminals (清么九)', value: table.allTerminals })
    }

    const result = finish(items, table)
    if (!best || result.total > best.total) best = result
  }
  return best
}

function finish(items: FanItem[], table: FanTable): FanResult {
  const raw = items.reduce((a, b) => a + b.value, 0)
  const capped = table.cap !== null && raw > table.cap
  return {
    items,
    raw,
    total: capped ? table.cap! : raw,
    capped,
    unit: table.unit,
  }
}
