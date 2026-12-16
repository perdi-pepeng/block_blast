import { useAccount, useReadContract } from 'wagmi'
import { erc20Abi } from 'viem'
import { getUsdc } from '@/onchain-facts'
import { ARENA_CHAIN_ID } from './contracts'

const usdc = getUsdc(ARENA_CHAIN_ID)
if (!usdc) throw new Error('USDC is not registered for the arena chain')
export const USDC_ADDRESS = usdc.address as `0x${string}`

/** USDC balance in the ERC-20 (6 decimal) view. On Arc this is the same pool as native gas. */
export function useUsdcBalance() {
  const { address } = useAccount()
  return useReadContract({
    address: USDC_ADDRESS,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    chainId: ARENA_CHAIN_ID,
    query: { enabled: !!address, refetchInterval: 8_000 },
  })
}
