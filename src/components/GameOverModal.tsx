import { motion } from 'framer-motion'
import { CheckCircle2, Loader2, RotateCcw, ShieldCheck, Target, TriangleAlert } from 'lucide-react'
import type { RunPhase } from '@/lib/useMissionRun'

interface Props {
  mission: { number: number; target: number }
  score: number
  phase: RunPhase
  error: string | null
  onClose: () => void
  onTryAgain: () => void
  onSubmit: () => void
  onRetry: () => void
}

export function GameOverModal({ mission, score, phase, error, onClose, onTryAgain, onSubmit, onRetry }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 z-20 grid place-items-center rounded-3xl bg-ink/80 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ scale: 0.92, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        className="w-full max-w-[300px] space-y-4 text-center"
      >
        <div className="label">Mission {mission.number}</div>
        <div
          className="font-display text-6xl font-bold tabular-nums"
          style={{ textShadow: '0 0 30px rgba(39,243,255,0.6)' }}
        >
          {score.toLocaleString()}
        </div>

        {phase === 'finishing' && (
          <p className="flex items-center justify-center gap-2 text-sm text-white/70">
            <Loader2 size={16} className="animate-spin" /> Verifying your run...
          </p>
        )}

        {phase === 'passed' && (
          <>
            <p className="flex items-center justify-center gap-1.5 text-sm text-neon-lime">
              <ShieldCheck size={16} /> Target of {mission.target.toLocaleString()} reached and verified
            </p>
            <button className="btn-primary w-full" onClick={onSubmit}>
              Record mission {mission.number}
            </button>
          </>
        )}

        {phase === 'submitting' && (
          <p className="flex items-center justify-center gap-2 text-sm text-white/70">
            <Loader2 size={16} className="animate-spin" /> Confirm in your wallet...
          </p>
        )}

        {phase === 'done' && (
          <>
            <p className="flex items-center justify-center gap-1.5 text-sm text-neon-lime">
              <CheckCircle2 size={16} /> Mission {mission.number} complete. Mint your badge in Achievements.
            </p>
            <button className="btn-primary w-full" onClick={onClose}>
              Continue
            </button>
          </>
        )}

        {phase === 'failed' && (
          <>
            <p className="flex items-center justify-center gap-1.5 text-sm text-neon-gold">
              <Target size={16} /> {Math.max(0, mission.target - score).toLocaleString()} points short of{' '}
              {mission.target.toLocaleString()}
            </p>
            <div className="space-y-2">
              <button className="btn-primary w-full" onClick={onTryAgain}>
                <RotateCcw size={16} /> Try mission again
              </button>
              <button className="btn-ghost w-full" onClick={onClose}>
                Close
              </button>
            </div>
          </>
        )}

        {phase === 'error' && (
          <>
            <p className="flex items-start justify-center gap-1.5 text-sm text-neon-gold">
              <TriangleAlert size={16} className="mt-0.5 shrink-0" /> {error ?? 'Something went wrong.'}
            </p>
            <button className="btn-primary w-full" onClick={onRetry}>
              Try again
            </button>
          </>
        )}
      </motion.div>
    </motion.div>
  )
}
