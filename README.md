# Block Blast Neon Arena

A neon-styled Block Blast puzzle game on Arc Testnet. Take on endless score missions: Mission 1 asks for 300 points in a single game, and every mission after it asks for more. Completed missions are recorded onchain, appear on a leaderboard, and can be minted as badges that unlock block skins.

Built with [Arc Studio](https://studio.arc.io)

## Features

- 8x8 block puzzle with drag-and-drop or tap-to-place, on desktop and mobile
- The board stays locked until you connect a wallet and start a mission
- Endless missions with rising score targets, no entry fee
- Scores are checked by a server before a mission can be recorded
- Top 10 leaderboard ranked by missions completed
- One collectible badge per completed mission
- Board skins unlocked by progress: Glass after 5 missions, Pixel after 8, Chrome after 12, Plasma after 15, Nebula after 20. Each has its own frame, grid pattern and background

## Tech stack

- React 18, Vite, TypeScript, Tailwind CSS, framer-motion
- wagmi, viem, ConnectKit
- Solidity 0.8.28 with Foundry and OpenZeppelin
- Arc Testnet (USDC is used for gas only)

## Development

Prerequisites: [Bun](https://bun.sh) and [Foundry](https://book.getfoundry.sh).

```bash
bun install
bun run dev
```

Other commands:

```bash
bun run check            # lint and typecheck
bun run contracts:build  # compile contracts
bun run contracts:test   # run contract tests
```

### Environment variables

Set these in `.env`. Never commit it.

| Name | Purpose |
| --- | --- |
| `VITE_ARENA_ADDRESS` | Deployed missions contract address (public) |
| `VITE_NFT_ADDRESS` | Deployed badge contract address (public) |
| `SCORE_SIGNER_PRIVATE_KEY` | Testnet-only key the score server uses to sign verified scores. Its address must match the missions contract's configured signer. Server only, never exposed to the browser |
| `SCORE_SEED_SECRET` | Random 32-byte hex secret used to derive each run's seed. Server only |
| `RPC_URL_Arc_Testnet` | Optional. Your own Arc Testnet RPC URL for the score server |
| `RPC_PROXY_BASE_URL`, `RPC_PROXY_TOKEN`, `RPC_PROXY_CHAINS` | Optional outside Arc Studio. Provisioned by Arc Studio for RPC access |

The score server runs inside the Vite dev server, so missions work while `bun run dev` is running. Hosting the app elsewhere needs the same score logic moved to a real backend.
