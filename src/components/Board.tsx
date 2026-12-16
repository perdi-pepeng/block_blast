import { memo, type RefObject } from 'react'
import { motion } from 'framer-motion'
import { SIZE } from '@/game/engine'
import type { SkinTheme } from '@/game/skins'
import type { FxEvent } from '@/game/useGame'

export interface Ghost {
  cells: number[]
  color: number
  /** Cells of rows/columns that would be completed by dropping here. */
  lines: number[]
}

interface Props {
  board: number[]
  colors: string[]
  accent: string
  theme: SkinTheme
  ghost: Ghost | null
  fx: FxEvent | null
  gridRef: RefObject<HTMLDivElement>
}

function blockStyle(color: string, radius: number, alpha = 1) {
  return {
    backgroundColor: color,
    opacity: alpha,
    borderRadius: radius,
    boxShadow: `0 0 14px -2px ${color}aa, inset 0 0 10px rgba(255,255,255,0.35), inset 0 -3px 0 rgba(0,0,0,0.18)`,
  }
}

function Corners({ color }: { color: string }) {
  const base = 'pointer-events-none absolute h-4 w-4'
  const line = `2px solid ${color}`
  return (
    <>
      <span className={`${base} left-1 top-1`} style={{ borderTop: line, borderLeft: line }} />
      <span className={`${base} right-1 top-1`} style={{ borderTop: line, borderRight: line }} />
      <span className={`${base} bottom-1 left-1`} style={{ borderBottom: line, borderLeft: line }} />
      <span className={`${base} bottom-1 right-1`} style={{ borderBottom: line, borderRight: line }} />
    </>
  )
}

function BoardImpl({ board, colors, accent, theme, ghost, fx, gridRef }: Props) {
  const ghostSet = new Set(ghost?.cells ?? [])
  const lineSet = new Set(ghost?.lines ?? [])
  const { cellRadius, blockRadius } = theme
  return (
    <div className={`max-w-[460px] ${theme.frame.className}`} style={theme.frame.style}>
      <div className={`relative ${theme.inner.className}`} style={theme.inner.style}>
        {theme.corners && <Corners color={accent} />}
        <div ref={gridRef} className="relative grid aspect-square grid-cols-8 grid-rows-8">
          {board.map((value, i) => {
            const isGhost = ghostSet.has(i)
            const isLine = lineSet.has(i)
            return (
              <div key={i} className="p-[2px]">
                <div
                  className={`relative h-full w-full border transition-colors ${
                    value ? 'border-transparent' : theme.cell.className
                  }`}
                  style={
                    value
                      ? blockStyle(colors[value], blockRadius)
                      : { ...theme.cell.style, borderRadius: cellRadius }
                  }
                >
                  {isGhost && ghost && (
                    <div className="absolute inset-0" style={blockStyle(colors[ghost.color], blockRadius, 0.6)} />
                  )}
                  {isLine && (
                    <motion.div
                      className="absolute inset-[-1px] border-2"
                      style={{
                        borderColor: '#ffffff',
                        borderRadius: Math.min(blockRadius + 1, 12),
                        boxShadow: `0 0 14px ${accent}`,
                      }}
                      animate={{ opacity: [0.35, 1, 0.35] }}
                      transition={{ duration: 0.8, repeat: Infinity }}
                    />
                  )}
                </div>
              </div>
            )
          })}

          {theme.gridOverlay && <div className="pointer-events-none absolute inset-0" style={theme.gridOverlay} />}

          {/* Burst of cleared cells */}
          {fx?.cleared.map(({ index, color }) => {
            const row = Math.floor(index / SIZE)
            const col = index % SIZE
            return (
              <motion.div
                key={`${fx.id}-${index}`}
                className="pointer-events-none absolute p-[2px]"
                style={{ left: `${col * 12.5}%`, top: `${row * 12.5}%`, width: '12.5%', height: '12.5%' }}
                initial={{ opacity: 1, scale: 1 }}
                animate={{ opacity: 0, scale: 1.7 }}
                transition={{ duration: 0.45, ease: 'easeOut', delay: ((row + col) % 8) * 0.012 }}
              >
                <div className="h-full w-full" style={blockStyle(colors[color] ?? accent, blockRadius)} />
              </motion.div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export const Board = memo(BoardImpl)
