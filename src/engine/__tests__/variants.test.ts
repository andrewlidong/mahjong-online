import { describe, expect, it } from 'vitest'
import { parseHand, toCounts, EAST, SOUTH, WEST } from '../tiles'
import { HandConfig, shanten } from '../shanten'
import { decompose } from '../decompose'
import { evaluateDiscards } from '../ukeire'
import { HK_TABLE, TW_TABLE, fanScore } from '../fan'
import { generateDiscardProblem, generateFanProblem } from '../generate'

const TW_CFG: HandConfig = { sets: 5, sevenPairs: false, thirteenOrphans: false }
const HK_CFG: HandConfig = { sets: 4, sevenPairs: false, thirteenOrphans: true }

describe('16-tile (5-set) shanten', () => {
  it('recognizes a complete 17-tile hand', () => {
    expect(shanten(toCounts(parseHand('123m456m789m123p456p11s')), TW_CFG)).toBe(-1)
  })

  it('recognizes 16-tile tenpai', () => {
    expect(shanten(toCounts(parseHand('123m456m789m123p45p11s')), TW_CFG)).toBe(0)
  })

  it('counts shanten for incomplete 16-tile hands', () => {
    // 1223p can split into two partial runs, so this is 1-shanten
    expect(shanten(toCounts(parseHand('123m456m789m123p11s2p5s8s')), TW_CFG)).toBe(1)
    // pure junk fifth group: 2 away
    expect(shanten(toCounts(parseHand('123m456m789m11s2p5s8s2z147m')), TW_CFG)).toBeGreaterThanOrEqual(2)
  })

  it('seven pairs does not count outside riichi/MCR', () => {
    const sevenPairs13 = toCounts(parseHand('11m22p33s44m55p66s7m'))
    expect(shanten(sevenPairs13, HK_CFG)).toBeGreaterThan(0)
  })

  it('thirteen orphans still counts in Hong Kong', () => {
    expect(shanten(toCounts(parseHand('19m19p19s1234567z1m')), HK_CFG)).toBe(-1)
  })
})

describe('5-set decomposition', () => {
  it('decomposes a 17-tile hand', () => {
    const d = decompose(toCounts(parseHand('123m456m789m123p456p11s')), 5)
    expect(d.length).toBeGreaterThan(0)
    expect(d[0].melds.length).toBe(5)
  })

  it('finds nothing for a 14-tile hand when asked for 5 sets', () => {
    expect(decompose(toCounts(parseHand('123m456m789m123p11s')), 5)).toEqual([])
  })
})

describe('fanScore', () => {
  const ctx = { roundWind: EAST, seatWind: SOUTH, tsumo: false }

  it('scores a basic Hong Kong hand as concealed only', () => {
    // the 111m triplet blocks all-sequences; nothing else scores
    const counts = toCounts(parseHand('111m456m789p456s22p'))
    const r = fanScore(counts, ctx, HK_TABLE, 4)!
    expect(r.items.map((i) => i.name)).toContain('Concealed hand (門前清)')
    expect(r.total).toBe(1)
  })

  it('scores all sequences + self-draw', () => {
    const counts = toCounts(parseHand('123m456m789p456s22p'))
    const r = fanScore(counts, { ...ctx, tsumo: true }, HK_TABLE, 4)!
    const names = r.items.map((i) => i.name)
    expect(names).toContain('All sequences (平糊)')
    expect(names).toContain('Self-draw (自摸)')
    expect(r.total).toBe(3) // concealed 1 + self-draw 1 + all sequences 1
  })

  it('scores all triplets + half flush', () => {
    // 3z (west) is neither the East round wind nor the South seat wind
    const counts = toCounts(parseHand('111p333p555p333z22z'))
    const r = fanScore(counts, ctx, HK_TABLE, 4)!
    const names = r.items.map((i) => i.name)
    expect(names).toContain('All triplets (對對糊)')
    expect(names).toContain('Half flush (混一色)')
    expect(r.total).toBe(1 + 3 + 3) // concealed + toitoi + half flush
  })

  it('wind triplets score for seat and round winds', () => {
    // 1z = East round wind triplet
    const counts = toCounts(parseHand('111z333p555p777s22s'))
    const r = fanScore(counts, ctx, HK_TABLE, 4)!
    expect(r.items.map((i) => i.name)).toContain('Round wind triplet')
  })

  it('big three dragons replaces individual dragon fans and caps', () => {
    const counts = toCounts(parseHand('555z666z777z111m22m'))
    const r = fanScore(counts, ctx, HK_TABLE, 4)!
    const names = r.items.map((i) => i.name)
    expect(names).toContain('Big three dragons (大三元)')
    expect(names).not.toContain('Dragon triplet (番子)')
    // concealed 1 + big dragons 8 + toitoi 3 + half flush 3 = 15 raw, caps at 13
    expect(r.raw).toBe(15)
    expect(r.capped).toBe(true)
    expect(r.total).toBe(13)
  })

  it('thirteen orphans is a limit hand in Hong Kong', () => {
    const counts = toCounts(parseHand('19m19p19s1234567z1m'))
    const r = fanScore(counts, ctx, HK_TABLE, 4)!
    expect(r.total).toBe(13)
  })

  it('scores Taiwanese 16-tile hands in tai', () => {
    const counts = toCounts(parseHand('123m456m789m123p456p11s'))
    const r = fanScore(counts, { ...ctx, seatWind: WEST }, TW_TABLE, 5)!
    const names = r.items.map((i) => i.name)
    expect(names).toContain('All sequences (平糊)')
    expect(r.unit).toBe('tai')
    expect(r.total).toBe(1 + 2) // concealed + all sequences
  })
})

describe('variant generators', () => {
  it('generates 17-tile discard problems for 16-tile variants', () => {
    for (let i = 0; i < 10; i++) {
      const hand = generateDiscardProblem(1, TW_CFG)
      expect(hand.reduce((a, b) => a + b, 0)).toBe(17)
      expect(shanten(hand, TW_CFG)).toBe(1)
      const opts = evaluateDiscards(hand, TW_CFG)
      expect(opts[0].shanten).toBe(1)
    }
  })

  it('generates scorable Hong Kong fan problems', () => {
    for (let i = 0; i < 50; i++) {
      const p = generateFanProblem(HK_TABLE, 4)
      expect(p.tiles.length).toBe(14)
      expect(p.result.total).toBeGreaterThanOrEqual(1) // concealed hand is always ≥1
      expect(p.result.items.length).toBeGreaterThan(0)
    }
  })

  it('generates scorable Taiwanese tai problems', () => {
    for (let i = 0; i < 50; i++) {
      const p = generateFanProblem(TW_TABLE, 5)
      expect(p.tiles.length).toBe(17)
      expect(p.result.total).toBeGreaterThanOrEqual(1)
    }
  })
})
