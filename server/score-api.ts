/**
 * Score server (Vite dev-server middleware) for endless missions.
 *
 * Holds the score-signing key and the seed secret, which never reach the browser.
 *  POST /api/status   current mission, its target and the run id a wallet would start
 *  POST /api/session  the wallet proves itself with a signed message and receives the run seed
 *  POST /api/finish   replays the recorded moves; if the mission target is met, signs the score
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { Plugin } from 'vite'
import {
  createPublicClient,
  encodeAbiParameters,
  http,
  isAddress,
  isHex,
  keccak256,
  parseAbi,
  type Address,
  type Hex,
} from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { arcTestnet } from 'viem/chains'
import { requireChain } from '../src/onchain-facts'
import { replay, seedFromHex, MAX_MOVES } from '../src/game/engine'

const CHAIN_ID = 5042002
const MS_PER_MOVE = 300 // lower bound on honest play speed
const MAX_BODY = 256 * 1024
const SIGNATURE_TTL_S = 3600

const arenaAbi = parseAbi([
  'function missionsCompleted(address player) view returns (uint32)',
  'function targetFor(uint32 mission) view returns (uint256)',
])

interface Run {
  runId: number
  startedAt: number
  finished?: { score: number }
}
interface PlayerState {
  counter: number // last run id handed out
  active?: Run
}
type Store = Record<string, PlayerState>

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

/** Must match `sessionMessage` in src/lib/scoreApi.ts. */
export function sessionMessage(runId: number, mission: number): string {
  return `Block Blast: start run #${runId} for mission ${mission}`
}

export function scoreApiPlugin(env: Record<string, string>): Plugin {
  const signerKey = env.SCORE_SIGNER_PRIVATE_KEY as Hex | undefined
  const seedSecret = env.SCORE_SEED_SECRET as Hex | undefined
  const arena = env.VITE_ARENA_ADDRESS as Address | undefined
  const statePath = resolve(process.cwd(), '.data/mission-state.json')

  const rpcUrl = (() => {
    const proxyChains = (env.RPC_PROXY_CHAINS || '').split(',')
    if (env.RPC_URL_Arc_Testnet) return env.RPC_URL_Arc_Testnet
    if (env.RPC_PROXY_BASE_URL && proxyChains.includes('Arc_Testnet')) {
      return `${env.RPC_PROXY_BASE_URL}/api/rpc/Arc_Testnet?_rpc_token=${env.RPC_PROXY_TOKEN}`
    }
    return requireChain(CHAIN_ID).rpcUrls[0]
  })()

  const client = createPublicClient({ chain: arcTestnet, transport: http(rpcUrl) })

  const loadStore = (): Store => {
    try {
      return existsSync(statePath) ? (JSON.parse(readFileSync(statePath, 'utf8')) as Store) : {}
    } catch {
      return {}
    }
  }
  const saveStore = (store: Store) => {
    mkdirSync(dirname(statePath), { recursive: true })
    writeFileSync(statePath, JSON.stringify(store))
  }

  const ready = Boolean(signerKey && seedSecret && arena && isHex(signerKey) && isHex(seedSecret))

  const tokenFor = (player: Address, runId: number) =>
    createHmac('sha256', seedSecret as string).update(`${player.toLowerCase()}:${runId}`).digest('hex')

  const seedHexFor = (player: Address, runId: number) =>
    keccak256(
      encodeAbiParameters(
        [{ type: 'bytes32' }, { type: 'address' }, { type: 'uint256' }],
        [seedSecret as Hex, player, BigInt(runId)],
      ),
    )

  function parsePlayer(value: unknown): Address {
    if (typeof value !== 'string' || !isAddress(value)) throw new HttpError(400, 'Bad player address')
    return value
  }
  function parseRunId(value: unknown): number {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) throw new HttpError(400, 'Bad runId')
    return value
  }

  async function missionInfo(player: Address) {
    const completed = await client.readContract({
      address: arena as Address,
      abi: arenaAbi,
      functionName: 'missionsCompleted',
      args: [player],
    })
    const mission = Number(completed) + 1
    const target = await client.readContract({
      address: arena as Address,
      abi: arenaAbi,
      functionName: 'targetFor',
      args: [mission],
    })
    return { mission, target: Number(target) }
  }

  /** The run a wallet is on: its unfinished run, or the next id it would start. */
  const nextRunId = (state: PlayerState | undefined) =>
    state?.active && !state.active.finished ? state.active.runId : (state?.counter ?? 0) + 1

  async function handleStatus(body: Record<string, unknown>) {
    const player = parsePlayer(body.player)
    const info = await missionInfo(player)
    const state = loadStore()[player.toLowerCase()]
    return { ...info, runId: nextRunId(state), hasActiveRun: !!state?.active && !state.active.finished }
  }

  async function handleSession(body: Record<string, unknown>) {
    const player = parsePlayer(body.player)
    const signature = body.signature
    if (typeof signature !== 'string' || !isHex(signature)) throw new HttpError(400, 'Missing signature')

    const info = await missionInfo(player)
    const store = loadStore()
    const key = player.toLowerCase()
    const state = (store[key] ??= { counter: 0 })
    const runId = nextRunId(state)

    const ok = await client.verifyMessage({
      address: player,
      message: sessionMessage(runId, info.mission),
      signature,
    })
    if (!ok) throw new HttpError(401, 'Signature does not match this wallet')

    if (!state.active || state.active.finished) {
      state.counter = runId
      state.active = { runId, startedAt: Date.now() }
      saveStore(store)
    }
    return {
      seed: seedHexFor(player, runId),
      token: tokenFor(player, runId),
      runId,
      startedAt: state.active.startedAt,
      ...info,
    }
  }

  async function handleFinish(body: Record<string, unknown>) {
    const player = parsePlayer(body.player)
    const runId = parseRunId(body.runId)

    const token = typeof body.token === 'string' ? body.token : ''
    const a = Buffer.from(token)
    const b = Buffer.from(tokenFor(player, runId))
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new HttpError(401, 'Bad session token')

    const store = loadStore()
    const state = store[player.toLowerCase()]
    const run = state?.active
    if (!run || run.runId !== runId) throw new HttpError(400, 'No such run for this wallet')

    let score: number
    if (run.finished) {
      // The first verified result is final; a retry only refreshes the signature.
      score = run.finished.score
    } else {
      const moves = body.moves
      if (!Array.isArray(moves) || moves.length === 0 || moves.length > MAX_MOVES) throw new HttpError(400, 'Bad moves')
      const result = replay(seedFromHex(seedHexFor(player, runId)), moves)
      if (!result.valid) throw new HttpError(422, `Run rejected: ${result.reason ?? 'illegal move'}`)
      if (Date.now() - run.startedAt < result.moves * MS_PER_MOVE) throw new HttpError(422, 'Run rejected: played too fast')
      score = result.score
      run.finished = { score }
      saveStore(store)
    }

    // The mission is read at finish time, so a run can only ever complete the wallet's current mission.
    const { mission, target } = await missionInfo(player)
    if (score <= 0 || score < target) return { score, mission, target, completed: false as const }

    const deadline = BigInt(Math.floor(Date.now() / 1000) + SIGNATURE_TTL_S)
    const signature = await privateKeyToAccount(signerKey as Hex).signTypedData({
      domain: {
        name: 'BlockBlastMissions',
        version: '1',
        chainId: CHAIN_ID,
        verifyingContract: arena as Address,
      },
      types: {
        Mission: [
          { name: 'player', type: 'address' },
          { name: 'mission', type: 'uint32' },
          { name: 'score', type: 'uint32' },
          { name: 'deadline', type: 'uint64' },
        ],
      },
      primaryType: 'Mission',
      message: { player, mission, score, deadline },
    })
    return { score, mission, target, completed: true as const, deadline: deadline.toString(), signature }
  }

  async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of req) {
      size += (chunk as Buffer).length
      if (size > MAX_BODY) throw new HttpError(413, 'Body too large')
      chunks.push(chunk as Buffer)
    }
    try {
      const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error()
      return parsed as Record<string, unknown>
    } catch {
      throw new HttpError(400, 'Invalid JSON')
    }
  }

  function send(res: ServerResponse, status: number, payload: unknown) {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    res.end(JSON.stringify(payload))
  }

  const routes = ['/status', '/session', '/finish', '/health']

  return {
    name: 'block-blast-score-api',
    configureServer(server) {
      server.middlewares.use('/api', (req, res, next) => {
        const path = (req.url ?? '').split('?')[0]
        if (!routes.includes(path)) return next()
        void (async () => {
          try {
            if (path === '/health') return send(res, 200, { ready })
            if (req.method !== 'POST') throw new HttpError(405, 'POST only')
            if (!ready) throw new HttpError(503, 'Score server is not configured')
            const body = await readBody(req)
            if (path === '/status') return send(res, 200, await handleStatus(body))
            if (path === '/session') return send(res, 200, await handleSession(body))
            send(res, 200, await handleFinish(body))
          } catch (err) {
            if (err instanceof HttpError) return send(res, err.status, { error: err.message })
            console.error('[score-api]', err instanceof Error ? err.message : err)
            send(res, 500, { error: 'Score server error' })
          }
        })()
      })
    },
  }
}
