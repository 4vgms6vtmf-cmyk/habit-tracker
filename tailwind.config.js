/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#12100E',
        ink2: '#1B1714',
        ink3: '#241F1A',
        cream: '#F6EFE6',
        muted: '#A99C8E',
        line: 'rgba(246,239,230,0.09)',
        gold: '#E9A84A',
        mint: '#7CC0A0',
        rose: '#D98A78',
      },
      fontFamily: {
        sans: ['"IBM Plex Sans Arabic"', 'system-ui', 'Segoe UI', 'Tahoma', 'Arial', 'sans-serif'],
        display: ['Amiri', 'Georgia', 'serif'],
      },
      borderRadius: {
        card: '26px',
      },
      keyframes: {
        rise: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        rise: 'rise .5s cubic-bezier(.2,.7,.3,1) both',
      },
    },
  },
  plugins: [],
}
