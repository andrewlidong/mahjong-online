import { describe, expect, it } from 'vitest'
import { parseHand, toCounts } from '../tiles'
import { shanten, shantenChiitoitsu, shantenKokushi, shantenStandard } from '../shanten'
import { evaluateDiscards, ukeire13 } from '../ukeire'

function s(notation: string): number {
  return shanten(toCounts(parseHand(notation)))
}

describe('shanten', () => {
  it('recognizes complete hands', () => {
    expect(s('123m456m789m123p11s')).toBe(-1)
    expect(s('111m222m333m444m55m')).toBe(-1)
    expect(s('123m123m123p123p55s')).toBe(-1)
    expect(s('11m22p33s44m55p66s77m')).toBe(-1) // chiitoitsu
    expect(s('19m19p19s1234567z19m')).toBe(-1) // kokushi (pair of 1m)
  })

  it('recognizes tenpai', () => {
    expect(s('123m456m789m12p11s')).toBe(0) // waiting on 3p
    expect(s('123m456m789m123p1s')).toBe(0) // tanki on 1s
    expect(s('11m22p33s44m55p66s7m')).toBe(0) // chiitoi tenpai
  })

  it('counts shanten for incomplete hands', () => {
    // 3 melds done; still needs a 4th group and a pair from 1p 4p 4s 7s
    expect(s('123m456m789m14p47s')).toBe(2)
    expect(s('147m147p147s12345z')).toBeGreaterThanOrEqual(4)
  })

  it('handles 4 identical tiles (cannot use one tile in pair and triplet)', () => {
    // 1111m = triplet + floater; the 4th copy cannot double as half a pair
    expect(s('1111m234p567s123z')).toBe(2)
  })

  it('chiitoitsu shanten counts triples as a single pair', () => {
    // pairs: 1m 2p 3s 4m 5p (5), kinds: 6 -> 6 - 5 + (7-6) = 2
    const c = toCounts(parseHand('111m222p333s44m55p6s'))
    expect(shantenChiitoitsu(c)).toBe(2)
  })

  it('kokushi shanten', () => {
    expect(shantenKokushi(toCounts(parseHand('19m19p19s1234567z1m')))).toBe(-1)
    expect(shantenKokushi(toCounts(parseHand('19m19p19s123456z55z')))).toBe(0)
    expect(shantenKokushi(toCounts(parseHand('123m456p789s11z22z3z')))).toBeGreaterThan(5)
  })

  it('standard shanten matches known tricky cases', () => {
    // classic case: 4 melds no pair
    expect(shantenStandard(toCounts(parseHand('123m456m789m123p45s')))).toBe(0)
    // 5 blocks but no pair
    expect(shantenStandard(toCounts(parseHand('1245m1245p1245s11z')))).toBe(3)
  })
})

describe('ukeire', () => {
  it('finds the winning wait', () => {
    const counts = toCounts(parseHand('123m456m789m12p11s'))
    const uk = ukeire13(counts)
    expect(uk.shanten).toBe(0)
    expect(uk.tiles).toEqual(toCounts(parseHand('3p')).flatMap((n, i) => (n ? [i] : [])))
    expect(uk.count).toBe(4)
  })

  it('two-sided wait counts 8 tiles', () => {
    const counts = toCounts(parseHand('123m456m789m23p11s'))
    const uk = ukeire13(counts)
    expect(uk.shanten).toBe(0)
    expect(uk.count).toBe(8) // 1p and 4p
  })

  it('evaluateDiscards puts the efficient discard first', () => {
    // 14 tiles: 123m 456m 789m 23p 11s + 9s floater; discarding 9s keeps the 1p/4p wait
    const counts = toCounts(parseHand('123m456m789m23p11s9s'))
    const opts = evaluateDiscards(counts)
    expect(opts[0].discard).toBe(toCounts(parseHand('9s')).findIndex((n) => n > 0))
    expect(opts[0].shanten).toBe(0)
    expect(opts[0].ukeire.count).toBe(8)
  })
})
