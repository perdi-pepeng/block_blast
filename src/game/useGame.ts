import { useCallback, useRef, useState } from 'react'
import { applyMove, newGame, type GameState, type Move } from './engine'

export interface FxEvent {
  id: number
  cleared: Array<{ index: number; color: number }>
  lines: number
  gained: number
  combo: number
  perfect: boolean
}

interface Core {
  seed: number
  state: GameState
  moves: Move[]
}

export function randomSeed(): number {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return buf[0]
}

function makeCore(seed: number): Core {
  return { seed, state: newGame(seed), moves: [] }
}

/** Game state container. Records every move so a run can be replayed and verified. */
export function useGame() {
  const [core, setCore] = useState<Core>(() => makeCore(randomSeed()))
  const [fx, setFx] = useState<FxEvent | null>(null)
  const coreRef = useRef(core)
  const fxId = useRef(0)

  const commit = useCallback((next: Core) => {
    coreRef.current = next
    setCore(next)
  }, [])

  const start = useCallback(
    (seed: number = randomSeed()) => {
      setFx(null)
      commit(makeCore(seed))
    },
    [commit],
  )

  /** Rebuild a run from its seed and recorded moves (page reload mid-game). */
  const restore = useCallback(
    (seed: number, moves: Move[]) => {
      let next = makeCore(seed)
      for (const move of moves) {
        const res = applyMove(next.state, move)
        if (!res) break
        next = { seed, state: res.state, moves: [...next.moves, move] }
      }
      setFx(null)
      commit(next)
    },
    [commit],
  )

  const place = useCallback(
    (piece: number, row: number, col: number): boolean => {
      const cur = coreRef.current
      const res = applyMove(cur.state, [piece, row, col])
      if (!res) return false
      commit({ seed: cur.seed, state: res.state, moves: [...cur.moves, [piece, row, col]] })
      setFx({
        id: ++fxId.current,
        cleared: res.cleared,
        lines: res.lines,
        gained: res.gained,
        combo: res.state.combo,
        perfect: res.perfect,
      })
      return true
    },
    [commit],
  )

  return { seed: core.seed, state: core.state, moves: core.moves, fx, start, restore, place }
}
