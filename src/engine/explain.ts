import {
  CHUN,
  HAKU,
  TileIndex,
  isHonor,
  isTerminal,
  isTerminalOrHonor,
  numberOf,
  suitOf,
  tileName,
} from './tiles'
import { DiscardOption } from './ukeire'

/** Which value-note vocabulary to use: riichi yaku terms, generic fan terms, or none. */
export type ExplainStyle = 'riichi' | 'fan' | 'plain'

/**
 * Human-readable reasoning for a discard decision. `hand` is the full-hand
 * counts array; `best` is the top-rated option, `chosen` the user's pick
 * (may be the same object).
 */
export function explainDiscard(
  hand: number[],
  best: DiscardOption,
  chosen: DiscardOption,
  style: ExplainStyle = 'riichi',
): string[] {
  const lines: string[] = []
  lines.push(whyCut(hand, best.discard))

  if (chosen.discard !== best.discard) {
    if (chosen.shanten > best.shanten) {
      lines.push(
        `Discarding ${tileName(chosen.discard)} breaks up a group the hand needs: it falls back to ` +
          `${chosen.shanten}-shanten, while cutting ${tileName(best.discard)} stays at ${best.shanten}-shanten.`,
      )
    } else {
      const lost = best.ukeire.tiles.filter((t) => !chosen.ukeire.tiles.includes(t))
      const gained = chosen.ukeire.tiles.filter((t) => !best.ukeire.tiles.includes(t))
      let line =
        `Your ${tileName(chosen.discard)} keeps ${chosen.ukeire.count} tiles of acceptance versus ` +
        `${best.ukeire.count} for ${tileName(best.discard)}.`
      if (lost.length) line += ` You gave up draws of ${lost.map(tileName).join(' ')}.`
      if (gained.length) line += ` (You did gain ${gained.map(tileName).join(' ')}.)`
      lines.push(line)
    }
  }

  const valueNote = yakuNote(hand, best.discard, style)
  if (valueNote) lines.push(valueNote)

  return lines
}

/** Why the recommended tile is the cut: classify its shape role in the hand. */
function whyCut(hand: number[], t: TileIndex): string {
  const name = tileName(t)

  if (isHonor(t)) {
    if (hand[t] === 1) {
      return (
        `${name} is a lone honor: it can never join a sequence, so its only future is pairing ` +
        `with one of the ${4 - hand[t]} copies left in the wall. That makes it the least productive tile.`
      )
    }
    return (
      `Even as a pair, ${name} is the hand's weakest shape here — the suited tiles form more ` +
      `groups in more ways, so the honors are the flexible sacrifice.`
    )
  }

  const support = suitSupport(hand, t)
  if (support === 0) {
    return (
      `${name} is completely isolated — no other tile within two steps in its suit — so it ` +
      `belongs to no group and no partial shape. Cutting it costs nothing.`
    )
  }

  if (isTerminal(t) || numberOf(t) === 2 || numberOf(t) === 8) {
    return (
      `${name} sits at the edge of its suit, where it can only make edge or closed waits. ` +
      `Tiles near the ends form fewer and weaker shapes than middle tiles, so it's the cut ` +
      `that preserves the most acceptance.`
    )
  }

  return (
    `The hand has more partial shapes than it can use — only four groups and a pair fit in a ` +
    `hand. ${name} is part of the weakest or most redundant shape, so cutting it keeps every ` +
    `stronger block intact and maximizes acceptance.`
  )
}

/** Count suited tiles within 2 steps of t (its potential run partners), excluding itself. */
function suitSupport(hand: number[], t: TileIndex): number {
  if (isHonor(t)) return 0
  let n = hand[t] - 1 // extra copies of itself can pair it
  const lo = t - (t % 9)
  for (let d = -2; d <= 2; d++) {
    if (d === 0) continue
    const u = t + d
    if (u >= lo && u < lo + 9) n += hand[u]
  }
  return n
}

/** Optional note about hand value the best discard preserves or opens up. */
function yakuNote(hand: number[], bestDiscard: TileIndex, style: ExplainStyle): string | null {
  if (style === 'plain') return null
  const after = hand.slice()
  after[bestDiscard]--

  // keeping a dragon pair = guaranteed value one draw away in most styles
  for (let d = HAKU; d <= CHUN; d++) {
    if (after[d] >= 2) {
      return style === 'riichi'
        ? `Note the ${tileName(d)} pair: one more copy is a guaranteed yaku (yakuhai), which ` +
            `keeps the hand able to win even without riichi.`
        : `Note the ${tileName(d)} pair: one more copy makes a dragon triplet, which scores in ` +
            `nearly every style.`
    }
  }

  if (style === 'riichi') {
    // cutting the last terminal/honor keeps tanyao live
    let simplesOnly = true
    for (let i = 0; i < after.length; i++) {
      if (after[i] > 0 && isTerminalOrHonor(i)) {
        simplesOnly = false
        break
      }
    }
    if (simplesOnly && isTerminalOrHonor(bestDiscard)) {
      return `Cutting ${tileName(bestDiscard)} also leaves the hand all simples — tanyao is now live as a yaku.`
    }
    if (simplesOnly) {
      return `The hand is all simples — if it stays that way, tanyao gives it a yaku for free.`
    }
  }

  // one-suit-plus-honors hands are worth noting in every style
  const suits = new Set<string>()
  for (let i = 0; i < 27; i++) {
    if (after[i] > 0) suits.add(suitOf(i))
  }
  if (suits.size === 1) {
    return style === 'riichi'
      ? `All suited tiles are in one suit — this hand is heading toward honitsu/chinitsu, a big value boost.`
      : `All suited tiles are in one suit — a half or full flush is a big value boost in this style.`
  }

  return null
}
