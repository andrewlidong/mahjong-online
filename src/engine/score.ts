import {
  CHUN,
  EAST,
  HAKU,
  HATSU,
  NORTH,
  NUM_TILE_TYPES,
  TileIndex,
  doraFromIndicator,
  isHonor,
  isTerminal,
  isTerminalOrHonor,
  numberOf,
  suitOf,
} from './tiles'
import { Decomposition, Meld, decompose } from './decompose'

export interface WinContext {
  roundWind: TileIndex // EAST..NORTH
  seatWind: TileIndex // EAST..NORTH; EAST means dealer
  winTile: TileIndex
  tsumo: boolean
  riichi: boolean
  doraIndicators: TileIndex[]
}

export interface YakuItem {
  name: string
  han: number
}

export interface FuItem {
  name: string
  fu: number
}

export interface Payments {
  /** total points the winner receives */
  total: number
  /** human description, e.g. "2000/3900" for tsumo splits */
  description: string
}

export interface ScoreResult {
  yaku: YakuItem[]
  han: number
  fu: number
  fuItems: FuItem[]
  isYakuman: boolean
  basePoints: number
  payments: Payments
  /** name of the limit tier if any (Mangan, Haneman, ...) */
  limitName: string | null
}

type WaitKind = 'ryanmen' | 'kanchan' | 'penchan' | 'shanpon' | 'tanki'

const WAIT_LABEL: Record<WaitKind, string> = {
  ryanmen: 'open wait (ryanmen)',
  kanchan: 'closed wait (kanchan)',
  penchan: 'edge wait (penchan)',
  shanpon: 'dual-triplet wait (shanpon)',
  tanki: 'pair wait (tanki)',
}

function isYakuhaiTile(t: TileIndex, ctx: WinContext): boolean {
  return t === HAKU || t === HATSU || t === CHUN || t === ctx.roundWind || t === ctx.seatWind
}

function countDora(counts: number[], indicators: TileIndex[]): number {
  let n = 0
  for (const ind of indicators) {
    n += counts[doraFromIndicator(ind)]
  }
  return n
}

interface Interpretation {
  decomp: Decomposition
  wait: WaitKind
  /** index into melds of the group completed by the winning tile, or -1 for the pair */
  winGroup: number
}

/** Enumerate every (decomposition, winning-group, wait-kind) interpretation. */
function interpretations(counts: number[], winTile: TileIndex): Interpretation[] {
  const result: Interpretation[] = []
  for (const decomp of decompose(counts)) {
    if (decomp.pair === winTile) {
      result.push({ decomp, wait: 'tanki', winGroup: -1 })
    }
    decomp.melds.forEach((m, i) => {
      if (m.kind === 'triplet') {
        if (m.tile === winTile) result.push({ decomp, wait: 'shanpon', winGroup: i })
        return
      }
      const lo = m.tile
      const n = numberOf(lo) // 1..7
      if (winTile === lo + 1) {
        result.push({ decomp, wait: 'kanchan', winGroup: i })
      } else if (winTile === lo) {
        result.push({ decomp, wait: n === 7 ? 'penchan' : 'ryanmen', winGroup: i })
      } else if (winTile === lo + 2) {
        result.push({ decomp, wait: n === 1 ? 'penchan' : 'ryanmen', winGroup: i })
      }
    })
  }
  return result
}

function isChiitoitsu(counts: number[]): boolean {
  let pairs = 0
  for (let i = 0; i < NUM_TILE_TYPES; i++) {
    if (counts[i] !== 0 && counts[i] !== 2) return false
    if (counts[i] === 2) pairs++
  }
  return pairs === 7
}

function isKokushi(counts: number[]): boolean {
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

function flushYaku(counts: number[]): YakuItem | null {
  const suits = new Set<string>()
  let hasHonor = false
  for (let i = 0; i < NUM_TILE_TYPES; i++) {
    if (counts[i] === 0) continue
    if (isHonor(i)) hasHonor = true
    else suits.add(suitOf(i))
  }
  if (suits.size !== 1) return null
  return hasHonor
    ? { name: 'Honitsu (half flush)', han: 3 }
    : { name: 'Chinitsu (full flush)', han: 6 }
}

function isChuuren(counts: number[]): boolean {
  const suits = ['man', 'pin', 'sou'] as const
  for (let s = 0; s < 3; s++) {
    const base = s * 9
    let ok = true
    let extra = 0
    for (let n = 0; n < 9; n++) {
      const need = n === 0 || n === 8 ? 3 : 1
      const have = counts[base + n]
      if (have < need || have > need + 1) { ok = false; break }
      extra += have - need
    }
    if (ok && extra === 1) {
      // no tiles outside this suit
      for (let i = 0; i < NUM_TILE_TYPES; i++) {
        if (counts[i] > 0 && (i < base || i >= base + 9)) { ok = false; break }
      }
      if (ok) return true
    }
  }
  void suits
  return false
}

/** Yakuman checks that need a decomposition. Returns list of yakuman names. */
function yakumanForInterp(interp: Interpretation, counts: number[], ctx: WinContext): YakuItem[] {
  const { decomp, wait, winGroup } = interp
  const out: YakuItem[] = []
  const triplets = decomp.melds.filter((m) => m.kind === 'triplet')

  const concealedTriplets = decomp.melds.filter(
    (m, i) => m.kind === 'triplet' && !(!ctx.tsumo && i === winGroup && wait === 'shanpon'),
  ).length
  if (concealedTriplets === 4) out.push({ name: 'Suuankou (four concealed triplets)', han: 13 })

  const dragonTriplets = triplets.filter((m) => m.tile >= HAKU).length
  if (dragonTriplets === 3) out.push({ name: 'Daisangen (big three dragons)', han: 13 })

  const windTriplets = triplets.filter((m) => m.tile >= EAST && m.tile <= NORTH).length
  if (windTriplets === 4) out.push({ name: 'Daisuushii (big four winds)', han: 13 })
  else if (windTriplets === 3 && decomp.pair >= EAST && decomp.pair <= NORTH)
    out.push({ name: 'Shousuushii (little four winds)', han: 13 })

  let allHonors = true
  let allTerminals = true
  let allGreen = true
  const GREEN = new Set([19, 20, 21, 23, 25, HATSU]) // 2s 3s 4s 6s 8s hatsu
  for (let i = 0; i < NUM_TILE_TYPES; i++) {
    if (counts[i] === 0) continue
    if (!isHonor(i)) allHonors = false
    if (!isTerminal(i)) allTerminals = false
    if (!GREEN.has(i)) allGreen = false
  }
  if (allHonors) out.push({ name: 'Tsuuiisou (all honors)', han: 13 })
  if (allTerminals) out.push({ name: 'Chinroutou (all terminals)', han: 13 })
  if (allGreen) out.push({ name: 'Ryuuiisou (all green)', han: 13 })
  if (isChuuren(counts)) out.push({ name: 'Chuuren poutou (nine gates)', han: 13 })

  return out
}

function yakuForInterp(interp: Interpretation, counts: number[], ctx: WinContext): YakuItem[] {
  const { decomp, wait } = interp
  const yaku: YakuItem[] = []
  const melds = decomp.melds
  const runs = melds.filter((m) => m.kind === 'run')
  const triplets = melds.filter((m) => m.kind === 'triplet')

  if (ctx.riichi) yaku.push({ name: 'Riichi', han: 1 })
  if (ctx.tsumo) yaku.push({ name: 'Menzen tsumo (self-draw)', han: 1 })

  // Pinfu: all runs, non-yakuhai pair, ryanmen wait
  if (
    runs.length === 4 &&
    wait === 'ryanmen' &&
    !isYakuhaiTile(decomp.pair, ctx)
  ) {
    yaku.push({ name: 'Pinfu (all sequences)', han: 1 })
  }

  // Tanyao
  let allSimple = true
  for (let i = 0; i < NUM_TILE_TYPES; i++) {
    if (counts[i] > 0 && isTerminalOrHonor(i)) { allSimple = false; break }
  }
  if (allSimple) yaku.push({ name: 'Tanyao (all simples)', han: 1 })

  // Yakuhai triplets
  for (const m of triplets) {
    if (m.tile === HAKU) yaku.push({ name: 'Yakuhai: Haku (white dragon)', han: 1 })
    if (m.tile === HATSU) yaku.push({ name: 'Yakuhai: Hatsu (green dragon)', han: 1 })
    if (m.tile === CHUN) yaku.push({ name: 'Yakuhai: Chun (red dragon)', han: 1 })
    if (m.tile === ctx.seatWind && m.tile >= EAST && m.tile <= NORTH)
      yaku.push({ name: 'Yakuhai: seat wind', han: 1 })
    if (m.tile === ctx.roundWind && m.tile >= EAST && m.tile <= NORTH)
      yaku.push({ name: 'Yakuhai: round wind', han: 1 })
  }

  // Iipeiko / Ryanpeiko (closed hand only — all our hands are closed)
  const runKeys = runs.map((m) => m.tile).sort((a, b) => a - b)
  let identicalPairs = 0
  for (let i = 0; i + 1 < runKeys.length; i++) {
    if (runKeys[i] === runKeys[i + 1]) { identicalPairs++; i++ }
  }
  if (identicalPairs >= 2) yaku.push({ name: 'Ryanpeiko (two sets of identical sequences)', han: 3 })
  else if (identicalPairs === 1) yaku.push({ name: 'Iipeiko (identical sequences)', han: 1 })

  // Sanshoku doujun: same-numbered run in all three suits
  {
    const byNumber = new Map<number, Set<string>>()
    for (const m of runs) {
      const n = numberOf(m.tile)
      if (!byNumber.has(n)) byNumber.set(n, new Set())
      byNumber.get(n)!.add(suitOf(m.tile))
    }
    for (const suitsSet of byNumber.values()) {
      if (suitsSet.size === 3) {
        yaku.push({ name: 'Sanshoku doujun (mixed triple sequence)', han: 2 })
        break
      }
    }
  }

  // Sanshoku doukou: same-numbered triplet in all three suits
  {
    const byNumber = new Map<number, Set<string>>()
    for (const m of triplets) {
      if (isHonor(m.tile)) continue
      const n = numberOf(m.tile)
      if (!byNumber.has(n)) byNumber.set(n, new Set())
      byNumber.get(n)!.add(suitOf(m.tile))
    }
    for (const suitsSet of byNumber.values()) {
      if (suitsSet.size === 3) {
        yaku.push({ name: 'Sanshoku doukou (triple triplets)', han: 2 })
        break
      }
    }
  }

  // Ittsu: 123 456 789 of one suit
  {
    const bySuit = new Map<string, Set<number>>()
    for (const m of runs) {
      const s = suitOf(m.tile)
      if (!bySuit.has(s)) bySuit.set(s, new Set())
      bySuit.get(s)!.add(numberOf(m.tile))
    }
    for (const starts of bySuit.values()) {
      if (starts.has(1) && starts.has(4) && starts.has(7)) {
        yaku.push({ name: 'Ittsu (pure straight)', han: 2 })
        break
      }
    }
  }

  // Chanta / Junchan: every group contains a terminal (or honor); needs a run
  if (runs.length > 0) {
    let allOuter = true
    let anyHonor = false
    const groupHasOuter = (m: Meld): boolean => {
      if (m.kind === 'triplet') return isTerminalOrHonor(m.tile)
      const n = numberOf(m.tile)
      return n === 1 || n === 7
    }
    for (const m of melds) {
      if (!groupHasOuter(m)) { allOuter = false; break }
      if (m.kind === 'triplet' && isHonor(m.tile)) anyHonor = true
    }
    if (allOuter && !isTerminalOrHonor(decomp.pair)) allOuter = false
    if (isHonor(decomp.pair)) anyHonor = true
    if (allOuter) {
      yaku.push(
        anyHonor
          ? { name: 'Chanta (outside hand)', han: 2 }
          : { name: 'Junchan (pure outside hand)', han: 3 },
      )
    }
  }

  // Toitoi
  if (triplets.length === 4) yaku.push({ name: 'Toitoi (all triplets)', han: 2 })

  // Sanankou: three concealed triplets (a triplet completed by ron is not concealed)
  {
    const concealed = melds.filter(
      (m, i) => m.kind === 'triplet' && !(!ctx.tsumo && i === interp.winGroup && wait === 'shanpon'),
    ).length
    if (concealed === 3) yaku.push({ name: 'Sanankou (three concealed triplets)', han: 2 })
  }

  // Shousangen
  {
    const dragonTrips = triplets.filter((m) => m.tile >= HAKU).length
    if (dragonTrips === 2 && decomp.pair >= HAKU)
      yaku.push({ name: 'Shousangen (little three dragons)', han: 2 })
  }

  // Honroutou: all terminals and honors (with toitoi this replaces chanta)
  {
    let ok = true
    let sawHonor = false
    let sawTerminal = false
    for (let i = 0; i < NUM_TILE_TYPES; i++) {
      if (counts[i] === 0) continue
      if (!isTerminalOrHonor(i)) { ok = false; break }
      if (isHonor(i)) sawHonor = true
      else sawTerminal = true
    }
    if (ok && sawHonor && sawTerminal)
      yaku.push({ name: 'Honroutou (all terminals and honors)', han: 2 })
  }

  const flush = flushYaku(counts)
  if (flush) yaku.push(flush)

  return yaku
}

function fuForInterp(interp: Interpretation, ctx: WinContext, hasPinfu: boolean): FuItem[] {
  const { decomp, wait, winGroup } = interp
  const items: FuItem[] = [{ name: 'Base (fuutei)', fu: 20 }]

  if (!ctx.tsumo) items.push({ name: 'Closed-hand ron (menzen kafu)', fu: 10 })
  if (ctx.tsumo && !hasPinfu) items.push({ name: 'Tsumo', fu: 2 })

  if (wait === 'kanchan' || wait === 'penchan' || wait === 'tanki') {
    items.push({ name: WAIT_LABEL[wait], fu: 2 })
  }

  // pair
  if (decomp.pair >= HAKU) items.push({ name: 'Dragon pair', fu: 2 })
  else if (decomp.pair >= EAST) {
    if (decomp.pair === ctx.seatWind) items.push({ name: 'Seat-wind pair', fu: 2 })
    if (decomp.pair === ctx.roundWind) items.push({ name: 'Round-wind pair', fu: 2 })
  }

  // triplets
  decomp.melds.forEach((m, i) => {
    if (m.kind !== 'triplet') return
    const ronCompleted = !ctx.tsumo && i === winGroup && wait === 'shanpon'
    const outer = isTerminalOrHonor(m.tile)
    const fu = ronCompleted ? (outer ? 4 : 2) : outer ? 8 : 4
    items.push({
      name: `${ronCompleted ? 'Open' : 'Concealed'} triplet of ${
        outer ? 'terminals/honors' : 'simples'
      }`,
      fu,
    })
  })

  return items
}

function roundUpFu(fu: number): number {
  return Math.ceil(fu / 10) * 10
}

function ceil100(x: number): number {
  return Math.ceil(x / 100) * 100
}

function limitTier(han: number, fu: number): { base: number; name: string | null } {
  if (han >= 13) return { base: 8000, name: 'Yakuman' }
  if (han >= 11) return { base: 6000, name: 'Sanbaiman' }
  if (han >= 8) return { base: 4000, name: 'Baiman' }
  if (han >= 6) return { base: 3000, name: 'Haneman' }
  if (han >= 5) return { base: 2000, name: 'Mangan' }
  const base = fu * Math.pow(2, 2 + han)
  if (base > 2000) return { base: 2000, name: 'Mangan' }
  return { base, name: null }
}

function paymentsFor(base: number, dealer: boolean, tsumo: boolean): Payments {
  if (tsumo) {
    if (dealer) {
      const each = ceil100(base * 2)
      return { total: each * 3, description: `${each} from each player` }
    }
    const fromDealer = ceil100(base * 2)
    const fromOthers = ceil100(base)
    return {
      total: fromDealer + fromOthers * 2,
      description: `${fromOthers}/${fromDealer} (non-dealers/dealer)`,
    }
  }
  const total = ceil100(base * (dealer ? 6 : 4))
  return { total, description: `${total} from the discarder` }
}

/**
 * Score a complete closed 14-tile hand. Returns null if the hand has no yaku
 * (and therefore cannot legally win).
 */
export function scoreHand(counts: number[], ctx: WinContext): ScoreResult | null {
  const dealer = ctx.seatWind === EAST
  const dora = countDora(counts, ctx.doraIndicators)

  // Kokushi first: it has no standard decomposition
  if (isKokushi(counts)) {
    const yaku: YakuItem[] = [{ name: 'Kokushi musou (thirteen orphans)', han: 13 }]
    const payments = paymentsFor(8000, dealer, ctx.tsumo)
    return {
      yaku, han: 13, fu: 0, fuItems: [], isYakuman: true,
      basePoints: 8000, payments, limitName: 'Yakuman',
    }
  }

  let best: ScoreResult | null = null

  const consider = (candidate: ScoreResult) => {
    if (
      !best ||
      candidate.payments.total > best.payments.total ||
      (candidate.payments.total === best.payments.total && candidate.han > best.han)
    ) {
      best = candidate
    }
  }

  for (const interp of interpretations(counts, ctx.winTile)) {
    const yakuman = yakumanForInterp(interp, counts, ctx)
    if (yakuman.length > 0) {
      const payments = paymentsFor(8000, dealer, ctx.tsumo)
      consider({
        yaku: yakuman, han: 13, fu: 0, fuItems: [], isYakuman: true,
        basePoints: 8000, payments, limitName: 'Yakuman',
      })
      continue
    }

    const yaku = yakuForInterp(interp, counts, ctx)
    if (yaku.length === 0) continue
    const hasPinfu = yaku.some((y) => y.name.startsWith('Pinfu'))
    const fuItems = fuForInterp(interp, ctx, hasPinfu)
    const rawFu = fuItems.reduce((a, b) => a + b.fu, 0)
    const fu = roundUpFu(rawFu)
    const yakuHan = yaku.reduce((a, b) => a + b.han, 0)
    const allYaku = [...yaku]
    if (dora > 0) allYaku.push({ name: `Dora ${dora}`, han: dora })
    const han = yakuHan + dora
    const { base, name } = limitTier(han, fu)
    const payments = paymentsFor(base, dealer, ctx.tsumo)
    consider({
      yaku: allYaku, han, fu, fuItems, isYakuman: false,
      basePoints: base, payments, limitName: name,
    })
  }

  // Chiitoitsu (may coexist with a standard decomposition e.g. ryanpeiko; take best)
  if (isChiitoitsu(counts)) {
    const yaku: YakuItem[] = [{ name: 'Chiitoitsu (seven pairs)', han: 2 }]
    if (ctx.riichi) yaku.unshift({ name: 'Riichi', han: 1 })
    if (ctx.tsumo) yaku.push({ name: 'Menzen tsumo (self-draw)', han: 1 })
    let allSimple = true
    let allOuter = true
    let allHonor = true
    for (let i = 0; i < NUM_TILE_TYPES; i++) {
      if (counts[i] === 0) continue
      if (isTerminalOrHonor(i)) allSimple = false
      else allOuter = false
      if (!isHonor(i)) allHonor = false
    }
    if (allHonor) {
      const payments = paymentsFor(8000, dealer, ctx.tsumo)
      consider({
        yaku: [{ name: 'Tsuuiisou (all honors)', han: 13 }],
        han: 13, fu: 0, fuItems: [], isYakuman: true,
        basePoints: 8000, payments, limitName: 'Yakuman',
      })
    } else {
      if (allSimple) yaku.push({ name: 'Tanyao (all simples)', han: 1 })
      if (allOuter) yaku.push({ name: 'Honroutou (all terminals and honors)', han: 2 })
      const flush = flushYaku(counts)
      if (flush) yaku.push(flush)
      if (dora > 0) yaku.push({ name: `Dora ${dora}`, han: dora })
      const han = yaku.reduce((a, b) => a + b.han, 0)
      const fu = 25
      const { base, name } = limitTier(han, fu)
      const payments = paymentsFor(base, dealer, ctx.tsumo)
      consider({
        yaku, han, fu,
        fuItems: [{ name: 'Chiitoitsu (fixed)', fu: 25 }],
        isYakuman: false, basePoints: base, payments, limitName: name,
      })
    }
  }

  return best
}
