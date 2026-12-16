import type { Skin } from '@/game/skins'

const FILLED = new Map<number, number>([
  [3, 1],
  [4, 2],
  [7, 3],
])

/** Tiny 3x3 board that shows a skin's background, empty-cell pattern and block colors. */
export function ThemePreview({ skin }: { skin: Skin }) {
  const { theme } = skin
  const bg = theme.background
  const radius = Math.max(2, Math.min(theme.cellRadius, 8))
  return (
    <div
      className={`grid h-14 w-14 shrink-0 grid-cols-3 grid-rows-3 gap-[3px] overflow-hidden rounded-lg border border-white/15 p-[5px] ${bg?.className ?? ''}`}
      style={bg ? bg.style : { backgroundColor: '#0b0d1c' }}
      aria-hidden="true"
    >
      {Array.from({ length: 9 }).map((_, i) => {
        const color = FILLED.get(i)
        return (
          <span
            key={i}
            className={`block border ${color ? 'border-transparent' : theme.cell.className}`}
            style={
              color
                ? { backgroundColor: skin.colors[color], borderRadius: radius, boxShadow: `0 0 6px ${skin.colors[color]}99` }
                : { ...theme.cell.style, borderRadius: radius, backgroundSize: '5px 5px' }
            }
          />
        )
      })}
    </div>
  )
}
