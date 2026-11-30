/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        yd: {
          yellow: '#FFDB4D',
          yellowHover: '#FFD01F',
          blue: '#3B82F6',
          sidebar: '#F5F6F8',
          darkBg: '#121418',
          darkSidebar: '#181A20',
          darkCard: '#20232B'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif']
      }
    }
  },
  plugins: []
};
