/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['system-ui', 'Segoe UI', 'Tahoma', 'Noto Naskh Arabic', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
