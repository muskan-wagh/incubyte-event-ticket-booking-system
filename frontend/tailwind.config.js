/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      colors: {
        canvas: '#fafafa',
        surface: '#ffffff',
        line: '#e5e5e5',
        ink: {
          DEFAULT: '#0a0a0a',
          soft: '#171717',
          muted: '#525252',
          faint: '#737373',
          ghost: '#a3a3a3',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(10, 10, 10, 0.04)',
        pop: '0 12px 32px -12px rgba(10, 10, 10, 0.22)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(4px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 150ms ease-out',
      },
    },
  },
  plugins: [],
};
