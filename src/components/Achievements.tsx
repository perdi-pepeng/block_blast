import { useState } from 'react'
import { toast } from 'sonner'
import { Check, Loader2, Lock, Medal } from 'lucide-react'
import { BADGE_ADDRESS, badgeAbi } from '@/lib/contracts'
import type { useAchievements } from '@/lib/useAchievements'
import { useWalletTx } from '@/lib/useWalletTx'
import { SKINS, type Skin } from '@/game/skins'
import { ThemePreview } from './ThemePreview'

interface Props {
  completed: number
  best: number
  targetOf: (mission: number) => number
  badges: ReturnType<typeof useAchievements>
  skinId: string
  onSkin: (id: string) => void
}

const MAX_BATCH = 20

export function Achievements({ completed, best, targetOf, badges, skinId, onSkin }: Props) {
  const { address, write, guard } = useWalletTx()
  const [busy, setBusy] = useState<string | null>(null)

  const unminted = badges.shown.filter((m) => !badges.claimed.get(m))

  async function mint(key: string, fn: 'mintBadge' | 'mintBadges', arg: bigint | bigint[]) {
    setBusy(key)
    await guard(async () => {
      await write({ address: BADGE_ADDRESS, abi: badgeAbi, functionName: fn, args: [arg] })
      toast.success(fn === 'mintBadge' ? 'Badge minted.' : 'Badges minted.')
      badges.refetch()
    })
    setBusy(null)
  }

  const unlocked = (s: Skin) => s.unlockMission === null || completed >= s.unlockMission

  return (
    <section className="panel space-y-4 p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-base font-semibold">Achievements</h2>
        <span className="label tabular-nums">
          {completed} {completed === 1 ? 'mission' : 'missions'} · best {best.toLocaleString()}
        </span>
      </div>

      {!address ? (
        <p className="rounded-xl bg-white/5 px-3 py-4 text-sm text-white/65">
          Connect your wallet to see and mint your mission badges.
        </p>
      ) : completed === 0 ? (
        <p className="rounded-xl bg-white/5 px-3 py-4 text-sm text-white/65">
          Finish Mission 1 to earn your first badge. Completing more missions also unlocks new board skins below.
        </p>
      ) : (
        <div className="space-y-2">
          {unminted.length > 1 && (
            <button
              className="btn-primary w-full"
              disabled={busy !== null}
              onClick={() => void mint('all', 'mintBadges', unminted.slice(0, MAX_BATCH).map((m) => BigInt(m)))}
            >
              {busy === 'all' && <Loader2 size={16} className="animate-spin" />}
              Mint all available ({Math.min(unminted.length, MAX_BATCH)})
            </button>
          )}
          {badges.shown.map((m) => {
            const claimed = badges.claimed.get(m) ?? false
            return (
              <div key={m} className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] p-3">
                <div className="flex items-center gap-2.5">
                  <Medal size={18} className={claimed ? 'text-neon-gold' : 'text-white/40'} />
                  <div>
                    <div className="text-sm font-semibold">
                      Mission {m} <span className="tabular-nums text-white/50">({targetOf(m).toLocaleString()} pts)</span>
                    </div>
                    <div className="text-xs text-white/50">Collectible badge</div>
                  </div>
                </div>
                {claimed ? (
                  <span className="flex items-center gap-1 text-xs font-semibold text-neon-lime">
                    <Check size={14} /> Minted
                  </span>
                ) : (
                  <button
                    className={unminted.length === 1 ? 'btn-primary' : 'btn-ghost'}
                    disabled={busy !== null}
                    onClick={() => void mint(`m${m}`, 'mintBadge', BigInt(m))}
                  >
                    {busy === `m${m}` && <Loader2 size={16} className="animate-spin" />}
                    Mint
                  </button>
                )}
              </div>
            )
          })}
          {completed > badges.shown.length && (
            <p className="text-center text-xs text-white/45">Showing your latest {badges.shown.length} missions.</p>
          )}
        </div>
      )}

      <div>
        <div className="label mb-2">Block skin</div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {SKINS.map((s) => {
            const ok = unlocked(s)
            const active = s.id === skinId
            return (
              <button
                key={s.id}
                disabled={!ok}
                onClick={() => onSkin(s.id)}
                className={`flex min-h-[44px] items-center gap-3 rounded-xl border p-2 text-left transition ${
                  active ? 'border-white/60 bg-white/10' : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
                }`}
              >
                <span className={ok ? '' : 'opacity-40'}>
                  <ThemePreview skin={s} />
                </span>
                <span className={`flex-1 ${ok ? '' : 'opacity-60'}`}>
                  <span className="block text-sm font-semibold">{s.name}</span>
                  <span className="block text-[11px] leading-tight text-white/50">{s.look}</span>
                  {!ok && s.unlockMission !== null && (
                    <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-wider text-white/45">
                      Complete mission {s.unlockMission} · {Math.min(completed, s.unlockMission)}/{s.unlockMission}
                    </span>
                  )}
                </span>
                {!ok && <Lock size={14} className="mr-1 text-white/50" />}
                {active && <Check size={16} className="mr-1 text-neon-lime" />}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
