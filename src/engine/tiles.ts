// Tile indices 0..33:
//  0- 8: man 1-9 (characters)
//  9-17: pin 1-9 (circles)
// 18-26: sou 1-9 (bamboo)
// 27-30: winds E S W N
// 31-33: dragons Haku (white), Hatsu (green), Chun (red)

export type TileIndex = number

export const MAN = 0
export const PIN = 9
export const SOU = 18
export const EAST = 27
export const SOUTH = 28
export const WEST = 29
export const NORTH = 30
export const HAKU = 31
export const HATSU = 32
export const CHUN = 33

export const NUM_TILE_TYPES = 34

export function isHonor(t: TileIndex): boolean {
  return t >= 27
}

export function isTerminal(t: TileIndex): boolean {
  if (isHonor(t)) return false
  const n = t % 9
  return n === 0 || n === 8
}

export function isTerminalOrHonor(t: TileIndex): boolean {
  return isHonor(t) || isTerminal(t)
}

export function isSimple(t: TileIndex): boolean {
  return !isTerminalOrHonor(t)
}

export function suitOf(t: TileIndex): 'man' | 'pin' | 'sou' | 'honor' {
  if (t < 9) return 'man'
  if (t < 18) return 'pin'
  if (t < 27) return 'sou'
  return 'honor'
}

export function numberOf(t: TileIndex): number {
  // 1-9 for suited tiles, 0 for honors
  return t < 27 ? (t % 9) + 1 : 0
}

const HONOR_NAMES = ['East', 'South', 'West', 'North', 'Haku', 'Hatsu', 'Chun']
const HONOR_CHARS = ['東', '南', '西', '北', '白', '發', '中']

export function tileName(t: TileIndex): string {
  if (isHonor(t)) return HONOR_NAMES[t - 27]
  const suit = suitOf(t)
  return `${numberOf(t)}${suit === 'man' ? 'm' : suit === 'pin' ? 'p' : 's'}`
}

export function honorChar(t: TileIndex): string {
  return HONOR_CHARS[t - 27]
}

/** Notation like "123m456p789s11z" -> array of tile indices. z: 1-7 = E S W N Haku Hatsu Chun */
export function parseHand(notation: string): TileIndex[] {
  const tiles: TileIndex[] = []
  let digits: number[] = []
  for (const ch of notation) {
    if (ch >= '1' && ch <= '9') {
      digits.push(Number(ch))
    } else if (ch === 'm' || ch === 'p' || ch === 's' || ch === 'z') {
      const base = ch === 'm' ? MAN : ch === 'p' ? PIN : ch === 's' ? SOU : 27
      for (const d of digits) {
        if (ch === 'z' && d > 7) throw new Error(`invalid honor ${d}z`)
        tiles.push(base + d - 1)
      }
      digits = []
    } else if (ch !== ' ') {
      throw new Error(`unexpected character '${ch}' in hand notation`)
    }
  }
  if (digits.length) throw new Error('trailing digits without suit letter')
  return tiles
}

/** Array of tile indices -> counts[34] */
export function toCounts(tiles: TileIndex[]): number[] {
  const counts = new Array(NUM_TILE_TYPES).fill(0)
  for (const t of tiles) counts[t]++
  return counts
}

export function fromCounts(counts: number[]): TileIndex[] {
  const tiles: TileIndex[] = []
  for (let i = 0; i < NUM_TILE_TYPES; i++) {
    for (let k = 0; k < counts[i]; k++) tiles.push(i)
  }
  return tiles
}

export function sortTiles(tiles: TileIndex[]): TileIndex[] {
  return [...tiles].sort((a, b) => a - b)
}

/** The tile whose dora is indicated by `indicator` */
export function doraFromIndicator(indicator: TileIndex): TileIndex {
  if (indicator < 27) {
    const base = indicator - (indicator % 9)
    return base + ((indicator % 9) + 1) % 9
  }
  if (indicator <= NORTH) return indicator === NORTH ? EAST : indicator + 1
  return indicator === CHUN ? HAKU : indicator + 1
}
