import { useAccount, useReadContracts } from 'wagmi'
import { ARENA_CHAIN_ID, BADGE_ADDRESS, badgeAbi } from './contracts'

const base = { address: BADGE_ADDRESS, abi: badgeAbi, chainId: ARENA_CHAIN_ID } as const
const WINDOW = 15

function ok<T>(entry: { status: string; result?: unknown } | undefined): T | undefined {
  return entry && entry.status === 'success' ? (entry.result as T) : undefined
}

/** Badge state: one collectible badge per completed mission. */
export function useAchievements(completed: number) {
  const { address } = useAccount()

  // The most recent missions are shown.
  const first = Math.max(1, completed - WINDOW + 1)
  const shown: number[] = []
  for (let m = completed; m >= first; m--) shown.push(m)

  const { data, isLoading, refetch } = useReadContracts({
    contracts: address ? shown.map((m) => ({ ...base, functionName: 'claimed', args: [address, BigInt(m)] })) : [],
    query: { enabled: !!address, refetchInterval: 12_000 },
  })

  const claimed = new Map<number, boolean>()
  shown.forEach((m, i) => claimed.set(m, ok<boolean>(data?.[i]) ?? false))

  return { shown, claimed, isLoading, refetch: () => void refetch() }
}
