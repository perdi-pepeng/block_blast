import { Crown } from 'lucide-react'
import type { TopEntry } from '@/lib/useMissions'

interface Props {
  top: TopEntry[]
  address?: string
  loading: boolean
}

const short = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`

export function Leaderboard({ top, address, loading }: Props) {
  return (
    <section className="panel p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-base font-semibold">Leaderboard</h2>
        <span className="label">Top 10 by missions</span>
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-xl bg-white/5" />
          ))}
        </div>
      ) : top.length === 0 ? (
        <p className="rounded-xl bg-white/5 px-3 py-6 text-center text-sm text-white/60">
          No one has finished a mission yet. Be the first on the board.
        </p>
      ) : (
        <>
          <div className="mb-1 flex items-center gap-3 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-white/40">
            <span className="w-6" />
            <span className="flex-1">Player</span>
            <span className="w-16 text-right">Missions</span>
            <span className="w-16 text-right">Best</span>
          </div>
          <ol className="space-y-1.5">
            {top.map((e, i) => {
              const me = !!address && e.player.toLowerCase() === address.toLowerCase()
              return (
                <li
                  key={e.player}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${
                    me ? 'border border-neon-cyan/40 bg-neon-cyan/10' : 'bg-white/[0.03]'
                  }`}
                >
                  <span className="grid h-6 w-6 place-items-center font-display font-bold tabular-nums text-white/60">
                    {i === 0 ? <Crown size={18} className="text-neon-gold" /> : i + 1}
                  </span>
                  <span className="flex-1 font-mono text-xs text-white/80">
                    {short(e.player)}
                    {me && <span className="ml-2 font-sans font-semibold text-neon-cyan">You</span>}
                  </span>
                  <span className="w-16 text-right font-display text-base font-semibold tabular-nums">{e.missions}</span>
                  <span className="w-16 text-right tabular-nums text-white/65">{e.best.toLocaleString()}</span>
                </li>
              )
            })}
          </ol>
        </>
      )}
    </section>
  )
}
