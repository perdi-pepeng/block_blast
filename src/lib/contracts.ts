import { parseAbi, type Address } from 'viem'

export const ARENA_CHAIN_ID = 5042002

// Deployed addresses live in .env (VITE_ keys), never in source.
export const ARENA_ADDRESS = import.meta.env.VITE_ARENA_ADDRESS as Address
export const BADGE_ADDRESS = import.meta.env.VITE_NFT_ADDRESS as Address

export const arenaAbi = parseAbi([
  'struct Entry { address player; uint32 missions; uint32 best; }',
  'function completeMission(uint32 score, uint64 deadline, bytes signature)',
  'function missionsCompleted(address player) view returns (uint32)',
  'function bestScore(address player) view returns (uint32)',
  'function targetFor(uint32 mission) view returns (uint256)',
  'function baseTarget() view returns (uint32)',
  'function linearStep() view returns (uint32)',
  'function quadStep() view returns (uint32)',
  'function getTop() view returns (Entry[])',
])

export const badgeAbi = parseAbi([
  'function mintBadge(uint256 mission)',
  'function mintBadges(uint256[] missions)',
  'function balanceOf(address account, uint256 id) view returns (uint256)',
  'function claimed(address player, uint256 mission) view returns (bool)',
])

/** Mirror of MissionArena.targetFor, so the UI can preview upcoming missions without extra reads. */
export function targetForMission(mission: number, base: number, linear: number, quad: number): number {
  const m = BigInt(mission)
  const value = BigInt(base) + BigInt(linear) * (m - 1n) + BigInt(quad) * (m - 1n) * (m > 2n ? m - 2n : 0n)
  return Number(value)
}
