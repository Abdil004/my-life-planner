/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Manrope', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['Unbounded', 'Manrope', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef0ff', 100: '#e0e3ff', 200: '#c6cbff', 300: '#a3a8fd', 400: '#8282f8',
          500: '#6461f0', 600: '#5243e4', 700: '#4636c9', 800: '#3a2fa3', 900: '#332d81',
        },
        ink: {
          50: '#f5f6fa', 100: '#eceef4', 200: '#dcdfe9', 300: '#c0c5d6', 400: '#959cb4',
          500: '#6b7290', 600: '#535a76', 700: '#3f4560', 800: '#272b3d', 850: '#1e2131', 900: '#161825', 950: '#0f1019',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(22,24,37,.04), 0 4px 16px -4px rgba(22,24,37,.08)',
        pop: '0 12px 40px -8px rgba(22,24,37,.25)',
      },
      keyframes: {
        fadeIn: { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
        scaleIn: { from: { opacity: 0, transform: 'scale(.97)' }, to: { opacity: 1, transform: 'none' } },
      },
      animation: { fadeIn: 'fadeIn .25s ease-out both', scaleIn: 'scaleIn .18s ease-out both' },
    },
  },
  plugins: [],
};
