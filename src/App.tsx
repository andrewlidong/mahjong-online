import { useState } from 'react'
import DiscardTrainer from './components/DiscardTrainer'
import ScoringDrill from './components/ScoringDrill'

type Mode = 'discard' | 'scoring'

export default function App() {
  const [mode, setMode] = useState<Mode>('discard')

  return (
    <div className="app">
      <header>
        <h1>🀄 Mahjong Trainer</h1>
        <p className="subtitle">Riichi efficiency &amp; scoring practice</p>
        <nav className="tabs">
          <button
            type="button"
            className={mode === 'discard' ? 'tab active' : 'tab'}
            onClick={() => setMode('discard')}
          >
            Discard Trainer
          </button>
          <button
            type="button"
            className={mode === 'scoring' ? 'tab active' : 'tab'}
            onClick={() => setMode('scoring')}
          >
            Scoring Drills
          </button>
        </nav>
      </header>
      <main>{mode === 'discard' ? <DiscardTrainer /> : <ScoringDrill />}</main>
      <footer>
        <p>
          Closed hands only. Scoring uses Tenhou-style rules: double-wind pair = 4 fu, no kiriage
          mangan, no ippatsu or ura dora in drills.
        </p>
      </footer>
    </div>
  )
}
