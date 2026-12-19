/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: 'var(--bg-primary)',
        cream: 'var(--bg-secondary)',
        sand: 'var(--bg-elevated)',
        stone: {
          border: 'var(--border-color)'
        },
        ink: {
          DEFAULT: 'var(--text-primary)',
          muted: 'var(--text-muted)'
        },
        gold: {
          DEFAULT: '#B08D57',
          hover: '#967645',
          soft: '#EFE6D5',
          dark: '#C9A96E'
        },
        earth: {
          DEFAULT: '#5E5343',
          deep: '#2C2620',
          sage: '#4F6356'
        }
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif']
      },
      boxShadow: {
        soft: '0 4px 20px -2px rgba(44, 38, 32, 0.06), 0 2px 6px -2px rgba(44, 38, 32, 0.04)',
        card: '0 10px 30px -10px rgba(44, 38, 32, 0.09)',
        elevated: '0 20px 50px -12px rgba(44, 38, 32, 0.14)'
      }
    }
  },
  plugins: []
};
