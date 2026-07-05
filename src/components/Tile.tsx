import { TileIndex, honorChar, isHonor, numberOf, suitOf } from '../engine/tiles'

const SUIT_GLYPH: Record<string, string> = {
  man: '萬',
  pin: '筒',
  sou: '索',
}

interface TileProps {
  tile: TileIndex
  onClick?: () => void
  selected?: boolean
  highlight?: boolean
  small?: boolean
  disabled?: boolean
}

export default function Tile({ tile, onClick, selected, highlight, small, disabled }: TileProps) {
  const suit = suitOf(tile)
  const classes = [
    'tile',
    `tile-${suit}`,
    small ? 'tile-small' : '',
    selected ? 'tile-selected' : '',
    highlight ? 'tile-highlight' : '',
    onClick && !disabled ? 'tile-clickable' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const honorClass =
    tile >= 31 ? ['tile-haku', 'tile-hatsu', 'tile-chun'][tile - 31] : 'tile-wind'

  return (
    <button
      type="button"
      className={classes}
      onClick={disabled ? undefined : onClick}
      disabled={disabled || !onClick}
      aria-label={`tile ${tile}`}
    >
      {isHonor(tile) ? (
        <span className={`tile-honor ${honorClass}`}>{honorChar(tile)}</span>
      ) : (
        <>
          <span className="tile-number">{numberOf(tile)}</span>
          <span className="tile-suit">{SUIT_GLYPH[suit]}</span>
        </>
      )}
    </button>
  )
}
