/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#070D18',
        navy: '#101C2C',
        glass: '#17283B',
        teal: {
          DEFAULT: '#2DD4BF',
          glow: '#14B8A6',
        },
        ice: '#7DD3FC',
        violet: '#A78BFA',
        alertrose: '#FB7185',
        ink: '#F1F5F9',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glass: '0 8px 32px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
        tealGlow: '0 0 24px rgba(45, 212, 191, 0.22)',
      },
    },
  },
  plugins: [],
};
