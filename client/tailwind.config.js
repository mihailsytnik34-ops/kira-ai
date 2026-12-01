/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        yd: {
          yellow: 'rgb(var(--kira-accent) / <alpha-value>)',
          yellowHover: 'rgb(var(--kira-accent-hover) / <alpha-value>)',
          blue: '#3B82F6',
          sidebar: '#F5F6F8',
          darkBg: 'rgb(var(--kira-dark-bg) / <alpha-value>)',
          darkSidebar: 'rgb(var(--kira-dark-sidebar) / <alpha-value>)',
          darkCard: 'rgb(var(--kira-dark-card) / <alpha-value>)'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif']
      }
    }
  },
  plugins: []
};
