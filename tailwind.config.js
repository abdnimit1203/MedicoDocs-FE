/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      screens: { xs: '420px' },
      fontFamily: {
        sans: ['var(--font-anek)', 'system-ui', 'sans-serif'],
        hand: ['var(--font-hand)', 'cursive'],
      },
      colors: {
        ink: '#1B2421',
        muted: '#56625D',
        line: '#D5DBD8',
        desk: '#EDF0EE',
        // The maroon and green of the MedicoDocs logo.
        rx: { DEFAULT: '#8F1D2C', dark: '#6F1520', wash: '#F7E9EB' },
        leaf: { DEFAULT: '#23736A', dark: '#195650', wash: '#E3F0EE' },
        unsure: { DEFAULT: '#7A4B00', wash: '#FFF3D6', line: '#E8C878' },
      },
      boxShadow: {
        sheet: '0 1px 2px rgb(27 36 33 / 0.10), 0 10px 28px -12px rgb(27 36 33 / 0.28)',
      },
    },
  },
  plugins: [],
}
