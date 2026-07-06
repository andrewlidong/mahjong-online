import { useEffect, useState } from 'react'
import Tile from './Tile'
import { EAST, sortTiles, tileName } from '../engine/tiles'
import { FanProblem, generateFanProblem } from '../engine/generate'
import { HK_TABLE, TW_TABLE } from '../engine/fan'
import { Variant } from '../engine/variants'

interface Stats {
  attempts: number
  right: number
}

const EMPTY_STATS: Stats = { attempts: 0, right: 0 }

function statsKey(variantId: string): string {
  return `mahjong-trainer:fan-stats:${variantId}`
}

function loadStats(variantId: string): Stats {
  try {
    const raw = localStorage.getItem(statsKey(variantId))
    return raw ? { ...EMPTY_STATS, ...JSON.parse(raw) } : EMPTY_STATS
  } catch {
    return EMPTY_STATS
  }
}

const WIND_NAME: Record<number, string> = { 27: 'East', 28: 'South', 29: 'West', 30: 'North' }

export default function FanScoringDrill({ variant }: { variant: Variant }) {
  const table = variant.scoring === 'hk' ? HK_TABLE : TW_TABLE
  const [problem, setProblem] = useState<FanProblem>(() =>
    generateFanProblem(table, variant.sets),
  )
  const [answer, setAnswer] = useState('')
  const [checked, setChecked] = useState(false)
  const [stats, setStats] = useState<Stats>(() => loadStats(variant.id))

  useEffect(() => {
    localStorage.setItem(statsKey(variant.id), JSON.stringify(stats))
  }, [stats, variant.id])

  const { ctx, result } = problem
  const dealer = ctx.seatWind === EAST
  const sorted = sortTiles(problem.tiles)
  const winIdx = sorted.indexOf(problem.winTile)
  const handTiles = [...sorted.slice(0, winIdx), ...sorted.slice(winIdx + 1)]

  const answerOk = Number(answer) === result.total

  const check = () => {
    if (checked) return
    setChecked(true)
    setStats((s) => ({
      attempts: s.attempts + 1,
      right: s.right + (answerOk ? 1 : 0),
    }))
  }

  const next = () => {
    setProblem(generateFanProblem(table, variant.sets))
    setAnswer('')
    setChecked(false)
  }

  return (
    <div className="panel">
      <div className="toolbar">
        <div className="stat-chips">
          <span className="chip chip-muted">
            Accuracy:{' '}
            {stats.attempts ? Math.round((stats.right / stats.attempts) * 100) : 0}% of{' '}
            {stats.attempts}
          </span>
        </div>
      </div>

      <div className="context-chips">
        <span className="chip">{WIND_NAME[ctx.roundWind]} round</span>
        <span className="chip">
          {WIND_NAME[ctx.seatWind]} seat{dealer ? ' (dealer)' : ''}
        </span>
        <span className="chip">{ctx.tsumo ? 'Self-draw' : 'Won by discard'}</span>
      </div>

      <div className="hand">
        {handTiles.map((t, i) => (
          <Tile key={`${t}-${i}`} tile={t} />
        ))}
        <span className="win-separator">+</span>
        <Tile tile={problem.winTile} highlight />
      </div>
      <p className="win-note">
        Winning tile: {tileName(problem.winTile)}. Closed hand, no flower tiles. How many{' '}
        {result.unit} is this worth{table.cap !== null ? ` (cap ${table.cap})` : ''}?
      </p>

      <div className="answer-row">
        <label>
          Total {result.unit}
          <input
            type="number"
            min={0}
            value={answer}
            disabled={checked}
            onChange={(e) => setAnswer(e.target.value)}
          />
        </label>
        {!checked ? (
          <button type="button" className="primary" onClick={check} disabled={answer === ''}>
            Check
          </button>
        ) : (
          <button type="button" className="primary" onClick={next}>
            Next hand →
          </button>
        )}
      </div>

      {checked && (
        <div className="breakdown">
          <div className="answer-grades">
            <span className={answerOk ? 'ok' : 'bad'}>
              Total: {result.total} {result.unit} {answerOk ? '✓' : `✗ (you said ${answer})`}
            </span>
          </div>
          <h3>Breakdown</h3>
          <ul>
            {result.items.length === 0 && <li>No scoring elements — a basic hand.</li>}
            {result.items.map((item, i) => (
              <li key={`${item.name}-${i}`}>
                {item.name} — <strong>{item.value}</strong>
              </li>
            ))}
          </ul>
          {result.capped && (
            <p className="limit-name">
              Raw total {result.raw} caps at {table.cap} {result.unit} — a limit hand!
            </p>
          )}
        </div>
      )}
    </div>
  )
}
