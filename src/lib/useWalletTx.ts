import { useCallback } from 'react'
import { useAccount, usePublicClient, useSwitchChain, useWriteContract } from 'wagmi'
import { toast } from 'sonner'
import type { Abi, Address, Hash } from 'viem'
import { ARENA_CHAIN_ID } from './contracts'

export function parseOnchainError(error: unknown): string | null {
  const e = error as { code?: number; message?: string; shortMessage?: string } | undefined
  const message = (e?.shortMessage ?? e?.message ?? '').toLowerCase()
  if (e?.code === 4001 || message.includes('user rejected') || message.includes('user denied')) return null
  if (message.includes('insufficient funds') || message.includes('exceeds balance') || message.includes('transfer amount exceeds')) {
    return 'Insufficient USDC. Use Get test USDC in the sidebar, then try again.'
  }
  if (message.includes('signatureexpired')) return 'The score signature expired. Press Record mission again to get a fresh one.'
  if (message.includes('scorebelowtarget')) return 'That score did not reach this mission target.'
  if (message.includes('invalidscoresigner')) return 'The score signature was not accepted. Replay the mission.'
  if (message.includes('alreadyclaimed')) return 'You already minted this badge.'
  if (message.includes('missionnotcompleted')) return 'Complete this mission before minting its badge.'
  if (message.includes('reverted')) return 'Transaction reverted. Please try again.'
  if (message.includes('network') || message.includes('timeout') || message.includes('fetch')) {
    return 'Network issue. Check your connection and retry.'
  }
  return 'Something went wrong. Please try again.'
}

/** Wallet write helper: switches to Arc Testnet first, waits for the receipt, reports errors in plain text. */
export function useWalletTx() {
  const { address, chainId } = useAccount()
  const { switchChainAsync } = useSwitchChain()
  const { writeContractAsync } = useWriteContract()
  const client = usePublicClient({ chainId: ARENA_CHAIN_ID })

  const ensureChain = useCallback(async () => {
    if (chainId !== ARENA_CHAIN_ID) await switchChainAsync({ chainId: ARENA_CHAIN_ID })
  }, [chainId, switchChainAsync])

  const write = useCallback(
    async (params: { address: Address; abi: Abi; functionName: string; args?: readonly unknown[] }) => {
      await ensureChain()
      const hash: Hash = await writeContractAsync({ ...params, chainId: ARENA_CHAIN_ID })
      if (!client) throw new Error('No RPC client')
      const receipt = await client.waitForTransactionReceipt({ hash })
      if (receipt.status !== 'success') throw new Error('reverted')
      return { hash, receipt }
    },
    [ensureChain, writeContractAsync, client],
  )

  /** Runs an async wallet flow, toasting a readable error. Returns undefined when it failed or was cancelled. */
  const guard = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    try {
      return await fn()
    } catch (err) {
      const msg = parseOnchainError(err)
      if (msg) toast.error(msg)
      return undefined
    }
  }, [])

  return { address, client, write, guard, ensureChain }
}
