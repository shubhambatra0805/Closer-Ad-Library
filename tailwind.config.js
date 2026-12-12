/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial'],
      },
      colors: {
        // reelax-brand-v2 blues, used by components/ui
        primary: { 50: '#eef3fe', 100: '#dfe8fc', 500: '#497be7', 600: '#2563eb', 700: '#2657c3' },
        brand: {
          50: '#eef2ff',
          100: '#eef2ff',
          500: '#4051f5',
          600: '#303fe1'
        },
      },
      boxShadow: {
        'card': '0 8px 30px rgba(16,24,40,0.06)'
      },
      borderRadius: {
        'lg': '12px'
      }
    }
  },
  plugins: [require('@tailwindcss/typography')],
}
