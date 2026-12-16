import type { Hex } from 'viem'
import { seedFromHex, type Move } from '@/game/engine'

export interface MissionStatus {
  mission: number
  target: number
  runId: number
  hasActiveRun: boolean
}

export interface Session {
  runId: number
  seed: number
  token: string
  mission: number
  target: number
}

export type FinishResult =
  | { completed: false; score: number; mission: number; target: number }
  | { completed: true; score: number; mission: number; target: number; deadline: bigint; signature: Hex }

/** Must match `sessionMessage` in server/score-api.ts. */
export function sessionMessage(runId: number, mission: number): string {
  return `Block Blast: start run #${runId} for mission ${mission}`
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T
  if (!res.ok) throw new Error(data.error ?? `Score server error (${res.status})`)
  return data
}

export function getStatus(player: string): Promise<MissionStatus> {
  return post<MissionStatus>('/status', { player })
}

export async function startSession(player: string, signature: Hex): Promise<Session> {
  const data = await post<{ seed: Hex; token: string; runId: number; mission: number; target: number }>('/session', {
    player,
    signature,
  })
  return { runId: data.runId, seed: seedFromHex(data.seed), token: data.token, mission: data.mission, target: data.target }
}

export async function finishRun(player: string, runId: number, token: string, moves: Move[]): Promise<FinishResult> {
  const data = await post<{
    completed: boolean
    score: number
    mission: number
    target: number
    deadline?: string
    signature?: Hex
  }>('/finish', { player, runId, token, moves })
  if (data.completed && data.deadline && data.signature) {
    return {
      completed: true,
      score: data.score,
      mission: data.mission,
      target: data.target,
      deadline: BigInt(data.deadline),
      signature: data.signature,
    }
  }
  return { completed: false, score: data.score, mission: data.mission, target: data.target }
}
