import { useCallback, useEffect, useMemo, useState } from 'react'
import Tile from './Tile'
import { TileIndex, fromCounts, tileName } from '../engine/tiles'
import { DiscardOption, evaluateDiscards } from '../engine/ukeire'
import { ExplainStyle, explainDiscard } from '../engine/explain'
import { generateDiscardProblem } from '../engine/generate'
import { Variant, handConfig } from '../engine/variants'

interface Stats {
  attempts: number
  perfect: number
  good: number
  streak: number
  bestStreak: number
}

const EMPTY_STATS: Stats = { attempts: 0, perfect: 0, good: 0, streak: 0, bestStreak: 0 }

function statsKey(variantId: string): string {
  // the original riichi-only build used the un-suffixed key; keep those stats
  return variantId === 'riichi'
    ? 'mahjong-trainer:discard-stats'
    : `mahjong-trainer:discard-stats:${variantId}`
}

function loadStats(variantId: string): Stats {
  try {
    const raw = localStorage.getItem(statsKey(variantId))
    return raw ? { ...EMPTY_STATS, ...JSON.parse(raw) } : EMPTY_STATS
  } catch {
    return EMPTY_STATS
  }
}

type Grade = 'perfect' | 'good' | 'poor'

function gradeChoice(options: DiscardOption[], choice: TileIndex): Grade {
  const chosen = options.find((o) => o.discard === choice)!
  const best = options[0]
  if (chosen.shanten > best.shanten) return 'poor'
  if (chosen.ukeire.count === best.ukeire.count) return 'perfect'
  if (chosen.ukeire.count >= best.ukeire.count * 0.8) return 'good'
  return 'poor'
}

const GRADE_LABEL: Record<Grade, string> = {
  perfect: 'Perfect! Maximum efficiency.',
  good: 'Good — close to the best choice.',
  poor: 'There was a better discard.',
}

export default function DiscardTrainer({ variant }: { variant: Variant }) {
  const cfg = useMemo(() => handConfig(variant), [variant])
  const [difficulty, setDifficulty] = useState<1 | 2>(1)
  const [hand, setHand] = useState<number[]>(() => generateDiscardProblem(1, cfg))
  const [choice, setChoice] = useState<TileIndex | null>(null)
  const [stats, setStats] = useState<Stats>(() => loadStats(variant.id))

  const tiles = useMemo(() => fromCounts(hand), [hand])
  const options = useMemo(() => evaluateDiscards(hand, cfg), [hand, cfg])
  const answered = choice !== null
  const explainStyle: ExplainStyle =
    variant.scoring === 'riichi' ? 'riichi' : variant.scoring ? 'fan' : 'plain'

  useEffect(() => {
    localStorage.setItem(statsKey(variant.id), JSON.stringify(stats))
  }, [stats, variant.id])

  const nextHand = useCallback(
    (d: 1 | 2 = difficulty) => {
      setChoice(null)
      setHand(generateDiscardProblem(d, cfg))
    },
    [difficulty, cfg],
  )

  const answer = (t: TileIndex) => {
    if (answered) return
    setChoice(t)
    const grade = gradeChoice(options, t)
    setStats((s) => {
      const streak = grade === 'perfect' ? s.streak + 1 : 0
      return {
        attempts: s.attempts + 1,
        perfect: s.perfect + (grade === 'perfect' ? 1 : 0),
        good: s.good + (grade === 'good' ? 1 : 0),
        streak,
        bestStreak: Math.max(s.bestStreak, streak),
      }
    })
  }

  const grade = answered ? gradeChoice(options, choice) : null
  const best = options[0]
  // a 14-tile hand's shanten equals the best 13-tile shanten reachable by discarding
  const shanten = best.shanten

  // rows to show in feedback: all discards keeping best shanten, plus the user's pick
  const feedbackRows = useMemo(() => {
    if (!answered) return []
    const rows = options.filter(
      (o) => o.shanten === best.shanten || o.discard === choice,
    )
    return rows
  }, [answered, options, best, choice])

  return (
    <div className="panel">
      <div className="toolbar">
        <div className="stat-chips">
          <span className="chip">
            {shanten === 0 ? 'Tenpai decision' : `${shanten}-shanten`}
          </span>
          <span className="chip chip-muted">
            Accuracy:{' '}
            {stats.attempts ? Math.round((stats.perfect / stats.attempts) * 100) : 0}% of{' '}
            {stats.attempts}
          </span>
          <span className="chip chip-muted">Streak: {stats.streak} (best {stats.bestStreak})</span>
        </div>
        <label className="difficulty">
          Difficulty{' '}
          <select
            value={difficulty}
            onChange={(e) => {
              const d = Number(e.target.value) as 1 | 2
              setDifficulty(d)
              nextHand(d)
            }}
          >
            <option value={1}>1-shanten (near tenpai)</option>
            <option value={2}>2-shanten (mid-game)</option>
          </select>
        </label>
      </div>

      <p className="prompt-line">
        {answered ? GRADE_LABEL[grade!] : 'Which tile do you discard? Click a tile.'}
      </p>

      <div className="hand">
        {tiles.map((t, i) => (
          <TileButton
            key={`${t}-${i}`}
            tile={t}
            onPick={() => answer(t)}
            picked={answered && choice === t}
            isBest={answered && t === best.discard}
            disabled={answered}
          />
        ))}
      </div>

      {answered && (
        <>
          <div className={`verdict verdict-${grade}`}>
            <p>
              Best discard: <strong>{tileName(best.discard)}</strong> — accepts{' '}
              {best.ukeire.count} tiles. You chose <strong>{tileName(choice!)}</strong> (
              {options.find((o) => o.discard === choice)!.ukeire.count} tiles).
            </p>
          </div>
          <div className="explainer">
            <h3>Why?</h3>
            <ul>
              {explainDiscard(
                hand,
                best,
                options.find((o) => o.discard === choice)!,
                explainStyle,
              ).map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
          <table className="ukeire-table">
            <thead>
              <tr>
                <th>Discard</th>
                <th>Shanten</th>
                <th>Acceptance</th>
                <th>Improving tiles</th>
              </tr>
            </thead>
            <tbody>
              {feedbackRows.map((o) => (
                <tr
                  key={o.discard}
                  className={
                    o.discard === choice ? 'row-choice' : o.discard === best.discard ? 'row-best' : ''
                  }
                >
                  <td>
                    {tileName(o.discard)}
                    {o.discard === best.discard ? ' ★' : ''}
                    {o.discard === choice ? ' (you)' : ''}
                  </td>
                  <td>{o.shanten}</td>
                  <td>{o.ukeire.count}</td>
                  <td className="accept-list">{o.ukeire.tiles.map(tileName).join(' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" className="primary" onClick={() => nextHand()}>
            Next hand →
          </button>
        </>
      )}
    </div>
  )
}

function TileButton({
  tile,
  onPick,
  picked,
  isBest,
  disabled,
}: {
  tile: TileIndex
  onPick: () => void
  picked: boolean
  isBest: boolean
  disabled: boolean
}) {
  return (
    <Tile tile={tile} onClick={onPick} selected={picked} highlight={isBest} disabled={disabled} />
  )
}
