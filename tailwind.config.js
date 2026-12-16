/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        sans: ['"DM Sans"', 'sans-serif'],
      },
      colors: {
        ink: '#05060f',
        panel: '#0b0d1c',
        neon: {
          cyan: '#27f3ff',
          magenta: '#ff2bd6',
          lime: '#7cff6b',
          gold: '#ffc933',
          violet: '#8a6bff',
        },
      },
      boxShadow: {
        glow: '0 0 24px -4px rgba(39, 243, 255, 0.55)',
        'glow-magenta': '0 0 24px -4px rgba(255, 43, 214, 0.55)',
      },
    },
  },
  plugins: [],
}
