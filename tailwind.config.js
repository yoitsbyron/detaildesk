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
        // New system. `dark` and `brand` below stay until every page has moved over.
        canvas: '#F7F8FA', surface: '#FFFFFF', line: '#E5E7EB', muted: '#6B7280',
        ink: { DEFAULT: '#111827', 2: '#4B5563' },
        accent: {
          DEFAULT: 'rgb(var(--accent) / <alpha-value>)',
          hover: 'rgb(var(--accent-hover) / <alpha-value>)',
          tint: 'rgb(var(--accent-tint) / <alpha-value>)',
        },
        ok: '#15803D', warn: '#B45309', bad: '#B91C1C',
        dark: {
          base:    '#0f1117',
          surface: '#1a1d2e',
          hover:   '#1e2235',
          border:  'rgba(255,255,255,0.08)',
        },
        brand: {
          50:  '#eff6ff',
          100: '#dbeafe',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          900: '#1e3a8a',
        },
      },
    },
  },
  plugins: [],
}
