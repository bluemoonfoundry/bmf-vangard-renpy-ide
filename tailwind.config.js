/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        icon: {
          error: 'var(--icon-error)',
          warning: 'var(--icon-warning)',
          success: 'var(--icon-success)',
          info: 'var(--icon-info)',
        },
      },
      boxShadow: {
        'glow': '0 0 20px rgba(99, 102, 241, 0.3)',
        'glow-sm': '0 2px 8px rgba(99, 102, 241, 0.3)',
        'card-theme': 'var(--shadow-card)',
        'glow-theme': 'var(--shadow-glow)',
      },
      borderRadius: {
        'card': 'var(--radius-lg)',
        'card-md': 'var(--radius-md)',
        'card-sm': 'var(--radius-sm)',
      },
      fontFamily: {
        'ui': 'var(--font-ui)',
      },
    },
  },
  plugins: [],
}
