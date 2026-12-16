import type { CSSProperties } from 'react'

/** Look of the board and page for a skin. Pure CSS, no assets. */
export interface SkinTheme {
  /** Outer board frame. Include a width class (w-full or a calc) here. */
  frame: { className: string; style?: CSSProperties }
  /** Panel inside the frame that holds the grid (carries the padding). */
  inner: { className: string; style?: CSSProperties }
  /** Empty cell. */
  cell: { className: string; style?: CSSProperties }
  /** Corner radius in px for empty cells and for filled blocks. */
  cellRadius: number
  blockRadius: number
  /** Optional pattern drawn over the grid (scanlines and similar). */
  gridOverlay?: CSSProperties
  /** Corner brackets around the grid. */
  corners?: boolean
  /** Page background layer; null keeps the default page look. */
  background: { className?: string; style?: CSSProperties } | null
}

export interface Skin {
  id: string
  name: string
  /** One-line description of the look, shown in the picker. */
  look: string
  /** Missions a wallet must have completed to use this skin; null means free. */
  unlockMission: number | null
  /** Seven block colors, indexed by shape color 1..7 (index 0 unused). */
  colors: string[]
  accent: string
  theme: SkinTheme
}

export const SKINS: Skin[] = [
  {
    id: 'neon',
    name: 'Neon Grid',
    look: 'Classic neon frame',
    unlockMission: null,
    accent: '#27f3ff',
    colors: ['', '#27f3ff', '#ff2bd6', '#7cff6b', '#ffc933', '#8a6bff', '#ff6b5c', '#3d8bff'],
    theme: {
      frame: {
        className: 'w-full rounded-3xl border border-white/10 bg-panel/80',
        style: { boxShadow: '0 0 60px -20px #27f3ff66, inset 0 0 40px -20px #27f3ff55' },
      },
      inner: { className: 'p-2 sm:p-3' },
      cell: {
        className: 'border-white/20 bg-white/[0.07]',
        style: { boxShadow: 'inset 0 0 8px #27f3ff1f' },
      },
      cellRadius: 7,
      blockRadius: 7,
      background: null,
    },
  },
  {
    id: 'glass',
    name: 'Glass',
    look: 'Frosted glass with soft pink glow',
    unlockMission: 5,
    accent: '#ff2bd6',
    colors: ['', '#ff2bd6', '#ff5fa8', '#c026d3', '#ff8ad8', '#e11d9a', '#f472b6', '#a21caf'],
    theme: {
      frame: {
        className: 'w-full rounded-[36px] border border-white/30 bg-white/[0.07] backdrop-blur-xl',
        style: {
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.5), inset 0 0 50px rgba(255,255,255,0.06), 0 24px 70px -24px #ff2bd699',
        },
      },
      inner: { className: 'p-3 sm:p-4' },
      cell: {
        className: 'border-white/30 bg-white/[0.12]',
        style: { boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), inset 0 -6px 12px rgba(255,255,255,0.04)' },
      },
      cellRadius: 14,
      blockRadius: 14,
      background: {
        style: {
          backgroundColor: '#07040c',
          backgroundImage:
            'radial-gradient(44rem 30rem at 15% 5%, rgba(255,43,214,0.32), transparent 62%), radial-gradient(38rem 28rem at 90% 75%, rgba(138,107,255,0.26), transparent 62%), radial-gradient(28rem 20rem at 55% 100%, rgba(255,150,220,0.16), transparent 65%)',
        },
      },
    },
  },
  {
    id: 'pixel',
    name: 'Pixel',
    look: 'Retro arcade with scanlines',
    unlockMission: 8,
    accent: '#ffc933',
    colors: ['', '#ffc933', '#ffa31a', '#ffe066', '#ff8a00', '#f5b700', '#ffd166', '#ff9f1c'],
    theme: {
      frame: {
        className: 'w-[calc(100%-1.5rem)] rounded-none bg-[#120d05]',
        style: {
          boxShadow:
            '0 0 0 3px #ffc933, 0 0 0 6px #05060f, 0 0 0 9px #ff8a00, 6px 9px 0 9px rgba(0,0,0,0.55)',
        },
      },
      inner: { className: 'p-2 sm:p-3' },
      cell: {
        className: 'border-[#ffc933]/25 bg-[#ffc933]/[0.05]',
        style: {
          backgroundImage: 'radial-gradient(rgba(255,201,51,0.4) 1px, transparent 1.6px)',
          backgroundSize: '7px 7px',
        },
      },
      cellRadius: 2,
      blockRadius: 2,
      gridOverlay: {
        backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0 2px, transparent 2px 4px)',
      },
      background: {
        style: {
          backgroundColor: '#0a0703',
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,160,40,0.06) 0 1px, transparent 1px 4px), radial-gradient(50rem 30rem at 50% -5%, rgba(255,140,0,0.26), transparent 62%)',
        },
      },
    },
  },
  {
    id: 'chrome',
    name: 'Chrome',
    look: 'Brushed metal with beveled cells',
    unlockMission: 12,
    accent: '#27f3ff',
    colors: ['', '#27f3ff', '#00d4ff', '#7df9ff', '#00b4d8', '#48cae4', '#90e0ef', '#0096c7'],
    theme: {
      frame: {
        className: 'w-full rounded-2xl p-[6px]',
        style: {
          backgroundImage:
            'linear-gradient(145deg, #5b6672, #d6dee6 18%, #6b7580 40%, #2a3038 60%, #b4bfca 85%, #4b545e)',
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.75), inset 0 -2px 0 rgba(0,0,0,0.55), 0 0 44px -14px #27f3ff99',
        },
      },
      inner: {
        className: 'rounded-xl p-2 sm:p-3',
        style: { backgroundColor: '#0c1117', boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.8)' },
      },
      cell: {
        className: 'border-black/70 bg-[#1a222b]',
        style: { boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.75), inset 0 -1px 0 rgba(255,255,255,0.14)' },
      },
      cellRadius: 5,
      blockRadius: 5,
      background: {
        style: {
          backgroundColor: '#07090c',
          backgroundImage:
            'radial-gradient(46rem 24rem at 72% -8%, rgba(39,243,255,0.22), transparent 62%), linear-gradient(160deg, #0a0e13, #151c24 45%, #07090c)',
        },
      },
    },
  },
  {
    id: 'plasma',
    name: 'Plasma',
    look: 'Living energy border and dotted cells',
    unlockMission: 15,
    accent: '#7cff6b',
    colors: ['', '#7cff6b', '#4ade80', '#a3e635', '#86efac', '#34d399', '#bef264', '#22c55e'],
    theme: {
      frame: { className: 'frame-plasma w-full' },
      inner: { className: 'frame-inner p-2 sm:p-3' },
      cell: {
        className: 'border-[#7cff6b]/15 bg-[#7cff6b]/[0.04]',
        style: {
          backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(124,255,107,0.5) 0 2px, transparent 2.6px)',
        },
      },
      cellRadius: 10,
      blockRadius: 10,
      background: { className: 'bg-plasma' },
    },
  },
  {
    id: 'nebula',
    name: 'Nebula',
    look: 'Deep space, star field and orb cells',
    unlockMission: 20,
    accent: '#8a6bff',
    colors: ['', '#8a6bff', '#b794ff', '#6d4aff', '#c4b5fd', '#a78bfa', '#7c3aed', '#9f7aea'],
    theme: {
      frame: {
        className: 'w-full rounded-lg border border-white/15 bg-[#07051a]/80',
        style: { boxShadow: '0 0 70px -24px #8a6bffcc' },
      },
      inner: { className: 'p-3 sm:p-4' },
      cell: {
        className: 'border-[#8a6bff]/40 bg-transparent',
        style: { boxShadow: 'inset 0 0 10px rgba(138,107,255,0.18)' },
      },
      cellRadius: 999,
      blockRadius: 10,
      corners: true,
      background: { className: 'bg-stars' },
    },
  },
]

export const SKIN_STORAGE_KEY = 'blockblast:skin'

/** Skin ids used before the themed skins, mapped to their replacements. */
const LEGACY_IDS: Record<string, string> = {
  rookie: 'glass',
  pro: 'pixel',
  legend: 'chrome',
  aurora: 'plasma',
  champion: 'plasma',
  violet: 'nebula',
}

export function getSkin(id: string | null | undefined): Skin {
  const resolved = id ? (LEGACY_IDS[id] ?? id) : id
  return SKINS.find((s) => s.id === resolved) ?? SKINS[0]
}
