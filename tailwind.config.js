/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Geist', 'system-ui', 'sans-serif'],
      },
      borderRadius: { card: '10px', field: '8px' },
      colors: {
        canvas: '#F7F8FA', surface: '#FFFFFF', line: '#E5E7EB', muted: '#636B78',
        ink: { DEFAULT: '#111827', 2: '#4B5563' },
        accent: {
          DEFAULT: 'rgb(var(--accent) / <alpha-value>)',
          hover: 'rgb(var(--accent-hover) / <alpha-value>)',
          tint: 'rgb(var(--accent-tint) / <alpha-value>)',
        },
        ok: '#15803D', warn: '#B45309', bad: '#B91C1C',
      },
    },
  },
  plugins: [],
}
