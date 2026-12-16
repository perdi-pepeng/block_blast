# Block Blast Neon Arena

> Built with Arc Studio - money-powered apps in minutes

Project memory for future agents and humans.

## What This App Does

Block Blast puzzle (8x8, drag-and-drop or tap-to-place, dark neon theme) on Arc Testnet. No free-play mode: the board is locked behind a start overlay until a mission run begins (wallet required). Endless missions: mission n needs a single-game score >= target(n) (300, 450, 650, 900, 1200, ...). The score server replays the moves and signs the score (EIP-712); the player submits it to the contract, which advances them one mission. Each completed mission can be minted as an ERC-1155 badge (id = mission number); badges are collectibles. Themed skins unlock by missions completed (read from the contract, no mint needed). No fees, no prizes.

## Tech Stack

- Frontend: React 18, Vite, TypeScript, Tailwind CSS, framer-motion
- Web3: wagmi v2, viem v2, ConnectKit (injected wallet)
- Contracts: Solidity 0.8.28 + Foundry. Sources in `contracts/`, tests in `contracts/test/*.t.sol` (89 passing). `bun run contracts:build`, `bun run contracts:test`.
- Chain: Arc Testnet (5042002). USDC is gas only.

## Deployed contracts (Arc Testnet)

- MissionArena: `0x2dd14f97c87f208bafbdb30a937f839f7acc3513` (targets 300 + 150(n-1) + 25(n-1)(n-2); owner = shared platform deploy wallet; signer = address of `SCORE_SIGNER_PRIVATE_KEY`)
- MissionBadge: `0x37f335d22a309ac5e23aaee270b717358df12622`
- Superseded, unused (rounds/tickets/prize version): BlockBlastArena `0x779f45804caa6e7c1afb754d5cfed22e586aedf5`, AchievementNFT `0x4e2019475c022b2c662eb2f578f0bdf87134acfe` and `0x8ab46a18e4014b7ef4dfc16545b7e393ffbb69a4`.
- Addresses live in `.env` as `VITE_ARENA_ADDRESS` and `VITE_NFT_ADDRESS`. Never hardcode them in source.

## Key Files

- `src/game/engine.ts` - pure deterministic game rules, shared by browser and score server (`replay`). Changing scoring or piece generation invalidates in-flight runs.
- `src/game/useGame.ts`, `src/components/GameView.tsx`, `Board.tsx`, `PieceView.tsx` - gameplay, drag-and-drop (Pointer Events) and tap-to-place.
- `server/score-api.ts` - Vite dev-server middleware: `/api/status`, `/api/session` (wallet-signed, issues seed + token), `/api/finish` (replays moves, signs if the target is met). Holds `SCORE_SIGNER_PRIVATE_KEY` and `SCORE_SEED_SECRET` (never `VITE_`). State in `.data/mission-state.json`.
- `src/lib/useMissionRun.ts` - mission run lifecycle; unfinished runs persist in localStorage.
- `src/lib/useMissions.ts`, `useAchievements.ts` - onchain reads. `src/lib/contracts.ts` mirrors the target formula (`targetForMission`).
- `src/game/skins.ts` - skins and their board themes (frame, empty-cell pattern, page background): Neon Grid (free), Glass (5 missions completed), Pixel (8), Chrome (12), Plasma (15), Nebula (20). Old skin ids (rookie, pro, legend, aurora, violet) are mapped to the new ones. `Board.tsx` applies the theme, `ThemePreview.tsx` renders picker previews, theme CSS (plasma border, star field) is at the end of `src/index.css`.
- `src/components/StartOverlay.tsx` (locks the board until a mission starts), `MissionPanel.tsx`, `Leaderboard.tsx`, `Achievements.tsx` - the three menus (Game, Leaderboard, Achievements).
- `contracts/MissionArena.sol`, `contracts/MissionBadge.sol`.

## Decisions and caveats

- Score signatures are EIP-712 (domain `BlockBlastMissions` v1, type `Mission(player, mission, score, deadline)`). The `sessionMessage` strings in `server/score-api.ts` and `src/lib/scoreApi.ts` must match.
- A wallet has one active run at a time. A finished run's result is final; a retry only refreshes the signature.
- Scores are uint32, so past mission ~13,100 targets exceed what a score can hold. Unreachable by real play.
- The score server only runs under the Vite dev server. Production hosting needs it moved to a real backend.
- Replay validation stops forged scores, not skilled or automated play. Players can also start new runs to pick easier seeds.
- Owner is the shared platform deploy wallet: the signer cannot be rotated from this project. Redeploy with self-deploy to own admin functions.

## Share links

- `src/lib/share.ts` ships `getShareBase`, `buildShareLink`, `installShareSync`; keep the `installShareSync()` call in `src/main.tsx`.
- Never put secrets in URL path or query.

## To Run

```bash
bun install
bun run dev
```
