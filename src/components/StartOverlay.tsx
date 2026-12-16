import { ConnectKitButton } from 'connectkit'
import { motion } from 'framer-motion'
import { Loader2, Lock, Play, Wallet } from 'lucide-react'

interface Props {
  connected: boolean
  mission: number
  target: number
  ready: boolean
  starting: boolean
  onPlay: () => void
}

/** Covers the board until a mission run is started: the game cannot be played without it. */
export function StartOverlay({ connected, mission, target, ready, starting, onPlay }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 z-20 grid place-items-center rounded-3xl bg-ink/75 p-4 backdrop-blur-[3px]"
    >
      <div className="w-full max-w-[280px] space-y-4 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-white/15 bg-white/5">
          <Lock size={20} className="text-white/70" />
        </div>
        <div>
          <div className="label">Mission {mission}</div>
          <div className="mt-1 font-display text-4xl font-bold tabular-nums">
            {ready ? target.toLocaleString() : '...'}
            <span className="ml-1.5 text-sm font-semibold text-white/50">points</span>
          </div>
          <p className="mt-1 text-xs text-white/60">
            {connected ? 'Start the mission to unlock the board.' : 'Connect your wallet to start the mission.'}
          </p>
        </div>

        {connected ? (
          <button className="btn-primary w-full" disabled={!ready || starting} onClick={onPlay}>
            {starting ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
            {starting ? 'Sign in your wallet...' : `Play mission ${mission}`}
          </button>
        ) : (
          <ConnectKitButton.Custom>
            {({ show }) => (
              <button className="btn-primary w-full" onClick={show}>
                <Wallet size={16} /> Connect wallet
              </button>
            )}
          </ConnectKitButton.Custom>
        )}
      </div>
    </motion.div>
  )
}
