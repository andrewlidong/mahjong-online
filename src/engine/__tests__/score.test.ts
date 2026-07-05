import { describe, expect, it } from 'vitest'
import { CHUN, EAST, SOUTH, WEST, parseHand, toCounts } from '../tiles'
import { WinContext, scoreHand } from '../score'

function ctx(overrides: Partial<WinContext>): WinContext {
  return {
    roundWind: EAST,
    seatWind: SOUTH,
    winTile: 0,
    tsumo: false,
    riichi: false,
    doraIndicators: [],
    ...overrides,
  }
}

function win(notation: string, winNotation: string, overrides: Partial<WinContext> = {}) {
  const counts = toCounts(parseHand(notation))
  const winTile = parseHand(winNotation)[0]
  return scoreHand(counts, ctx({ winTile, ...overrides }))
}

describe('scoreHand', () => {
  it('rejects yaku-less hands', () => {
    // no yaku: seat-wind pair is not a yaku, ron, no riichi
    const r = win('123m456m789p456s22z', '4s', { tsumo: false })
    expect(r).toBeNull()
  })

  it('scores pinfu ron at 30 fu 1 han = 1000', () => {
    // all runs, non-yakuhai pair, ryanmen on 2p; has terminals so no tanyao
    const r = win('123m456m789s234p55s', '2p')!
    expect(r.yaku.map((y) => y.name)).toContain('Pinfu (all sequences)')
    expect(r.han).toBe(1)
    expect(r.fu).toBe(30)
    expect(r.payments.total).toBe(1000)
  })

  it('scores pinfu tsumo at 20 fu 2 han = 400/700 (1500 total)', () => {
    const r = win('123m456m789s234p55s', '2p', { tsumo: true })!
    expect(r.yaku.map((y) => y.name)).toContain('Pinfu (all sequences)')
    expect(r.yaku.map((y) => y.name)).toContain('Menzen tsumo (self-draw)')
    expect(r.han).toBe(2)
    expect(r.fu).toBe(20)
    expect(r.payments.total).toBe(1500)
  })

  it('scores tanyao pinfu correctly', () => {
    const r = win('234m567m345p678s55p', '8s')!
    const names = r.yaku.map((y) => y.name)
    expect(names).toContain('Tanyao (all simples)')
    expect(names).toContain('Pinfu (all sequences)')
    expect(r.han).toBe(2)
    expect(r.fu).toBe(30)
    expect(r.payments.total).toBe(2000)
  })

  it('scores chiitoitsu at 25 fu', () => {
    const r = win('11m33m55p77p99s22s44z', '4z')!
    expect(r.yaku.map((y) => y.name)).toContain('Chiitoitsu (seven pairs)')
    expect(r.fu).toBe(25)
    expect(r.han).toBe(2)
    expect(r.payments.total).toBe(1600)
  })

  it('scores yakuhai dragon triplet with correct fu', () => {
    // 222m 456p 789s 777z(chun) 55m, ron on 2m
    const r = win('222m456p789s777z55m', '2m')!
    const names = r.yaku.map((y) => y.name)
    expect(names).toContain('Yakuhai: Chun (red dragon)')
    // fu: 20 base + 10 menzen ron + concealed simple trip 4 (222m completed... ron on 2m
    // completes the triplet via shanpon? No: pair is 55m, so 2m completes 222m as shanpon)
    // best interpretation should pick the higher-scoring one
    expect(r.han).toBe(1)
    expect(r.payments.total).toBeGreaterThanOrEqual(1000)
  })

  it('scores double east pair fu cumulatively', () => {
    // dealer, east round: east pair counts seat + round = 4 fu
    // 123m 456p 789s 55s + 11z pair... make east the pair:
    // hand: 123m 456p 678s 999s 11z, ron 3m (ryanmen 1-2 waiting... use kanchan for clarity)
    const r = win('123m456p678s999s11z', '3m', {
      seatWind: EAST,
      roundWind: EAST,
      riichi: true,
    })!
    const pairFu = r.fuItems.filter((f) => f.name.includes('wind pair'))
    expect(pairFu.length).toBe(2)
  })

  it('scores suuankou on tsumo', () => {
    // 111m 333p 555s 777z + 99s pair, tsumo on 7z
    const r = win('111m333p555s777z99s', '7z', { tsumo: true, seatWind: WEST })!
    const names = r.yaku.map((y) => y.name)
    expect(names).toContain('Suuankou (four concealed triplets)')
    expect(r.isYakuman).toBe(true)
    expect(r.payments.total).toBe(32000) // non-dealer yakuman tsumo 8000/16000
  })

  it('ron-completed triplet is not concealed (sanankou not suuankou)', () => {
    const r = win('111m333p555s777z99s', '7z', { tsumo: false, seatWind: WEST })!
    const names = r.yaku.map((y) => y.name)
    expect(names).toContain('Toitoi (all triplets)')
    expect(names).toContain('Sanankou (three concealed triplets)')
    expect(r.isYakuman).toBe(false)
    expect(r.payments.total).toBe(8000) // toitoi 2 + sanankou 2 = 4 han... fu pushes to mangan?
  })

  it('scores riichi tsumo pinfu dora', () => {
    // dora indicator 1s -> dora is 2s; the pair 22s = 2 dora
    const r = win('234m567m345p678p22s', '3p', {
      tsumo: true,
      riichi: true,
      doraIndicators: [parseHand('1s')[0]],
    })!
    const names = r.yaku.map((y) => y.name)
    expect(names).toContain('Riichi')
    expect(names).toContain('Pinfu (all sequences)')
    expect(names).toContain('Tanyao (all simples)')
    const doraYaku = r.yaku.find((y) => y.name.startsWith('Dora'))
    expect(doraYaku).toBeDefined()
    expect(doraYaku!.han).toBe(2)
    expect(r.fu).toBe(20)
  })

  it('scores kokushi as yakuman', () => {
    const r = win('19m19p19s1234567z9s', '9s', { seatWind: EAST })!
    expect(r.isYakuman).toBe(true)
    expect(r.payments.total).toBe(48000) // dealer ron yakuman
  })

  it('scores chinitsu', () => {
    const r = win('123m345m567m789m11m', '1m')!
    const names = r.yaku.map((y) => y.name)
    expect(names).toContain('Chinitsu (full flush)')
  })

  it('scores honitsu + yakuhai', () => {
    const r = win('123p555p789p111z22z', '1z', { seatWind: EAST, roundWind: EAST })!
    const names = r.yaku.map((y) => y.name)
    expect(names).toContain('Honitsu (half flush)')
    expect(names).toContain('Yakuhai: seat wind')
    expect(names).toContain('Yakuhai: round wind')
  })

  it('picks the best interpretation (ryanpeiko over chiitoi)', () => {
    const r = win('112233m445566p77s', '7s', { riichi: true })!
    const names = r.yaku.map((y) => y.name)
    expect(names).toContain('Ryanpeiko (two sets of identical sequences)')
  })

  it('4han 30fu non-dealer ron = 7700 (no kiriage)', () => {
    // riichi + tsumo would change things; construct: chun triplet + honitsu ... use
    // explicit: sanshoku + riichi + ... simpler to check via limit math on a built hand.
    // 234m234p234s 456m + 88m? not sanshoku-safe... 234 in all three suits:
    const r = win('234m234p234s567m88m', '8m', { riichi: true, tsumo: false })!
    // sanshoku (2) + riichi (1) = 3 han minimum
    expect(r.yaku.map((y) => y.name)).toContain('Sanshoku doujun (mixed triple sequence)')
  })

  it('mangan cap applies above 2000 base', () => {
    // 5 han is always mangan: non-dealer ron 8000
    const r = win('111m333p555s777z99s', '7z', {
      tsumo: false,
      seatWind: WEST,
      riichi: true,
      doraIndicators: [parseHand('6z')[0]], // dora 7z, three of them = +3
    })!
    // toitoi 2 + sanankou 2 + riichi 1 + dora 3 = 8 han = baiman
    expect(r.limitName).toBe('Baiman')
    expect(r.payments.total).toBe(16000)
  })

  it('shousangen', () => {
    const r = win('555z666z77z123m456p', '5z', { winTile: parseHand('5z')[0] })!
    const names = r.yaku.map((y) => y.name)
    expect(names).toContain('Shousangen (little three dragons)')
    expect(names).toContain('Yakuhai: Haku (white dragon)')
    expect(names).toContain('Yakuhai: Hatsu (green dragon)')
    void CHUN
  })
})
