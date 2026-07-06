import { HandConfig } from './shanten'

export type ScoringKind = 'riichi' | 'hk' | 'tw' | null

export interface Variant {
  id: string
  name: string
  /** melds needed to win; hand size is sets*3 + 1 (+1 for the draw) */
  sets: 4 | 5
  /** seven pairs counts as a valid hand shape */
  sevenPairs: boolean
  /** thirteen orphans counts as a valid hand shape */
  thirteenOrphans: boolean
  scoring: ScoringKind
  blurb: string
}

export const VARIANTS: Variant[] = [
  {
    id: 'riichi',
    name: 'Riichi (Japanese)',
    sets: 4,
    sevenPairs: true,
    thirteenOrphans: true,
    scoring: 'riichi',
    blurb:
      '13-tile hands, yaku required to win, han/fu scoring with dora. The most popular online style.',
  },
  {
    id: 'hongkong',
    name: 'Hong Kong (Cantonese)',
    sets: 4,
    sevenPairs: false,
    thirteenOrphans: true,
    scoring: 'hk',
    blurb:
      '13-tile hands, fan-based scoring that doubles per fan. Seven pairs is not a valid hand.',
  },
  {
    id: 'taiwanese',
    name: 'Taiwanese',
    sets: 5,
    sevenPairs: false,
    thirteenOrphans: false,
    scoring: 'tw',
    blurb:
      '16-tile hands — five sets plus a pair — scored in tai. Bigger hands, faster swings.',
  },
  {
    id: 'filipino',
    name: 'Filipino',
    sets: 5,
    sevenPairs: false,
    thirteenOrphans: false,
    scoring: null,
    blurb:
      '16-tile hands like Taiwanese. Payout structures vary widely by table, so this trainer covers efficiency only.',
  },
  {
    id: 'fijian',
    name: 'Fijian',
    sets: 4,
    sevenPairs: false,
    thirteenOrphans: false,
    scoring: null,
    blurb:
      '13-tile Cantonese-family rules as played in Fiji. Scoring conventions vary by table, so this trainer covers efficiency only.',
  },
  {
    id: 'mcr',
    name: 'Chinese Official (MCR)',
    sets: 4,
    sevenPairs: true,
    thirteenOrphans: true,
    scoring: null,
    blurb:
      '13-tile international competition rules with 81 scoring patterns — efficiency training here; full MCR scoring is on the roadmap.',
  },
]

export const DEFAULT_VARIANT = VARIANTS[0]

export function getVariant(id: string): Variant {
  return VARIANTS.find((v) => v.id === id) ?? DEFAULT_VARIANT
}

export function handConfig(v: Variant): HandConfig {
  return { sets: v.sets, sevenPairs: v.sevenPairs, thirteenOrphans: v.thirteenOrphans }
}
