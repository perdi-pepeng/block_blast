import { useCallback, useEffect, useRef, useState } from 'react'
import { useSignMessage } from 'wagmi'
import { toast } from 'sonner'
import type { Move } from '@/game/engine'
import type { useGame } from '@/game/useGame'
import { ARENA_ADDRESS, arenaAbi } from './contracts'
import { finishRun, getStatus, sessionMessage, startSession, type FinishResult } from './scoreApi'
import { useWalletTx } from './useWalletTx'

export type RunPhase =
  | 'idle'
  | 'starting'
  | 'playing'
  | 'finishing'
  | 'passed' // target reached and verified, ready to record onchain
  | 'failed' // verified, target not reached
  | 'submitting'
  | 'done' // mission recorded onchain
  | 'error'

interface Saved {
  runId: number
  seed: number
  token: string
  mission: number
  target: number
  moves: Move[]
}

const savedKey = (a: string) => `bb:mission-run:${a.toLowerCase()}`

function loadSaved(address: string): Saved | null {
  try {
    const raw = localStorage.getItem(savedKey(address))
    return raw ? (JSON.parse(raw) as Saved) : null
  } catch {
    return null
  }
}

/** Mission run lifecycle: sign in, play a server-seeded game, get it verified, record the mission onchain. */
export function useMissionRun(game: ReturnType<typeof useGame>, onRecorded: () => void) {
  const { address, write, guard } = useWalletTx()
  const { signMessageAsync } = useSignMessage()
  const [phase, setPhase] = useState<RunPhase>('idle')
  const [run, setRun] = useState<{ runId: number; mission: number; target: number } | null>(null)
  const [result, setResult] = useState<FinishResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const tokenRef = useRef<string | null>(null)
  const finishingRef = useRef(false)

  // Keep the in-progress run on disk so a refresh never loses it.
  useEffect(() => {
    if (phase !== 'playing' || !address || !run || !tokenRef.current) return
    const saved: Saved = { ...run, seed: game.seed, token: tokenRef.current, moves: game.moves }
    localStorage.setItem(savedKey(address), JSON.stringify(saved))
  }, [phase, address, run, game.seed, game.moves])

  const finish = useCallback(async () => {
    if (!address || !run || !tokenRef.current || finishingRef.current) return
    finishingRef.current = true
    setPhase('finishing')
    setError(null)
    try {
      const res = await finishRun(address, run.runId, tokenRef.current, game.moves)
      setResult(res)
      setPhase(res.completed ? 'passed' : 'failed')
      if (!res.completed) localStorage.removeItem(savedKey(address))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify the run')
      setPhase('error')
    } finally {
      finishingRef.current = false
    }
  }, [address, run, game.moves])

  // Game over triggers verification automatically.
  useEffect(() => {
    if (phase === 'playing' && game.state.over) void finish()
  }, [phase, game.state.over, finish])

  const start = useCallback(async () => {
    if (!address) return
    setPhase('starting')
    setError(null)
    setResult(null)
    try {
      const status = await getStatus(address)
      const saved = loadSaved(address)
      if (saved && status.hasActiveRun && saved.runId === status.runId && saved.mission === status.mission) {
        tokenRef.current = saved.token
        setRun({ runId: saved.runId, mission: saved.mission, target: saved.target })
        game.restore(saved.seed, saved.moves)
      } else {
        localStorage.removeItem(savedKey(address))
        const signature = await signMessageAsync({ message: sessionMessage(status.runId, status.mission) })
        const session = await startSession(address, signature)
        tokenRef.current = session.token
        setRun({ runId: session.runId, mission: session.mission, target: session.target })
        game.restore(session.seed, [])
      }
      setPhase('playing')
    } catch (err) {
      const message = err instanceof Error ? err.message : ''
      if (!/user rejected|user denied/i.test(message)) toast.error(message || 'Could not start the mission')
      setPhase('idle')
    }
  }, [address, game, signMessageAsync])

  const submit = useCallback(async () => {
    if (!address || !run || !result || !result.completed) return
    setPhase('submitting')
    const recorded = await guard(async () => {
      let sig = result
      if (Number(sig.deadline) * 1000 < Date.now() + 60_000 && tokenRef.current) {
        const fresh = await finishRun(address, run.runId, tokenRef.current, [])
        if (!fresh.completed) throw new Error('Mission no longer completable')
        sig = fresh
        setResult(fresh)
      }
      return write({
        address: ARENA_ADDRESS,
        abi: arenaAbi,
        functionName: 'completeMission',
        args: [sig.score, sig.deadline, sig.signature],
      })
    })
    if (recorded) {
      localStorage.removeItem(savedKey(address))
      setPhase('done')
      toast.success(`Mission ${run.mission} complete.`)
      onRecorded()
    } else {
      setPhase('passed')
    }
  }, [address, run, result, guard, write, onRecorded])

  /** Back to idle (practice). A finished run is already settled; an unfinished one stays resumable. */
  const reset = useCallback(() => {
    tokenRef.current = null
    setRun(null)
    setResult(null)
    setError(null)
    setPhase('idle')
  }, [])

  return { phase, run, result, error, start, finish, submit, reset }
}
