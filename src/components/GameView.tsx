import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Flame, Sparkles } from 'lucide-react'
import { SHAPES, SIZE, canPlaceAt } from '@/game/engine'
import type { useGame } from '@/game/useGame'
import type { Skin } from '@/game/skins'
import { Board, type Ghost } from './Board'
import { PieceView } from './PieceView'

interface DragState {
  i: number
  x: number
  y: number
  sx: number
  sy: number
  touch: boolean
}

interface Props {
  game: ReturnType<typeof useGame>
  skin: Skin
  best: number
  label: string
  /** Rendered over the board, e.g. the game over card. */
  overlay?: ReactNode
  locked?: boolean
}

interface Rect {
  left: number
  top: number
  size: number
}

function computeTarget(d: DragState, rect: Rect, shapeId: number): { row: number; col: number } {
  const p = rect.size / SIZE
  const shape = SHAPES[shapeId]
  const lift = d.touch ? p * 1.8 : 0
  const left = d.x - (shape.w * p) / 2
  const top = d.y - (shape.h * p) / 2 - lift
  return { col: Math.round((left - rect.left) / p), row: Math.round((top - rect.top) / p) }
}

export function GameView({ game, skin, best, label, overlay, locked }: Props) {
  const { state, fx, place } = game
  const gridRef = useRef<HTMLDivElement>(null)
  const [rect, setRect] = useState<Rect>({ left: 0, top: 0, size: 336 })
  const [drag, setDrag] = useState<DragState | null>(null)
  // Tap-to-place: tap a piece to select it, then tap a cell on the grid.
  const [selected, setSelected] = useState<number | null>(null)
  const [hover, setHover] = useState<{ row: number; col: number } | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const stateRef = useRef(state)
  const pitch = rect.size / SIZE
  const dragging = drag !== null

  useEffect(() => {
    stateRef.current = state
  }, [state])

  const measure = useCallback((): Rect | null => {
    const el = gridRef.current
    if (!el) return null
    const r = el.getBoundingClientRect()
    const next = { left: r.left, top: r.top, size: r.width }
    setRect(next)
    return next
  }, [])

  useEffect(() => {
    const el = gridRef.current
    if (!el) return
    measure()
    const ro = new ResizeObserver(() => measure())
    ro.observe(el)
    window.addEventListener('scroll', measure, true)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('scroll', measure, true)
      window.removeEventListener('resize', measure)
    }
  }, [measure])

  const setDragBoth = useCallback((d: DragState | null) => {
    dragRef.current = d
    setDrag(d)
  }, [])

  useEffect(() => {
    if (!dragging) return
    const onMove = (e: PointerEvent) => {
      // A mouse button released outside the window must not leave a piece stuck to the cursor.
      if (e.pointerType === 'mouse' && e.buttons === 0) return setDragBoth(null)
      const d = dragRef.current
      if (d) setDragBoth({ ...d, x: e.clientX, y: e.clientY })
    }
    const onUp = (e: PointerEvent) => {
      const d = dragRef.current
      const id = d ? stateRef.current.tray[d.i] : null
      const fresh = measure()
      if (d && id !== null && id !== undefined && fresh) {
        const moved = Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 8
        if (!moved) {
          // A tap selects (or deselects) the piece.
          setSelected((cur) => (cur === d.i ? null : d.i))
        } else {
          const t = computeTarget({ ...d, x: e.clientX, y: e.clientY }, fresh, id)
          if (place(d.i, t.row, t.col)) setSelected(null)
        }
      }
      setDragBoth(null)
    }
    const onCancel = () => setDragBoth(null)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
    }
  }, [dragging, place, measure, setDragBoth])

  const onPointerDown = (i: number) => (e: React.PointerEvent) => {
    if (state.over || locked || state.tray[i] === null) return
    e.preventDefault()
    measure()
    setDragBoth({ i, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, touch: e.pointerType !== 'mouse' })
  }

  // Which piece and cell to preview: the dragged piece, or the selected piece under the hovered cell.
  const sel = selected !== null && state.tray[selected] !== null && !state.over ? selected : null
  let preview: { id: number; row: number; col: number } | null = null
  if (drag) {
    const id = state.tray[drag.i]
    if (id !== null) preview = { id, ...computeTarget(drag, rect, id) }
  } else if (sel !== null && hover) {
    const id = state.tray[sel] as number
    const shape = SHAPES[id]
    preview = { id, row: hover.row - Math.floor(shape.h / 2), col: hover.col - Math.floor(shape.w / 2) }
  }

  let ghost: Ghost | null = null
  if (preview) {
    const shape = SHAPES[preview.id]
    if (canPlaceAt(state.board, shape, preview.row, preview.col)) {
      const filled = state.board.slice()
      const cells = shape.cells.map(([dr, dc]) => (preview.row + dr) * SIZE + (preview.col + dc))
      for (const idx of cells) filled[idx] = shape.color
      const lines: number[] = []
      for (let k = 0; k < SIZE; k++) {
        let rowFull = true
        let colFull = true
        for (let j = 0; j < SIZE; j++) {
          if (filled[k * SIZE + j] === 0) rowFull = false
          if (filled[j * SIZE + k] === 0) colFull = false
        }
        if (rowFull) for (let j = 0; j < SIZE; j++) lines.push(k * SIZE + j)
        if (colFull) for (let j = 0; j < SIZE; j++) lines.push(j * SIZE + k)
      }
      ghost = { cells, color: shape.color, lines }
    }
  }

  const cellAt = (e: React.PointerEvent | React.MouseEvent) => {
    const p = rect.size / SIZE
    const col = Math.floor((e.clientX - rect.left) / p)
    const row = Math.floor((e.clientY - rect.top) / p)
    return row >= 0 && col >= 0 && row < SIZE && col < SIZE ? { row, col } : null
  }
  const onBoardMove = (e: React.PointerEvent) => {
    if (sel === null || e.pointerType !== 'mouse') return
    setHover(cellAt(e))
  }
  const onBoardClick = (e: React.MouseEvent) => {
    if (sel === null || !gridRef.current?.contains(e.target as Node)) return
    const fresh = measure()
    const p = (fresh?.size ?? rect.size) / SIZE
    const r = fresh ?? rect
    const col = Math.floor((e.clientX - r.left) / p)
    const row = Math.floor((e.clientY - r.top) / p)
    const id = state.tray[sel]
    if (id === null) return
    const shape = SHAPES[id]
    if (place(sel, row - Math.floor(shape.h / 2), col - Math.floor(shape.w / 2))) {
      setSelected(null)
      setHover(null)
    }
  }

  const trayCell = Math.max(14, Math.min(24, pitch * 0.5))
  const floating = drag && state.tray[drag.i] !== null ? SHAPES[state.tray[drag.i] as number] : null

  return (
    <div className="flex w-full flex-col items-center gap-4">
      {/* HUD */}
      <div className="flex w-full max-w-[460px] items-end justify-between px-1">
        <div>
          <div className="label">{label}</div>
          <motion.div
            key={state.score}
            initial={{ scale: 1.12 }}
            animate={{ scale: 1 }}
            className="origin-left font-display text-5xl font-bold leading-none tracking-tight tabular-nums text-white"
            style={{ textShadow: `0 0 24px ${skin.accent}88` }}
          >
            {state.score.toLocaleString()}
          </motion.div>
        </div>
        <div className="flex items-center gap-2">
          <AnimatePresence>
            {state.combo > 1 && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-1 rounded-full border border-neon-gold/40 bg-neon-gold/10 px-2.5 py-1 text-xs font-bold tabular-nums text-neon-gold"
              >
                <Flame size={14} /> x{state.combo}
              </motion.div>
            )}
          </AnimatePresence>
          <div className="text-right">
            <div className="label">Best</div>
            <div className="font-display text-lg font-semibold tabular-nums text-white/80">
              {Math.max(best, state.score).toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {/* Board */}
      <div
        className="relative flex w-full justify-center"
        onPointerMove={onBoardMove}
        onPointerLeave={() => setHover(null)}
        onClick={onBoardClick}
      >
        <Board
          board={state.board}
          colors={skin.colors}
          accent={skin.accent}
          theme={skin.theme}
          ghost={ghost}
          fx={fx}
          gridRef={gridRef}
        />
        <AnimatePresence>
          {fx && fx.gained > 0 && fx.lines > 0 && (
            <motion.div
              key={fx.id}
              className="pointer-events-none absolute left-1/2 top-1/3 z-10 -translate-x-1/2 text-center"
              initial={{ opacity: 0, y: 10, scale: 0.8 }}
              animate={{ opacity: 1, y: -24, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
            >
              <div
                className="font-display text-4xl font-bold tabular-nums"
                style={{ color: skin.accent, textShadow: `0 0 20px ${skin.accent}` }}
              >
                +{fx.gained}
              </div>
              {fx.perfect && (
                <div className="mt-1 flex items-center justify-center gap-1 text-xs font-bold uppercase tracking-widest text-neon-lime">
                  <Sparkles size={14} /> Perfect clear
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        {overlay}
      </div>

      {/* Tray */}
      <div className="grid w-full max-w-[460px] grid-cols-3 gap-2">
        {state.tray.map((id, i) => (
          <div
            key={i}
            onPointerDown={onPointerDown(i)}
            className={`no-touch flex items-center justify-center rounded-2xl border bg-white/[0.03] transition ${
              sel === i ? 'border-white/70 bg-white/10' : 'border-white/10'
            } ${id !== null && !state.over && !locked ? 'cursor-grab active:cursor-grabbing' : ''}`}
            style={{ height: trayCell * 5 + 16 }}
            aria-label={id === null ? 'Used piece' : `Piece ${i + 1}`}
          >
            {id !== null && (
              <div style={{ opacity: drag?.i === i ? 0.2 : 1 }}>
                <PieceView shapeId={id} cell={trayCell} colors={skin.colors} />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Dragged piece */}
      {drag && floating && (
        <div
          className="pointer-events-none fixed left-0 top-0 z-50"
          style={{
            transform: `translate3d(${drag.x - (floating.w * pitch) / 2}px, ${
              drag.y - (floating.h * pitch) / 2 - (drag.touch ? pitch * 1.8 : 0)
            }px, 0)`,
            filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.5))',
          }}
        >
          <PieceView shapeId={state.tray[drag.i] as number} cell={pitch} colors={skin.colors} />
        </div>
      )}
    </div>
  )
}
