import { useEffect, useState } from 'react'
import Tile from './Tile'
import { EAST, doraFromIndicator, sortTiles, tileName } from '../engine/tiles'
import { ScoringProblem, generateScoringProblem } from '../engine/generate'

interface Stats {
  attempts: number
  hanRight: number
  fuRight: number
  pointsRight: number
}

const EMPTY_STATS: Stats = { attempts: 0, hanRight: 0, fuRight: 0, pointsRight: 0 }
const STATS_KEY = 'mahjong-trainer:scoring-stats'

function loadStats(): Stats {
  try {
    const raw = localStorage.getItem(STATS_KEY)
    return raw ? { ...EMPTY_STATS, ...JSON.parse(raw) } : EMPTY_STATS
  } catch {
    return EMPTY_STATS
  }
}

const FU_CHOICES = [20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110]
const WIND_NAME: Record<number, string> = { 27: 'East', 28: 'South', 29: 'West', 30: 'North' }

export default function ScoringDrill() {
  const [problem, setProblem] = useState<ScoringProblem>(() => generateScoringProblem())
  const [han, setHan] = useState('')
  const [fu, setFu] = useState('')
  const [points, setPoints] = useState('')
  const [checked, setChecked] = useState(false)
  const [stats, setStats] = useState<Stats>(loadStats)

  useEffect(() => {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats))
  }, [stats])

  const { ctx, result } = problem
  const dealer = ctx.seatWind === EAST
  const sorted = sortTiles(problem.tiles)
  // pull one copy of the winning tile out to display it separately
  const winIdx = sorted.indexOf(ctx.winTile)
  const handTiles = [...sorted.slice(0, winIdx), ...sorted.slice(winIdx + 1)]

  const hanOk = Number(han) === result.han || (result.isYakuman && Number(han) >= 13)
  const fuOk = result.isYakuman || Number(fu) === result.fu
  const pointsOk = Number(points) === result.payments.total

  const check = () => {
    if (checked) return
    setChecked(true)
    setStats((s) => ({
      attempts: s.attempts + 1,
      hanRight: s.hanRight + (hanOk ? 1 : 0),
      fuRight: s.fuRight + (fuOk ? 1 : 0),
      pointsRight: s.pointsRight + (pointsOk ? 1 : 0),
    }))
  }

  const next = () => {
    setProblem(generateScoringProblem())
    setHan('')
    setFu('')
    setPoints('')
    setChecked(false)
  }

  const pct = (n: number) => (stats.attempts ? Math.round((n / stats.attempts) * 100) : 0)

  return (
    <div className="panel">
      <div className="toolbar">
        <div className="stat-chips">
          <span className="chip chip-muted">
            Han {pct(stats.hanRight)}% · Fu {pct(stats.fuRight)}% · Points{' '}
            {pct(stats.pointsRight)}% of {stats.attempts}
          </span>
        </div>
      </div>

      <div className="context-chips">
        <span className="chip">{WIND_NAME[ctx.roundWind]} round</span>
        <span className="chip">
          {WIND_NAME[ctx.seatWind]} seat{dealer ? ' (dealer)' : ''}
        </span>
        <span className="chip">{ctx.tsumo ? 'Tsumo (self-draw)' : 'Ron (discard)'}</span>
        {ctx.riichi && <span className="chip chip-accent">Riichi declared</span>}
        <span className="chip dora-chip">
          Dora indicator: <Tile tile={ctx.doraIndicators[0]} small />
          <span className="dora-note">(dora is {tileName(doraFromIndicator(ctx.doraIndicators[0]))})</span>
        </span>
      </div>

      <div className="hand">
        {handTiles.map((t, i) => (
          <Tile key={`${t}-${i}`} tile={t} />
        ))}
        <span className="win-separator">+</span>
        <Tile tile={ctx.winTile} highlight />
      </div>
      <p className="win-note">
        Winning tile: {tileName(ctx.winTile)}, won by {ctx.tsumo ? 'self-draw' : 'ron'}. No ippatsu,
        no ura dora, no honba.
      </p>

      <div className="answer-row">
        <label>
          Han
          <input
            type="number"
            min={1}
            max={13}
            value={han}
            disabled={checked}
            onChange={(e) => setHan(e.target.value)}
          />
        </label>
        <label>
          Fu
          <select value={fu} disabled={checked} onChange={(e) => setFu(e.target.value)}>
            <option value="">—</option>
            {FU_CHOICES.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
        <label>
          Points (winner's total)
          <input
            type="number"
            step={100}
            value={points}
            disabled={checked}
            onChange={(e) => setPoints(e.target.value)}
          />
        </label>
        {!checked ? (
          <button
            type="button"
            className="primary"
            onClick={check}
            disabled={han === '' || points === '' || (fu === '' && !result.isYakuman)}
          >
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
            <span className={hanOk ? 'ok' : 'bad'}>
              Han: {result.isYakuman ? 'Yakuman' : result.han} {hanOk ? '✓' : `✗ (you said ${han})`}
            </span>
            <span className={fuOk ? 'ok' : 'bad'}>
              Fu: {result.isYakuman ? '—' : result.fu} {fuOk ? '✓' : `✗ (you said ${fu || '—'})`}
            </span>
            <span className={pointsOk ? 'ok' : 'bad'}>
              Points: {result.payments.total} {pointsOk ? '✓' : `✗ (you said ${points})`}
            </span>
          </div>

          <div className="breakdown-cols">
            <div>
              <h3>Yaku</h3>
              <ul>
                {result.yaku.map((y) => (
                  <li key={y.name}>
                    {y.name} — <strong>{y.han} han</strong>
                  </li>
                ))}
              </ul>
              {result.limitName && <p className="limit-name">{result.limitName}!</p>}
            </div>
            {!result.isYakuman && (
              <div>
                <h3>Fu</h3>
                <ul>
                  {result.fuItems.map((f, i) => (
                    <li key={`${f.name}-${i}`}>
                      {f.name} — <strong>{f.fu}</strong>
                    </li>
                  ))}
                </ul>
                <p>
                  Total {result.fuItems.reduce((a, b) => a + b.fu, 0)} → rounds up to{' '}
                  <strong>{result.fu} fu</strong>
                </p>
              </div>
            )}
          </div>
          <p className="payment-line">
            Payment: <strong>{result.payments.description}</strong> ={' '}
            <strong>{result.payments.total}</strong> points
            {!result.isYakuman && !result.limitName && (
              <span className="formula">
                {' '}
                (base = {result.fu} × 2<sup>{2 + result.han}</sup> = {result.basePoints};{' '}
                {dealer ? 'dealer' : 'non-dealer'} {ctx.tsumo ? 'tsumo' : 'ron'})
              </span>
            )}
          </p>
        </div>
      )}
    </div>
  )
}
