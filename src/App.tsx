import { useCallback, useMemo, useState } from 'react'
import { useAccount } from 'wagmi'
import { AnimatePresence, motion } from 'framer-motion'
import { Flag, Gamepad2, Gift, Lock, LogOut, Medal, Trophy } from 'lucide-react'
import { GameView } from '@/components/GameView'
import { GameOverModal } from '@/components/GameOverModal'
import { StartOverlay } from '@/components/StartOverlay'
import { WalletBar } from '@/components/WalletBar'
import { MissionPanel } from '@/components/MissionPanel'
import { Leaderboard } from '@/components/Leaderboard'
import { Achievements } from '@/components/Achievements'
import { useGame } from '@/game/useGame'
import { SKINS, SKIN_STORAGE_KEY, getSkin } from '@/game/skins'
import { useMissions } from '@/lib/useMissions'
import { useAchievements } from '@/lib/useAchievements'
import { useMissionRun } from '@/lib/useMissionRun'

type Tab = 'play' | 'ranks' | 'rewards'

const TABS: Array<{ id: Tab; label: string; icon: typeof Gamepad2 }> = [
  { id: 'play', label: 'Game', icon: Gamepad2 },
  { id: 'ranks', label: 'Leaderboard', icon: Trophy },
  { id: 'rewards', label: 'Achievements', icon: Gift },
]

export default function App() {
  const { address } = useAccount()
  const game = useGame()
  const missions = useMissions()
  const badges = useAchievements(missions.completed)
  const [tab, setTab] = useState<Tab>('play')
  const [skinId, setSkinId] = useState(() => localStorage.getItem(SKIN_STORAGE_KEY) ?? SKINS[0].id)

  const { refresh: refreshMissions } = missions
  const { refetch: refetchBadges } = badges
  const refreshAll = useCallback(() => {
    refreshMissions()
    refetchBadges()
  }, [refreshMissions, refetchBadges])

  const run = useMissionRun(game, refreshAll)
  const inMission = run.phase !== 'idle' && run.phase !== 'starting'

  const skin = useMemo(() => {
    const chosen = getSkin(skinId)
    return chosen.unlockMission === null || missions.completed >= chosen.unlockMission ? chosen : SKINS[0]
  }, [skinId, missions.completed])

  const pickSkin = (id: string) => {
    setSkinId(id)
    localStorage.setItem(SKIN_STORAGE_KEY, id)
  }

  const { score } = game.state

  /** Leave the mission and lock the board again. */
  const backToStart = () => {
    run.reset()
    game.start()
  }

  const tryMissionAgain = () => {
    run.reset()
    void run.start()
  }

  const showResult = ['finishing', 'passed', 'failed', 'submitting', 'done', 'error'].includes(run.phase)
  const locked = run.phase !== 'playing'

  const target = run.run?.target ?? missions.target
  const reached = run.phase === 'playing' && score >= target

  return (
    <div className="min-h-dvh pb-24">
      <AnimatePresence>
        {skin.theme.background && (
          <motion.div
            key={skin.id}
            className="pointer-events-none fixed inset-0 -z-10"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            <div
              className={`h-full w-full ${skin.theme.background.className ?? ''}`}
              style={skin.theme.background.style}
            />
          </motion.div>
        )}
      </AnimatePresence>
      <WalletBar />

      <nav className="mx-auto mt-2 grid max-w-xl grid-cols-3 gap-1 px-4" aria-label="Sections">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition ${
              tab === id ? 'bg-white/10 text-white' : 'text-white/50 hover:text-white/80'
            }`}
          >
            <Icon size={16} /> <span className="truncate">{label}</span>
          </button>
        ))}
      </nav>

      <main
        className={`mx-auto mt-4 px-4 ${
          tab === 'play' ? 'grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_400px]' : 'max-w-xl'
        }`}
      >
        {tab === 'play' && (
          <div>
            <div className="mx-auto flex w-full max-w-[460px] flex-col items-center gap-4">
              <div className="flex w-full items-center justify-between">
                {inMission && run.run ? (
                  <span className="flex items-center gap-2 rounded-full border border-neon-magenta/40 bg-neon-magenta/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-neon-magenta">
                    <Flag size={12} /> Mission {run.run.mission} · {run.run.target.toLocaleString()} pts
                  </span>
                ) : (
                  <span className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white/60">
                    <Lock size={12} /> Board locked
                  </span>
                )}
                {run.phase === 'playing' && (
                  <div className="flex gap-2">
                    <button className="btn-ghost !min-h-[36px] !px-3 text-xs" onClick={backToStart}>
                      <LogOut size={14} /> Leave
                    </button>
                    <button
                      className={`!min-h-[36px] !px-3 text-xs ${reached ? 'btn-primary' : 'btn-ghost'}`}
                      disabled={game.moves.length === 0}
                      onClick={() => void run.finish()}
                    >
                      {reached ? (
                        <>
                          <Medal size={14} /> Finish mission
                        </>
                      ) : (
                        'End run'
                      )}
                    </button>
                  </div>
                )}
              </div>

              <GameView
                game={game}
                skin={skin}
                best={missions.best}
                label={inMission ? 'Mission score' : 'Score'}
                locked={locked}
                overlay={
                  showResult && run.run ? (
                    <GameOverModal
                      mission={{ number: run.run.mission, target: run.run.target }}
                      score={game.state.score}
                      phase={run.phase}
                      error={run.error}
                      onClose={backToStart}
                      onTryAgain={tryMissionAgain}
                      onSubmit={() => void run.submit()}
                      onRetry={() => void run.finish()}
                    />
                  ) : locked && !showResult ? (
                    <StartOverlay
                      connected={!!address}
                      mission={missions.mission}
                      target={missions.target}
                      ready={missions.ready}
                      starting={run.phase === 'starting'}
                      onPlay={() => void run.start()}
                    />
                  ) : null
                }
              />
              {run.phase === 'idle' && (
                <p className="max-w-[420px] text-center text-xs text-white/45">
                  Once the mission starts: drag a piece onto the grid, or tap a piece and then tap a cell. Fill a full row or
                  column to clear it. Chain clears for combo points.
                </p>
              )}
            </div>
          </div>
        )}

        {tab === 'play' && (
          <aside className="space-y-4">
            <MissionPanel
              missions={missions}
              connected={!!address}
              phase={run.phase}
              liveScore={score}
              onPlay={() => void run.start()}
            />
          </aside>
        )}

        {tab === 'ranks' && <Leaderboard top={missions.top} address={address} loading={missions.loading} />}

        {tab === 'rewards' && (
          <Achievements
            completed={missions.completed}
            best={missions.best}
            targetOf={missions.targetOf}
            badges={badges}
            skinId={skin.id}
            onSkin={pickSkin}
          />
        )}
      </main>
    </div>
  )
}
