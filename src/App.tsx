import { useEffect, useState } from 'react'
import DiscardTrainer from './components/DiscardTrainer'
import ScoringDrill from './components/ScoringDrill'
import FanScoringDrill from './components/FanScoringDrill'
import { DEFAULT_VARIANT, VARIANTS, getVariant } from './engine/variants'

type Mode = 'discard' | 'scoring'

const VARIANT_KEY = 'mahjong-trainer:variant'

const FOOTNOTES: Record<string, string> = {
  riichi:
    'Closed hands only. Scoring uses Tenhou-style rules: double-wind pair = 4 fu, no kiriage mangan, no ippatsu or ura dora in drills.',
  hongkong:
    'Closed hands only, no flower tiles. Fan values follow common Hong Kong conventions (清一色 7, 對對糊 3, cap 13); houses vary.',
  taiwanese:
    'Closed 16-tile hands, no flower tiles. Tai values follow common conventions (清一色 8, 碰碰胡 4); houses vary.',
  filipino:
    'Closed 16-tile hands, no flower/bonus tiles. Efficiency training only — Filipino payout rules vary too much by table to drill.',
  fijian:
    'Closed 13-tile hands. Efficiency training only — Fijian scoring conventions vary by table.',
  mcr: 'Closed hands only. Efficiency training now; full MCR pattern scoring is on the roadmap.',
}

export default function App() {
  const [mode, setMode] = useState<Mode>('discard')
  const [variantId, setVariantId] = useState<string>(
    () => localStorage.getItem(VARIANT_KEY) ?? DEFAULT_VARIANT.id,
  )
  const variant = getVariant(variantId)

  useEffect(() => {
    localStorage.setItem(VARIANT_KEY, variant.id)
  }, [variant.id])

  const scoringTab = (
    <button
      type="button"
      className={mode === 'scoring' ? 'tab active' : 'tab'}
      onClick={() => setMode('scoring')}
    >
      Scoring Drills
    </button>
  )

  return (
    <div className="app">
      <header>
        <div className="header-row">
          <div>
            <h1>🀄 Mahjong Trainer</h1>
            <p className="subtitle">Efficiency &amp; scoring practice across mahjong styles</p>
          </div>
          <label className="variant-picker">
            Style
            <select value={variant.id} onChange={(e) => setVariantId(e.target.value)}>
              {VARIANTS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="variant-blurb">{variant.blurb}</p>
        <nav className="tabs">
          <button
            type="button"
            className={mode === 'discard' ? 'tab active' : 'tab'}
            onClick={() => setMode('discard')}
          >
            Discard Trainer
          </button>
          {scoringTab}
        </nav>
      </header>
      <main>
        {mode === 'discard' ? (
          <DiscardTrainer key={variant.id} variant={variant} />
        ) : variant.scoring === 'riichi' ? (
          <ScoringDrill key={variant.id} />
        ) : variant.scoring ? (
          <FanScoringDrill key={variant.id} variant={variant} />
        ) : (
          <div className="panel">
            <p className="prompt-line">
              Scoring drills aren&apos;t available for {variant.name} yet — its scoring
              conventions vary too much between tables to drill honestly. The discard trainer
              fully supports this style.
            </p>
          </div>
        )}
      </main>
      <footer>
        <p>{FOOTNOTES[variant.id]}</p>
      </footer>
    </div>
  )
}
