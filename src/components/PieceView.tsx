import { SHAPES } from '@/game/engine'

interface Props {
  shapeId: number
  cell: number
  colors: string[]
  dim?: boolean
}

/** Renders one block piece at a given cell size in px. */
export function PieceView({ shapeId, cell, colors, dim }: Props) {
  const shape = SHAPES[shapeId]
  const color = colors[shape.color]
  return (
    <div className="relative" style={{ width: shape.w * cell, height: shape.h * cell, opacity: dim ? 0.35 : 1 }}>
      {shape.cells.map(([r, c]) => (
        <div
          key={`${r}-${c}`}
          className="absolute p-[2px]"
          style={{ left: c * cell, top: r * cell, width: cell, height: cell }}
        >
          <div
            className="h-full w-full rounded-[6px]"
            style={{
              backgroundColor: color,
              boxShadow: `0 0 14px -2px ${color}aa, inset 0 0 10px rgba(255,255,255,0.35), inset 0 -3px 0 rgba(0,0,0,0.18)`,
            }}
          />
        </div>
      ))}
    </div>
  )
}
