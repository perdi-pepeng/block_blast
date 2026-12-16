import { ConnectKitButton } from 'connectkit'
import { useAccount, useSwitchChain } from 'wagmi'
import { TokenUSDC } from '@web3icons/react'
import { Wallet } from 'lucide-react'
import { formatUsdc } from '@/onchain-money'
import { ARENA_CHAIN_ID } from '@/lib/contracts'
import { useUsdcBalance } from '@/lib/useUsdc'

export function WalletBar() {
  const { chainId, isConnected } = useAccount()
  const { switchChain, isPending } = useSwitchChain()
  const { data: balance } = useUsdcBalance()
  const wrongChain = isConnected && chainId !== ARENA_CHAIN_ID

  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 pb-2 pt-4">
      <div className="flex items-center gap-2.5">
        <div className="grid h-9 w-9 grid-cols-2 gap-[3px] rounded-lg bg-white/5 p-1.5">
          <span className="rounded-[3px] bg-neon-cyan" />
          <span className="rounded-[3px] bg-neon-magenta" />
          <span className="rounded-[3px] bg-neon-gold" />
          <span className="rounded-[3px] bg-neon-lime" />
        </div>
        <div className="leading-none">
          <div className="font-display text-lg font-bold tracking-tight">Block Blast</div>
          <div className="label mt-1 !text-[10px]">Neon Arena</div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {isConnected && balance !== undefined && !wrongChain && (
          <div
            className="hidden items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold tabular-nums sm:flex"
            title="USDC balance on Arc Testnet"
          >
            <TokenUSDC variant="branded" size={18} />
            {Number(formatUsdc(balance)).toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </div>
        )}
        {wrongChain ? (
          <button className="btn-primary" disabled={isPending} onClick={() => switchChain({ chainId: ARENA_CHAIN_ID })}>
            Switch to Arc Testnet
          </button>
        ) : (
          <ConnectKitButton.Custom>
            {({ isConnected: connected, show, truncatedAddress }) => (
              <button className={connected ? 'btn-ghost' : 'btn-primary'} onClick={show}>
                <Wallet size={16} />
                {connected ? truncatedAddress : 'Connect wallet'}
              </button>
            )}
          </ConnectKitButton.Custom>
        )}
      </div>
    </header>
  )
}
