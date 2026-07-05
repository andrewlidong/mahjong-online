import { describe, expect, it } from 'vitest'
import { generateDiscardProblem, generateScoringProblem } from '../generate'
import { shanten } from '../shanten'
import { isWinningHand } from '../shanten'

describe('generateDiscardProblem', () => {
  it('produces 14-tile hands at the target shanten with a real choice', () => {
    for (const target of [1, 2] as const) {
      for (let i = 0; i < 25; i++) {
        const hand = generateDiscardProblem(target)
        expect(hand.reduce((a, b) => a + b, 0)).toBe(14)
        expect(hand.every((n) => n >= 0 && n <= 4)).toBe(true)
        expect(shanten(hand)).toBe(target)
      }
    }
  })
})

describe('generateScoringProblem', () => {
  it('always produces a scorable complete hand', () => {
    for (let i = 0; i < 200; i++) {
      const p = generateScoringProblem()
      expect(p.tiles.length).toBe(14)
      expect(isWinningHand(p.counts)).toBe(true)
      expect(p.counts[p.ctx.winTile]).toBeGreaterThan(0)
      expect(p.result).not.toBeNull()
      expect(p.result.han).toBeGreaterThanOrEqual(1)
      expect(p.result.payments.total).toBeGreaterThanOrEqual(700)
      if (!p.result.isYakuman) {
        expect(p.result.fu).toBeGreaterThanOrEqual(20)
        expect(p.result.fu % 5).toBe(0)
      }
    }
  })
})
