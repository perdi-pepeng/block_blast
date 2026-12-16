import { Check, Flag, Loader2, Lock, Play, Target } from 'lucide-react'
import type { useMissions } from '@/lib/useMissions'
import type { RunPhase } from '@/lib/useMissionRun'

interface Props {
  missions: ReturnType<typeof useMissions>
  connected: boolean
  phase: RunPhase
  /** Score of the run in progress, shown against the target. */
  liveScore: number
  onPlay: () => void
}

export function MissionPanel({ missions, connected, phase, liveScore, onPlay }: Props) {
  const { mission, target, completed, best, upcoming, ready } = missions
  const playing = phase === 'playing' || phase === 'finishing' || phase === 'passed' || phase === 'submitting'
  const progress = target > 0 ? Math.min(100, Math.round(((playing ? liveScore : 0) / target) * 100)) : 0
  const reached = playing && target > 0 && liveScore >= target

  return (
    <section className="panel space-y-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="label flex items-center gap-1.5">
            <Flag size={12} /> Mission {mission}
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-display text-4xl font-bold tabular-nums">
            {ready ? target.toLocaleString() : '...'}
            <span className="text-sm font-semibold text-white/50">points</span>
          </div>
          <div className="mt-0.5 text-xs text-white/60">Reach this score in a single game.</div>
        </div>
        <div className="text-right">
          <div className="label">Completed</div>
          <div className="mt-1 font-display text-xl font-semibold tabular-nums text-neon-gold">{completed}</div>
        </div>
      </div>

      {playing && (
        <div>
          <div className="mb-1 flex justify-between text-xs tabular-nums text-white/60">
            <span>{liveScore.toLocaleString()}</span>
            <span>{target.toLocaleString()}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full transition-all duration-300 ${reached ? 'bg-neon-lime' : 'bg-neon-cyan'}`}
              style={{ width: `${progress}%` }}
            />
          </div>
          {reached && <p className="mt-2 text-xs font-semibold text-neon-lime">Target reached. You can finish the run now.</p>}
        </div>
      )}

      {!connected ? (
        <p className="rounded-xl bg-white/5 px-3 py-3 text-sm text-white/65">
          Connect your wallet to play missions. The board stays locked until you start a mission.
        </p>
      ) : (
        !playing && (
          <button className="btn-primary w-full" disabled={!ready || phase === 'starting'} onClick={onPlay}>
            {phase === 'starting' ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
            {phase === 'starting' ? 'Sign in your wallet...' : `Play mission ${mission}`}
          </button>
        )
      )}

      <div className="space-y-1.5 border-t border-white/10 pt-3">
        <div className="label mb-1 flex items-center justify-between">
          <span>Coming up</span>
          {connected && best > 0 && <span className="normal-case tracking-normal">Best score {best.toLocaleString()}</span>}
        </div>
        {upcoming.map((u) => (
          <div key={u.mission} className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2 text-sm">
            <span className="flex items-center gap-2 text-white/70">
              <Lock size={13} className="text-white/35" /> Mission {u.mission}
            </span>
            <span className="flex items-center gap-1.5 tabular-nums text-white/60">
              <Target size={13} /> {u.target.toLocaleString()}
            </span>
          </div>
        ))}
        {completed > 0 && (
          <div className="flex items-center gap-2 pt-1 text-xs text-neon-lime">
            <Check size={14} /> {completed} {completed === 1 ? 'mission' : 'missions'} done. Mint your badges in Achievements.
          </div>
        )}
      </div>
    </section>
  )
}
