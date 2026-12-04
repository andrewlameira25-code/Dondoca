/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fff1f5',
          100: '#ffe4ec',
          500: '#ec4899',
          600: '#db2777',
          700: '#be185d'
        }
      }
    }
  },
  plugins: []
};
