/**
 * Block Blast engine. Pure and deterministic: the browser and the score server
 * run exactly this code, so a replay of the recorded moves reproduces the score.
 * No browser or node imports allowed here.
 */

export const SIZE = 8
export const TRAY_SIZE = 3
export const MAX_MOVES = 4000

export type Move = [piece: number, row: number, col: number]

export interface Shape {
  id: number
  color: number // 1..7, index into a skin palette
  w: number
  h: number
  cells: ReadonlyArray<readonly [number, number]> // [row, col]
  weight: number
}

// [color, weight, rows...]
const FAMILIES: Array<[number, number, string[][]]> = [
  [1, 2, [['#']]],
  [2, 3, [['##'], ['#', '#']]],
  [3, 3, [['###'], ['#', '#', '#']]],
  [4, 2, [['####'], ['#', '#', '#', '#']]],
  [5, 1, [['#####'], ['#', '#', '#', '#', '#']]],
  [6, 3, [['##', '##']]],
  [7, 1, [['###', '###', '###']]],
  [1, 2, [['###', '###'], ['##', '##', '##']]],
  [2, 2, [['#.', '##'], ['.#', '##'], ['##', '#.'], ['##', '.#']]],
  [3, 1, [['#..', '#..', '###'], ['..#', '..#', '###'], ['###', '#..', '#..'], ['###', '..#', '..#']]],
  [4, 2, [['#.', '#.', '##'], ['.#', '.#', '##'], ['##', '#.', '#.'], ['##', '.#', '.#'], ['###', '#..'], ['###', '..#'], ['#..', '###'], ['..#', '###']]],
  [5, 2, [['###', '.#.'], ['.#.', '###'], ['#.', '##', '#.'], ['.#', '##', '.#']]],
  [6, 2, [['.##', '##.'], ['##.', '.##'], ['#.', '##', '.#'], ['.#', '##', '#.']]],
]

export const SHAPES: Shape[] = (() => {
  const out: Shape[] = []
  for (const [color, weight, variants] of FAMILIES) {
    for (const rows of variants) {
      const cells: Array<readonly [number, number]> = []
      rows.forEach((line, r) => {
        for (let c = 0; c < line.length; c++) if (line[c] === '#') cells.push([r, c])
      })
      out.push({ id: out.length, color, w: rows[0].length, h: rows.length, cells, weight })
    }
  }
  return out
})()

const TOTAL_WEIGHT = SHAPES.reduce((n, s) => n + s.weight, 0)

export interface GameState {
  board: number[] // SIZE*SIZE, 0 = empty, else color 1..7
  tray: Array<number | null> // shape ids
  score: number
  combo: number // current streak of clearing moves
  dry: number // consecutive placements without a clear
  rng: number
  moves: number
  over: boolean
}

/** Seed (uint32) from a 0x-prefixed hex string such as a keccak hash. */
export function seedFromHex(hex: string): number {
  return parseInt(hex.replace(/^0x/, '').slice(0, 8), 16) >>> 0
}

function nextRandom(s: number): [number, number] {
  s = (s + 0x6d2b79f5) >>> 0
  let t = s
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s]
}

function pickShape(rng: number): [number, number] {
  const [v, s] = nextRandom(rng)
  let target = v * TOTAL_WEIGHT
  for (const shape of SHAPES) {
    target -= shape.weight
    if (target < 0) return [shape.id, s]
  }
  return [SHAPES[SHAPES.length - 1].id, s]
}

export function canPlaceAt(board: number[], shape: Shape, row: number, col: number): boolean {
  for (const [dr, dc] of shape.cells) {
    const r = row + dr
    const c = col + dc
    if (r < 0 || c < 0 || r >= SIZE || c >= SIZE) return false
    if (board[r * SIZE + c] !== 0) return false
  }
  return true
}

function shapeFits(board: number[], shape: Shape): boolean {
  for (let r = 0; r <= SIZE - shape.h; r++) {
    for (let c = 0; c <= SIZE - shape.w; c++) {
      if (canPlaceAt(board, shape, r, c)) return true
    }
  }
  return false
}

function drawTray(board: number[], rng: number): [number[], number] {
  let tray: number[] = []
  // Up to 8 draws; keep the first tray where at least one piece fits.
  for (let attempt = 0; attempt < 8; attempt++) {
    tray = []
    for (let i = 0; i < TRAY_SIZE; i++) {
      const [id, s] = pickShape(rng)
      rng = s
      tray.push(id)
    }
    if (tray.some((id) => shapeFits(board, SHAPES[id]))) break
  }
  return [tray, rng]
}

export function newGame(seed: number): GameState {
  const board = new Array<number>(SIZE * SIZE).fill(0)
  const [tray, rng] = drawTray(board, seed >>> 0)
  return { board, tray, score: 0, combo: 0, dry: 0, rng, moves: 0, over: false }
}

export function hasAnyMove(state: GameState): boolean {
  return state.tray.some((id) => id !== null && shapeFits(state.board, SHAPES[id]))
}

export interface MoveResult {
  state: GameState
  /** Cells wiped by this move, with the color they had, for animation. */
  cleared: Array<{ index: number; color: number }>
  lines: number
  gained: number
  perfect: boolean
}

/** Returns null when the move is illegal. */
export function applyMove(state: GameState, move: Move): MoveResult | null {
  if (state.over) return null
  const [piece, row, col] = move
  if (!Number.isInteger(piece) || !Number.isInteger(row) || !Number.isInteger(col)) return null
  if (piece < 0 || piece >= TRAY_SIZE) return null
  const shapeId = state.tray[piece]
  if (shapeId === null) return null
  const shape = SHAPES[shapeId]
  if (!canPlaceAt(state.board, shape, row, col)) return null

  const board = state.board.slice()
  for (const [dr, dc] of shape.cells) board[(row + dr) * SIZE + (col + dc)] = shape.color

  const rows: number[] = []
  const cols: number[] = []
  for (let i = 0; i < SIZE; i++) {
    let full = true
    for (let j = 0; j < SIZE; j++) if (board[i * SIZE + j] === 0) full = false
    if (full) rows.push(i)
    full = true
    for (let j = 0; j < SIZE; j++) if (board[j * SIZE + i] === 0) full = false
    if (full) cols.push(i)
  }
  const lines = rows.length + cols.length

  const clearedSet = new Set<number>()
  for (const r of rows) for (let j = 0; j < SIZE; j++) clearedSet.add(r * SIZE + j)
  for (const c of cols) for (let j = 0; j < SIZE; j++) clearedSet.add(j * SIZE + c)
  const cleared = [...clearedSet].map((index) => ({ index, color: board[index] }))
  for (const index of clearedSet) board[index] = 0

  let combo = state.combo
  let dry = state.dry
  let gained = shape.cells.length
  if (lines > 0) {
    combo += 1
    dry = 0
    gained += 10 * lines * lines + 10 * (combo - 1)
  } else {
    dry += 1
    if (dry >= 3) {
      combo = 0
      dry = 0
    }
  }
  const perfect = lines > 0 && board.every((v) => v === 0)
  if (perfect) gained += 150

  const tray = state.tray.slice()
  tray[piece] = null
  let rng = state.rng
  let nextTray: Array<number | null> = tray
  if (tray.every((id) => id === null)) {
    const [fresh, s] = drawTray(board, rng)
    nextTray = fresh
    rng = s
  }

  const next: GameState = {
    board,
    tray: nextTray,
    score: state.score + gained,
    combo,
    dry,
    rng,
    moves: state.moves + 1,
    over: false,
  }
  next.over = !hasAnyMove(next)
  return { state: next, cleared, lines, gained, perfect }
}

export interface ReplayResult {
  valid: boolean
  score: number
  over: boolean
  moves: number
  reason?: string
}

/** Re-plays a recorded run from its seed. Any illegal move invalidates the run. */
export function replay(seed: number, moves: unknown): ReplayResult {
  if (!Array.isArray(moves)) return { valid: false, score: 0, over: false, moves: 0, reason: 'moves must be an array' }
  if (moves.length === 0 || moves.length > MAX_MOVES) {
    return { valid: false, score: 0, over: false, moves: 0, reason: 'bad move count' }
  }
  let state = newGame(seed)
  const list = moves as unknown[]
  for (let i = 0; i < list.length; i++) {
    const m: unknown = list[i]
    if (!Array.isArray(m) || m.length !== 3) {
      return { valid: false, score: 0, over: false, moves: i, reason: `move ${i} malformed` }
    }
    const [a, b, c] = m as [unknown, unknown, unknown]
    if (typeof a !== 'number' || typeof b !== 'number' || typeof c !== 'number') {
      return { valid: false, score: 0, over: false, moves: i, reason: `move ${i} malformed` }
    }
    const result = applyMove(state, [a, b, c])
    if (!result) return { valid: false, score: 0, over: state.over, moves: i, reason: `move ${i} illegal` }
    state = result.state
  }
  return { valid: true, score: state.score, over: state.over, moves: state.moves }
}
