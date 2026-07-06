import { describe, expect, it } from 'vitest'
import { parseHand, toCounts } from '../tiles'
import { evaluateDiscards } from '../ukeire'
import { explainDiscard } from '../explain'

function setup(notation: string) {
  const hand = toCounts(parseHand(notation))
  const options = evaluateDiscards(hand)
  return { hand, options }
}

describe('explainDiscard', () => {
  it('explains a lone honor cut', () => {
    const { hand, options } = setup('123m456m789s23p55s1z')
    expect(options[0].discard).toBe(27) // east
    const lines = explainDiscard(hand, options[0], options[0])
    expect(lines[0]).toMatch(/lone honor/)
  })

  it('explains an isolated suited tile cut', () => {
    const { hand, options } = setup('123m456m789s23p55s9m')
    const nineMan = 8
    expect(options[0].discard).toBe(nineMan)
    const lines = explainDiscard(hand, options[0], options[0])
    expect(lines[0]).toMatch(/isolated/)
  })

  it('describes the acceptance cost of a suboptimal same-shanten choice', () => {
    // several discards keep tenpai here (tanki variations)
    const { hand, options } = setup('123m456m789s2345p5s')
    const best = options[0]
    const worse = options.find((o) => o.discard !== best.discard && o.shanten === best.shanten)
    expect(worse).toBeDefined()
    const lines = explainDiscard(hand, best, worse!)
    expect(lines.join(' ')).toMatch(/keeps \d+ tiles of acceptance versus/)
  })

  it('flags a shanten-breaking choice', () => {
    const { hand, options } = setup('123m456m789s23p55s1z')
    const best = options[0]
    const breaking = options.find((o) => o.shanten > best.shanten)!
    const lines = explainDiscard(hand, best, breaking)
    expect(lines.join(' ')).toMatch(/breaks up a group/)
  })

  it('notes a kept dragon pair', () => {
    const { hand, options } = setup('234m456m678s23p77z1s')
    const lines = explainDiscard(hand, options[0], options[0])
    expect(lines.join(' ')).toMatch(/yakuhai/)
  })

  it('notes tanyao when cutting the last terminal or honor', () => {
    const { hand, options } = setup('234m456m678s23p55s1z')
    const best = options[0]
    expect(best.discard).toBe(27)
    const lines = explainDiscard(hand, best, best)
    expect(lines.join(' ')).toMatch(/tanyao/)
  })
})
