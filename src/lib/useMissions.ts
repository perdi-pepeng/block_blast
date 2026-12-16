import { useAccount, useReadContracts } from 'wagmi'
import type { Address } from 'viem'
import { ARENA_ADDRESS, ARENA_CHAIN_ID, arenaAbi, targetForMission } from './contracts'

export interface TopEntry {
  player: Address
  missions: number
  best: number
}

export interface MissionPreview {
  mission: number
  target: number
}

const base = { address: ARENA_ADDRESS, abi: arenaAbi, chainId: ARENA_CHAIN_ID } as const

function ok<T>(entry: { status: string; result?: unknown } | undefined): T | undefined {
  return entry && entry.status === 'success' ? (entry.result as T) : undefined
}

/** Mission progress for the connected wallet, plus the top 10 leaderboard. */
export function useMissions() {
  const { address } = useAccount()

  const { data, isLoading, refetch } = useReadContracts({
    contracts: [
      { ...base, functionName: 'getTop' },
      { ...base, functionName: 'baseTarget' },
      { ...base, functionName: 'linearStep' },
      { ...base, functionName: 'quadStep' },
      ...(address
        ? [
            { ...base, functionName: 'missionsCompleted', args: [address] },
            { ...base, functionName: 'bestScore', args: [address] },
          ]
        : []),
    ],
    query: { refetchInterval: 10_000 },
  })

  const top: TopEntry[] = (ok<readonly { player: Address; missions: number; best: number }[]>(data?.[0]) ?? []).map(
    (e) => ({ player: e.player, missions: Number(e.missions), best: Number(e.best) }),
  )
  const baseT = Number(ok<number>(data?.[1]) ?? 0)
  const linear = Number(ok<number>(data?.[2]) ?? 0)
  const quad = Number(ok<number>(data?.[3]) ?? 0)
  const completed = address ? Number(ok<number>(data?.[4]) ?? 0) : 0
  const best = address ? Number(ok<number>(data?.[5]) ?? 0) : 0

  const ready = baseT > 0
  const targetOf = (mission: number) => (ready ? targetForMission(mission, baseT, linear, quad) : 0)
  const mission = completed + 1
  const upcoming: MissionPreview[] = [1, 2, 3].map((i) => ({ mission: mission + i, target: targetOf(mission + i) }))

  return {
    completed,
    best,
    mission,
    target: targetOf(mission),
    upcoming,
    targetOf,
    top,
    ready,
    loading: isLoading,
    refresh: () => void refetch(),
  }
}
